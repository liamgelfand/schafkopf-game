from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
import hashlib
import re
import secrets
import uuid
from dataclasses import dataclass
from typing import Union
from app.database.database import get_db
from app.database.models import User

# Security configuration
import os
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 24 * 60  # 24 hours (session-based, expires when browser closes)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login")

def _prepare_password(password: str) -> str:
    """Prepare password for bcrypt (handles 72 byte limit)"""
    password_bytes = password.encode('utf-8')
    if len(password_bytes) > 72:
        # Hash with SHA256 first if password is too long
        return hashlib.sha256(password_bytes).hexdigest()[:72]
    return password

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its hash"""
    prepared_password = _prepare_password(plain_password)
    return pwd_context.verify(prepared_password, hashed_password)

def get_password_hash(password: str) -> str:
    """Hash a password"""
    prepared_password = _prepare_password(password)
    return pwd_context.hash(prepared_password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create a JWT access token"""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str, credentials_exception):
    """Verify and decode a JWT token"""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
        return username
    except JWTError:
        raise credentials_exception

async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    """Get the current authenticated user"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    username = verify_token(token, credentials_exception)
    user = db.query(User).filter(User.username == username).first()
    if user is None:
        raise credentials_exception
    return user

async def get_current_active_user(
    current_user: User = Depends(get_current_user)
):
    """Get the current active user"""
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user



GUEST_PREFIX = "guest:"
GUEST_TOKEN_EXPIRE_MINUTES = 24 * 60
MAX_GUEST_NAME_LENGTH = 20
GUEST_NAME_SEPARATOR = "#"


@dataclass(frozen=True)
class Guest:
    """Lightweight, non-persisted player identity (no DB row).

    Exposes the same fields rooms/websocket code uses on User (id, username).
    `id` is a string ("guest:<uuid>"), never an int.
    """
    id: str
    username: str
    is_active: bool = True
    is_guest: bool = True


def sanitize_guest_name(name: Optional[str]) -> str:
    """Normalise a user-supplied display name; empty -> generated default."""
    cleaned = re.sub(r"\s+", " ", re.sub(r"[^\w \-.]", "", name or "")).strip()
    cleaned = cleaned[:MAX_GUEST_NAME_LENGTH].strip()
    suffix = secrets.token_hex(3)
    # "#" is stripped from input above and rejected in registered usernames, so a
    # guest name can never equal a real user's name (the game layer keys on username).
    return f"{cleaned or 'Guest'}{GUEST_NAME_SEPARATOR}{suffix}"


def create_guest_token(display_name: str) -> str:
    return create_access_token(
        {"sub": f"{GUEST_PREFIX}{uuid.uuid4()}", "name": display_name, "guest": True},
        timedelta(minutes=GUEST_TOKEN_EXPIRE_MINUTES),
    )


def decode_player_token(token: str) -> Optional[Union[str, Guest]]:
    """Decode a token into a username (real user) or a Guest. None if invalid."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return None
    sub = payload.get("sub")
    if not sub:
        return None
    if payload.get("guest") is True:
        name = payload.get("name")
        if not str(sub).startswith(GUEST_PREFIX) or not name:
            return None
        return Guest(id=sub, username=name)
    return sub


async def get_current_player(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    """Return a real active User or a Guest (for room/game endpoints)."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    identity = decode_player_token(token)
    if identity is None:
        raise credentials_exception
    if isinstance(identity, Guest):
        return identity
    user = db.query(User).filter(User.username == identity).first()
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return user
