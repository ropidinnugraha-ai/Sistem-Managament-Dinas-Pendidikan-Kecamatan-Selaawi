import { useEffect, useRef } from 'react';

export function useDirectionalSlide<T extends string>(
  activeKey: T,
  orderedKeys: readonly T[],
  variant: 'view' | 'subtab' = 'subtab'
): string {
  const currentIdx = orderedKeys.indexOf(activeKey);
  const prevIdxRef = useRef<number | null>(null);

  useEffect(() => {
    prevIdxRef.current = currentIdx;
  }, [currentIdx]);

  const prevIdx = prevIdxRef.current;

  if (prevIdx === null || prevIdx === currentIdx || currentIdx < 0 || prevIdx < 0) {
    return variant === 'view' ? 'animate-view-enter' : 'animate-subtab-enter';
  }

  if (variant === 'view') {
    return currentIdx > prevIdx ? 'animate-ios-view-right' : 'animate-ios-view-left';
  }

  return currentIdx > prevIdx ? 'animate-ios-subtab-right' : 'animate-ios-subtab-left';
}
