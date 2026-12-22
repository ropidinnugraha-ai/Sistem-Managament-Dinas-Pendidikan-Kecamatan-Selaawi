import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface TopScrollAreaProps {
  children: ReactNode;
  className?: string;
  hasVerticalScroll?: boolean;
}

export function TopScrollArea({
  children,
  className = '',
  hasVerticalScroll = false,
}: TopScrollAreaProps) {
  const topBarRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const syncingSourceRef = useRef<'top' | 'body' | null>(null);
  const measureRafRef = useRef<number | null>(null);
  const syncRafRef = useRef<number | null>(null);
  const [contentWidth, setContentWidth] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);

  const measure = useCallback(() => {
    if (measureRafRef.current !== null) return;
    measureRafRef.current = window.requestAnimationFrame(() => {
      measureRafRef.current = null;
      const body = bodyRef.current;
      if (!body) return;
      const nextScrollW = body.scrollWidth;
      const nextClientW = body.clientWidth;
      setContentWidth((prev) => (prev === nextScrollW ? prev : nextScrollW));
      setContainerWidth((prev) => (prev === nextClientW ? prev : nextClientW));
      if (
        topBarRef.current &&
        Math.abs(topBarRef.current.scrollLeft - body.scrollLeft) > 0.5
      ) {
        topBarRef.current.scrollLeft = body.scrollLeft;
      }
    });
  }, []);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;

    measure();

    const ro = new ResizeObserver(() => {
      measure();
    });
    ro.observe(body);
    if (body.firstElementChild) {
      ro.observe(body.firstElementChild);
    }

    const mo = new MutationObserver(() => {
      measure();
    });
    mo.observe(body, {
      childList: true,
      subtree: true,
    });

    window.addEventListener('resize', measure, { passive: true });

    return () => {
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', measure);
      if (measureRafRef.current !== null) {
        window.cancelAnimationFrame(measureRafRef.current);
        measureRafRef.current = null;
      }
      if (syncRafRef.current !== null) {
        window.cancelAnimationFrame(syncRafRef.current);
        syncRafRef.current = null;
      }
    };
  }, [measure]);

  const syncScroll = (source: 'top' | 'body') => {
    if (syncingSourceRef.current && syncingSourceRef.current !== source) return;
    syncingSourceRef.current = source;
    if (syncRafRef.current !== null) {
      window.cancelAnimationFrame(syncRafRef.current);
    }
    syncRafRef.current = window.requestAnimationFrame(() => {
      syncRafRef.current = null;
      const topBar = topBarRef.current;
      const body = bodyRef.current;
      if (topBar && body) {
        if (source === 'top' && Math.abs(body.scrollLeft - topBar.scrollLeft) > 0.5) {
          body.scrollLeft = topBar.scrollLeft;
        } else if (
          source === 'body' &&
          Math.abs(topBar.scrollLeft - body.scrollLeft) > 0.5
        ) {
          topBar.scrollLeft = body.scrollLeft;
        }
      }
      window.requestAnimationFrame(() => {
        if (syncingSourceRef.current === source) {
          syncingSourceRef.current = null;
        }
      });
    });
  };

  const hasOverflow = contentWidth > containerWidth + 2;

  return (
    <div>
      {hasOverflow && (
        <div
          ref={topBarRef}
          onScroll={() => syncScroll('top')}
          aria-label="Penggulung horizontal tabel bagian atas"
          className="overflow-x-auto overflow-y-hidden top-scrollbar border-b border-slate-200 dark:border-[#4B6073] bg-white/30 dark:bg-white/[0.025] py-1 no-print"
        >
          <div style={{ width: contentWidth, height: 1 }} />
        </div>
      )}
      <div
        ref={bodyRef}
        onScroll={() => syncScroll('body')}
        className={`overflow-x-auto table-scroll-smooth ${
          hasVerticalScroll ? 'no-native-x-scrollbar' : 'no-native-scrollbar'
        } ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
