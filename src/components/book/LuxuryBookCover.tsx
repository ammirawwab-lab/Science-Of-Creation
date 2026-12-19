import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, BookOpen, RotateCcw } from 'lucide-react';
import { CHAPTERS } from '../../data/chapters';
import { AppearanceMode, ChapterMetadata } from '../../types/encyclopedia';
import {
  ChapterMotifIcon,
  CornerFiligree,
  EditorialDivider,
  GeometricRosette,
} from '../ornaments/IslamicOrnaments';
import { Spatial3DIcon, Spatial3DRosetteCrest } from '../ornaments/Spatial3DIcon';
import { Book3DCanvas, BookViewPreset } from './book3d/Book3DCanvas';

interface LuxuryBookCoverProps {
  onOpenBook: () => void;
  onOpenChapter?: (chapterId: string) => void;
  onOpenResearch?: () => void;
  isOpening: boolean;
  isClosing?: boolean;
  appearance?: AppearanceMode;
}

const SCROLL_ACTS = [
  { id: 'act-frontispiece', index: '01', label: 'Frontispiece' },
  { id: 'act-cosmos', index: '02', label: 'Cosmos & Earth' },
  { id: 'act-living', index: '03', label: 'Living World' },
  { id: 'act-human', index: '04', label: 'Mind & Ethics' },
  { id: 'act-atlas', index: '05', label: 'Ten Chapters' },
  { id: 'act-open', index: '06', label: 'Open Volume' },
] as const;

interface ChapterHighlightRowProps {
  chapter: ChapterMetadata;
  onSelect: (chapterId: string) => void;
}

const ChapterHighlightRow: React.FC<ChapterHighlightRowProps> = ({
  chapter,
  onSelect,
}) => (
  <button
    type="button"
    onClick={() => onSelect(chapter.id)}
    className="group w-full text-left py-3 border-t border-[var(--hairline)] first:border-t-0 flex items-start justify-between gap-3 cursor-pointer hover:text-[var(--accent-gold)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
  >
    <div className="min-w-0 flex items-start gap-3">
      <ChapterMotifIcon
        motif={chapter.theme.motifType}
        className="w-5 h-5 mt-0.5 text-[var(--accent-gold)] shrink-0"
      />
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--page-muted)] tabular-nums">
          Chapter {chapter.paddedNumber} &middot; {chapter.expectedTopicCount} Topics
        </p>
        <p className="font-editorial text-lg sm:text-xl font-semibold text-[var(--page-ink)] group-hover:text-[var(--accent-gold)] transition-colors duration-150 leading-snug">
          {chapter.title}
        </p>
        <p className="text-xs sm:text-[13px] text-[var(--page-muted)] leading-relaxed mt-0.5">
          {chapter.descriptionPlaceholder}
        </p>
      </div>
    </div>
    <ArrowUpRight className="w-4 h-4 mt-1 text-[var(--accent-gold)] opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-150 shrink-0" />
  </button>
);

export const LuxuryBookCover: React.FC<LuxuryBookCoverProps> = React.memo(
  ({
    onOpenBook,
    onOpenChapter,
    onOpenResearch,
    isOpening,
    isClosing = false,
    appearance = 'dark',
  }) => {
    const [viewPreset, setViewPreset] = useState<BookViewPreset>('hero');
    const [resetTrigger, setResetTrigger] = useState(0);
    const [hasCustomOrbit, setHasCustomOrbit] = useState(false);
    const [webglUnavailable, setWebglUnavailable] = useState(false);
    const [activeActId, setActiveActId] = useState<string>('act-frontispiece');

    const rootRef = useRef<HTMLDivElement>(null);
    const scrollProgressRef = useRef<number>(0);
    const progressBarRef = useRef<HTMLDivElement>(null);

    const handleResetView = useCallback(() => {
      setViewPreset('hero');
      setResetTrigger((n) => n + 1);
    }, []);

    const handleWebGLUnavailable = useCallback(() => {
      setWebglUnavailable(true);
    }, []);

    const handleSelectChapter = useCallback(
      (chapterId: string) => {
        if (onOpenChapter) {
          onOpenChapter(chapterId);
        } else {
          onOpenBook();
        }
      },
      [onOpenBook, onOpenChapter]
    );

    const scrollToAct = useCallback((id: string) => {
      const el = document.getElementById(id);
      if (!el) return;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }, []);

    // Track page scroll progress directly into ref & top hairline (zero React re-renders per scroll frame)
    useEffect(() => {
      if (typeof window === 'undefined') return;
      let rafId = 0;

      const updateScrollProgress = () => {
        rafId = 0;
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        scrollProgressRef.current = progress;
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
        }
      };

      const onScroll = () => {
        if (!rafId) {
          rafId = window.requestAnimationFrame(updateScrollProgress);
        }
      };

      updateScrollProgress();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      return () => {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        if (rafId) window.cancelAnimationFrame(rafId);
      };
    }, []);

    // Observe scroll reveal elements & active Act rail indicator
    useEffect(() => {
      const root = rootRef.current;
      if (!root || typeof IntersectionObserver === 'undefined') return;

      const revealEls = root.querySelectorAll<HTMLElement>('.scroll-reveal');
      const revealObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              (entry.target as HTMLElement).dataset.visible = 'true';
              revealObserver.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.14, rootMargin: '0px 0px -6% 0px' }
      );
      revealEls.forEach((el) => revealObserver.observe(el));

      const actEls = SCROLL_ACTS.map((act) => document.getElementById(act.id)).filter(
        (el): el is HTMLElement => el !== null
      );
      const actObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setActiveActId(entry.target.id);
            }
          }
        },
        { threshold: 0.38 }
      );
      actEls.forEach((el) => actObserver.observe(el));

      return () => {
        revealObserver.disconnect();
        actObserver.disconnect();
      };
    }, []);

    const cosmosChapters = CHAPTERS.slice(0, 2);
    const livingChapters = CHAPTERS.slice(2, 6);
    const humanChapters = CHAPTERS.slice(6, 10);

    return (
      <div ref={rootRef} className="relative w-full">
        {/* TOP HAIRLINE GOLD SCROLL PROGRESS BAR (Direct DOM transform, zero re-renders) */}
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[2px] z-40 pointer-events-none bg-transparent"
        >
          <div
            ref={progressBarRef}
            className="scroll-progress-hairline h-full w-full bg-[var(--accent-gold)]"
          />
        </div>

        {/* PERSISTENT FIXED THREE.JS 3D HARDCOVER & ARMILLARY STAGE */}
        <div
          className={`fixed inset-0 z-0 transition-opacity duration-700 ease-[var(--ease-fluent)] ${
            isOpening ? 'opacity-95' : isClosing ? 'opacity-90' : 'opacity-100'
          }`}
        >
          {!webglUnavailable ? (
            <Book3DCanvas
              appearance={appearance}
              isOpening={isOpening}
              isClosing={isClosing}
              viewPreset={viewPreset}
              resetTrigger={resetTrigger}
              scrollProgressRef={scrollProgressRef}
              onUserOrbitChange={setHasCustomOrbit}
              onWebGLUnavailable={handleWebGLUnavailable}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6 pointer-events-none">
              <div
                className="relative w-[220px] sm:w-[300px] lg:w-[340px] aspect-[3/4.2] rounded-r-[6px] rounded-l-[3px] border border-[#C8A253]/50 shadow-[0_26px_60px_rgba(0,0,0,0.55)] flex items-center justify-center p-6 opacity-90"
                style={{
                  background:
                    'radial-gradient(circle at 55% 32%, #113C2E 0%, #072119 54%, #03120D 100%)',
                }}
              >
                <div className="w-full h-full border border-[#C8A253]/45 flex flex-col items-center justify-center text-center p-4">
                  <GeometricRosette className="w-20 h-20 sm:w-24 sm:h-24 text-[#D0AA5A] mb-3" />
                  <span className="font-editorial text-lg sm:text-xl font-semibold tracking-[0.06em] uppercase text-[#F3EDE2]">
                    Science of Creation
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* QUIET DESKTOP CHAPTER ACT RAIL (Ticks only by default; labels reveal on hover so zero plate overlap) */}
        <nav
          aria-label="Story scroll sections"
          className="hidden xl:flex fixed right-3.5 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-3.5 pointer-events-auto"
        >
          {SCROLL_ACTS.map((act) => {
            const isActive = activeActId === act.id;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => scrollToAct(act.id)}
                title={act.label}
                className="group flex items-center gap-2 cursor-pointer py-0.5 focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
                aria-label={`Jump to ${act.label}`}
              >
                <span className="text-[10.5px] uppercase tracking-[0.16em] px-2 py-0.5 rounded-[3px] bg-[var(--desk-bg)]/95 border border-[var(--gold-hairline)] text-[var(--accent-gold)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 whitespace-nowrap pointer-events-none">
                  {act.label}
                </span>
                <span
                  className={`block transition-all duration-200 ${
                    isActive
                      ? 'w-7 h-[2px] bg-[var(--accent-gold)]'
                      : 'w-3.5 h-px bg-[var(--gold-hairline)] group-hover:w-5 group-hover:bg-[var(--accent-gold)]'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* RESET 3D ANGLE BUTTON (Only appears when user manually orbits the book) */}
        {hasCustomOrbit && !webglUnavailable && !isOpening && (
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset 3D book viewing angle"
            title="Reset 3D angle"
            className="group fixed bottom-5 left-5 z-30 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-[4px] border border-[var(--gold-hairline)] bg-[var(--page-bg)] text-[var(--accent-gold)] hover:border-[var(--accent-gold)] active:scale-[0.96] transition-all duration-200 cursor-pointer shadow-[var(--shadow-elev-1)] text-xs font-medium animate-fluent-modal"
          >
            <Spatial3DIcon>
              <RotateCcw className="w-3.5 h-3.5" />
            </Spatial3DIcon>
            <span>Reset View</span>
          </button>
        )}

        {/* SEMANTIC SCROLL-CHOREOGRAPHED FOREGROUND (pointer-events-none on wrappers so 3D book remains draggable!) */}
        <div className="relative z-10 w-full pointer-events-none">
          {/* ==============================================================
              ACT 01 — HERO FRONTISPIECE
             ============================================================== */}
          <section
            id="act-frontispiece"
            aria-label="Science of Creation Frontispiece Cover"
            className="scroll-mt-14 relative w-full max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 min-h-[calc(100svh-56px)] flex flex-col justify-between pt-[250px] sm:pt-[310px] lg:pt-8 pb-6 sm:pb-8"
          >
            <div className="w-full lg:flex-1 lg:grid lg:grid-cols-[1.06fr_0.94fr] items-center gap-10">
              {/* Open visual stage letting the 3D hardcover volume shine freely */}
              <div className="hidden lg:block min-h-[460px]" aria-hidden="true" />

              {/* Semantic Editorial Cover Lockup */}
              <div
                className={`pointer-events-auto relative w-full max-w-md lg:max-w-lg mx-auto lg:ml-auto lg:mr-0 border border-[var(--gold-hairline)] bg-[var(--page-bg)]/94 px-5 py-6 sm:px-8 sm:py-9 rounded-[4px] shadow-[var(--shadow-elev-2)] flex flex-col items-center text-center transition-all duration-500 ease-[var(--ease-fluent)] ${
                  isOpening
                    ? 'opacity-30 translate-y-3 scale-[0.975]'
                    : isClosing
                    ? 'opacity-95 scale-100'
                    : 'opacity-100 scale-100'
                }`}
              >
                <CornerFiligree
                  position="tl"
                  className="absolute top-1.5 left-1.5 w-6 h-6 sm:w-7 sm:h-7 text-[var(--accent-gold)] opacity-80"
                />
                <CornerFiligree
                  position="tr"
                  className="absolute top-1.5 right-1.5 w-6 h-6 sm:w-7 sm:h-7 text-[var(--accent-gold)] opacity-80"
                />
                <CornerFiligree
                  position="bl"
                  className="absolute bottom-1.5 left-1.5 w-6 h-6 sm:w-7 sm:h-7 text-[var(--accent-gold)] opacity-80"
                />
                <CornerFiligree
                  position="br"
                  className="absolute bottom-1.5 right-1.5 w-6 h-6 sm:w-7 sm:h-7 text-[var(--accent-gold)] opacity-80"
                />

                <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.22em] text-[var(--accent-gold)] font-medium">
                  Illustrated Digital Encyclopedia
                </p>

                <div className="my-3 sm:my-5 flex flex-col items-center">
                  <div className="mb-3 sm:mb-4">
                    <Spatial3DRosetteCrest className="w-14 h-14 sm:w-16 sm:h-16" />
                  </div>

                  <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[2.85rem] font-semibold tracking-[0.05em] uppercase leading-[1.06] text-[var(--page-ink)] text-balance">
                    Science of Creation
                  </h1>

                  <EditorialDivider className="w-36 my-3 sm:my-4" />

                  <p className="font-editorial italic text-sm sm:text-lg text-[var(--page-muted)] leading-snug max-w-[28ch] text-balance">
                    &ldquo;Exploring the Signs of Creation Through Faith and Clear Science.&rdquo;
                  </p>
                </div>

                <div className="w-full flex flex-col items-center gap-3 sm:gap-4 pt-1">
                  <button
                    type="button"
                    onClick={onOpenBook}
                    disabled={isOpening || isClosing}
                    className="group relative inline-flex items-center justify-center gap-2.5 min-h-[44px] px-7 py-2.5 rounded-[4px] bg-[var(--accent-emerald)] hover:brightness-115 active:scale-[0.985] border border-[var(--accent-gold)]/80 text-[#F3EDE2] text-xs sm:text-[13px] font-medium uppercase tracking-[0.18em] transition-all duration-200 ease-[var(--ease-fluent)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-gold)] cursor-pointer whitespace-nowrap shadow-[var(--shadow-elev-1)] disabled:opacity-60"
                  >
                    <Spatial3DIcon framed active className="w-6 h-6">
                      <BookOpen className="w-3.5 h-3.5 text-[#DFC99B]" />
                    </Spatial3DIcon>
                    <span>Open the Book</span>
                  </button>

                  <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.18em] text-[var(--page-muted)] tabular-nums">
                    Ten Chapters &middot; Five Hundred Illustrated Topics
                  </p>
                </div>
              </div>
            </div>

            {/* Quiet Scroll Cue anchored cleanly at bottom edge */}
            <div className="w-full flex justify-center mt-5 lg:mt-2">
              <button
                type="button"
                onClick={() => scrollToAct('act-cosmos')}
                className="pointer-events-auto group inline-flex items-center gap-2 px-3 py-1.5 rounded-[4px] text-[11px] uppercase tracking-[0.2em] text-[var(--page-muted)] hover:text-[var(--accent-gold)] transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
              >
                <span>Scroll to explore</span>
                <ArrowDown className="w-3.5 h-3.5 text-[var(--accent-gold)] scroll-cue-float" />
              </button>
            </div>
          </section>

          {/* ==============================================================
              ACT 02 — COSMOS & EARTH (Book rotates to spine & armillary ring on RIGHT)
             ============================================================== */}
          <section
            id="act-cosmos"
            className="scroll-mt-14 relative w-full max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 min-h-[96svh] flex items-center py-16 sm:py-24"
          >
            <div className="w-full lg:grid lg:grid-cols-[0.9fr_1.1fr] items-center gap-10">
              <article
                data-reveal-dir="left"
                className="scroll-reveal pointer-events-auto relative border border-[var(--gold-hairline)] bg-[var(--page-bg)]/95 p-6 sm:p-7 lg:p-8 rounded-[4px] shadow-[var(--shadow-elev-2)] max-w-[500px] mx-auto lg:mx-0"
              >
                <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--accent-gold)] font-medium tabular-nums">
                  01 &middot; Heavens &amp; Solid Ground
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--page-ink)] leading-[1.12] mt-2 text-balance">
                  From the First Horizons of Space to the Roots of Mountains
                </h2>
                <EditorialDivider className="w-28 my-4 !justify-start" />
                <p className="text-sm sm:text-[15px] text-[var(--page-muted)] leading-[1.7] max-w-[60ch]">
                  Every chapter places peer-reviewed observations alongside carefully sourced Qur&rsquo;anic verses and classical commentary—highlighting wonder, evidence grades, and interpretive honesty rather than forced claims.
                </p>

                <div className="mt-6">
                  {cosmosChapters.map((ch) => (
                    <ChapterHighlightRow
                      key={ch.id}
                      chapter={ch}
                      onSelect={handleSelectChapter}
                    />
                  ))}
                </div>
              </article>

              <div className="hidden lg:block" aria-hidden="true" />
            </div>
          </section>

          {/* ==============================================================
              ACT 03 — THE LIVING WORLD (Book swings LEFT, fore-edge & glowing crack)
             ============================================================== */}
          <section
            id="act-living"
            className="scroll-mt-14 relative w-full max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 min-h-[96svh] flex items-center py-16 sm:py-24"
          >
            <div className="w-full lg:grid lg:grid-cols-[1.1fr_0.9fr] items-center gap-10">
              <div className="hidden lg:block" aria-hidden="true" />

              <article
                data-reveal-dir="right"
                className="scroll-reveal pointer-events-auto relative border border-[var(--gold-hairline)] bg-[var(--page-bg)]/95 p-6 sm:p-7 lg:p-8 rounded-[4px] shadow-[var(--shadow-elev-2)] max-w-[500px] mx-auto lg:ml-auto lg:mr-0"
              >
                <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--accent-gold)] font-medium tabular-nums">
                  02 &middot; Water, Sky &amp; Living Systems
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--page-ink)] leading-[1.12] mt-2 text-balance">
                  Oceans, Winds, Botanical Craft &amp; Animal Design
                </h2>
                <EditorialDivider className="w-28 my-4 !justify-start" />
                <p className="text-sm sm:text-[15px] text-[var(--page-muted)] leading-[1.7] max-w-[60ch]">
                  Two hundred illustrated entries trace how Earth&rsquo;s water cycles, atmospheric storms, green seeds, and animal communities sustain life with precision—each paired with custom scientific diagrams.
                </p>

                <div className="mt-5">
                  {livingChapters.map((ch) => (
                    <ChapterHighlightRow
                      key={ch.id}
                      chapter={ch}
                      onSelect={handleSelectChapter}
                    />
                  ))}
                </div>
              </article>
            </div>
          </section>

          {/* ==============================================================
              ACT 04 — WITHIN & AMONG US (Book opens wide RIGHT fanning curved leaves)
             ============================================================== */}
          <section
            id="act-human"
            className="scroll-mt-14 relative w-full max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 min-h-[96svh] flex items-center py-16 sm:py-24"
          >
            <div className="w-full lg:grid lg:grid-cols-[0.9fr_1.1fr] items-center gap-10">
              <article
                data-reveal-dir="left"
                className="scroll-reveal pointer-events-auto relative border border-[var(--gold-hairline)] bg-[var(--page-bg)]/95 p-6 sm:p-7 lg:p-8 rounded-[4px] shadow-[var(--shadow-elev-2)] max-w-[500px] mx-auto lg:mx-0"
              >
                <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--accent-gold)] font-medium tabular-nums">
                  03 &middot; Body, Mind &amp; Community
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--page-ink)] leading-[1.12] mt-2 text-balance">
                  Human Growth, Everyday Health, Inner Balance &amp; Justice
                </h2>
                <EditorialDivider className="w-28 my-4 !justify-start" />
                <p className="text-sm sm:text-[15px] text-[var(--page-muted)] leading-[1.7] max-w-[60ch]">
                  The closing four chapters turn inward—exploring embryology, preventive hygiene, mental wellbeing, and fair community ethics with explicit medical and interpretive boundaries.
                </p>

                <div className="mt-5">
                  {humanChapters.map((ch) => (
                    <ChapterHighlightRow
                      key={ch.id}
                      chapter={ch}
                      onSelect={handleSelectChapter}
                    />
                  ))}
                </div>
              </article>

              <div className="hidden lg:block" aria-hidden="true" />
            </div>
          </section>

          {/* ==============================================================
              ACT 05 — TEN CHAPTERS ATLAS (Interactive Illustrated Plate Index)
             ============================================================== */}
          <section
            id="act-atlas"
            className="scroll-mt-14 relative w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16"
          >
            <div className="scroll-reveal pointer-events-auto text-center max-w-xl mx-auto mb-7 border border-[var(--gold-hairline)] bg-[var(--page-bg)]/96 px-6 py-5 rounded-[4px] shadow-[var(--shadow-elev-2)]">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--accent-gold)] font-medium tabular-nums">
                04 &middot; Complete Volume Index
              </p>
              <h2 className="font-editorial text-2xl sm:text-3xl lg:text-[2.2rem] font-semibold text-[var(--page-ink)] leading-[1.1] mt-1.5 text-balance">
                Ten Illustrated Chapters
              </h2>
              <EditorialDivider className="w-28 mx-auto my-2.5" />
              <p className="text-xs sm:text-sm text-[var(--page-muted)] leading-relaxed">
                Select any plate below to open the encyclopedia directly to that chapter&rsquo;s frontispiece.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {CHAPTERS.map((chapter, idx) => (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => handleSelectChapter(chapter.id)}
                  style={{ transitionDelay: `${(idx % 5) * 55}ms` }}
                  className="scroll-reveal pointer-events-auto group flex flex-col text-left border border-[var(--gold-hairline)] hover:border-[var(--accent-gold)] bg-[var(--page-bg)]/95 rounded-[4px] overflow-hidden shadow-[var(--shadow-elev-1)] hover:-translate-y-1 transition-all duration-300 ease-[var(--ease-fluent)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
                >
                  <div className="relative w-full aspect-[4/3] overflow-hidden bg-[var(--page-bg-secondary)] border-b border-[var(--hairline)]">
                    <img
                      src={chapter.artworkSrc}
                      alt={chapter.artworkAlt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.06] transition-transform duration-500 ease-[var(--ease-fluent)]"
                    />
                  </div>
                  <div className="p-3.5 flex flex-col flex-1">
                    <p className="text-[10.5px] uppercase tracking-[0.16em] text-[var(--accent-gold)] tabular-nums">
                      {chapter.plateLabel} &middot; Ch {chapter.paddedNumber}
                    </p>
                    <h3 className="font-editorial text-[18px] font-semibold text-[var(--page-ink)] group-hover:text-[var(--accent-gold)] transition-colors duration-150 leading-snug mt-1">
                      {chapter.shortTitle}
                    </h3>
                    <p className="text-[11.5px] text-[var(--page-muted)] leading-relaxed mt-1.5 line-clamp-2 flex-1">
                      {chapter.descriptionPlaceholder}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* ==============================================================
              ACT 06 — CLOSING INVITATION & FINAL ACTION
             ============================================================== */}
          <section
            id="act-open"
            className="scroll-mt-14 relative w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 min-h-[86svh] flex flex-col items-center justify-end pb-10 sm:pb-14 pt-64 sm:pt-72"
          >
            <div className="scroll-reveal pointer-events-auto relative w-full max-w-xl mx-auto border border-[var(--gold-hairline)] bg-[var(--page-bg)]/96 px-6 py-7 sm:px-10 sm:py-8 rounded-[4px] shadow-[var(--shadow-elev-2)] text-center flex flex-col items-center">
              <CornerFiligree
                position="tl"
                className="absolute top-1.5 left-1.5 w-6 h-6 text-[var(--accent-gold)] opacity-75"
              />
              <CornerFiligree
                position="tr"
                className="absolute top-1.5 right-1.5 w-6 h-6 text-[var(--accent-gold)] opacity-75"
              />
              <CornerFiligree
                position="bl"
                className="absolute bottom-1.5 left-1.5 w-6 h-6 text-[var(--accent-gold)] opacity-75"
              />
              <CornerFiligree
                position="br"
                className="absolute bottom-1.5 right-1.5 w-6 h-6 text-[var(--accent-gold)] opacity-75"
              />

              <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--accent-gold)] font-medium">
                Ready to Read
              </p>
              <h2 className="font-editorial text-2xl sm:text-3xl lg:text-[2.2rem] font-semibold text-[var(--page-ink)] leading-[1.12] mt-1.5 text-balance">
                Begin Your Study Across Five Hundred Illustrated Topics
              </h2>
              <EditorialDivider className="w-28 my-3" />
              <p className="text-xs sm:text-sm text-[var(--page-muted)] leading-relaxed max-w-[46ch] mb-5">
                Open the interactive edition to turn pages in full two-folio desktop spread or portrait single-page mobile reading mode, complete with bookmarks and full source transparency.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenBook}
                  disabled={isOpening || isClosing}
                  className="group relative inline-flex items-center justify-center gap-2.5 min-h-[44px] px-7 py-2.5 rounded-[4px] bg-[var(--accent-emerald)] hover:brightness-115 active:scale-[0.985] border border-[var(--accent-gold)]/80 text-[#F3EDE2] text-xs sm:text-[13px] font-medium uppercase tracking-[0.18em] transition-all duration-200 ease-[var(--ease-fluent)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-gold)] cursor-pointer whitespace-nowrap shadow-[var(--shadow-elev-1)] disabled:opacity-60"
                >
                  <Spatial3DIcon framed active className="w-6 h-6">
                    <BookOpen className="w-3.5 h-3.5 text-[#DFC99B]" />
                  </Spatial3DIcon>
                  <span>Open the Book</span>
                </button>

                {onOpenResearch && (
                  <button
                    type="button"
                    onClick={onOpenResearch}
                    className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-[4px] border border-[var(--gold-hairline)] hover:border-[var(--accent-gold)] text-[var(--page-ink)] hover:text-[var(--accent-gold)] text-xs font-medium uppercase tracking-[0.14em] transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
                  >
                    Research and Resources
                  </button>
                )}
              </div>
            </div>

            <footer className="pointer-events-auto inline-block mx-auto mt-6 px-4 py-1.5 rounded-[4px] bg-[var(--desk-bg)]/90 border border-[var(--hairline)] text-center text-[11px] uppercase tracking-[0.18em] text-[var(--page-muted)] tabular-nums">
              Science of Creation &middot; 10 Chapters &middot; 500 Topics &middot; Interactive Reference Edition
            </footer>
          </section>
        </div>
      </div>
    );
  }
);

LuxuryBookCover.displayName = 'LuxuryBookCover';
