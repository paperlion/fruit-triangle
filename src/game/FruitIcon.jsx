const ICONS = {
  apple: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M33 14c2-7 8-11 14-10-1 6-5 10-10 12" fill="#2fbf3c" />
      <path d="M31 16c1-5 2-8 4-11" stroke="#7a3e16" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M32 18c12 0 20 8 20 19 0 12-8 21-20 21S12 49 12 37c0-11 8-19 20-19z" fill="#ef1d28" />
      <path d="M32 20c8 0 14 6 15 14-6-2-12-1-16 3-3-6-3-12 1-17z" fill="#ff5a4e" />
      <ellipse cx="24" cy="30" rx="5" ry="8" fill="#ffd2cb" opacity="0.7" />
    </svg>
  ),
  banana: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M31 7c2 4 2 8 1 12" stroke="#6b3f14" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <path d="M16 20c-3 13 2 26 13 32 4-9 2-20-3-30-2-5-6-6-10-2z" fill="#ffd21a" />
      <path d="M29 18c3 13 10 23 22 27 2-9-2-19-9-27-4-4-9-4-13 0z" fill="#ffe45c" />
      <path d="M27 16c-9 5-13 15-11 26 9-2 15-11 17-21 1-5-2-7-6-5z" fill="#ffc20e" />
      <path d="M20 28c1 8 4 14 9 18" stroke="#fff6b8" strokeWidth="2.2" fill="none" />
      <path d="M36 26c3 8 8 14 15 17" stroke="#fff4b0" strokeWidth="2" fill="none" />
      <path d="M24 24c-2 7 0 14 4 18" stroke="#f0a400" strokeWidth="1.4" fill="none" />
    </svg>
  ),
  kiwi: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="33" rx="22" ry="26" fill="#8a4e22" />
      <ellipse cx="32" cy="33" rx="18" ry="22" fill="#6dcc1f" />
      <ellipse cx="26" cy="26" rx="6" ry="8" fill="#c8f56a" opacity="0.8" />
      <ellipse cx="32" cy="33" rx="6" ry="8" fill="#f7f3d2" />
      <circle cx="25" cy="24" r="1.5" fill="#2c1a0c" />
      <circle cx="38" cy="23" r="1.5" fill="#2c1a0c" />
      <circle cx="23" cy="34" r="1.5" fill="#2c1a0c" />
      <circle cx="41" cy="34" r="1.5" fill="#2c1a0c" />
      <circle cx="27" cy="43" r="1.5" fill="#2c1a0c" />
      <circle cx="37" cy="43" r="1.5" fill="#2c1a0c" />
      <circle cx="32" cy="20" r="1.4" fill="#2c1a0c" />
      <circle cx="32" cy="47" r="1.4" fill="#2c1a0c" />
    </svg>
  ),
  blueberry: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="36" r="20" fill="#1f62f0" />
      <circle cx="32" cy="36" r="20" fill="#3d7dff" opacity="0.35" />
      <circle cx="25" cy="29" r="5.5" fill="#d7e9ff" opacity="0.85" />
      <path d="M32 16l3 6 6 .4-4.6 3.8 1.6 5.8L32 28.6l-6 3.4 1.6-5.8L23 22.4l6-.4z" fill="#12357f" />
    </svg>
  ),
  grape: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M34 10c3-5 8-7 12-6" stroke="#34b03c" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="26" r="8" fill="#a33be0" />
      <circle cx="40" cy="26" r="8" fill="#b44aef" />
      <circle cx="32" cy="36" r="8.2" fill="#9228cc" />
      <circle cx="22" cy="42" r="7.6" fill="#a33be0" />
      <circle cx="42" cy="42" r="7.6" fill="#b44aef" />
      <circle cx="32" cy="50" r="7.6" fill="#741ea8" />
      <circle cx="21" cy="23" r="2.4" fill="#f3dcff" opacity="0.8" />
      <circle cx="37" cy="23" r="2" fill="#f3dcff" opacity="0.65" />
    </svg>
  ),
  orange: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M34 14c2-6 8-9 13-8-1 5-5 9-10 11" fill="#2fbf3c" />
      <circle cx="32" cy="36" r="20" fill="#ff8a1a" />
      <circle cx="32" cy="36" r="20" fill="#ffb347" opacity="0.28" />
      <ellipse cx="24" cy="28" rx="5" ry="7" fill="#ffe0b0" opacity="0.75" />
    </svg>
  ),
  peach: (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M33 15c1-6 6-10 12-9-1 5-5 9-10 11" fill="#3cb44a" />
      <path d="M32 18c11 1 19 10 18 21 0 12-8 20-18 20s-18-8-18-20c-1-11 7-20 18-21z" fill="#ff8f7a" />
      <path d="M32 20c6 8 6 22 0 36" stroke="#e86b62" strokeWidth="2" fill="none" />
      <ellipse cx="24" cy="30" rx="5" ry="7" fill="#ffd2c8" opacity="0.75" />
    </svg>
  ),
};

export default function FruitIcon({ type }) {
  return <span className={`fruit-icon fruit-${type}`}>{ICONS[type] || null}</span>;
}

export function IceIcon({ damage }) {
  const cracked = damage >= 2;
  return (
    <span className={`ice-icon${cracked ? ' cracked' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 64 64">
        <rect x="4" y="4" width="56" height="56" rx="10" fill={cracked ? 'rgba(186, 232, 255, 0.42)' : 'rgba(168, 226, 255, 0.55)'} stroke="#eefcff" strokeWidth="3" />
        <path d="M14 18h16" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
        <path d="M18 14v12" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
        {cracked && (
          <>
            <path d="M18 16 L30 34 L24 50" stroke="#f7fdff" strokeWidth="2.4" fill="none" />
            <path d="M40 12 L34 30 L48 46" stroke="#d7f4ff" strokeWidth="2.2" fill="none" />
            <path d="M28 28 L46 24" stroke="#ffffff" strokeWidth="1.8" fill="none" />
          </>
        )}
      </svg>
    </span>
  );
}
