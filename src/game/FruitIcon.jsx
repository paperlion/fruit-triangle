const ICONS = {
  apple: (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 7c1.2-2.4 3.4-3.6 5.6-3.2-.4 2.2-1.8 3.8-3.8 4.6" fill="#3f9a3a" />
      <path d="M15.2 8.2c.2-1.6.8-2.8 1.6-3.8" stroke="#6b3a1d" strokeWidth="1.4" fill="none" />
      <path d="M16 10c5.6 0 9 3.6 9 8.4 0 5.2-3.8 9.2-9 9.2s-9-4-9-9.2C7 13.6 10.4 10 16 10z" fill="#e23b32" />
      <ellipse cx="12.2" cy="15.2" rx="2.1" ry="3.2" fill="#ff7a70" />
    </svg>
  ),
  banana: (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M7 20c1.5 6 8.5 9.2 15.2 6.4 2.2-.9 3.6-2.6 4.2-4.2-4.8 2.4-10.4 1.6-14.2-2.2C10.4 18.2 8.6 16 8 13.2 6.4 15.2 6.2 17.6 7 20z" fill="#f2c230" />
      <path d="M8.2 13.4c.8 3.4 3.2 6.2 6.4 7.8" stroke="#fff1a8" strokeWidth="1.3" fill="none" />
      <path d="M24.8 21.4c.8-1.2 1.2-2.4 1.2-3.6" stroke="#c49212" strokeWidth="1.6" fill="none" />
    </svg>
  ),
  kiwi: (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <ellipse cx="16" cy="16.5" rx="10" ry="12" fill="#8d5a32" />
      <ellipse cx="16" cy="16.5" rx="8.2" ry="10.1" fill="#7dbe45" />
      <ellipse cx="16" cy="16.5" rx="3.1" ry="3.8" fill="#f4f0d2" />
      <circle cx="13.2" cy="12.2" r="0.7" fill="#3d2a16" />
      <circle cx="18.6" cy="12.6" r="0.7" fill="#3d2a16" />
      <circle cx="12.4" cy="17.4" r="0.7" fill="#3d2a16" />
      <circle cx="19.4" cy="17.2" r="0.7" fill="#3d2a16" />
      <circle cx="14.2" cy="21.2" r="0.7" fill="#3d2a16" />
      <circle cx="18" cy="21" r="0.7" fill="#3d2a16" />
    </svg>
  ),
  blueberry: (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="17" r="9" fill="#2f5fbf" />
      <circle cx="13" cy="14.2" r="2.2" fill="#7ea0ea" />
      <path d="M16 8.2l1.3 2.4 2.6.2-2 1.7.7 2.5L16 13.6l-2.6 1.4.7-2.5-2-1.7 2.6-.2z" fill="#1d3f86" />
    </svg>
  ),
  grape: (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 6.5c1.4-1.8 3.4-2.4 5-2" stroke="#3f9a3a" strokeWidth="1.5" fill="none" />
      <circle cx="12.2" cy="13.2" r="3.3" fill="#7b3fa0" />
      <circle cx="19.6" cy="13.2" r="3.3" fill="#8d4cb4" />
      <circle cx="16" cy="17.6" r="3.4" fill="#6d348f" />
      <circle cx="11.4" cy="20.6" r="3.2" fill="#7b3fa0" />
      <circle cx="20.4" cy="20.6" r="3.2" fill="#8d4cb4" />
      <circle cx="16" cy="24.2" r="3.2" fill="#5e2b7d" />
    </svg>
  ),
};

export default function FruitIcon({ type }) {
  return <span className={`fruit-icon fruit-${type}`}>{ICONS[type] || null}</span>;
}
