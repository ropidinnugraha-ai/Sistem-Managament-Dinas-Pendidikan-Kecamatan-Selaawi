import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

export interface SlidingPillState {
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
  animate: boolean;
}

const INITIAL_PILL_STATE: SlidingPillState = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  visible: false,
  animate: false,
};

export function useSlidingPill<T extends string>(
  activeKey: T | null | undefined,
  deps: readonly unknown[] = []
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Partial<Record<T, HTMLElement | null>>>({});
  const hasMeasuredRef = useRef(false);
  const [pillStyle, setPillStyle] = useState<SlidingPillState>(INITIAL_PILL_STATE);

  const updatePill = useCallback(() => {
    const container = containerRef.current;
    const activeEl = activeKey ? itemRefs.current[activeKey] : null;
    if (!container || !activeEl) {
      setPillStyle((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    if (itemRect.width === 0 || itemRect.height === 0) return;

    const nextLeft =
      Math.round(
        (itemRect.left - containerRect.left - container.clientLeft + container.scrollLeft) *
          10
      ) / 10;
    const nextTop =
      Math.round(
        (itemRect.top - containerRect.top - container.clientTop + container.scrollTop) * 10
      ) / 10;
    const nextWidth = Math.round(itemRect.width * 10) / 10;
    const nextHeight = Math.round(itemRect.height * 10) / 10;

    const shouldAnimate = hasMeasuredRef.current;
    hasMeasuredRef.current = true;

    setPillStyle((prev) => {
      if (
        prev.visible &&
        prev.left === nextLeft &&
        prev.top === nextTop &&
        prev.width === nextWidth &&
        prev.height === nextHeight
      ) {
        return prev;
      }
      return {
        left: nextLeft,
        top: nextTop,
        width: nextWidth,
        height: nextHeight,
        visible: true,
        animate: shouldAnimate,
      };
    });
  }, [activeKey]);

  useLayoutEffect(() => {
    updatePill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updatePill, ...deps]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      updatePill();
    });
    observer.observe(container);
    const activeEl = activeKey ? itemRefs.current[activeKey] : null;
    if (activeEl) observer.observe(activeEl);
    return () => observer.disconnect();
  }, [activeKey, updatePill]);

  const setItemRef = useCallback(
    (key: T) => (el: HTMLElement | null) => {
      itemRefs.current[key] = el;
    },
    []
  );

  return {
    containerRef,
    setItemRef,
    pillStyle,
  };
}
