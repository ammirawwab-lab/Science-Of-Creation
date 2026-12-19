import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Moon, Sun, UserRound } from 'lucide-react';
import { LuxuryBookCover } from './components/book/LuxuryBookCover';
import { GeometricRosette } from './components/ornaments/IslamicOrnaments';
import { Spatial3DIcon } from './components/ornaments/Spatial3DIcon';
import { useBookViewportMode } from './hooks/useBookViewportMode';

const loadBookEngine = () =>
  import('./components/book/BookEngine').then((m) => ({
    default: m.BookEngine,
  }));
const loadIndexDrawer = () =>
  import('./components/navigation/IndexDrawer').then((m) => ({
    default: m.IndexDrawer,
  }));

const BookEngine = React.lazy(loadBookEngine);
const IndexDrawer = React.lazy(loadIndexDrawer);
const AboutDevPage = React.lazy(() =>
  import('./components/about/AboutDevPage').then((m) => ({
    default: m.AboutDevPage,
  }))
);
const IllustrationQcGallery = React.lazy(() =>
  import('./components/dev/IllustrationQcGallery').then((m) => ({
    default: m.IllustrationQcGallery,
  }))
);
import {
  ANIMALS_DATASET_URL,
  buildBookSpreads,
  COSMOLOGY_DATASET_URL,
  findTopicLocation,
  GEOLOGY_DATASET_URL,
  HEALTH_HYGIENE_DATASET_URL,
  HUMAN_BIOLOGY_DATASET_URL,
  HUMAN_PSYCHOLOGY_DATASET_URL,
  normalizeAnimalsDataset,
  normalizeCosmologyDataset,
  normalizeGeologyDataset,
  normalizeHealthHygieneDataset,
  normalizeHumanBiologyDataset,
  normalizeHumanPsychologyDataset,
  normalizeOceansDataset,
  normalizePlantsDataset,
  normalizeSocialLifeEthicsDataset,
  normalizeWeatherDataset,
  OCEANS_DATASET_URL,
  PLANTS_DATASET_URL,
  SOCIAL_LIFE_ETHICS_DATASET_URL,
  WEATHER_DATASET_URL,
} from './data/encyclopediaLoader';
import { buildIllustrationRegistry } from './data/illustrationRegistry';
import {
  AppearanceMode,
  BookmarkEntry,
  IllustrationRegistryEntry,
  RawAnimalsDataset,
  RawChapterDataset,
  RawGeologyDataset,
  RawHealthHygieneDataset,
  RawHumanBiologyDataset,
  RawHumanPsychologyDataset,
  RawOceansDataset,
  RawPlantsDataset,
  RawSocialLifeEthicsDataset,
  RawWeatherDataset,
} from './types/encyclopedia';

type BookPhase = 'cover' | 'opening' | 'open' | 'closing';

const BOOKMARKS_STORAGE_KEY = 'science_of_creation_bookmarks_v1';
const EXPLORED_STORAGE_KEY = 'science_of_creation_explored_v1';
const THEME_STORAGE_KEY = 'science_of_creation_theme_v1';
const INTERNAL_QC_HASH = '__internal-qc-illustrations';
const ABOUT_DEV_HASH = 'about-dev';

export default function App() {
  const [datasetsByChapter, setDatasetsByChapter] = useState<
    Record<string, RawChapterDataset | undefined>
  >({});
  const [datasetsSettled, setDatasetsSettled] = useState(false);

  // Preserve cold-boot URL hash (#COS-001, #chapter-01-opening, etc.) until datasets finish loading
  const pendingInitialHashRef = useRef<string | null>(
    typeof window !== 'undefined' ? window.location.hash.slice(1) || null : null
  );

  // Load Chapters 01–10 (Cosmology through Social Life, Ethics and Everyday Practices)
  useEffect(() => {
    let cancelled = false;

    const loadCosmology = fetch(COSMOLOGY_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Cosmology dataset');
        return res.json() as Promise<RawChapterDataset>;
      })
      .then((raw) => normalizeCosmologyDataset(raw))
      .catch((err) => {
        console.error('Could not load Cosmology dataset:', err);
        return undefined;
      });

    const loadGeology = fetch(GEOLOGY_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Geology dataset');
        return res.json() as Promise<RawGeologyDataset>;
      })
      .then((raw) => normalizeGeologyDataset(raw))
      .catch((err) => {
        console.error('Could not load Geology dataset:', err);
        return undefined;
      });

    const loadOceans = fetch(OCEANS_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Oceans dataset');
        return res.json() as Promise<RawOceansDataset>;
      })
      .then((raw) => normalizeOceansDataset(raw))
      .catch((err) => {
        console.error('Could not load Oceans dataset:', err);
        return undefined;
      });

    const loadWeather = fetch(WEATHER_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Weather dataset');
        return res.json() as Promise<RawWeatherDataset>;
      })
      .then((raw) => normalizeWeatherDataset(raw))
      .catch((err) => {
        console.error('Could not load Weather dataset:', err);
        return undefined;
      });

    const loadPlants = fetch(PLANTS_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Plants dataset');
        return res.json() as Promise<RawPlantsDataset>;
      })
      .then((raw) => normalizePlantsDataset(raw))
      .catch((err) => {
        console.error('Could not load Plants dataset:', err);
        return undefined;
      });

    const loadAnimals = fetch(ANIMALS_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Animals dataset');
        return res.json() as Promise<RawAnimalsDataset>;
      })
      .then((raw) => normalizeAnimalsDataset(raw))
      .catch((err) => {
        console.error('Could not load Animals dataset:', err);
        return undefined;
      });

    const loadHumanBiology = fetch(HUMAN_BIOLOGY_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Human Biology dataset');
        return res.json() as Promise<RawHumanBiologyDataset>;
      })
      .then((raw) => normalizeHumanBiologyDataset(raw))
      .catch((err) => {
        console.error('Could not load Human Biology dataset:', err);
        return undefined;
      });

    const loadHealthHygiene = fetch(HEALTH_HYGIENE_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Health & Hygiene dataset');
        return res.json() as Promise<RawHealthHygieneDataset>;
      })
      .then((raw) => normalizeHealthHygieneDataset(raw))
      .catch((err) => {
        console.error('Could not load Health & Hygiene dataset:', err);
        return undefined;
      });

    const loadHumanPsychology = fetch(HUMAN_PSYCHOLOGY_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Human Psychology dataset');
        return res.json() as Promise<RawHumanPsychologyDataset>;
      })
      .then((raw) => normalizeHumanPsychologyDataset(raw))
      .catch((err) => {
        console.error('Could not load Human Psychology dataset:', err);
        return undefined;
      });

    const loadSocialLifeEthics = fetch(SOCIAL_LIFE_ETHICS_DATASET_URL)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Social Life & Ethics dataset');
        return res.json() as Promise<RawSocialLifeEthicsDataset>;
      })
      .then((raw) => normalizeSocialLifeEthicsDataset(raw))
      .catch((err) => {
        console.error('Could not load Social Life & Ethics dataset:', err);
        return undefined;
      });

    Promise.all([
      loadCosmology,
      loadGeology,
      loadOceans,
      loadWeather,
      loadPlants,
      loadAnimals,
      loadHumanBiology,
      loadHealthHygiene,
      loadHumanPsychology,
      loadSocialLifeEthics,
    ]).then(
      ([
        cosmology,
        geology,
        oceans,
        weather,
        plants,
        animals,
        humanBiology,
        healthHygiene,
        humanPsychology,
        socialLifeEthics,
      ]) => {
        if (cancelled) return;
        setDatasetsByChapter((prev) => ({
          ...prev,
          ...(cosmology ? { 'chapter-01': cosmology } : {}),
          ...(geology ? { 'chapter-02': geology } : {}),
          ...(oceans ? { 'chapter-03': oceans } : {}),
          ...(weather ? { 'chapter-04': weather } : {}),
          ...(plants ? { 'chapter-05': plants } : {}),
          ...(animals ? { 'chapter-06': animals } : {}),
          ...(humanBiology ? { 'chapter-07': humanBiology } : {}),
          ...(healthHygiene ? { 'chapter-08': healthHygiene } : {}),
          ...(humanPsychology ? { 'chapter-09': humanPsychology } : {}),
          ...(socialLifeEthics ? { 'chapter-10': socialLifeEthics } : {}),
        }));
        setDatasetsSettled(true);
      }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const spreads = useMemo(
    () => buildBookSpreads(datasetsByChapter),
    [datasetsByChapter]
  );

  const spreadIndexById = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < spreads.length; i++) {
      map.set(spreads[i].id, i);
    }
    return map;
  }, [spreads]);

  const illustrationRecords = useMemo(
    () => buildIllustrationRegistry(datasetsByChapter),
    [datasetsByChapter]
  );

  const illustrationByTopicId = useMemo(() => {
    const map: Record<string, IllustrationRegistryEntry> = {};
    for (const rec of illustrationRecords) {
      map[rec.topicId] = rec;
    }
    return map;
  }, [illustrationRecords]);

  // Appearance Mode
  const [appearance, setAppearance] = useState<AppearanceMode>(() => {
    if (typeof window === 'undefined') return 'dark';
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (appearance === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, appearance);
  }, [appearance]);

  const [isQcGalleryRoute, setIsQcGalleryRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hash.slice(1) === INTERNAL_QC_HASH;
  });

  const [isAboutDevOpen, setIsAboutDevOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.hash.slice(1) === ABOUT_DEV_HASH;
  });

  const viewportMode = useBookViewportMode();
  const [bookPhase, setBookPhase] = useState<BookPhase>('cover');
  const [currentSpreadIndex, setCurrentSpreadIndex] = useState<number>(0);
  const [activeFolioSide, setActiveFolioSide] = useState<'left' | 'right'>('left');
  const [focusedTopicId, setFocusedTopicId] = useState<string | null>(null);
  const [focusedSideHint, setFocusedSideHint] = useState<'left' | 'right' | null>(
    null
  );
  const [justOpened, setJustOpened] = useState(false);
  const [isIndexOpen, setIsIndexOpen] = useState(false);
  const [hasIndexMounted, setHasIndexMounted] = useState(false);
  const [isOpeningFade, setIsOpeningFade] = useState(false);
  const [isExitingBook, setIsExitingBook] = useState(false);
  const [isExitingAbout, setIsExitingAbout] = useState(false);
  const aboutExitTimerRef = useRef<number | null>(null);
  const openFadeTimerRef = useRef<number | null>(null);

  // Pre-warm reading engine & drawer chunks silently during browser idle time after initial cover paint
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const warm = () => {
      void loadBookEngine();
      void loadIndexDrawer();
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const idleId = w.requestIdleCallback(warm, { timeout: 1200 });
      return () => w.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(warm, 500);
    return () => window.clearTimeout(timer);
  }, []);

  const applyHashNavigation = useCallback(
    (hashId: string, options?: { allowCoverReset?: boolean }) => {
      if (!hashId) {
        pendingInitialHashRef.current = null;
        setIsQcGalleryRoute(false);
        setIsAboutDevOpen(false);
        if (options?.allowCoverReset) {
          setBookPhase('cover');
        }
        return true;
      }
      if (hashId === INTERNAL_QC_HASH) {
        pendingInitialHashRef.current = null;
        setIsAboutDevOpen(false);
        setIsQcGalleryRoute(true);
        return true;
      }
      if (hashId === ABOUT_DEV_HASH) {
        pendingInitialHashRef.current = null;
        setIsQcGalleryRoute(false);
        setIsAboutDevOpen(true);
        return true;
      }
      const spreadIdx = spreadIndexById.get(hashId);
      if (spreadIdx !== undefined) {
        pendingInitialHashRef.current = null;
        setIsQcGalleryRoute(false);
        setIsAboutDevOpen(false);
        setFocusedTopicId(null);
        setFocusedSideHint(null);
        setCurrentSpreadIndex(spreadIdx);
        setActiveFolioSide('left');
        setBookPhase('open');
        return true;
      }
      const topicLoc = findTopicLocation(spreads, hashId);
      if (topicLoc) {
        pendingInitialHashRef.current = null;
        setIsQcGalleryRoute(false);
        setIsAboutDevOpen(false);
        setCurrentSpreadIndex(topicLoc.spreadIndex);
        setActiveFolioSide(topicLoc.side);
        setFocusedTopicId(hashId);
        setFocusedSideHint(topicLoc.side);
        setBookPhase('open');
        return true;
      }
      return false;
    },
    [spreadIndexById, spreads]
  );

  // Sync live URL hash changes (topics, chapters, spreads, #about-dev, QC route)
  useEffect(() => {
    const onHashChange = () => {
      pendingInitialHashRef.current = null;
      applyHashNavigation(window.location.hash.slice(1), {
        allowCoverReset: true,
      });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [applyHashNavigation]);

  // Resolve initial/deep-link URL hash once dataset spreads load
  useEffect(() => {
    const rawHash = window.location.hash.slice(1);
    if (!rawHash) {
      pendingInitialHashRef.current = null;
      return;
    }
    const matched = applyHashNavigation(rawHash);
    if (!matched && datasetsSettled) {
      pendingInitialHashRef.current = null;
    }
  }, [applyHashNavigation, datasetsSettled]);

  // Saved Ribbon Bookmarks
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as BookmarkEntry[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        BOOKMARKS_STORAGE_KEY,
        JSON.stringify(bookmarks)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [bookmarks]);

  // Explicitly Explored Topics (separate from Reading Position)
  const [exploredTopicIds, setExploredTopicIds] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = window.localStorage.getItem(EXPLORED_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed)
        ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
        : new Set();
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        EXPLORED_STORAGE_KEY,
        JSON.stringify(Array.from(exploredTopicIds))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [exploredTopicIds]);

  const handleToggleExploredTopic = useCallback((topicId: string) => {
    setExploredTopicIds((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) {
        next.delete(topicId);
      } else {
        next.add(topicId);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (isQcGalleryRoute) return;
    if (isAboutDevOpen) {
      window.history.replaceState(null, '', `#${ABOUT_DEV_HASH}`);
      return;
    }
    if (bookPhase === 'open' && spreads[currentSpreadIndex]) {
      const currentSpread = spreads[currentSpreadIndex];
      const activeFolioTopicId =
        viewportMode === 'single-portrait'
          ? currentSpread[activeFolioSide]?.rawEntry?.id
          : null;
      const targetHash =
        focusedTopicId || activeFolioTopicId || currentSpread.id;
      window.history.replaceState(null, '', `#${targetHash}`);
    } else if (
      bookPhase === 'cover' &&
      !pendingInitialHashRef.current &&
      window.location.hash
    ) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [
    isQcGalleryRoute,
    isAboutDevOpen,
    bookPhase,
    currentSpreadIndex,
    activeFolioSide,
    focusedTopicId,
    spreads,
    viewportMode,
  ]);

  const phaseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (phaseTimerRef.current) window.clearTimeout(phaseTimerRef.current);
      if (aboutExitTimerRef.current) window.clearTimeout(aboutExitTimerRef.current);
      if (openFadeTimerRef.current) window.clearTimeout(openFadeTimerRef.current);
    };
  }, []);

  const clearPendingTimers = useCallback(() => {
    if (phaseTimerRef.current) window.clearTimeout(phaseTimerRef.current);
    if (aboutExitTimerRef.current) window.clearTimeout(aboutExitTimerRef.current);
    if (openFadeTimerRef.current) window.clearTimeout(openFadeTimerRef.current);
    setIsOpeningFade(false);
    setIsExitingBook(false);
    setIsExitingAbout(false);
  }, []);

  const transitionOutAboutThen = useCallback(
    (afterExit: () => void) => {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!isAboutDevOpen || reduced) {
        setIsAboutDevOpen(false);
        setIsExitingAbout(false);
        afterExit();
        return;
      }
      if (aboutExitTimerRef.current) window.clearTimeout(aboutExitTimerRef.current);
      setIsExitingAbout(true);
      aboutExitTimerRef.current = window.setTimeout(() => {
        setIsExitingAbout(false);
        setIsAboutDevOpen(false);
        afterExit();
      }, 190);
    },
    [isAboutDevOpen]
  );

  const handleOpenBook = useCallback(() => {
    if (bookPhase !== 'cover') return;
    if (typeof window !== 'undefined' && window.scrollY > 4) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      setCurrentSpreadIndex(0);
      setActiveFolioSide('left');
      setBookPhase('open');
      setJustOpened(false);
      return;
    }

    clearPendingTimers();
    setBookPhase('opening');
    openFadeTimerRef.current = window.setTimeout(() => {
      setIsOpeningFade(true);
    }, 600);
    phaseTimerRef.current = window.setTimeout(() => {
      setIsOpeningFade(false);
      setCurrentSpreadIndex(0);
      setActiveFolioSide('left');
      setJustOpened(true);
      setBookPhase('open');
    }, 840);
  }, [bookPhase, clearPendingTimers]);

  const handleReturnToCover = useCallback(() => {
    pendingInitialHashRef.current = null;
    clearPendingTimers();
    setIsQcGalleryRoute(false);
    setJustOpened(false);
    setFocusedTopicId(null);
    setFocusedSideHint(null);
    setActiveFolioSide('left');
    if (typeof window !== 'undefined') {
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname);
      }
      if (window.scrollY > 4) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const startCoverClose = () => {
      if (reduced || bookPhase === 'cover' || bookPhase === 'closing') {
        setBookPhase('cover');
        return;
      }
      setIsExitingBook(true);
      phaseTimerRef.current = window.setTimeout(() => {
        setIsExitingBook(false);
        setBookPhase('closing');
        phaseTimerRef.current = window.setTimeout(() => {
          setBookPhase('cover');
        }, 560);
      }, 190);
    };

    if (isAboutDevOpen) {
      transitionOutAboutThen(() => {
        setBookPhase('cover');
      });
      return;
    }

    startCoverClose();
  }, [bookPhase, clearPendingTimers, isAboutDevOpen, transitionOutAboutThen]);

  const handleChangeSpread = useCallback(
    (index: number, side: 'left' | 'right' = 'left') => {
      setIsQcGalleryRoute(false);
      setIsAboutDevOpen(false);
      setFocusedTopicId(null);
      setFocusedSideHint(null);
      setCurrentSpreadIndex(index);
      setActiveFolioSide(side);
    },
    []
  );

  const handleNavigateToSpreadId = useCallback(
    (spreadId: string) => {
      const idx = spreadIndexById.get(spreadId);
      if (idx === undefined) return;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      const applySpread = () => {
        setIsQcGalleryRoute(false);
        setFocusedTopicId(null);
        setFocusedSideHint(null);
        setCurrentSpreadIndex(idx);
        setActiveFolioSide('left');
        if (bookPhase === 'cover') {
          if (typeof window !== 'undefined' && window.scrollY > 4) {
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
          if (reduced) {
            setJustOpened(false);
            setBookPhase('open');
          } else {
            clearPendingTimers();
            setBookPhase('opening');
            openFadeTimerRef.current = window.setTimeout(() => {
              setIsOpeningFade(true);
            }, 460);
            phaseTimerRef.current = window.setTimeout(() => {
              setIsOpeningFade(false);
              setJustOpened(true);
              setBookPhase('open');
            }, 680);
          }
        }
      };

      if (isAboutDevOpen) {
        transitionOutAboutThen(applySpread);
      } else {
        applySpread();
      }
    },
    [bookPhase, clearPendingTimers, isAboutDevOpen, spreadIndexById, transitionOutAboutThen]
  );

  const handleNavigateToTopic = useCallback(
    (topicId: string) => {
      const loc = findTopicLocation(spreads, topicId);
      if (!loc) return;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      const applyTopic = () => {
        setIsQcGalleryRoute(false);
        setCurrentSpreadIndex(loc.spreadIndex);
        setActiveFolioSide(loc.side);
        setFocusedTopicId(topicId);
        setFocusedSideHint(loc.side);
        if (bookPhase === 'cover') {
          if (reduced) {
            setJustOpened(false);
            setBookPhase('open');
          } else {
            clearPendingTimers();
            setBookPhase('opening');
            openFadeTimerRef.current = window.setTimeout(() => {
              setIsOpeningFade(true);
            }, 460);
            phaseTimerRef.current = window.setTimeout(() => {
              setIsOpeningFade(false);
              setJustOpened(true);
              setBookPhase('open');
            }, 680);
          }
        }
      };

      if (isAboutDevOpen) {
        transitionOutAboutThen(applyTopic);
      } else {
        applyTopic();
      }
    },
    [bookPhase, clearPendingTimers, isAboutDevOpen, spreads, transitionOutAboutThen]
  );

  const handleToggleAboutDev = useCallback(() => {
    setIsQcGalleryRoute(false);
    setIsIndexOpen(false);
    if (isAboutDevOpen) {
      transitionOutAboutThen(() => {});
      return;
    }
    setIsAboutDevOpen(true);
    if (typeof window !== 'undefined') {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  }, [isAboutDevOpen, transitionOutAboutThen]);

  const handleOpenChapterFromAbout = useCallback(
    (chapterId: string) => {
      handleNavigateToSpreadId(`${chapterId}-opening`);
    },
    [handleNavigateToSpreadId]
  );

  const activeSpread = spreads[currentSpreadIndex];

  const currentPositionLabel = useMemo(() => {
    if (bookPhase !== 'open' || !activeSpread) {
      return 'Hardcover Frontispiece';
    }
    const focusFolio =
      viewportMode === 'single-portrait'
        ? activeSpread[activeFolioSide]
        : focusedTopicId && activeSpread.right.rawEntry?.id === focusedTopicId
        ? activeSpread.right
        : focusedTopicId && activeSpread.left.rawEntry?.id === focusedTopicId
        ? activeSpread.left
        : activeSpread.left.rawEntry
        ? activeSpread.left
        : activeSpread.right;

    if (
      focusFolio.rawEntry &&
      focusFolio.chapter &&
      focusFolio.topicIndexInChapter &&
      focusFolio.globalTopicNumber
    ) {
      return `Chapter ${focusFolio.chapter.paddedNumber} · Topic ${String(
        focusFolio.topicIndexInChapter
      ).padStart(2, '0')} (${focusFolio.rawEntry.id}) · ${String(
        focusFolio.globalTopicNumber
      ).padStart(3, '0')} / ${focusFolio.totalGlobalTopics ?? 500}`;
    }
    if (viewportMode === 'single-portrait') {
      return `${focusFolio.sectionLabel} · Folio ${String(
        focusFolio.folioNumber
      ).padStart(3, '0')}`;
    }
    return `${activeSpread.sectionLabel} · ${activeSpread.title}`;
  }, [activeFolioSide, activeSpread, bookPhase, focusedTopicId, viewportMode]);
  const isCurrentBookmarked = useMemo(
    () =>
      Boolean(
        activeSpread && bookmarks.some((b) => b.spreadId === activeSpread.id)
      ),
    [activeSpread, bookmarks]
  );

  const handleToggleBookmark = useCallback(() => {
    if (!activeSpread) return;
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.spreadId === activeSpread.id);
      if (exists) {
        return prev.filter((b) => b.spreadId !== activeSpread.id);
      }
      return [
        {
          spreadId: activeSpread.id,
          title: activeSpread.title,
          sectionLabel: activeSpread.sectionLabel,
          savedAt: new Date().toISOString(),
        },
        ...prev,
      ];
    });
  }, [activeSpread]);

  const handleRemoveBookmark = useCallback((spreadId: string) => {
    setBookmarks((prev) => prev.filter((b) => b.spreadId !== spreadId));
  }, []);

  const toggleAppearance = useCallback(() => {
    setAppearance((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleOpenIndex = useCallback(() => {
    setHasIndexMounted(true);
    setIsIndexOpen(true);
  }, []);

  const handleCloseIndex = useCallback(() => {
    setIsIndexOpen(false);
  }, []);

  const handleExitQcGallery = useCallback(() => {
    setIsQcGalleryRoute(false);
  }, []);

  const handleCloseAboutDev = useCallback(() => {
    transitionOutAboutThen(() => {});
  }, [transitionOutAboutThen]);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--desk-bg)] text-[var(--page-ink)] relative overflow-x-clip">
      {/* Subtle museum desk radial spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            appearance === 'dark'
              ? 'radial-gradient(ellipse 75% 65% at 50% 45%, rgba(16, 56, 44, 0.34) 0%, rgba(4, 11, 9, 0.92) 78%)'
              : 'radial-gradient(ellipse 75% 65% at 50% 45%, rgba(255, 252, 245, 0.55) 0%, rgba(224, 215, 198, 0.72) 82%)',
        }}
      />

      {/* TOP BAR CONTRACT (Unified across Portrait Mobile, Tablet & Desktop) */}
      <header
        className={`z-30 w-full border-b border-[var(--hairline)] ${
          !isQcGalleryRoute && !isAboutDevOpen && bookPhase !== 'open'
            ? 'sticky top-0 bg-[var(--desk-bg)]/94'
            : 'relative'
        }`}
      >
        <div className="w-full max-w-[1400px] mx-auto px-2 sm:px-5 lg:px-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 lg:gap-4 py-1.5 lg:py-0 lg:h-14">
        <div className="flex items-center justify-between gap-2 w-full lg:contents">
          <div className="lg:order-1 flex items-center min-w-0">
            <button
              type="button"
              onClick={handleReturnToCover}
              className="group inline-flex items-center gap-1 sm:gap-2 font-editorial font-semibold tracking-normal sm:tracking-[0.04em] text-[12px] sm:text-lg lg:text-xl text-[var(--page-ink)] hover:text-[var(--accent-gold)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
            >
              <Spatial3DIcon
                framed
                active={bookPhase === 'cover' && !isAboutDevOpen}
                className="w-[18px] h-[18px] sm:w-7 sm:h-7 text-[var(--accent-gold)]"
              >
                <GeometricRosette className="w-3 h-3 sm:w-4 sm:h-4" />
              </Spatial3DIcon>
              <span>Science of Creation</span>
            </button>
          </div>

          <div className="lg:order-3 flex items-center gap-1 sm:gap-2.5 lg:gap-3 shrink-0">
            <button
              type="button"
              onClick={handleToggleAboutDev}
              aria-pressed={isAboutDevOpen}
              aria-label="Research and Resources"
              className={`group inline-flex items-center gap-1 sm:gap-1.5 lg:gap-2 min-h-[30px] sm:min-h-[38px] px-1.5 sm:px-3 lg:px-4 py-1 sm:py-1.5 rounded-[4px] text-[8.5px] sm:text-[11px] lg:text-xs font-medium uppercase tracking-[0.015em] sm:tracking-[0.1em] lg:tracking-[0.14em] border active:scale-[0.98] transition-all duration-150 ease-[var(--ease-fluent)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] ${
                isAboutDevOpen
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-emerald)] text-[#F1EBE0] shadow-[var(--shadow-elev-1)]'
                  : 'border-[var(--gold-hairline)] text-[var(--page-ink)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)]'
              }`}
            >
              <Spatial3DIcon
                framed
                active={isAboutDevOpen}
                className="w-3.5 h-3.5 sm:w-5 sm:h-5"
              >
                <UserRound
                  className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${
                    isAboutDevOpen
                      ? 'text-[#D4B46A]'
                      : 'text-[var(--accent-gold)]'
                  }`}
                />
              </Spatial3DIcon>
              <span>Research and Resources</span>
            </button>

            <button
              type="button"
              onClick={toggleAppearance}
              aria-label={
                appearance === 'dark'
                  ? 'Switch to light parchment appearance'
                  : 'Switch to dark midnight emerald appearance'
              }
              className="group inline-flex items-center gap-1 sm:gap-1.5 lg:gap-2 min-h-[30px] sm:min-h-[38px] px-1.5 sm:px-3 lg:px-4 py-1 sm:py-1.5 rounded-[4px] text-[8.5px] sm:text-[11px] lg:text-xs font-medium uppercase tracking-[0.015em] sm:tracking-[0.1em] lg:tracking-[0.14em] border border-[var(--gold-hairline)] text-[var(--page-ink)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] active:scale-[0.98] transition-all duration-150 ease-[var(--ease-fluent)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
            >
              <Spatial3DIcon framed className="w-3.5 h-3.5 sm:w-5 sm:h-5">
                {appearance === 'dark' ? (
                  <Sun className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[var(--accent-gold)] shrink-0" />
                ) : (
                  <Moon className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[var(--accent-gold)] shrink-0" />
                )}
              </Spatial3DIcon>
              <span>{appearance === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Primary encyclopedia navigation"
          className="lg:order-2 w-full lg:w-auto border-t border-[var(--hairline)]/60 pt-1 lg:border-t-0 lg:pt-0 flex items-center justify-between sm:justify-center gap-3 sm:gap-6 xl:gap-7 text-[10.5px] sm:text-xs uppercase tracking-[0.1em] sm:tracking-[0.14em] lg:tracking-[0.16em] font-medium text-[var(--page-muted)]"
        >
          <button
            type="button"
            onClick={() => handleNavigateToSpreadId('intro-welcome')}
            className={`relative hover:text-[var(--page-ink)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer py-1 sm:py-1.5 ${
              bookPhase === 'open' && !isAboutDevOpen && activeSpread?.id.startsWith('intro-')
                ? 'text-[var(--accent-gold)] font-semibold'
                : ''
            }`}
          >
            <span>Introduction</span>
            {bookPhase === 'open' && !isAboutDevOpen && activeSpread?.id.startsWith('intro-') && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[var(--accent-gold)]"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => handleNavigateToSpreadId('table-of-contents')}
            className={`relative hover:text-[var(--page-ink)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer py-1 sm:py-1.5 ${
              bookPhase === 'open' && !isAboutDevOpen && activeSpread?.id === 'table-of-contents'
                ? 'text-[var(--accent-gold)] font-semibold'
                : ''
            }`}
          >
            <span>Contents</span>
            {bookPhase === 'open' && !isAboutDevOpen && activeSpread?.id === 'table-of-contents' && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[var(--accent-gold)]"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setHasIndexMounted(true);
              if (isAboutDevOpen) {
                transitionOutAboutThen(() => setIsIndexOpen(true));
              } else {
                setIsIndexOpen(true);
              }
            }}
            className={`relative hover:text-[var(--page-ink)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer py-1 sm:py-1.5 ${
              bookPhase === 'open' &&
              !isAboutDevOpen &&
              Boolean(activeSpread?.id.startsWith('chapter-'))
                ? 'text-[var(--accent-gold)] font-semibold'
                : ''
            }`}
          >
            <span>Chapters</span>
            {bookPhase === 'open' &&
              !isAboutDevOpen &&
              Boolean(activeSpread?.id.startsWith('chapter-')) && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[var(--accent-gold)]"
                />
              )}
          </button>
          <button
            type="button"
            onClick={handleReturnToCover}
            className={`relative hover:text-[var(--page-ink)] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer py-1 sm:py-1.5 ${
              bookPhase === 'cover' && !isAboutDevOpen
                ? 'text-[var(--accent-gold)] font-semibold'
                : ''
            }`}
          >
            <span>Cover</span>
            {bookPhase === 'cover' && !isAboutDevOpen && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[var(--accent-gold)]"
              />
            )}
          </button>
        </nav>
        </div>
      </header>

      {/* MAIN READING DESK STAGE */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center py-2 sm:py-3">
        {isQcGalleryRoute ? (
          <Suspense
            fallback={
              <div className="py-16 text-xs uppercase tracking-[0.18em] text-[var(--page-muted)]">
                Loading Illustration QC Gallery&hellip;
              </div>
            }
          >
            <IllustrationQcGallery
              records={illustrationRecords}
              onNavigateToTopic={handleNavigateToTopic}
              onExitGallery={handleExitQcGallery}
            />
          </Suspense>
        ) : isAboutDevOpen ? (
          <div
            className={`w-full ${
              isExitingAbout ? 'animate-fluent-view-out pointer-events-none' : 'animate-fluent-view'
            }`}
          >
            <Suspense
              fallback={
                <div className="py-16 text-xs uppercase tracking-[0.18em] text-[var(--page-muted)] text-center">
                  Loading Developer Profile&hellip;
                </div>
              }
            >
              <AboutDevPage
                datasetsByChapter={datasetsByChapter}
                illustrationRecords={illustrationRecords}
                onReturnToBook={handleCloseAboutDev}
                onOpenChapter={handleOpenChapterFromAbout}
                onOpenTopic={handleNavigateToTopic}
              />
            </Suspense>
          </div>
        ) : bookPhase !== 'open' ? (
          <div
            className={`relative w-full flex flex-col items-center transition-opacity duration-300 ease-[var(--ease-fluent)] ${
              isOpeningFade
                ? 'opacity-0'
                : 'opacity-100'
            }`}
          >
            <LuxuryBookCover
              onOpenBook={handleOpenBook}
              onOpenChapter={handleOpenChapterFromAbout}
              onOpenResearch={handleToggleAboutDev}
              isOpening={bookPhase === 'opening'}
              isClosing={bookPhase === 'closing'}
              appearance={appearance}
            />
          </div>
        ) : (
          <div
            className={`w-full flex flex-col items-center ${
              isExitingBook
                ? 'animate-fluent-view-out pointer-events-none'
                : 'animate-book-reveal'
            }`}
          >
            <Suspense
              fallback={
                <div className="py-20 text-xs uppercase tracking-[0.18em] text-[var(--page-muted)] text-center">
                  Opening Encyclopedia&hellip;
                </div>
              }
            >
              <BookEngine
                spreads={spreads}
                datasetsByChapter={datasetsByChapter}
                illustrationByTopicId={illustrationByTopicId}
                exploredTopicIds={exploredTopicIds}
                onToggleExploredTopic={handleToggleExploredTopic}
                currentSpreadIndex={currentSpreadIndex}
                activeFolioSide={activeFolioSide}
                viewportMode={viewportMode}
                focusedTopicId={focusedTopicId}
                focusedSideHint={focusedSideHint}
                onChangeSpread={handleChangeSpread}
                onNavigateToSpreadId={handleNavigateToSpreadId}
                onNavigateToTopic={handleNavigateToTopic}
                isBookmarked={isCurrentBookmarked}
                onToggleBookmark={handleToggleBookmark}
                onOpenIndex={handleOpenIndex}
                justOpened={justOpened}
              />
            </Suspense>
          </div>
        )}
      </main>

      {hasIndexMounted && (
        <Suspense fallback={null}>
          <IndexDrawer
            isOpen={isIndexOpen}
            onClose={handleCloseIndex}
            currentSpreadId={activeSpread?.id ?? ''}
            focusedTopicId={focusedTopicId}
            datasetsByChapter={datasetsByChapter}
            exploredTopicIds={exploredTopicIds}
            currentPositionLabel={currentPositionLabel}
            onNavigate={handleNavigateToSpreadId}
            onNavigateToTopic={handleNavigateToTopic}
            onReturnToCover={handleReturnToCover}
            bookmarks={bookmarks}
            onRemoveBookmark={handleRemoveBookmark}
          />
        </Suspense>
      )}
    </div>
  );
}
