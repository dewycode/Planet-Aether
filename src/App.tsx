import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowRight, Radio, RotateCcw } from 'lucide-react';
import { AetherCanvas } from './components/AetherCanvas';
import { ChapterNav } from './components/ChapterNav';
import { CinematicLoader } from './components/CinematicLoader';
import { CustomCursor } from './components/CustomCursor';
import { ExplorationPanel } from './components/ExplorationPanel';
import { FallbackExperience } from './components/FallbackExperience';
import {
  CHAPTERS,
  ChapterId,
  clamp01,
  DiscoveryId,
  getChapterAtProgress,
} from './core/expedition';
import {
  createInitialBootLoadingState,
  reduceBootLoadingState,
} from './core/loadingProgress';
import type { AssetProgressSnapshot } from './scene/assetLoader';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  // Real-time refs read by WebGL render loop without triggering 60Hz React renders
  const scrollProgressRef = useRef(0);
  const artifactActivatedRef = useRef(false);
  const activeDiscoveryRef = useRef<DiscoveryId | null>('planet');
  const signalPulseBurstRef = useRef(0);
  const artifactYawOffsetRef = useRef(0);

  const [isReady, setIsReady] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [bootLoading, setBootLoading] = useState(() =>
    createInitialBootLoadingState()
  );
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [activeChapterId, setActiveChapterId] = useState<ChapterId>('origin');
  const [artifactActivated, setArtifactActivated] = useState(false);
  const [activeDiscovery, setActiveDiscovery] = useState<DiscoveryId>('planet');
  const [signalPulseBurst, setSignalPulseBurst] = useState(0);
  const [hoveringArtifact, setHoveringArtifact] = useState(false);
  const [hoveringInteractive, setHoveringInteractive] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  // Sync reduced motion media query
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Sync body state attributes for inspection & accessibility
  useEffect(() => {
    document.body.dataset.chapter = activeChapterId;
    document.body.dataset.artifactActivated = String(artifactActivated);
    document.body.dataset.discovery = activeDiscovery;
  }, [activeChapterId, artifactActivated, activeDiscovery]);

  // Sync interactive refs
  useEffect(() => {
    artifactActivatedRef.current = artifactActivated;
  }, [artifactActivated]);

  useEffect(() => {
    activeDiscoveryRef.current =
      activeChapterId === 'exploration' ? activeDiscovery : null;
  }, [activeChapterId, activeDiscovery]);

  // Graceful safety fallback so asset or WebGL stalls never trap the user on the loader
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBootLoading((prev) => reduceBootLoadingState(prev, { webGlReady: true }));
      setIsReady(true);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, []);

  const handleLoadingProgress = useCallback(
    (update: { snapshot?: AssetProgressSnapshot; webGlReady?: boolean }) => {
      setBootLoading((prev) => reduceBootLoadingState(prev, update));
    },
    []
  );

  // Scroll choreography via Lenis + GSAP ScrollTrigger
  useEffect(() => {
    if (webglUnavailable) return;

    let lenis: Lenis | null = null;
    let rafHandle = 0;

    if (!reducedMotion) {
      lenis = new Lenis({
        duration: 1.25,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.4,
      });
      lenisRef.current = lenis;
      lenis.on('scroll', ScrollTrigger.update);

      const updateLenis = (time: number) => {
        lenis?.raf(time);
        rafHandle = requestAnimationFrame(updateLenis);
      };
      rafHandle = requestAnimationFrame(updateLenis);
    }

    const ctx = gsap.context(() => {
      const container = scrollContainerRef.current;
      if (!container) return;

      ScrollTrigger.create({
        trigger: container,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          const p = clamp01(self.progress);
          scrollProgressRef.current = p;
          const pct = Math.max(100 / CHAPTERS.length, p * 100);
          document.documentElement.style.setProperty(
            '--aether-progress',
            `${pct.toFixed(2)}%`
          );
          const resolved = getChapterAtProgress(p).chapter.id;
          setActiveChapterId((prev) => (prev === resolved ? prev : resolved));
        },
      });

      // Controlled sequential chapter text choreography
      const chapterBlocks = gsap.utils.toArray<HTMLElement>('[data-chapter-reveal]');
      chapterBlocks.forEach((block) => {
        const targets = block.querySelectorAll<HTMLElement>('[data-reveal-line]');
        if (targets.length === 0) return;

        if (reducedMotion) {
          gsap.set(targets, { opacity: 1, y: 0 });
          return;
        }

        gsap.fromTo(
          targets,
          { opacity: 0, y: 22 },
          {
            opacity: 1,
            y: 0,
            duration: 0.95,
            stagger: 0.16,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: block,
              start: 'top 72%',
              end: 'bottom 25%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });
    }, scrollContainerRef);

    // Fallback native scroll listener for immediate progress sync even on programmatic scrollTo
    const onNativeScroll = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const p = clamp01(window.scrollY / maxScroll);
      scrollProgressRef.current = p;
      const pct = Math.max(100 / CHAPTERS.length, p * 100);
      document.documentElement.style.setProperty(
        '--aether-progress',
        `${pct.toFixed(2)}%`
      );
      const resolved = getChapterAtProgress(p).chapter.id;
      setActiveChapterId((prev) => (prev === resolved ? prev : resolved));
    };
    onNativeScroll();
    window.addEventListener('scroll', onNativeScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onNativeScroll);
      cancelAnimationFrame(rafHandle);
      lenis?.destroy();
      lenisRef.current = null;
      ctx.revert();
    };
  }, [reducedMotion, webglUnavailable]);

  const handleToggleArtifact = useCallback(() => {
    setArtifactActivated((prev) => {
      const next = !prev;
      artifactActivatedRef.current = next;
      return next;
    });
  }, []);

  const handleTriggerSignalPulse = useCallback(() => {
    signalPulseBurstRef.current = 1.0;
    setSignalPulseBurst((n) => n + 1);
  }, []);

  const handleRotateArtifact = useCallback((deltaRad: number) => {
    artifactYawOffsetRef.current += deltaRad;
  }, []);

  const handleNavigateChapter = useCallback(
    (chapterId: ChapterId) => {
      const target = document.getElementById(`chapter-${chapterId}`);
      if (!target) return;
      const scrollTarget =
        chapterId === 'horizon'
          ? document.documentElement.scrollHeight - window.innerHeight
          : target;
      if (lenisRef.current && !reducedMotion) {
        lenisRef.current.scrollTo(scrollTarget, { offset: 0, duration: 1.35 });
      } else if (typeof scrollTarget === 'number') {
        window.scrollTo({
          top: scrollTarget,
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      } else {
        scrollTarget.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    },
    [reducedMotion]
  );

  const handleReplay = useCallback(() => {
    setArtifactActivated(false);
    artifactActivatedRef.current = false;
    setActiveDiscovery('planet');
    activeDiscoveryRef.current = null;
    artifactYawOffsetRef.current = 0;

    if (lenisRef.current && !reducedMotion) {
      lenisRef.current.scrollTo(0, { duration: 1.6 });
    } else {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }, [reducedMotion]);

  if (webglUnavailable) {
    return (
      <FallbackExperience
        activeDiscovery={activeDiscovery}
        onSelectDiscovery={setActiveDiscovery}
        artifactActivated={artifactActivated}
        onToggleArtifact={handleToggleArtifact}
        signalPulseBurst={signalPulseBurst}
        onTriggerSignalPulse={handleTriggerSignalPulse}
        onReplay={handleReplay}
      />
    );
  }

  return (
    <div
      className="relative min-h-screen bg-[#090B10] text-[#D8DCE3]"
      onMouseOver={(e) => {
        const el = e.target as HTMLElement | null;
        setHoveringInteractive(Boolean(el?.closest('button, a')));
      }}
      onMouseOut={() => setHoveringInteractive(false)}
    >
      {/* Persistent Three.js Spatial Stage */}
      <AetherCanvas
        scrollProgressRef={scrollProgressRef}
        artifactActivatedRef={artifactActivatedRef}
        activeDiscoveryRef={activeDiscoveryRef}
        signalPulseBurstRef={signalPulseBurstRef}
        artifactYawOffsetRef={artifactYawOffsetRef}
        reducedMotion={reducedMotion}
        onReady={() => setIsReady(true)}
        onLoadingProgress={handleLoadingProgress}
        onWebGLUnavailable={() => setWebglUnavailable(true)}
        onArtifactClick={handleToggleArtifact}
        onHoverArtifact={setHoveringArtifact}
      />

      {/* Soft cinematic vignette over canvas edges */}
      <div
        className="aether-vignette pointer-events-none fixed inset-0 z-10"
        aria-hidden="true"
      />

      {/* Minimalist Custom Reticle Cursor */}
      <CustomCursor
        hoveringInteractive={hoveringInteractive}
        hoveringArtifact={hoveringArtifact}
        reducedMotion={reducedMotion}
      />

      {/* Minimal Chapter Navigation */}
      <ChapterNav
        activeChapterId={activeChapterId}
        onNavigateChapter={handleNavigateChapter}
      />

      {/* Cinematic Movie-Poster Loading Experience */}
      <CinematicLoader
        isReady={isReady}
        progress={bootLoading.progress}
        hasDeterminateProgress={bootLoading.hasDeterminateProgress}
        statusLabel={bootLoading.statusLabel}
        reducedMotion={reducedMotion}
      />

      {/* 6-Chapter Scroll Narrative Stage */}
      <main ref={scrollContainerRef} className="relative z-20">
        {/* CHAPTER 01 — ORIGIN */}
        <section
          id="chapter-origin"
          aria-labelledby="heading-origin"
          className="relative flex min-h-screen flex-col justify-end px-5 pb-5 pt-[42svh] sm:px-8 sm:pb-8 md:justify-center md:px-12 md:py-24 lg:px-20"
        >
          <div className="w-full max-w-md md:w-[40%] md:max-w-lg">
            <p className="flex items-center gap-2.5 font-mono-tabular text-[11px] tracking-[0.22em] text-[#929EAD] uppercase">
              <span
                aria-hidden="true"
                className="inline-block h-px w-3.5 bg-[#C7E76B]"
              />
              <span>01 / ORIGIN</span>
            </p>

            <h1
              id="heading-origin"
              className="mt-2.5 font-display text-[1.95rem] font-light leading-[0.98] tracking-[0.02em] text-[#D8DCE3] uppercase sm:mt-4 sm:text-5xl lg:text-[3.75rem] xl:text-[4.35rem]"
            >
              <span className="block">A WORLD</span>
              <span className="block">BEYOND</span>
              <span className="block text-[#929EAD]">THE KNOWN.</span>
            </h1>

            <p className="mt-2.5 max-w-[33ch] text-[13px] leading-relaxed text-[#929EAD] sm:mt-5 sm:text-sm md:text-[15px]">
              Somewhere beyond the known universe, another world awaits.
            </p>

            {/* Primary CTA: BEGIN EXPEDITION */}
            <div className="mt-4 sm:mt-7">
              <button
                type="button"
                data-testid="begin-expedition-btn"
                onClick={() => handleNavigateChapter('descent')}
                className="group inline-flex min-h-[44px] items-center gap-3.5 text-left transition-colors"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C7E76B]/55 bg-[#111925]/60 transition-all duration-300 group-hover:scale-105 group-hover:border-[#C7E76B] group-hover:bg-[#C7E76B]/12 group-active:scale-95">
                  <ArrowRight
                    className="h-4 w-4 text-[#C7E76B] transition-transform duration-300 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
                <span
                  aria-hidden="true"
                  className="h-px w-5 bg-[#D8DCE3]/25 transition-all duration-300 group-hover:w-8 group-hover:bg-[#C7E76B]/80"
                />
                <span className="text-[11px] font-medium tracking-[0.22em] text-[#D8DCE3] uppercase transition-colors duration-200 group-hover:text-[#C7E76B] whitespace-nowrap shrink-0">
                  BEGIN EXPEDITION
                </span>
              </button>
            </div>
          </div>

          {/* Editorial Metadata Strip */}
          <dl className="mt-4 grid grid-cols-3 gap-x-4 border-t border-[#D8DCE3]/12 pt-3 sm:mt-7 sm:max-w-md sm:gap-x-6 sm:pt-4 md:absolute md:bottom-10 md:left-12 md:mt-0 md:w-auto lg:left-20">
            <div>
              <dt className="font-mono-tabular text-[10px] tracking-[0.18em] text-[#738091] uppercase">
                EXOPLANET
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-[11px] tracking-[0.12em] text-[#D8DCE3] uppercase sm:text-xs">
                AETHER-IV
              </dd>
            </div>
            <div className="border-l border-[#D8DCE3]/10 pl-3 sm:pl-5">
              <dt className="font-mono-tabular text-[10px] tracking-[0.18em] text-[#738091] uppercase">
                DISTANCE
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-[11px] tracking-[0.12em] text-[#D8DCE3] uppercase sm:text-xs">
                4.2 LY
              </dd>
            </div>
            <div className="border-l border-[#D8DCE3]/10 pl-3 sm:pl-5">
              <dt className="font-mono-tabular text-[10px] tracking-[0.18em] text-[#738091] uppercase">
                STATUS
              </dt>
              <dd className="mt-0.5 font-mono-tabular text-[11px] tracking-[0.12em] text-[#D8DCE3] uppercase sm:text-xs">
                UNKNOWN
              </dd>
            </div>
          </dl>
        </section>

        {/* CHAPTER 02 — DESCENT */}
        <section
          id="chapter-descent"
          data-chapter-reveal
          aria-labelledby="heading-descent"
          className="relative min-h-[148vh]"
        >
          <div className="sticky top-0 flex min-h-screen w-full items-start justify-start px-6 pt-20 pb-8 md:items-center md:px-14 md:pt-0 lg:px-20">
            <div className="max-w-sm space-y-2.5 text-left [text-shadow:0_2px_20px_rgba(9,11,16,0.95)] md:max-w-[38%] md:-translate-y-4 md:space-y-5">
              <p
                data-reveal-line
                className="font-mono-tabular text-[11px] tracking-[0.22em] text-[#929EAD] uppercase"
              >
                02 / DESCENT
              </p>
              <h2
                id="heading-descent"
                data-reveal-line
                className="font-display text-3xl font-light leading-[1.06] tracking-[0.02em] text-[#D8DCE3] uppercase sm:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                Through the upper blue veil.
              </h2>
              <p
                data-reveal-line
                className="text-sm leading-relaxed text-[#929EAD] md:text-base"
              >
                Gravity pulls the vessel into a high-altitude silicate thermosphere.
                Ice bands shear across the hull as orbital twilight yields to the
                unmapped surface below.
              </p>
              <p
                data-reveal-line
                className="font-mono-tabular text-[11px] tracking-[0.2em] text-[#929EAD]/85 uppercase"
              >
                Altitude 120 km · Atmospheric Entry
              </p>
            </div>
          </div>
        </section>

        {/* CHAPTER 03 — THE UNKNOWN */}
        <section
          id="chapter-unknown"
          data-chapter-reveal
          aria-labelledby="heading-unknown"
          className="relative flex min-h-[120vh] items-end px-6 pb-24 pt-24 md:items-center md:px-14 lg:px-24"
        >
          <div className="max-w-2xl space-y-6 [text-shadow:0_2px_14px_rgba(9,11,16,0.85)]">
            <p
              data-reveal-line
              className="font-mono-tabular text-[11px] tracking-[0.22em] text-[#B8C2CF] uppercase"
            >
              03 / THE UNKNOWN
            </p>
            <h2
              id="heading-unknown"
              data-reveal-line
              className="font-display text-4xl font-light leading-[1.04] tracking-[0.03em] text-[#D8DCE3] uppercase sm:text-5xl lg:text-6xl"
              style={{ textWrap: 'balance' }}
            >
              WE ARE NOT THE FIRST TO ARRIVE.
            </h2>
            <p
              data-reveal-line
              className="max-w-md text-sm leading-relaxed text-[#B2BDC9] md:text-base"
            >
              Monumental basalt ridges rise out of the nocturnal mist while
              magnetic monolith fragments hang suspended above the canyon floor.
            </p>
          </div>
        </section>

        {/* CHAPTER 04 — THE SIGNAL */}
        <section
          id="chapter-signal"
          data-chapter-reveal
          aria-labelledby="heading-signal"
          className="relative flex min-h-[120vh] items-end px-6 pb-20 pt-24 md:items-center md:px-14 lg:px-24"
        >
          <div className="max-w-lg space-y-6">
            <p
              data-reveal-line
              className="font-mono-tabular text-[11px] tracking-[0.22em] text-[#929EAD] uppercase"
            >
              04 / THE SIGNAL
            </p>
            <h2
              id="heading-signal"
              data-reveal-line
              className="font-display text-4xl font-light leading-[1.05] tracking-[0.03em] text-[#D8DCE3] uppercase sm:text-5xl lg:text-6xl"
              style={{ textWrap: 'balance' }}
            >
              SOMETHING WAS LEFT BEHIND.
            </h2>
            <p
              data-reveal-line
              className="text-sm leading-relaxed text-[#929EAD] md:text-base"
            >
              Anchored inside the central basin sits an ancient three-pylon
              structure. Touch the relic directly or engage the harmonic trigger
              to awaken its suspended core.
            </p>

            <div data-reveal-line className="flex flex-wrap items-center gap-5 pt-2">
              <button
                type="button"
                data-testid="artifact-activate-btn"
                onClick={handleToggleArtifact}
                className={`flex min-h-[44px] items-center gap-3 border px-6 py-3 text-xs font-medium tracking-[0.2em] uppercase transition-all duration-300 whitespace-nowrap shrink-0 ${
                  artifactActivated
                    ? 'border-[#C7E76B] bg-[#C7E76B]/15 text-[#D8DCE3]'
                    : 'border-[#D8DCE3]/30 bg-[#111925]/80 text-[#D8DCE3] hover:border-[#C7E76B]'
                }`}
              >
                <Radio
                  className={`h-3.5 w-3.5 transition-colors ${
                    artifactActivated ? 'text-[#C7E76B]' : 'text-[#929EAD]'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {artifactActivated ? 'Resonance Active' : 'Activate Artifact'}
                </span>
              </button>

              <span className="font-mono-tabular text-[11px] tracking-[0.16em] text-[#738091] uppercase">
                {artifactActivated
                  ? 'Amber harmonic locked · 432.08 MHz'
                  : 'Dormant state · Click relic or trigger'}
              </span>
            </div>
          </div>
        </section>

        {/* CHAPTER 05 — EXPLORATION */}
        <section
          id="chapter-exploration"
          aria-label="Chapter 05 — Exploration"
          className="relative flex min-h-[120vh] items-end justify-start px-4 pb-8 pt-20 md:items-center md:justify-end md:px-14 md:pb-16 md:pt-24 lg:px-24"
        >
          <ExplorationPanel
            activeDiscovery={activeDiscovery}
            onSelectDiscovery={setActiveDiscovery}
            signalPulseBurst={signalPulseBurst}
            onTriggerSignalPulse={handleTriggerSignalPulse}
            artifactActivated={artifactActivated}
            onToggleArtifact={handleToggleArtifact}
            onRotateArtifact={handleRotateArtifact}
            reducedMotion={reducedMotion}
          />
        </section>

        {/* CHAPTER 06 — HORIZON */}
        <section
          id="chapter-horizon"
          data-chapter-reveal
          aria-labelledby="heading-horizon"
          className="relative flex min-h-[115vh] flex-col justify-between px-6 pb-12 pt-32 md:px-14 lg:px-24"
        >
          <div className="my-auto max-w-3xl space-y-6 [text-shadow:0_2px_16px_rgba(9,11,16,0.85)]">
            <p
              data-reveal-line
              className="font-mono-tabular text-[11px] tracking-[0.22em] text-[#C5CDD8] uppercase"
            >
              06 / HORIZON
            </p>
            <h2
              id="heading-horizon"
              data-reveal-line
              className="font-display text-4xl font-light leading-[1.04] tracking-[0.03em] text-[#D8DCE3] uppercase sm:text-6xl lg:text-7xl"
              style={{ textWrap: 'balance' }}
            >
              THE UNIVERSE IS NOT FINISHED SURPRISING US.
            </h2>
            <p
              data-reveal-line
              className="max-w-md text-sm leading-relaxed text-[#B2BDC9] md:text-base"
            >
              Above the obsidian range, first light breaks across the rim. The
              signal continues, patient and luminous against the dawn.
            </p>

            <div data-reveal-line className="pt-4">
              <button
                type="button"
                data-testid="replay-experience-btn"
                onClick={handleReplay}
                className="flex min-h-[44px] items-center gap-3 border border-[#D8DCE3]/30 bg-[#111925]/75 px-6 py-3 text-xs font-medium tracking-[0.22em] text-[#D8DCE3] uppercase transition-colors hover:border-[#C7E76B] hover:bg-[#C7E76B]/12 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#C7E76B]" aria-hidden="true" />
                <span>Replay Experience</span>
              </button>
            </div>
          </div>

          <footer className="flex flex-col gap-3 border-t border-[#D8DCE3]/12 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono-tabular text-[11px] tracking-[0.22em] text-[#929EAD] uppercase">
              AETHER — AN EXPERIMENT IN DIGITAL WORLDS.
            </p>
            <p className="font-mono-tabular text-[11px] tracking-[0.18em] text-[#738091]">
              {CHAPTERS.length} Chapters · Interactive 3D Expedition
            </p>
          </footer>
        </section>
      </main>
    </div>
  );
}
