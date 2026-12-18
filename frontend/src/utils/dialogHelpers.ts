import type { MouseEvent as ReactMouseEvent } from 'react';

// #region Modern Top-Layer Dialog Helpers
let cachedDisplayTransitionSupport: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedDisplayTransitionSupport !== undefined) {
    return cachedDisplayTransitionSupport;
  }
  const hasRuleSupport = window.CSS?.supports?.('transition-behavior', 'allow-discrete');
  if (!hasRuleSupport || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedDisplayTransitionSupport;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

/**
 * Closes a modal <dialog> cleanly while waiting for exit transitions in browsers
 * (Firefox, Safari) that do not yet support discrete top-layer exit animations.
 */
export async function closeTopLayerDialog(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) {
    return;
  }
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((anim) => anim.finished)),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) {
      return;
    }
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

/**
 * Provides Safari fallback for declarative <dialog closedby="any"> light-dismiss.
 */
export function isBackdropClickOutsideDialog(
  dialog: HTMLDialogElement,
  event: ReactMouseEvent<HTMLDialogElement>
): boolean {
  if ('closedBy' in HTMLDialogElement.prototype) {
    return false;
  }
  if (event.target !== dialog) {
    return false;
  }
  const rect = dialog.getBoundingClientRect();
  const insideVertical = rect.top <= event.clientY && event.clientY <= rect.top + rect.height;
  const insideHorizontal = rect.left <= event.clientX && event.clientX <= rect.left + rect.width;
  return !(insideVertical && insideHorizontal);
}
// #endregion
