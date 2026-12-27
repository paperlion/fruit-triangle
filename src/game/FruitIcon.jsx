import { FRUIT_ART, iceUrl } from './kitchenAssets.js';

export default function FruitIcon({ type }) {
  const src = FRUIT_ART[type];
  if (!src) return null;
  return (
    <span className={`fruit-icon fruit-${type}`}>
      <img src={src} alt="" draggable="false" />
    </span>
  );
}

export function IceIcon({ damage }) {
  const cracked = damage >= 2;
  return (
    <span className={`ice-icon${cracked ? ' cracked' : ''}`} aria-hidden="true">
      <img src={iceUrl} alt="" draggable="false" />
      {cracked && <span className="ice-crack" />}
    </span>
  );
}
