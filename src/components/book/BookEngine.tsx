import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { findTopicLocation } from '../../data/encyclopediaLoader';
import { BookViewportMode } from '../../hooks/useBookViewportMode';
import {
  BookSpread,
  IllustrationRegistryEntry,
  RawChapterDataset,
} from '../../types/encyclopedia';
import { Spatial3DIcon } from '../ornaments/Spatial3DIcon';
import { FolioRenderer } from './FolioRenderer';

interface BookEngineProps {
  spreads: BookSpread[];
  datasetsByChapter: Record<string, RawChapterDataset | undefined>;
  illustrationByTopicId: Record<string, IllustrationRegistryEntry>;
  exploredTopicIds: ReadonlySet<string>;
  onToggleExploredTopic: (topicId: string) => void;
  currentSpreadIndex: number;
  activeFolioSide: 'left' | 'right';
  viewportMode: BookViewportMode;
  focusedTopicId: string | null;
  focusedSideHint: 'left' | 'right' | null;
  onChangeSpread: (index: number, side?: 'left' | 'right') => void;
  onNavigateToSpreadId: (spreadId: string) => void;
  onNavigateToTopic: (topicId: string) => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onOpenIndex: () => void;
  justOpened: boolean;
}

interface FlipMeta {
  direction: 'next' | 'prev';
  fromIndex: number;
  fromSide: 'left' | 'right';
  toIndex: number;
  toSide: 'left' | 'right';
}

export const BookEngine: React.FC<BookEngineProps> = React.memo(({
  spreads,
  datasetsByChapter,
  illustrationByTopicId,
  exploredTopicIds,
  onToggleExploredTopic,
  currentSpreadIndex,
  activeFolioSide,
  viewportMode,
  focusedTopicId,
  onChangeSpread,
  onNavigateToSpreadId,
  onNavigateToTopic,
  isBookmarked,
  onToggleBookmark,
  justOpened,
}) => {
  const isSinglePage = viewportMode === 'single-portrait';

  // React state holds only flip start/end metadata — never per-frame progress!
  const [flip, setFlip] = useState<FlipMeta | null>(null);
  const [hoverCorner, setHoverCorner] = useState<'left' | 'right' | null>(null);
  const [coverRevealOpacity, setCoverRevealOpacity] = useState(justOpened ? 1 : 0);
  const [jumpGlide, setJumpGlide] = useState<{
    key: number;
    direction: 'next' | 'prev';
  } | null>(null);

  const bookContainerRef = useRef<HTMLDivElement>(null);
  const flipLeafRef = useRef<HTMLDivElement>(null);
  const flipCastShadowRef = useRef<HTMLDivElement>(null);
  const flipFrontShadeRef = useRef<HTMLDivElement>(null);
  const flipBackShadeRef = useRef<HTMLDivElement>(null);
  const flipHighlightCrestRef = useRef<HTMLDivElement>(null);
  const preloadedUrlsRef = useRef<Set<string>>(new Set());
  const prevPosRef = useRef<{ index: number; side: 'left' | 'right' }>({
    index: currentSpreadIndex,
    side: activeFolioSide,
  });
  const justFlippedTargetRef = useRef<string | null>(null);
  const jumpSeqRef = useRef<number>(0);

  const animFrameRef = useRef<number | null>(null);
  const flipProgressRef = useRef<number>(0);
  const lastDragRenderAtRef = useRef<number>(0);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    direction: 'next' | 'prev';
    width: number;
    fromIndex: number;
    fromSide: 'left' | 'right';
    toIndex: number;
    toSide: 'left' | 'right';
  } | null>(null);
  const touchSwipeRef = useRef<{ x: number; y: number } | null>(null);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Smooth directional page-glide transition on external jumps (ToC / Breadcrumb / Header / Drawer)
  useEffect(() => {
    const prev = prevPosRef.current;
    const prevKey = prev.index * 2 + (isSinglePage && prev.side === 'right' ? 1 : 0);
    const currKey =
      currentSpreadIndex * 2 + (isSinglePage && activeFolioSide === 'right' ? 1 : 0);

    if (prevKey === currKey) {
      prevPosRef.current = { index: currentSpreadIndex, side: activeFolioSide };
      return;
    }
    prevPosRef.current = { index: currentSpreadIndex, side: activeFolioSide };

    const targetSignature = `${currentSpreadIndex}:${isSinglePage ? activeFolioSide : 'left'}`;
    if (justFlippedTargetRef.current === targetSignature) {
      justFlippedTargetRef.current = null;
      return;
    }

    if (prefersReducedMotion) return;
    jumpSeqRef.current += 1;
    setJumpGlide({
      key: jumpSeqRef.current % 2,
      direction: currKey > prevKey ? 'next' : 'prev',
    });
    const t = window.setTimeout(() => {
      setJumpGlide(null);
    }, 360);
    return () => window.clearTimeout(t);
  }, [activeFolioSide, currentSpreadIndex, isSinglePage, prefersReducedMotion]);

  // Silently preload adjacent spread plates (±1 spread) so page turns display plates instantaneously
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const neighborIndices = [
      currentSpreadIndex - 1,
      currentSpreadIndex,
      currentSpreadIndex + 1,
    ];
    for (const idx of neighborIndices) {
      const sp = spreads[idx];
      if (!sp) continue;
      for (const sideFolio of [sp.left, sp.right]) {
        const topicId = sideFolio.rawEntry?.id;
        if (!topicId) continue;
        const rec = illustrationByTopicId[topicId];
        if (rec?.assetExists && rec.assetPath && !preloadedUrlsRef.current.has(rec.assetPath)) {
          preloadedUrlsRef.current.add(rec.assetPath);
          const img = new window.Image();
          img.decoding = 'async';
          img.src = rec.assetPath;
        }
      }
    }
  }, [currentSpreadIndex, illustrationByTopicId, spreads]);

  // Apply curved 3D paper turn transform & lighting directly to compositor DOM nodes (60 FPS, zero React re-renders)
  const applyFlipVisuals = useCallback(
    (progress: number, direction: 'next' | 'prev') => {
      flipProgressRef.current = progress;
      const p = Math.max(0, Math.min(1, progress));
      const arc = Math.sin(p * Math.PI);

      if (isSinglePage) {
        // Single-folio portrait codex turn (hinged cleanly on left spine without overflowing horizontally)
        const angle = direction === 'next' ? -p * 102 : -(1 - p) * 98;
        const liftZ = arc * 22;
        const tiltX = arc * 1.1;
        const bowY = 1 + arc * 0.01;
        const skewY = -arc * 1.3;

        if (flipLeafRef.current) {
          flipLeafRef.current.style.transform = `translate3d(0, 0, ${liftZ.toFixed(1)}px) rotateY(${angle.toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg) skewY(${skewY.toFixed(2)}deg) scaleY(${bowY.toFixed(4)})`;
        }

        if (flipCastShadowRef.current) {
          const shadowPeak = direction === 'next' ? Math.max(0, 1 - p * 1.1) * arc : p * arc;
          const opacity = (0.34 * shadowPeak).toFixed(3);
          const midOpacity = (0.11 * shadowPeak).toFixed(3);
          flipCastShadowRef.current.style.left = '0%';
          flipCastShadowRef.current.style.background = `linear-gradient(to right, rgba(0,0,0,${opacity}), rgba(0,0,0,${midOpacity}) 46%, transparent 92%)`;
        }

        if (flipFrontShadeRef.current) {
          const edgeShadow = direction === 'next' ? 0.28 * p : 0.24 * (1 - p);
          flipFrontShadeRef.current.style.background = `linear-gradient(to left, rgba(255,255,255,${(
            0.1 * arc
          ).toFixed(3)}) 0%, transparent 40%, rgba(0,0,0,${edgeShadow.toFixed(3)}) 100%)`;
        }

        if (flipHighlightCrestRef.current) {
          const crestPos = direction === 'next' ? 100 - p * 100 : p * 100;
          flipHighlightCrestRef.current.style.opacity = (0.64 * arc).toFixed(3);
          flipHighlightCrestRef.current.style.background = `linear-gradient(90deg, transparent ${Math.max(
            0,
            crestPos - 18
          ).toFixed(1)}%, rgba(255,250,235,0.28) ${crestPos.toFixed(
            1
          )}%, transparent ${Math.min(100, crestPos + 18).toFixed(1)}%)`;
        }
        return;
      }

      const angle = direction === 'next' ? -p * 180 : p * 180;
      const liftZ = arc * 24;
      const tiltX = arc * 1.25;
      const bowY = 1 + arc * 0.011;
      const skewY = (direction === 'next' ? -1 : 1) * arc * 1.5;

      if (flipLeafRef.current) {
        flipLeafRef.current.style.transform = `translate3d(0, 0, ${liftZ.toFixed(1)}px) rotateY(${angle.toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg) skewY(${skewY.toFixed(2)}deg) scaleY(${bowY.toFixed(4)})`;
      }

      if (flipCastShadowRef.current) {
        const isFirstHalf = p < 0.5;
        const opacity = (0.3 * arc).toFixed(3);
        const midOpacity = (0.09 * arc).toFixed(3);
        const sideRightToLeft =
          (direction === 'next' && isFirstHalf) ||
          (direction === 'prev' && !isFirstHalf);
        flipCastShadowRef.current.style.left = isFirstHalf
          ? direction === 'next'
            ? '50%'
            : '0%'
          : direction === 'next'
          ? '0%'
          : '50%';
        flipCastShadowRef.current.style.background = sideRightToLeft
          ? `linear-gradient(to right, rgba(0,0,0,${opacity}), rgba(0,0,0,${midOpacity}) 42%, transparent 90%)`
          : `linear-gradient(to left, rgba(0,0,0,${opacity}), rgba(0,0,0,${midOpacity}) 42%, transparent 90%)`;
      }

      if (flipFrontShadeRef.current) {
        flipFrontShadeRef.current.style.background = `linear-gradient(${
          direction === 'next' ? 'to left' : 'to right'
        }, rgba(255,255,255,${(0.11 * arc).toFixed(
          3
        )}) 0%, transparent 40%, rgba(0,0,0,${(0.24 * p).toFixed(3)}) 100%)`;
      }

      if (flipBackShadeRef.current) {
        flipBackShadeRef.current.style.background = `linear-gradient(${
          direction === 'next' ? 'to right' : 'to left'
        }, rgba(255,255,255,${(0.09 * arc).toFixed(
          3
        )}) 0%, transparent 42%, rgba(0,0,0,${(0.24 * (1 - p)).toFixed(
          3
        )}) 100%)`;
      }

      if (flipHighlightCrestRef.current) {
        const crestPos = direction === 'next' ? 100 - p * 100 : p * 100;
        flipHighlightCrestRef.current.style.opacity = (0.68 * arc).toFixed(3);
        flipHighlightCrestRef.current.style.background = `linear-gradient(90deg, transparent ${Math.max(
          0,
          crestPos - 18
        ).toFixed(1)}%, rgba(255,250,235,0.28) ${crestPos.toFixed(
          1
        )}%, transparent ${Math.min(100, crestPos + 18).toFixed(1)}%)`;
      }
    },
    [isSinglePage]
  );

  useEffect(() => {
    if (!justOpened) return;
    setCoverRevealOpacity(1);
    const t = window.setTimeout(() => setCoverRevealOpacity(0), 620);
    return () => window.clearTimeout(t);
  }, [justOpened]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const animateFlipProgress = useCallback(
    (
      meta: FlipMeta,
      startProgress: number,
      targetProgress: number,
      durationMs: number,
      onComplete: () => void
    ) => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (prefersReducedMotion) {
        onComplete();
        return;
      }

      setFlip(meta);
      flipProgressRef.current = startProgress;

      const PAGE_TURN_INTERVAL_MS = 1000 / 60;
      const startTime = performance.now();
      let nextFrameAt = startTime + PAGE_TURN_INTERVAL_MS;
      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        if (t < 1 && now < nextFrameAt) {
          animFrameRef.current = requestAnimationFrame(step);
          return;
        }
        nextFrameAt =
          now - nextFrameAt > PAGE_TURN_INTERVAL_MS * 3
            ? now + PAGE_TURN_INTERVAL_MS
            : nextFrameAt + PAGE_TURN_INTERVAL_MS;

        const eased =
          t < 0.5
            ? 4 * t * t * t
            : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const current = startProgress + (targetProgress - startProgress) * eased;

        applyFlipVisuals(current, meta.direction);

        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          setFlip(null);
          onComplete();
        }
      };

      animFrameRef.current = requestAnimationFrame(() => {
        applyFlipVisuals(startProgress, meta.direction);
        animFrameRef.current = requestAnimationFrame(step);
      });
    },
    [applyFlipVisuals, prefersReducedMotion]
  );

  const turnToPosition = useCallback(
    (targetIdx: number, targetSide: 'left' | 'right', afterFlip?: () => void) => {
      if (flip) return;
      if (targetIdx < 0 || targetIdx >= spreads.length) return;
      const currentKey = currentSpreadIndex * 2 + (isSinglePage && activeFolioSide === 'right' ? 1 : 0);
      const targetKey = targetIdx * 2 + (isSinglePage && targetSide === 'right' ? 1 : 0);
      if (targetKey === currentKey) return;

      const direction: 'next' | 'prev' = targetKey > currentKey ? 'next' : 'prev';

      if (prefersReducedMotion) {
        onChangeSpread(targetIdx, targetSide);
        afterFlip?.();
        return;
      }

      animateFlipProgress(
        {
          direction,
          fromIndex: currentSpreadIndex,
          fromSide: activeFolioSide,
          toIndex: targetIdx,
          toSide: targetSide,
        },
        0,
        1,
        isSinglePage ? 500 : 580,
        () => {
          justFlippedTargetRef.current = `${targetIdx}:${isSinglePage ? targetSide : 'left'}`;
          onChangeSpread(targetIdx, targetSide);
          afterFlip?.();
        }
      );
    },
    [
      activeFolioSide,
      animateFlipProgress,
      currentSpreadIndex,
      flip,
      isSinglePage,
      onChangeSpread,
      prefersReducedMotion,
      spreads.length,
    ]
  );

  const handleTopicStep = useCallback(
    (topicId: string) => {
      const loc = findTopicLocation(spreads, topicId);
      if (!loc) return;
      const targetSide = isSinglePage ? loc.side : 'left';
      if (
        loc.spreadIndex !== currentSpreadIndex ||
        (isSinglePage && targetSide !== activeFolioSide)
      ) {
        turnToPosition(loc.spreadIndex, targetSide, () => {
          onNavigateToTopic(topicId);
        });
        return;
      }
      onNavigateToTopic(topicId);
    },
    [
      activeFolioSide,
      currentSpreadIndex,
      isSinglePage,
      onNavigateToTopic,
      spreads,
      turnToPosition,
    ]
  );

  const getNextTarget = useCallback((): {
    index: number;
    side: 'left' | 'right';
  } | null => {
    if (isSinglePage) {
      if (activeFolioSide === 'left') {
        return { index: currentSpreadIndex, side: 'right' };
      }
      if (currentSpreadIndex < spreads.length - 1) {
        return { index: currentSpreadIndex + 1, side: 'left' };
      }
      return null;
    }
    if (currentSpreadIndex < spreads.length - 1) {
      return { index: currentSpreadIndex + 1, side: 'left' };
    }
    return null;
  }, [activeFolioSide, currentSpreadIndex, isSinglePage, spreads.length]);

  const getPrevTarget = useCallback((): {
    index: number;
    side: 'left' | 'right';
  } | null => {
    if (isSinglePage) {
      if (activeFolioSide === 'right') {
        return { index: currentSpreadIndex, side: 'left' };
      }
      if (currentSpreadIndex > 0) {
        return { index: currentSpreadIndex - 1, side: 'right' };
      }
      return null;
    }
    if (currentSpreadIndex > 0) {
      return { index: currentSpreadIndex - 1, side: 'left' };
    }
    return null;
  }, [activeFolioSide, currentSpreadIndex, isSinglePage]);

  const handleNextPageOrSpread = useCallback(() => {
    const nextTarget = getNextTarget();
    if (nextTarget) {
      turnToPosition(nextTarget.index, nextTarget.side);
    }
  }, [getNextTarget, turnToPosition]);

  const handlePrevPageOrSpread = useCallback(() => {
    const prevTarget = getPrevTarget();
    if (prevTarget) {
      turnToPosition(prevTarget.index, prevTarget.side);
    }
  }, [getPrevTarget, turnToPosition]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        handleNextPageOrSpread();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handlePrevPageOrSpread();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNextPageOrSpread, handlePrevPageOrSpread]);

  const handleCornerPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    direction: 'next' | 'prev'
  ) => {
    if (flip) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (
      typeof window !== 'undefined' &&
      window.getSelection &&
      (window.getSelection()?.toString().length ?? 0) > 0
    ) {
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, button, summary, input, details')) {
      return;
    }

    const dest = direction === 'next' ? getNextTarget() : getPrevTarget();
    if (!dest) return;

    const rect = bookContainerRef.current?.getBoundingClientRect();
    const pageWidth = rect
      ? isSinglePage
        ? rect.width
        : rect.width / 2
      : 580;

    dragRef.current = {
      active: true,
      startX: e.clientX,
      direction,
      width: pageWidth,
      fromIndex: currentSpreadIndex,
      fromSide: activeFolioSide,
      toIndex: dest.index,
      toSide: dest.side,
    };

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setFlip({
      direction,
      fromIndex: currentSpreadIndex,
      fromSide: activeFolioSide,
      toIndex: dest.index,
      toSide: dest.side,
    });
    flipProgressRef.current = 0.02;
    requestAnimationFrame(() => applyFlipVisuals(0.02, direction));
  };

  const handleCornerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current?.active) return;
    const now = performance.now();
    if (now - lastDragRenderAtRef.current < 1000 / 60) return;
    lastDragRenderAtRef.current = now;
    const { startX, direction, width } = dragRef.current;
    const delta = direction === 'next' ? startX - e.clientX : e.clientX - startX;
    const rawProgress = Math.max(0.01, Math.min(0.99, delta / (width * 0.85)));
    applyFlipVisuals(rawProgress, direction);
  };

  const handleCornerPointerUp = () => {
    if (!dragRef.current?.active) return;
    const { direction, fromIndex, fromSide, toIndex, toSide } = dragRef.current;
    const currentProgress = flipProgressRef.current;
    dragRef.current = null;
    const meta: FlipMeta = { direction, fromIndex, fromSide, toIndex, toSide };

    if (currentProgress > 0.25) {
      animateFlipProgress(meta, currentProgress, 1, 300, () => {
        justFlippedTargetRef.current = `${toIndex}:${isSinglePage ? toSide : 'left'}`;
        onChangeSpread(toIndex, toSide);
      });
    } else if (currentProgress < 0.05) {
      animateFlipProgress(meta, currentProgress, 1, 480, () => {
        justFlippedTargetRef.current = `${toIndex}:${isSinglePage ? toSide : 'left'}`;
        onChangeSpread(toIndex, toSide);
      });
    } else {
      animateFlipProgress(meta, currentProgress, 0, 240, () => {
        setFlip(null);
      });
    }
  };

  const handleSpreadTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (flip || dragRef.current?.active) return;
    touchSwipeRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleSpreadTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchSwipeRef.current || flip || dragRef.current?.active) {
      touchSwipeRef.current = null;
      return;
    }
    const dx = e.changedTouches[0].clientX - touchSwipeRef.current.x;
    const dy = e.changedTouches[0].clientY - touchSwipeRef.current.y;
    touchSwipeRef.current = null;
    const threshold = isSinglePage ? 48 : 62;
    const slope = isSinglePage ? 1.35 : 1.4;
    if (Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy) * slope) {
      if (dx < 0) handleNextPageOrSpread();
      else handlePrevPageOrSpread();
    }
  };

  const activeSpread = spreads[currentSpreadIndex];
  if (!activeSpread) return null;

  // Dual-page static/flipping folios
  const staticLeftFolio =
    flip && flip.direction === 'prev'
      ? spreads[flip.toIndex].left
      : spreads[currentSpreadIndex].left;

  const staticRightFolio =
    flip && flip.direction === 'next'
      ? spreads[flip.toIndex].right
      : spreads[currentSpreadIndex].right;

  const flippingFrontFolio = flip
    ? flip.direction === 'next'
      ? spreads[flip.fromIndex].right
      : spreads[flip.fromIndex].left
    : null;

  const flippingBackFolio = flip
    ? flip.direction === 'next'
      ? spreads[flip.toIndex].left
      : spreads[flip.toIndex].right
    : null;

  // Single-page static/flipping folios
  const staticSingleFolio =
    flip && flip.direction === 'next'
      ? spreads[flip.toIndex][flip.toSide]
      : flip && flip.direction === 'prev'
      ? spreads[flip.fromIndex][flip.fromSide]
      : activeSpread[activeFolioSide];

  const singleFlipLeafFolio = flip
    ? flip.direction === 'next'
      ? spreads[flip.fromIndex][flip.fromSide]
      : spreads[flip.toIndex][flip.toSide]
    : null;

  // Derive active reading folio for accurate breadcrumbs and topic/global progress indicators
  const activeFocusFolio = isSinglePage
    ? activeSpread[activeFolioSide]
    : focusedTopicId && activeSpread.right.rawEntry?.id === focusedTopicId
    ? activeSpread.right
    : focusedTopicId && activeSpread.left.rawEntry?.id === focusedTopicId
    ? activeSpread.left
    : activeSpread.left.rawEntry
    ? activeSpread.left
    : activeSpread.right;

  const activeChapter = activeFocusFolio.chapter ?? activeSpread.left.chapter;
  const activeTopicEntry = activeFocusFolio.rawEntry;
  const activeTopicNum = activeFocusFolio.topicIndexInChapter;
  const activeTotalInChapter = activeFocusFolio.totalTopicsInChapter ?? 50;
  const activeGlobalPos = activeFocusFolio.globalTopicNumber;
  const activeTotalGlobal = activeFocusFolio.totalGlobalTopics ?? 500;

  const totalFoliosCount = spreads.length * 2;
  const currentFolioPos =
    currentSpreadIndex * 2 + (activeFolioSide === 'right' ? 2 : 1);

  const progressRatio = Math.min(
    1,
    Math.max(
      0,
      activeGlobalPos
        ? activeGlobalPos / Math.max(1, activeTotalGlobal)
        : isSinglePage
        ? currentFolioPos / Math.max(1, totalFoliosCount)
        : (currentSpreadIndex + 1) / spreads.length
    )
  );

  const chapterProgressLabel = activeChapter
    ? activeTopicNum
      ? `Chapter ${activeChapter.paddedNumber}: Topic ${String(activeTopicNum).padStart(2, '0')} of ${activeTotalInChapter}`
      : `Chapter ${activeChapter.paddedNumber}: ${activeChapter.title}`
    : activeSpread.sectionLabel;

  const globalProgressLabel = activeGlobalPos
    ? isSinglePage
      ? `Topic ${String(activeGlobalPos).padStart(3, '0')} / ${activeTotalGlobal}`
      : `Complete encyclopedia: ${String(activeGlobalPos).padStart(3, '0')} of ${activeTotalGlobal} topics`
    : isSinglePage
    ? `Page ${currentFolioPos} of ${totalFoliosCount}`
    : `Spread ${currentSpreadIndex + 1} of ${spreads.length}`;

  const canGoPrev = Boolean(getPrevTarget());
  const canGoNext = Boolean(getNextTarget());

  const handleSingleSideSwitch = useCallback(
    (side: 'left' | 'right') => {
      turnToPosition(currentSpreadIndex, side);
    },
    [currentSpreadIndex, turnToPosition]
  );

  return (
    <div className="w-full flex flex-col items-center">
      {/* CLICKABLE BREADCRUMB & POSITION BAR */}
      <nav
        aria-label="Reading location breadcrumb"
        className="w-full max-w-[1360px] px-2.5 sm:px-5 pb-1.5 sm:pb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10.5px] sm:text-[11px] text-[var(--page-muted)]"
      >
        <ol className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
          <li>
            <button
              type="button"
              onClick={() => onNavigateToSpreadId('table-of-contents')}
              className="font-medium text-[var(--page-ink)] hover:text-[var(--accent-gold)] transition-colors duration-150 cursor-pointer"
            >
              Science of Creation
            </button>
          </li>

          {activeChapter ? (
            <>
              <li aria-hidden="true">&rsaquo;</li>
              <li className="min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    onNavigateToSpreadId(`${activeChapter.id}-opening`)
                  }
                  className="hover:text-[var(--accent-gold)] transition-colors duration-150 truncate max-w-[165px] sm:max-w-xs block cursor-pointer tabular-nums"
                >
                  Chapter {activeChapter.paddedNumber}: {activeChapter.title}
                </button>
              </li>
            </>
          ) : (
            <>
              <li aria-hidden="true">&rsaquo;</li>
              <li className="text-[var(--accent-gold)] font-medium truncate max-w-[180px] sm:max-w-none">
                {activeSpread.title}
              </li>
            </>
          )}

          {activeTopicEntry && activeTopicNum && (
            <>
              <li aria-hidden="true">&rsaquo;</li>
              <li className="text-[var(--accent-gold)] font-medium truncate max-w-[175px] sm:max-w-sm tabular-nums">
                Topic {String(activeTopicNum).padStart(2, '0')} (
                {activeTopicEntry.id}): {activeTopicEntry.title}
              </li>
            </>
          )}
        </ol>

        <div className="flex items-center gap-2 text-[10.5px] sm:text-[11px] tabular-nums shrink-0">
          {activeGlobalPos && (
            <span>
              {String(activeGlobalPos).padStart(3, '0')} / {activeTotalGlobal}
            </span>
          )}
          <span aria-hidden="true">&middot;</span>
          <span>{exploredTopicIds.size} Explored</span>
        </div>
      </nav>

      {/* PHYSICAL BOOK READING STAGE */}
      <div className="flex flex-col items-center w-full max-w-[1360px] px-2 sm:px-4">
        {isSinglePage ? (
          /* MOBILE PORTRAIT: CLEAN SINGLE-FOLIO READING EXPERIENCE (NO CENTER SPINE OR SECOND HALF-PAGE) */
          <div
            ref={bookContainerRef}
            data-book-single
            onTouchStart={handleSpreadTouchStart}
            onTouchEnd={handleSpreadTouchEnd}
            className="relative mx-auto book-stage book-single-frame select-none"
          >
            <div
              className="absolute inset-0 rounded-r-[6px] rounded-l-[3px] p-1.5 leather-grain border border-[#C8A253]/42 shadow-[0_22px_54px_-12px_rgba(0,0,0,0.65)] dark:shadow-[0_30px_70px_-10px_rgba(0,0,0,0.88)]"
              style={{
                background:
                  'linear-gradient(135deg, #0E3428 0%, #061A14 55%, #03100C 100%)',
              }}
            >
              {/* Silk Ribbon Bookmark (Top-Right Edge in Single-Folio Portrait Mode) */}
              <button
                type="button"
                onClick={onToggleBookmark}
                title={
                  isBookmarked ? 'Remove ribbon bookmark' : 'Place ribbon bookmark'
                }
                aria-label={
                  isBookmarked ? 'Remove ribbon bookmark' : 'Place ribbon bookmark'
                }
                className={`group absolute right-6 z-40 w-5 transition-all duration-300 ease-[var(--ease-fluent)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#DFC99B] ${
                  isBookmarked
                    ? '-top-2 h-12'
                    : '-top-1 h-8 hover:h-10'
                }`}
              >
                <div
                  className={`w-full h-full shadow-md transition-colors duration-200 ${
                    isBookmarked
                      ? 'bg-gradient-to-b from-[#9E2A2B] to-[#6E1718]'
                      : 'bg-gradient-to-b from-[#C8A253]/88 to-[#8C6D2E]/92 opacity-85 group-hover:opacity-100'
                  }`}
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)',
                  }}
                />
              </button>

              {/* Single-Page Stacked Paper Block & Gilt Right Edge */}
              <div
                className={`relative w-full h-full rounded-r-[3px] rounded-l-[2px] ${
                  flip
                    ? 'book-3d-preserve'
                    : jumpGlide
                    ? jumpGlide.direction === 'next'
                      ? jumpGlide.key === 0
                        ? 'animate-spread-next-0'
                        : 'animate-spread-next-1'
                      : jumpGlide.key === 0
                      ? 'animate-spread-prev-0'
                      : 'animate-spread-prev-1'
                    : ''
                }`}
                style={{
                  boxShadow:
                    '2px 0 0 0 rgba(226, 214, 190, 0.48), 4px 0 0 0 rgba(201, 184, 150, 0.34), 0 6px 20px rgba(0, 0, 0, 0.36)',
                }}
              >
                {/* Active Single Folio */}
                <div className="relative w-full h-full overflow-hidden rounded-r-[3px] rounded-l-[2px]">
                  <FolioRenderer
                    folio={staticSingleFolio}
                    datasetsByChapter={datasetsByChapter}
                    illustrationByTopicId={illustrationByTopicId}
                    focusedTopicId={focusedTopicId}
                    exploredTopicIds={exploredTopicIds}
                    onToggleExploredTopic={onToggleExploredTopic}
                    onNavigateToSpread={onNavigateToSpreadId}
                    onNavigateToTopic={handleTopicStep}
                    singlePageMode
                    onSwitchSide={handleSingleSideSwitch}
                  />

                  {/* Subtle Spine Binding Gutter Along Left Edge */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-4"
                    style={{
                      background:
                        'linear-gradient(to right, rgba(0,0,0,0.12) 0px, rgba(0,0,0,0.03) 7px, transparent 16px)',
                    }}
                  />

                  {/* Subtle Gilt Fore-Edge Highlight Along Right Edge */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-[3px] bg-gradient-to-l from-[#C8A253]/28 to-transparent"
                  />

                  {/* Previous Page Touch/Drag Hit Zone on Left Spine Edge */}
                  {canGoPrev && !flip && (
                    <div
                      role="button"
                      tabIndex={-1}
                      aria-label="Drag or tap left edge for previous page"
                      onPointerDown={(e) => handleCornerPointerDown(e, 'prev')}
                      onPointerMove={handleCornerPointerMove}
                      onPointerUp={handleCornerPointerUp}
                      onPointerCancel={handleCornerPointerUp}
                      className="absolute inset-y-0 left-0 w-5 z-20 cursor-w-resize"
                    />
                  )}

                  {/* Next Page Touch/Drag Hit Zone + Corner Hint on Right Edge */}
                  {canGoNext && !flip && (
                    <div
                      role="button"
                      tabIndex={-1}
                      aria-label="Drag or tap right edge for next page"
                      onMouseEnter={() => setHoverCorner('right')}
                      onMouseLeave={() => setHoverCorner(null)}
                      onPointerDown={(e) => handleCornerPointerDown(e, 'next')}
                      onPointerMove={handleCornerPointerMove}
                      onPointerUp={handleCornerPointerUp}
                      onPointerCancel={handleCornerPointerUp}
                      className="absolute inset-y-0 right-0 w-6 z-20 cursor-e-resize"
                    >
                      <div
                        className={`absolute bottom-0 right-0 w-7 h-7 transition-all duration-200 ease-[var(--ease-fluent)] pointer-events-none origin-bottom-right ${
                          hoverCorner === 'right'
                            ? 'opacity-100 scale-100'
                            : 'opacity-45 scale-90'
                        }`}
                        style={{
                          background:
                            'linear-gradient(-45deg, transparent 50%, rgba(200,162,83,0.34) 51%, rgba(255,250,235,0.28) 100%)',
                          boxShadow: '-2px -2px 8px rgba(0,0,0,0.22)',
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* 60 FPS Single-Folio 3D Flipping Leaf Overlay */}
                {flip && singleFlipLeafFolio && (
                  <>
                    <div
                      ref={flipCastShadowRef}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-20"
                    />

                    <div
                      ref={flipLeafRef}
                      className="absolute inset-0 z-30 book-3d-preserve pointer-events-none will-change-transform"
                      style={{ transformOrigin: 'left center' }}
                    >
                      <div className="absolute inset-0 backface-hidden overflow-hidden rounded-r-[3px] rounded-l-[2px] shadow-[0_12px_32px_rgba(0,0,0,0.36)]">
                        <FolioRenderer
                          folio={singleFlipLeafFolio}
                          datasetsByChapter={datasetsByChapter}
                          illustrationByTopicId={illustrationByTopicId}
                          focusedTopicId={focusedTopicId}
                          exploredTopicIds={exploredTopicIds}
                          onToggleExploredTopic={onToggleExploredTopic}
                          onNavigateToSpread={onNavigateToSpreadId}
                          onNavigateToTopic={handleTopicStep}
                          singlePageMode
                          onSwitchSide={handleSingleSideSwitch}
                        />
                        <div
                          ref={flipFrontShadeRef}
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none"
                        />
                        <div
                          ref={flipHighlightCrestRef}
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none"
                        />
                      </div>
                    </div>
                  </>
                )}

                {coverRevealOpacity > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-40 bg-[#04120D] transition-opacity duration-600 ease-[var(--ease-fluent)]"
                    style={{ opacity: coverRevealOpacity * 0.6 }}
                  />
                )}
              </div>
            </div>
          </div>
        ) : (
          /* DESKTOP & LANDSCAPE PHONE/TABLET: TWO-PAGE COLLECTOR'S SPREAD */
          <div
            ref={bookContainerRef}
            data-book-spread
            onTouchStart={handleSpreadTouchStart}
            onTouchEnd={handleSpreadTouchEnd}
            className="relative mx-auto book-stage book-spread-frame select-none"
          >
            {/* Outer Hardcover Leather Binding Board */}
            <div
              className="absolute inset-0 rounded-[5px] sm:rounded-[6px] p-1 sm:p-2 lg:p-2.5 xl:p-3 leather-grain border border-[#C8A253]/42 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.65)] dark:shadow-[0_34px_80px_-12px_rgba(0,0,0,0.88)]"
              style={{
                background:
                  'linear-gradient(135deg, #0E3428 0%, #061A14 50%, #03100C 100%)',
              }}
            >
              {/* Woven Top & Bottom Binding Headbands at Center Spine */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[4px] sm:top-[6px] left-1/2 -translate-x-1/2 w-7 sm:w-10 h-[3px] sm:h-[4px] z-30 rounded-t-[2px] opacity-90"
                style={{
                  background:
                    'repeating-linear-gradient(90deg, #C8A253 0px, #C8A253 3px, #123D2F 3px, #123D2F 6px)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[4px] sm:bottom-[6px] left-1/2 -translate-x-1/2 w-7 sm:w-10 h-[3px] sm:h-[4px] z-30 rounded-b-[2px] opacity-90"
                style={{
                  background:
                    'repeating-linear-gradient(90deg, #C8A253 0px, #C8A253 3px, #123D2F 3px, #123D2F 6px)',
                }}
              />

              {/* Silk Ribbon Bookmark */}
              <button
                type="button"
                onClick={onToggleBookmark}
                title={
                  isBookmarked ? 'Remove ribbon bookmark' : 'Place ribbon bookmark'
                }
                aria-label={
                  isBookmarked ? 'Remove ribbon bookmark' : 'Place ribbon bookmark'
                }
                className={`group absolute left-1/2 -translate-x-1/2 z-40 w-4 sm:w-6 transition-all duration-300 ease-[var(--ease-fluent)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#DFC99B] ${
                  isBookmarked
                    ? '-top-1.5 sm:-top-2 h-10 sm:h-14'
                    : '-top-1 h-7 sm:h-9 hover:h-9 sm:hover:h-11'
                }`}
              >
                <div
                  className={`w-full h-full shadow-md transition-colors duration-200 ${
                    isBookmarked
                      ? 'bg-gradient-to-b from-[#9E2A2B] to-[#6E1718]'
                      : 'bg-gradient-to-b from-[#C8A253]/88 to-[#8C6D2E]/92 opacity-85 group-hover:opacity-100'
                  }`}
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)',
                  }}
                />
              </button>

              {/* Stacked Paper Edge Depth & Gilt Edges (book-3d-preserve ONLY during active 3D flip for crisp resting text!) */}
              <div
                className={`relative w-full h-full rounded-[2px] sm:rounded-[3px] flex ${
                  flip
                    ? 'book-3d-preserve'
                    : jumpGlide
                    ? jumpGlide.direction === 'next'
                      ? jumpGlide.key === 0
                        ? 'animate-spread-next-0'
                        : 'animate-spread-next-1'
                      : jumpGlide.key === 0
                      ? 'animate-spread-prev-0'
                      : 'animate-spread-prev-1'
                    : ''
                }`}
                style={{
                  boxShadow:
                    '-2px 0 0 0 rgba(226, 214, 190, 0.45), -4px 0 0 0 rgba(201, 184, 150, 0.3), 2px 0 0 0 rgba(226, 214, 190, 0.45), 4px 0 0 0 rgba(201, 184, 150, 0.3), 0 6px 20px rgba(0, 0, 0, 0.36)',
                }}
              >
                {/* LEFT PAGE (VERSO) */}
                <div className="relative w-1/2 h-full overflow-hidden rounded-l-[2px] sm:rounded-l-[3px] border-r border-[var(--hairline)]">
                  <FolioRenderer
                    folio={staticLeftFolio}
                    datasetsByChapter={datasetsByChapter}
                    illustrationByTopicId={illustrationByTopicId}
                    focusedTopicId={focusedTopicId}
                    exploredTopicIds={exploredTopicIds}
                    onToggleExploredTopic={onToggleExploredTopic}
                    onNavigateToSpread={onNavigateToSpreadId}
                    onNavigateToTopic={handleTopicStep}
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-[2px] sm:w-[3px] bg-gradient-to-r from-[#C8A253]/25 to-transparent"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-5 sm:w-14"
                    style={{
                      background:
                        'linear-gradient(to left, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.06) 10px, rgba(255,248,230,0.04) 22px, transparent 52px)',
                    }}
                  />

                  {canGoPrev && !flip && (
                    <div
                      role="button"
                      tabIndex={-1}
                      aria-label="Drag or click to turn to previous page"
                      onMouseEnter={() => setHoverCorner('left')}
                      onMouseLeave={() => setHoverCorner(null)}
                      onPointerDown={(e) => handleCornerPointerDown(e, 'prev')}
                      onPointerMove={handleCornerPointerMove}
                      onPointerUp={handleCornerPointerUp}
                      onPointerCancel={handleCornerPointerUp}
                      className="absolute inset-y-0 left-0 w-6 sm:w-12 z-20 cursor-w-resize"
                    >
                      <div
                        className={`absolute bottom-0 left-0 w-6 h-6 sm:w-10 sm:h-10 transition-all duration-200 ease-[var(--ease-fluent)] pointer-events-none origin-bottom-left ${
                          hoverCorner === 'left'
                            ? 'opacity-100 scale-100'
                            : 'opacity-0 scale-75'
                        }`}
                        style={{
                          background:
                            'linear-gradient(45deg, transparent 50%, rgba(200,162,83,0.3) 51%, rgba(255,250,235,0.24) 100%)',
                          boxShadow: '2px -2px 8px rgba(0,0,0,0.22)',
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* RIGHT PAGE (RECTO) */}
                <div className="relative w-1/2 h-full overflow-hidden rounded-r-[2px] sm:rounded-r-[3px]">
                  <FolioRenderer
                    folio={staticRightFolio}
                    datasetsByChapter={datasetsByChapter}
                    illustrationByTopicId={illustrationByTopicId}
                    focusedTopicId={focusedTopicId}
                    exploredTopicIds={exploredTopicIds}
                    onToggleExploredTopic={onToggleExploredTopic}
                    onNavigateToSpread={onNavigateToSpreadId}
                    onNavigateToTopic={handleTopicStep}
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-[2px] sm:w-[3px] bg-gradient-to-l from-[#C8A253]/25 to-transparent"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-5 sm:w-14"
                    style={{
                      background:
                        'linear-gradient(to right, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.06) 10px, rgba(255,248,230,0.04) 22px, transparent 52px)',
                    }}
                  />

                  {canGoNext && !flip && (
                    <div
                      role="button"
                      tabIndex={-1}
                      aria-label="Drag or click to turn to next page"
                      onMouseEnter={() => setHoverCorner('right')}
                      onMouseLeave={() => setHoverCorner(null)}
                      onPointerDown={(e) => handleCornerPointerDown(e, 'next')}
                      onPointerMove={handleCornerPointerMove}
                      onPointerUp={handleCornerPointerUp}
                      onPointerCancel={handleCornerPointerUp}
                      className="absolute inset-y-0 right-0 w-6 sm:w-12 z-20 cursor-e-resize"
                    >
                      <div
                        className={`absolute bottom-0 right-0 w-6 h-6 sm:w-10 sm:h-10 transition-all duration-200 ease-[var(--ease-fluent)] pointer-events-none origin-bottom-right ${
                          hoverCorner === 'right'
                            ? 'opacity-100 scale-100'
                            : 'opacity-40 scale-90'
                        }`}
                        style={{
                          background:
                            'linear-gradient(-45deg, transparent 50%, rgba(200,162,83,0.3) 51%, rgba(255,250,235,0.24) 100%)',
                          boxShadow: '-2px -2px 8px rgba(0,0,0,0.22)',
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Subtle stitched center spine crease line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] sm:w-[3px] z-20 bg-gradient-to-r from-black/25 via-black/50 to-black/25 opacity-65 dark:opacity-90"
                />

                {/* 60 FPS REF-DRIVEN 3D FLIPPING LEAF OVERLAY */}
                {flip && flippingFrontFolio && flippingBackFolio && (
                  <>
                    <div
                      ref={flipCastShadowRef}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 z-20 w-1/2"
                    />

                    <div
                      ref={flipLeafRef}
                      className={`absolute top-0 bottom-0 w-1/2 z-30 book-3d-preserve pointer-events-none will-change-transform ${
                        flip.direction === 'next' ? 'left-1/2' : 'left-0'
                      }`}
                      style={{
                        transformOrigin:
                          flip.direction === 'next'
                            ? 'left center'
                            : 'right center',
                      }}
                    >
                      {/* Front Face */}
                      <div className="absolute inset-0 backface-hidden overflow-hidden rounded-[2px] shadow-[0_12px_32px_rgba(0,0,0,0.36)]">
                        <FolioRenderer
                          folio={flippingFrontFolio}
                          datasetsByChapter={datasetsByChapter}
                          illustrationByTopicId={illustrationByTopicId}
                          focusedTopicId={focusedTopicId}
                          exploredTopicIds={exploredTopicIds}
                          onToggleExploredTopic={onToggleExploredTopic}
                          onNavigateToSpread={onNavigateToSpreadId}
                          onNavigateToTopic={handleTopicStep}
                        />
                        <div
                          ref={flipFrontShadeRef}
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none"
                        />
                        <div
                          ref={flipHighlightCrestRef}
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none"
                        />
                      </div>

                      {/* Back Face */}
                      <div
                        className="absolute inset-0 backface-hidden overflow-hidden rounded-[2px] shadow-[0_12px_32px_rgba(0,0,0,0.36)]"
                        style={{ transform: 'rotateY(180deg)' }}
                      >
                        <FolioRenderer
                          folio={flippingBackFolio}
                          datasetsByChapter={datasetsByChapter}
                          illustrationByTopicId={illustrationByTopicId}
                          focusedTopicId={focusedTopicId}
                          exploredTopicIds={exploredTopicIds}
                          onToggleExploredTopic={onToggleExploredTopic}
                          onNavigateToSpread={onNavigateToSpreadId}
                          onNavigateToTopic={handleTopicStep}
                        />
                        <div
                          ref={flipBackShadeRef}
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none"
                        />
                      </div>
                    </div>
                  </>
                )}

                {coverRevealOpacity > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-40 bg-[#04120D] transition-opacity duration-600 ease-[var(--ease-fluent)]"
                    style={{ opacity: coverRevealOpacity * 0.6 }}
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Unified Reading Control Bar & GPU ScaleX Progress Indicator */}
        <div
          className={`w-full mt-2.5 sm:mt-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-2 sm:gap-6 px-1 sm:px-2 ${
            isSinglePage ? 'max-w-[480px]' : ''
          }`}
        >
          <button
            type="button"
            onClick={handlePrevPageOrSpread}
            disabled={!canGoPrev || Boolean(flip)}
            className={`group order-1 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-[4px] font-medium uppercase border border-[var(--gold-hairline)] bg-[var(--page-bg)] text-[var(--page-ink)] disabled:opacity-35 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] active:scale-[0.985] transition-all duration-150 ease-[var(--ease-fluent)] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shadow-[var(--shadow-elev-1)] ${
              isSinglePage
                ? 'min-h-[44px] text-[11px] tracking-[0.09em]'
                : 'min-h-[38px] sm:min-h-[40px] text-[10.5px] sm:text-xs tracking-[0.08em] sm:tracking-[0.14em]'
            }`}
          >
            <Spatial3DIcon>
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Spatial3DIcon>
            <span>{isSinglePage ? 'Previous Page' : 'Previous Spread'}</span>
          </button>

          <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 sm:max-w-xl flex flex-col items-center gap-1 sm:gap-1.5">
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10.5px] sm:text-xs text-[var(--page-muted)] tabular-nums text-center">
              <span className="font-medium text-[var(--page-ink)]">
                {chapterProgressLabel}
              </span>
              <span aria-hidden="true">&middot;</span>
              <span>{globalProgressLabel}</span>
              <span aria-hidden="true">&middot;</span>
              <span>
                {isSinglePage
                  ? `Folio ${currentFolioPos} / ${totalFoliosCount}`
                  : `Spread ${currentSpreadIndex + 1} / ${spreads.length}`}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Overall reading position"
              aria-valuenow={Math.round(progressRatio * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-[3px] rounded-full bg-[var(--hairline)] overflow-hidden"
            >
              <div
                className="h-full w-full origin-left bg-[var(--accent-gold)] transition-transform duration-300 ease-[var(--ease-fluent)]"
                style={{ transform: `scaleX(${progressRatio})` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleNextPageOrSpread}
            disabled={!canGoNext || Boolean(flip)}
            className={`group order-2 sm:order-3 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-[4px] font-medium uppercase border border-[var(--gold-hairline)] bg-[var(--page-bg)] text-[var(--page-ink)] disabled:opacity-35 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] active:scale-[0.985] transition-all duration-150 ease-[var(--ease-fluent)] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shadow-[var(--shadow-elev-1)] ${
              isSinglePage
                ? 'min-h-[44px] text-[11px] tracking-[0.09em]'
                : 'min-h-[38px] sm:min-h-[40px] text-[10.5px] sm:text-xs tracking-[0.08em] sm:tracking-[0.14em]'
            }`}
          >
            <span>{isSinglePage ? 'Next Page' : 'Next Spread'}</span>
            <Spatial3DIcon>
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Spatial3DIcon>
          </button>
        </div>
      </div>
    </div>
  );
});

BookEngine.displayName = 'BookEngine';
