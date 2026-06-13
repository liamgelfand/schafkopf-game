import { useId } from 'react'
import './SuitIcon.css'

interface SuitIconProps {
  suit: 'Eichel' | 'Gras' | 'Herz' | 'Schellen'
  size?: 'small' | 'medium' | 'large'
}

/**
 * Bavarian Schafkopf suits (Bayerisches Bild):
 * Eichel — dark acorn with cap; Gras — green grass blades; Herz — red heart; Schellen — golden hawk-bell.
 */
function SuitIcon({ suit, size = 'medium' }: SuitIconProps) {
  const uid = useId().replace(/:/g, '')
  const sizeClass = `suit-icon-${size}`

  const getSuitSVG = () => {
    switch (suit) {
      case 'Eichel':
        return (
          <svg viewBox="0 0 64 80" className={sizeClass} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}-acorn-body`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3d2817" />
                <stop offset="100%" stopColor="#1a1208" />
              </linearGradient>
              <linearGradient id={`${uid}-acorn-cap`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#2a1a0e" />
                <stop offset="100%" stopColor="#4a3020" />
              </linearGradient>
            </defs>
            {/* Stem */}
            <path d="M31 4c0 3 1 5 3 6 1 1 2 2 2 4" stroke="#3d2817" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Cap with scalloped rim */}
            <path
              d="M32 12c-10 0-16 5-16 12 0 3 2 6 5 8 2 1 4 2 6 2h10c2 0 4-1 6-2 3-2 5-5 5-8 0-7-6-12-16-12z"
              fill={`url(#${uid}-acorn-cap)`}
            />
            <path
              d="M17 24c2 2 5 3 8 3h14c3 0 6-1 8-3"
              fill="none"
              stroke="#5c3d2e"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {/* Nut */}
            <ellipse cx="32" cy="48" rx="14" ry="17" fill={`url(#${uid}-acorn-body)`} />
            <path
              d="M32 32c-6 4-9 10-9 16 0 6 4 11 9 14 5-3 9-8 9-14 0-6-3-12-9-16z"
              fill="rgba(255,255,255,0.08)"
            />
            <ellipse cx="28" cy="42" rx="3" ry="5" fill="rgba(255,255,255,0.12)" />
          </svg>
        )

      case 'Gras':
        return (
          <svg viewBox="0 0 64 80" className={sizeClass} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}-blade-l`} x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#5fc76e" />
                <stop offset="55%" stopColor="#2d8a3e" />
                <stop offset="100%" stopColor="#1a5c28" />
              </linearGradient>
              <linearGradient id={`${uid}-blade-c`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6fd47a" />
                <stop offset="50%" stopColor="#2f9a42" />
                <stop offset="100%" stopColor="#1e6b30" />
              </linearGradient>
              <linearGradient id={`${uid}-blade-r`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4db85c" />
                <stop offset="55%" stopColor="#267a34" />
                <stop offset="100%" stopColor="#165222" />
              </linearGradient>
            </defs>
            {/* Stem base */}
            <path d="M28 74c2-2 6-2 8 0v4H28v-4z" fill="#1a5c28" />
            <path d="M32 74v6" stroke="#145222" strokeWidth="2" strokeLinecap="round" />
            {/* Left blade */}
            <path
              d="M32 74 C26 62 20 48 18 34 C16 24 20 14 26 10 C28 22 28 38 30 54 C31 64 32 74 32 74Z"
              fill={`url(#${uid}-blade-l)`}
            />
            <path
              d="M26 14 C24 28 26 44 30 58"
              fill="none"
              stroke="#a8e8b0"
              strokeWidth="1"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Center blade — tallest */}
            <path
              d="M32 76 C30 58 28 38 30 18 C31 10 32 6 34 10 C36 14 36 24 34 38 C33 52 33 66 32 76Z"
              fill={`url(#${uid}-blade-c)`}
            />
            <path
              d="M32 12 C32 30 32 48 32 66"
              fill="none"
              stroke="#b8f0c0"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.75"
            />
            {/* Right blade */}
            <path
              d="M32 74 C38 62 44 48 46 34 C48 24 44 14 38 10 C36 22 36 38 34 54 C33 64 32 74 32 74Z"
              fill={`url(#${uid}-blade-r)`}
            />
            <path
              d="M38 14 C40 28 38 44 34 58"
              fill="none"
              stroke="#8ad898"
              strokeWidth="1"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Secondary small blades at base */}
            <path d="M22 68 C20 62 18 56 20 52 C22 56 24 62 26 68Z" fill="#2d8a3e" />
            <path d="M42 68 C44 62 46 56 44 52 C42 56 40 62 38 68Z" fill="#267a34" />
          </svg>
        )

      case 'Herz':
        return (
          <svg viewBox="0 0 64 80" className={sizeClass} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}-heart`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#d32f2f" />
                <stop offset="50%" stopColor="#b71c1c" />
                <stop offset="100%" stopColor="#8b0000" />
              </linearGradient>
            </defs>
            {/* Bavarian-style heart: wide rounded lobes, pointed base */}
            <path
              d="M32 68
                 C14 52 6 42 6 30
                 C6 18 14 10 24 10
                 C28 10 30 12 32 18
                 C34 12 36 10 40 10
                 C50 10 58 18 58 30
                 C58 42 50 52 32 68Z"
              fill={`url(#${uid}-heart)`}
            />
            <path
              d="M32 22 C28 18 22 18 18 22 C16 24 32 38 32 38 C32 38 48 24 46 22 C42 18 36 18 32 22Z"
              fill="rgba(255,255,255,0.15)"
            />
            <path
              d="M20 24 C18 28 18 32 20 36"
              fill="none"
              stroke="rgba(255,255,255,0.2)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        )

      case 'Schellen':
        return (
          <svg viewBox="0 0 64 80" className={sizeClass} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}-bell`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f0c030" />
                <stop offset="40%" stopColor="#d4a012" />
                <stop offset="100%" stopColor="#a67c00" />
              </linearGradient>
              <linearGradient id={`${uid}-bell-shine`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.45)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>
            {/* Hawk-bell loop / hanger */}
            <path
              d="M32 6 C26 6 22 10 22 14 C22 16 24 18 26 18 L26 22"
              fill="none"
              stroke="#8a6500"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M32 6 C38 6 42 10 42 14 C42 16 40 18 38 18 L38 22"
              fill="none"
              stroke="#8a6500"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Bell body — flared hawk-bell shape */}
            <path
              d="M32 22
                 C22 22 14 28 14 38
                 C14 48 18 56 24 60
                 L24 64
                 C24 68 28 72 32 72
                 C36 72 40 68 40 64
                 L40 60
                 C46 56 50 48 50 38
                 C50 28 42 22 32 22Z"
              fill={`url(#${uid}-bell)`}
            />
            {/* Bell mouth rim */}
            <ellipse cx="32" cy="64" rx="10" ry="3" fill="#8a6500" />
            {/* Shine highlight */}
            <path
              d="M24 30 C22 38 22 46 26 54 C28 48 28 38 26 30Z"
              fill={`url(#${uid}-bell-shine)`}
            />
            {/* Clapper */}
            <circle cx="32" cy="58" r="3.5" fill="#6b4e00" />
            <path d="M32 54 L32 50" stroke="#6b4e00" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )

      default:
        return null
    }
  }

  return (
    <span className={`suit-icon suit-${suit.toLowerCase()}`}>
      {getSuitSVG()}
    </span>
  )
}

export default SuitIcon
