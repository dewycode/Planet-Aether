import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { CHAPTERS, ChapterId } from '../core/expedition';

interface ChapterNavProps {
  activeChapterId: ChapterId;
  onNavigateChapter: (chapterId: ChapterId) => void;
}

const SHORT_TITLES: Record<ChapterId, string> = {
  origin: 'ORIGIN',
  descent: 'DESCENT',
  unknown: 'UNKNOWN',
  signal: 'SIGNAL',
  exploration: 'EXPLORATION',
  horizon: 'HORIZON',
};

export function ChapterNav({
  activeChapterId,
  onNavigateChapter,
}: ChapterNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeIndex = Math.max(
    0,
    CHAPTERS.findIndex((c) => c.id === activeChapterId)
  );
  const activeChapter = CHAPTERS[activeIndex] ?? CHAPTERS[0];
  const defaultProgress = ((activeIndex + 1) / CHAPTERS.length) * 100;

  const handleSelect = (chapterId: ChapterId) => {
    setMobileMenuOpen(false);
    onNavigateChapter(chapterId);
  };

  return (
    <>
      {/* Minimalist Editorial Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 bg-[#090B10]/95 backdrop-blur-sm md:bg-transparent md:backdrop-blur-none md:bg-gradient-to-b md:from-[#090B10]/92 md:via-[#090B10]/65 md:to-transparent">
        <div className="flex items-center justify-between gap-6 border-b border-[#D8DCE3]/[0.08] px-5 py-3.5 md:px-10 md:py-5">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#chapter-origin"
            onClick={(e) => {
              e.preventDefault();
              handleSelect('origin');
            }}
            className="pointer-events-auto font-display text-sm font-normal tracking-[0.28em] text-[#D8DCE3] transition-opacity hover:opacity-75 whitespace-nowrap shrink-0"
          >
            AETHER
          </a>

          {/* Zone 2 (Desktop): 6 Single-Line Chapter Links */}
          <nav
            aria-label="Expedition chapters"
            className="pointer-events-auto hidden md:flex items-center gap-5 lg:gap-7"
          >
            {CHAPTERS.map((ch) => {
              const isActive = ch.id === activeChapterId;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelect(ch.id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`group relative flex items-center gap-1.5 py-1.5 text-[11px] tracking-[0.18em] uppercase transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#D8DCE3]'
                      : 'text-[#738091] hover:text-[#D8DCE3]'
                  }`}
                >
                  <span
                    className={`font-mono-tabular text-[10px] transition-colors ${
                      isActive ? 'text-[#C7E76B]' : 'text-[#738091]/80'
                    }`}
                  >
                    {ch.code}
                  </span>
                  <span>{SHORT_TITLES[ch.id]}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-px h-px transition-all duration-300 ${
                      isActive
                        ? 'bg-[#C7E76B] opacity-100'
                        : 'bg-[#D8DCE3]/30 opacity-0 group-hover:opacity-60'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Chapter Counter + Mobile Accessible Menu Toggle */}
          <div className="pointer-events-auto flex items-center gap-3 shrink-0">
            <span
              aria-hidden="true"
              className="hidden h-3.5 w-px bg-[#D8DCE3]/15 md:block"
            />
            <span
              aria-label={`Chapter ${activeChapter.code} of 06`}
              className="font-mono-tabular text-[11px] tracking-[0.18em] text-[#D8DCE3] whitespace-nowrap shrink-0"
            >
              {activeChapter.code}{' '}
              <span className="text-[#738091]">/ 0{CHAPTERS.length}</span>
            </span>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-chapter-drawer"
              aria-label={
                mobileMenuOpen ? 'Close chapter menu' : 'Open chapter menu'
              }
              className="flex h-10 w-10 items-center justify-center border border-[#D8DCE3]/15 bg-[#111925]/85 text-[#D8DCE3] transition-colors hover:border-[#C7E76B]/60 md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4 text-[#C7E76B]" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Fine progress line beneath header */}
        <div
          className="relative h-px w-full bg-[#D8DCE3]/[0.06]"
          aria-hidden="true"
        >
          <div
            className="h-full bg-[#C7E76B]/85 transition-[width] duration-300 ease-out"
            style={{
              width: `var(--aether-progress, ${defaultProgress.toFixed(2)}%)`,
            }}
          />
        </div>

        {/* Accessible Mobile Chapter Menu Drawer */}
        {mobileMenuOpen && (
          <nav
            id="mobile-chapter-drawer"
            aria-label="Mobile expedition chapters"
            className="pointer-events-auto border-b border-[#D8DCE3]/12 bg-[#111925]/96 px-5 py-3 md:hidden"
          >
            <div className="grid grid-cols-2 gap-1.5">
              {CHAPTERS.map((ch) => {
                const isActive = ch.id === activeChapterId;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleSelect(ch.id)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`flex min-h-[44px] items-center justify-between border px-3 py-2 text-left text-[11px] tracking-[0.16em] uppercase transition-colors ${
                      isActive
                        ? 'border-[#C7E76B]/60 bg-[#1A2431] text-[#D8DCE3]'
                        : 'border-[#D8DCE3]/10 bg-transparent text-[#929EAD] hover:border-[#D8DCE3]/25 hover:text-[#D8DCE3]'
                    }`}
                  >
                    <span className="truncate">{SHORT_TITLES[ch.id]}</span>
                    <span
                      className={`font-mono-tabular text-[10px] ${
                        isActive ? 'text-[#C7E76B]' : 'text-[#738091]'
                      }`}
                    >
                      {ch.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Desktop Right-Edge Minimal Progress Rail */}
      <aside
        aria-label="Chapter progress"
        className="pointer-events-none fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 lg:flex flex-col items-end gap-3"
      >
        {CHAPTERS.map((ch) => {
          const isActive = ch.id === activeChapterId;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleSelect(ch.id)}
              aria-label={`Chapter ${ch.code} — ${ch.title}`}
              className="pointer-events-auto group flex items-center gap-3 py-1"
            >
              <span
                className={`font-mono-tabular text-[10px] tracking-[0.18em] uppercase transition-opacity duration-200 ${
                  isActive
                    ? 'text-[#C7E76B] opacity-100'
                    : 'text-[#738091] opacity-0 group-hover:opacity-90'
                }`}
              >
                {ch.code}
              </span>
              <span
                className={`block h-px transition-all duration-300 ${
                  isActive
                    ? 'w-7 bg-[#C7E76B]'
                    : 'w-3 bg-[#D8DCE3]/25 group-hover:w-5 group-hover:bg-[#D8DCE3]/60'
                }`}
              />
            </button>
          );
        })}
      </aside>
    </>
  );
}
