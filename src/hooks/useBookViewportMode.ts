import { useEffect, useState } from 'react';

export type BookViewportMode = 'single-portrait' | 'dual-landscape' | 'desktop';

function detectBookViewportMode(): BookViewportMode {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  const h = window.innerHeight;

  if (w >= 1024) {
    return 'desktop';
  }

  // Allow two-page spread in landscape mobile/tablet only when both width and height
  // comfortably accommodate facing folios side-by-side without cramped wrapping.
  const isLandscape = w > h;
  if (isLandscape && w >= 640 && h >= 320) {
    return 'dual-landscape';
  }

  return 'single-portrait';
}

export function useBookViewportMode(): BookViewportMode {
  const [mode, setMode] = useState<BookViewportMode>(() =>
    detectBookViewportMode()
  );

  useEffect(() => {
    const updateMode = () => {
      const next = detectBookViewportMode();
      setMode((prev) => (prev === next ? prev : next));
    };

    updateMode();
    window.addEventListener('resize', updateMode);
    window.addEventListener('orientationchange', updateMode);

    return () => {
      window.removeEventListener('resize', updateMode);
      window.removeEventListener('orientationchange', updateMode);
    };
  }, []);

  return mode;
}
