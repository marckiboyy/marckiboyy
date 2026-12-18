/**
 * Responsive shell per screens/LAYOUT-RESPONSIVE.md:
 * full viewport, UI scale s = clamp(vw/390, 0.85, 1.25), recomputed live.
 */
export const REF_WIDTH = 390;

export function uiScale(viewportWidth: number): number {
  return Math.min(1.25, Math.max(0.85, viewportWidth / REF_WIDTH));
}

export type Breakpoint = 'small' | 'phone' | 'large' | 'tablet' | 'desktop';
export function breakpoint(w: number): Breakpoint {
  if (w < 375) return 'small';
  if (w <= 430) return 'phone';
  if (w <= 600) return 'large';
  if (w <= 1024) return 'tablet';
  return 'desktop';
}

export function installViewport(onChange?: (w: number, h: number) => void): () => void {
  const root = document.documentElement;
  const apply = () => {
    const vv = window.visualViewport;
    const w = vv ? vv.width : window.innerWidth;
    const h = vv ? vv.height : window.innerHeight;
    // Desktop shows a centred phone-aspect stage (max 480 wide)
    const stageW = breakpoint(w) === 'desktop' ? Math.min(480, w) : breakpoint(w) === 'tablet' ? Math.min(640, w) : w;
    root.style.setProperty('--s', uiScale(stageW).toFixed(4));
    root.style.setProperty('--vw', `${w}px`);
    root.style.setProperty('--vh', `${h}px`);
    root.dataset.bp = breakpoint(w);
    onChange?.(w, h);
  };
  apply();
  window.addEventListener('resize', apply);
  window.visualViewport?.addEventListener('resize', apply);
  window.addEventListener('orientationchange', apply);
  return () => {
    window.removeEventListener('resize', apply);
    window.visualViewport?.removeEventListener('resize', apply);
    window.removeEventListener('orientationchange', apply);
  };
}
