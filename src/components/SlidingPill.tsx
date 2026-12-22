import type { SlidingPillState } from '../hooks/useSlidingPill';

interface SlidingPillBackdropProps {
  pillStyle: SlidingPillState;
  roundedClass?: string;
  pillClassName?: string;
}

export function SlidingPillBackdrop({
  pillStyle,
  roundedClass = 'rounded-lg',
  pillClassName = 'glass-tab-active',
}: SlidingPillBackdropProps) {
  if (!pillStyle.visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 left-0 z-0 ${roundedClass} ${pillClassName} ${
        pillStyle.animate ? 'topbar-pill-slider' : ''
      }`}
      style={{
        width: `${pillStyle.width}px`,
        height: `${pillStyle.height}px`,
        transform: `translate3d(${pillStyle.left}px, ${pillStyle.top}px, 0)`,
      }}
    />
  );
}
