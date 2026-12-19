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

/**
 * Observes [data-reveal] sections and marks them visible as the guest scrolls
 * through the invitation, timeline, gallery, and guestbook.
 */
export function useScrollReveal(active: boolean): void {
  useEffect(() => {
    if (!active) {
      return;
    }

    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (targets.length === 0) {
      return;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      revealImmediately(targets);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => handleRevealEntries(entries, observer),
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    for (const target of targets) {
      observer.observe(target);
    }

    return () => {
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
