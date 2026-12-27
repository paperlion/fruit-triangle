import magnifierUrl from './assets/magnifier.png';
import bombUrl from './assets/bomb.png';
import shuffleUrl from './assets/shuffle.png';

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

export function ShuffleIcon({ className = '' }) {
  return (
    <img
      className={`item-icon shuffle-icon ${className}`.trim()}
      src={shuffleUrl}
      alt=""
      draggable="false"
    />
  );
}

export { bombUrl, magnifierUrl, shuffleUrl };
