import { useEffect, useState } from 'react';
import posterLandscapeJpg from '../assets/images/aether_poster_landscape_1796064725636.jpg';
import posterLandscapeWebp from '../assets/images/aether_poster_landscape.webp';
import posterPortraitJpg from '../assets/images/aether_poster_portrait_1796064725755.jpg';
import posterPortraitWebp from '../assets/images/aether_poster_portrait.webp';

export interface CinematicLoaderProps {
  isReady: boolean;
  progress: number;
  hasDeterminateProgress: boolean;
  statusLabel: string;
  reducedMotion: boolean;
}

const RING_RADIUS = 19;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function CinematicLoader({
  isReady,
  progress,
  hasDeterminateProgress,
  statusLabel,
  reducedMotion,
}: CinematicLoaderProps) {
  const [unmounted, setUnmounted] = useState(() => isReady);
  const [posterError, setPosterError] = useState(false);

  useEffect(() => {
    if (!isReady) {
      setUnmounted(false);
      return;
    }
    const timeoutMs = reducedMotion ? 360 : 1020;
    const timer = window.setTimeout(() => {
      setUnmounted(true);
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [isReady, reducedMotion]);

  if (unmounted) return null;

  const clamped = Math.max(0, Math.min(1, progress));
  const pct = Math.round(clamped * 100);
  const showDeterminate = hasDeterminateProgress && pct > 0;
  const dashOffset = RING_CIRCUMFERENCE * (1 - (showDeterminate ? clamped : 0.28));

  return (
    <div
      data-testid="cinematic-loader"
      data-ready={String(isReady)}
      aria-hidden={isReady}
      className={`fixed inset-0 z-40 overflow-hidden bg-[#060911] select-none transition-opacity ${
        reducedMotion
          ? 'duration-300 ease-out'
          : 'duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
      } ${isReady ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
    >
      {/* Lightweight styled CSS cosmic horizon backdrop (renders instantaneously at frame 0 & acts as zero-broken-image base) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_62%,rgba(215,186,137,0.16)_0%,rgba(29,51,86,0.22)_34%,rgba(6,9,17,0.98)_76%)]"
      />

      {/* Responsive Movie-Poster Key Art Layer (no text baked into artwork) */}
      {!posterError ? (
        <picture
          aria-hidden="true"
          className={`absolute inset-0 block h-full w-full transition-transform ${
            reducedMotion
              ? 'duration-300'
              : 'duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
          } ${isReady && !reducedMotion ? 'scale-[1.022]' : 'scale-100'}`}
        >
          <source media="(orientation: portrait)" srcSet={posterPortraitWebp} type="image/webp" />
          <source media="(orientation: portrait)" srcSet={posterPortraitJpg} type="image/jpeg" />
          <source media="(orientation: landscape)" srcSet={posterLandscapeWebp} type="image/webp" />
          <img
            src={posterLandscapeJpg}
            alt="A lone explorer overlooking an illuminated exoplanet horizon"
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            onError={() => setPosterError(true)}
            className="h-full w-full object-cover portrait:object-[50%_58%] landscape:object-[64%_54%]"
          />
        </picture>
      ) : (
        /* Inline SVG Fallback Horizon Silhouette if image decode ever fails */
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-90"
        >
          <defs>
            <radialGradient id="aetherFallbackRim" cx="56%" cy="62%" r="42%">
              <stop offset="0%" stopColor="#E6C896" stopOpacity="0.48" />
              <stop offset="48%" stopColor="#325382" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#060911" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="900" fill="url(#aetherFallbackRim)" />
          <circle cx="670" cy="790" r="390" fill="#0B111C" stroke="#D7BA89" strokeOpacity="0.35" strokeWidth="2" />
          <path d="M0 900 L0 770 L280 735 L520 760 L660 695 L770 725 L980 680 L1200 735 L1200 900 Z" fill="#070A11" />
          <path d="M685 696 L689 658 L695 654 L701 658 L704 695 Z" fill="#131A26" stroke="#D7BA89" strokeOpacity="0.45" strokeWidth="1" />
          <circle cx="695" cy="648" r="5.5" fill="#131A26" stroke="#D7BA89" strokeOpacity="0.55" strokeWidth="1" />
        </svg>
      )}

      {/* Measured Contrast Scrims for Typography Legibility across Portrait & Landscape */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#05070E]/80 via-[#05070E]/15 to-[#05070E]/88"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden landscape:block bg-gradient-to-r from-[#05070E]/75 via-[#05070E]/20 to-transparent"
      />

      {/* Movie-Poster Typography & Integrated Loading Overlay */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between px-[clamp(1.35rem,5vw,5.5rem)] pt-[clamp(2rem,6.5svh,4.75rem)] pb-[clamp(1.5rem,5svh,3.25rem)] portrait:items-center portrait:text-center landscape:items-start landscape:text-left landscape:max-h-full [@media(orientation:landscape)_and_(max-height:520px)]:pt-4 [@media(orientation:landscape)_and_(max-height:520px)]:pb-4">
        {/* Upper Region: Brand Lockup & Editorial Tagline */}
        <div className="max-w-xl portrait:flex portrait:flex-col portrait:items-center landscape:pt-[clamp(0.25rem,3svh,2.25rem)]">
          {/* Official Brand Title */}
          <h1 className="font-display text-[clamp(2.25rem,7.8vw,4.65rem)] [@media(orientation:landscape)_and_(max-height:520px)]:text-[2rem] font-light leading-none tracking-[0.38em] text-[#EEF2F7] uppercase drop-shadow-[0_2px_20px_rgba(195,214,242,0.2)] pl-[0.38em] landscape:pl-0">
            AETHER
          </h1>

          {/* Subtitle */}
          <div className="mt-[clamp(0.65rem,1.4svh,1rem)] flex items-center gap-3">
            <span
              aria-hidden="true"
              className="hidden h-px w-6 bg-[#D7BA89]/55 portrait:block"
            />
            <p className="font-display text-[clamp(0.65rem,1.6vw,0.82rem)] font-normal tracking-[0.42em] text-[#9FB0C4] uppercase pl-[0.42em] landscape:pl-0">
              BEYOND THE HORIZON
            </p>
            <span
              aria-hidden="true"
              className="h-px w-6 bg-[#D7BA89]/55"
            />
          </div>

          {/* Movie-Poster Editorial Tagline */}
          <p className="mt-[clamp(1.35rem,3.8svh,2.75rem)] [@media(orientation:landscape)_and_(max-height:520px)]:mt-3 font-serif-editorial text-[clamp(1.05rem,2.6vw,1.65rem)] [@media(orientation:landscape)_and_(max-height:520px)]:text-[1rem] font-light leading-[1.42] tracking-[0.22em] uppercase">
            <span className="block text-[#D0D7E3]/92">A JOURNEY BEYOND</span>
            <span className="mt-0.5 block text-[#D7BA89]">OUR WORLD</span>
          </p>
        </div>

        {/* Bottom Region: Minimal Circular Orbital Loader & Real Status */}
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-3 portrait:items-center landscape:items-start [@media(orientation:landscape)_and_(max-height:520px)]:gap-1.5"
        >
          <div className="flex items-center gap-3.5 portrait:flex-col portrait:gap-2.5 landscape:flex-row">
            {/* Minimal Circular Loading Indicator */}
            <div className="relative flex h-11 w-11 items-center justify-center [@media(orientation:landscape)_and_(max-height:520px)]:h-9 [@media(orientation:landscape)_and_(max-height:520px)]:w-9">
              <svg
                viewBox="0 0 44 44"
                className={`h-full w-full ${
                  !showDeterminate && !reducedMotion
                    ? 'animate-aether-orbit'
                    : '-rotate-90'
                }`}
                aria-hidden="true"
              >
                <circle
                  cx="22"
                  cy="22"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="rgba(216, 220, 227, 0.16)"
                  strokeWidth="1.25"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#D7BA89"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={dashOffset}
                  className={
                    showDeterminate
                      ? 'transition-[stroke-dashoffset] duration-300 ease-out'
                      : ''
                  }
                />
              </svg>
              {showDeterminate && (
                <span className="font-mono-tabular absolute text-[9px] font-medium tracking-[0.06em] text-[#D7BA89]">
                  {pct}
                </span>
              )}
            </div>

            <div className="flex flex-col portrait:items-center landscape:items-start">
              <p className="font-mono-tabular text-[10px] tracking-[0.28em] text-[#B8C3D2] uppercase">
                {statusLabel}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
