import { useEffect, useState } from 'react';

// #region Scroll Reveal Observer Hook
function revealImmediately(elements: HTMLElement[]): void {
  for (const el of elements) {
    el.setAttribute('data-visible', 'true');
  }
}

function handleRevealEntries(
  entries: IntersectionObserverEntry[],
  observer: IntersectionObserver
): void {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.setAttribute('data-visible', 'true');
      observer.unobserve(entry.target);
    }
  }
}

function observePendingRevealTargets(
  observer: IntersectionObserver,
  observed: WeakSet<HTMLElement>
): void {
  const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
  for (const target of targets) {
    if (!observed.has(target) && target.getAttribute('data-visible') !== 'true') {
      observed.add(target);
      observer.observe(target);
    }
  }
}

/**
 * Observes [data-reveal] sections (including dynamically mounted or HMR-replaced nodes)
 * and marks them visible as the guest scrolls through the invitation.
 */
export function useScrollReveal(active: boolean): void {
  useEffect(() => {
    if (!active) {
      return;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      revealImmediately(Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]')));
      return;
    }

    const observed = new WeakSet<HTMLElement>();
    const observer = new IntersectionObserver(
      (entries) => handleRevealEntries(entries, observer),
      { threshold: 0.02, rootMargin: '0px 0px -12px 0px' }
    );

    observePendingRevealTargets(observer, observed);

    const domObserver = new MutationObserver(() => {
      observePendingRevealTargets(observer, observed);
    });
    domObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      domObserver.disconnect();
      observer.disconnect();
    };
  }, [active]);
}

function pickTopVisibleSection(entries: IntersectionObserverEntry[]): string | null {
  let bestId: string | null = null;
  let bestRatio = 0;

  for (const entry of entries) {
    if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
      bestRatio = entry.intersectionRatio;
      bestId = entry.target.id;
    }
  }
  return bestId;
}

/**
 * Tracks the currently centered section ID for sticky navigation scroll-spy highlighting.
 */
export function useActiveNavSection(active: boolean, sectionIds: string[]): string {
  const [activeId, setActiveId] = useState(sectionIds[0] ?? 'invitation');
  const idsKey = sectionIds.join(',');

  useEffect(() => {
    if (!active || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const nextId = pickTopVisibleSection(entries);
        if (nextId) {
          setActiveId(nextId);
        }
      },
      { threshold: [0.2, 0.5], rootMargin: '-18% 0px -45% 0px' }
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, [active, idsKey]);

  return activeId;
}
// #endregion
