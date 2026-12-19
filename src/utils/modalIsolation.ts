function parseZIndex(el: Element): number {
  const z = window.getComputedStyle(el).zIndex;
  const num = Number.parseInt(z, 10);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Globally isolates the active topmost dialog modal (`role="dialog" aria-modal="true"`):
 * - Locks background page scrolling (`html`/`body`) without layout shift
 * - Marks `#root` and any lower stacked dialogs `inert` so clicks, touches,
 *   scrolls, and keyboard focus only interact with the topmost open popup
 */
export function installGlobalModalIsolation(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined;
  }

  let savedBodyOverflow = '';
  let savedHtmlOverflow = '';
  let savedBodyPaddingRight = '';
  let isLocked = false;
  const inertedElements = new Set<HTMLElement>();

  const releaseInert = () => {
    inertedElements.forEach((el) => {
      el.inert = false;
      el.removeAttribute('data-modal-inert');
    });
    inertedElements.clear();
  };

  const syncModalState = () => {
    const rootEl = document.getElementById('root');
    const dialogs = Array.from(
      document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')
    ).filter((el) => el.isConnected);

    releaseInert();

    if (dialogs.length === 0) {
      if (isLocked) {
        document.documentElement.removeAttribute('data-modal-open');
        document.body.removeAttribute('data-modal-open');
        document.documentElement.style.overflow = savedHtmlOverflow;
        document.body.style.overflow = savedBodyOverflow;
        document.body.style.paddingRight = savedBodyPaddingRight;
        isLocked = false;
      }
      if (rootEl) {
        rootEl.inert = false;
        rootEl.removeAttribute('aria-hidden');
      }
      return;
    }

    if (!isLocked) {
      savedHtmlOverflow = document.documentElement.style.overflow;
      savedBodyOverflow = document.body.style.overflow;
      savedBodyPaddingRight = document.body.style.paddingRight;
      const scrollbarWidth = Math.max(
        0,
        window.innerWidth - document.documentElement.clientWidth
      );
      document.documentElement.setAttribute('data-modal-open', 'true');
      document.body.setAttribute('data-modal-open', 'true');
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        const currentPad = Number.parseFloat(
          window.getComputedStyle(document.body).paddingRight || '0'
        );
        document.body.style.paddingRight = `${currentPad + scrollbarWidth}px`;
      }
      isLocked = true;
    }

    // Pick topmost dialog by computed z-index (tie-broken by DOM order)
    let topDialog = dialogs[0];
    let topZ = parseZIndex(topDialog);
    for (let i = 1; i < dialogs.length; i++) {
      const candidate = dialogs[i];
      const z = parseZIndex(candidate);
      if (z >= topZ) {
        topDialog = candidate;
        topZ = z;
      }
    }

    const topIsOutsideRoot = !rootEl || !rootEl.contains(topDialog);

    if (rootEl && topIsOutsideRoot) {
      rootEl.inert = true;
      rootEl.setAttribute('aria-hidden', 'true');
      inertedElements.add(rootEl);
    }

    for (const dialog of dialogs) {
      if (dialog === topDialog) continue;
      if (dialog.contains(topDialog)) continue;
      if (rootEl && rootEl.contains(dialog) && topIsOutsideRoot) continue;
      dialog.inert = true;
      dialog.setAttribute('data-modal-inert', 'true');
      inertedElements.add(dialog);
    }
  };

  let scheduled = false;
  const scheduleSync = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      syncModalState();
    });
  };

  const observer = new MutationObserver(scheduleSync);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['role', 'aria-modal'],
  });

  syncModalState();

  return () => {
    observer.disconnect();
    releaseInert();
    const rootEl = document.getElementById('root');
    if (rootEl) {
      rootEl.inert = false;
      rootEl.removeAttribute('aria-hidden');
    }
    if (isLocked) {
      document.documentElement.removeAttribute('data-modal-open');
      document.body.removeAttribute('data-modal-open');
      document.documentElement.style.overflow = savedHtmlOverflow;
      document.body.style.overflow = savedBodyOverflow;
      document.body.style.paddingRight = savedBodyPaddingRight;
      isLocked = false;
    }
  };
}
