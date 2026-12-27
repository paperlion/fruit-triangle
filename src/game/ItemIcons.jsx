import magnifierUrl from './assets/magnifier.png';
import bombUrl from './assets/bomb.png';
import pistolUrl from './assets/pistol.png';
import medkitUrl from './assets/medkit.png';
import crosshairUrl from './assets/crosshair.png';

export function MagnifierIcon({ className = '' }) {
  return (
    <img
      className={`item-icon magnifier-icon ${className}`.trim()}
      src={magnifierUrl}
      alt=""
      draggable="false"
    />
  );
}

export function BombIcon({ className = '', armed = false }) {
  return (
    <span className={`bomb-icon-wrap${armed ? ' armed' : ''} ${className}`.trim()}>
      <img className="item-icon bomb-icon" src={bombUrl} alt="" draggable="false" />
      {armed && (
        <span className="bomb-fuse" aria-hidden="true">
          <span className="fuse-spark" />
          <span className="fuse-particle p1" />
          <span className="fuse-particle p2" />
          <span className="fuse-particle p3" />
        </span>
      )}
    </span>
  );
}

export function PistolIcon({ className = '' }) {
  return (
    <img
      className={`item-icon pistol-icon ${className}`.trim()}
      src={pistolUrl}
      alt=""
      draggable="false"
    />
  );
}

export function MedkitIcon({ className = '' }) {
  return (
    <img
      className={`item-icon medkit-icon ${className}`.trim()}
      src={medkitUrl}
      alt=""
      draggable="false"
    />
  );
}

export { bombUrl, magnifierUrl, pistolUrl, medkitUrl, crosshairUrl };
