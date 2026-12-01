import { useEffect, useRef, useState } from 'react';

interface CustomCursorProps {
  hoveringInteractive: boolean;
  hoveringArtifact: boolean;
  reducedMotion: boolean;
}

export function CustomCursor({
  hoveringInteractive,
  hoveringArtifact,
  reducedMotion,
}: CustomCursorProps) {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (!finePointer || reducedMotion) {
      setEnabled(false);
      document.body.classList.remove('custom-cursor-active');
      return;
    }

    setEnabled(true);
    document.body.classList.add('custom-cursor-active');

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      }
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.18;
      currentY += (targetY - currentY) * 0.18;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      document.body.classList.remove('custom-cursor-active');
    };
  }, [reducedMotion]);

  if (!enabled) return null;

  const expanded = hoveringInteractive || hoveringArtifact;

  return (
    <div className="pointer-events-none fixed inset-0 z-50" aria-hidden="true">
      <div
        ref={ringRef}
        className={`fixed left-0 top-0 rounded-full border transition-[width,height,border-color] duration-200 ease-out ${
          hoveringArtifact
            ? 'h-12 w-12 border-[#C7E76B]'
            : expanded
              ? 'h-9 w-9 border-[#C7E76B]/70'
              : 'h-6 w-6 border-[#D8DCE3]/35'
        }`}
      />
      <div
        ref={dotRef}
        className={`fixed left-0 top-0 h-1 w-1 rounded-full transition-colors duration-150 ${
          hoveringArtifact || expanded ? 'bg-[#C7E76B]' : 'bg-[#D8DCE3]'
        }`}
      />
    </div>
  );
}
