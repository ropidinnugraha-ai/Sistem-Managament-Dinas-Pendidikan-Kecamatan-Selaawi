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
  const [contentWidth, setContentWidth] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);

  const measure = useCallback(() => {
    const body = bodyRef.current;
    if (!body) return;
    setContentWidth(body.scrollWidth);
    setContainerWidth(body.clientWidth);
    if (topBarRef.current && topBarRef.current.scrollLeft !== body.scrollLeft) {
      topBarRef.current.scrollLeft = body.scrollLeft;
    }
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
      attributes: true,
      attributeFilter: ['class', 'style'],
    });

    window.addEventListener('resize', measure);

    return () => {
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  const handleTopScroll = () => {
    if (syncingSourceRef.current === 'body') return;
    const topBar = topBarRef.current;
    const body = bodyRef.current;
    if (!topBar || !body) return;
    syncingSourceRef.current = 'top';
    body.scrollLeft = topBar.scrollLeft;
    requestAnimationFrame(() => {
      if (syncingSourceRef.current === 'top') {
        syncingSourceRef.current = null;
      }
    });
  };

  const handleBodyScroll = () => {
    if (syncingSourceRef.current === 'top') return;
    const topBar = topBarRef.current;
    const body = bodyRef.current;
    if (!topBar || !body) return;
    syncingSourceRef.current = 'body';
    topBar.scrollLeft = body.scrollLeft;
    requestAnimationFrame(() => {
      if (syncingSourceRef.current === 'body') {
        syncingSourceRef.current = null;
      }
    });
  };

  const hasOverflow = contentWidth > containerWidth + 2;

  return (
    <div>
      {hasOverflow && (
        <div
          ref={topBarRef}
          onScroll={handleTopScroll}
          aria-label="Penggulung horizontal tabel bagian atas"
          className="overflow-x-auto overflow-y-hidden top-scrollbar border-b border-slate-200 dark:border-[#4B6073] bg-white/30 dark:bg-white/[0.025] py-1 no-print"
        >
          <div style={{ width: contentWidth, height: 1 }} />
        </div>
      )}
      <div
        ref={bodyRef}
        onScroll={handleBodyScroll}
        className={`overflow-x-auto table-scroll-smooth ${
          hasVerticalScroll ? 'no-native-x-scrollbar' : 'no-native-scrollbar'
        } ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
