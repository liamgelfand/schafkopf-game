"""Guest (account-less) play: token issuance, rooms, websocket, account-only blocks."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database.database import Base, get_db
from app.auth.security import decode_player_token, Guest, create_access_token
from app.api.rooms import rooms
from app.api.websocket import manager


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)

    def override_get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    rooms.clear()
    yield TestClient(app)
    app.dependency_overrides.clear()
    rooms.clear()


def guest(client, name=None):
    r = client.post("/api/auth/guest", json={"display_name": name} if name else {})
    assert r.status_code == 200
    data = r.json()
    return data, {"Authorization": f"Bearer {data['access_token']}"}


def register(client, username="alice"):
    r = client.post(
        "/api/auth/register",
        json={"username": username, "email": f"{username}@example.com", "password": "pw12345678"},
    )
    assert r.status_code == 201
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_guest_token_default_and_custom_name(client):
    data, _ = guest(client)
    assert data["username"].startswith("Guest#")
    identity = decode_player_token(data["access_token"])
    assert isinstance(identity, Guest)
    assert identity.id.startswith("guest:")
    assert identity.username == data["username"]

    named, _ = guest(client, "Sepp")
    assert named["username"].startswith("Sepp#")


def test_guest_names_are_sanitized(client):
    data, _ = guest(client, "<script>x</script>" + "a" * 50)
    assert "<" not in data["username"] and len(data["username"]) <= 27


def test_forged_guest_token_rejected(client):
    bad = create_access_token({"sub": "notguest", "name": "X", "guest": True})
    r = client.get("/api/rooms/list", headers={"Authorization": f"Bearer {bad}"})
    assert r.status_code == 401


def test_guest_create_join_ready_leave(client):
    g1, h1 = guest(client)
    g2, h2 = guest(client)
    room = client.post("/api/rooms/create", headers=h1, json={"name": "R"}).json()
    assert room["players"][0]["username"] == g1["username"]
    assert isinstance(room["players"][0]["user_id"], str)
    r = client.post(f"/api/rooms/{room['id']}/join", headers=h2)
    assert r.status_code == 200 and len(r.json()["players"]) == 2
    assert client.post(f"/api/rooms/{room['id']}/ready", headers=h2, json={"ready": True}).status_code == 200
    # only the creator may start
    assert client.post(f"/api/rooms/{room['id']}/start", headers=h2).status_code == 403
    assert client.post(f"/api/rooms/{room['id']}/start", headers=h1).status_code == 400
    r = client.post(f"/api/rooms/{room['id']}/leave", headers=h2)
    assert len(r.json()["players"]) == 1


def test_guest_and_user_share_room(client):
    _, gh = guest(client)
    uh = register(client)
    room = client.post("/api/rooms/create", headers=uh, json={"name": "R"}).json()
    r = client.post(f"/api/rooms/{room['id']}/join", headers=gh)
    assert r.status_code == 200
    ids = [p["user_id"] for p in r.json()["players"]]
    assert isinstance(ids[0], int) and isinstance(ids[1], str)


def test_guest_practice_game(client):
    _, h = guest(client)
    r = client.post("/api/rooms/practice", headers=h)
    assert r.status_code == 200 and r.json()["practice"] is True


def test_guest_blocked_from_account_endpoints(client):
    _, h = guest(client)
    for path in ("/api/auth/me", "/api/stats", "/api/history"):
        assert client.get(path, headers=h).status_code == 401, path


def test_user_endpoints_still_work(client):
    uh = register(client)
    assert client.get("/api/auth/me", headers=uh).status_code == 200
    assert client.get("/api/stats", headers=uh).status_code == 200


def test_websocket_with_guest_token(client):
    data, h = guest(client)
    room = client.post("/api/rooms/practice", headers=h).json()
    with client.websocket_connect(f"/ws/{room['id']}?token={data['access_token']}") as ws:
        msg = ws.receive_json()
        assert msg["type"] == "game_state"
        assert msg["state"]["your_player_index"] == 0
        assert data["username"] in manager.active_connections
    manager.disconnect(data["username"])


def test_websocket_rejects_bad_token(client):
    from starlette.websockets import WebSocketDisconnect
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/x?token=garbage") as ws:
            ws.receive_json()


def test_register_rejects_guest_name_pattern(client):
    r = client.post(
        "/api/auth/register",
        json={"username": "Guest#abc123", "email": "g@example.com", "password": "pw12345678"},
    )
    assert r.status_code == 400


def test_join_rejects_duplicate_username_in_room(client):
    _, h1 = guest(client)
    room = client.post("/api/rooms/create", headers=h1, json={"name": "R"}).json()
    # A different identity carrying the same display name must not take a second seat
    from app.auth.security import create_guest_token
    name = room["players"][0]["username"]
    dup = {"Authorization": f"Bearer {create_guest_token(name)}"}
    assert client.post(f"/api/rooms/{room['id']}/join", headers=dup).status_code == 400
