import { useEffect, useRef } from 'react';

interface SignalVisualizerProps {
  pulseBurst: number;
  reducedMotion: boolean;
}

export function SignalVisualizer({ pulseBurst, reducedMotion }: SignalVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef(pulseBurst);
  pulseRef.current = pulseBurst;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = 0;
    let last = performance.now();

    const draw = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reducedMotion) {
        time += dt;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth || 320;
      const height = canvas.clientHeight || 112;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Subtle horizon baseline
      ctx.strokeStyle = 'rgba(212, 220, 230, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.5);
      ctx.lineTo(width, height * 0.5);
      ctx.stroke();

      const ampScale = 1 + pulseRef.current * 0.9;

      // Secondary harmonic slate-blue wave
      ctx.strokeStyle = 'rgba(125, 162, 200, 0.55)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 3) {
        const nx = x / width;
        const envelope = Math.sin(nx * Math.PI);
        const y =
          height * 0.5 +
          Math.sin(nx * 18 - time * 2.1) * 14 * envelope * ampScale +
          Math.cos(nx * 31 + time * 1.4) * 5 * envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Primary amber carrier harmonic
      ctx.strokeStyle = 'rgba(217, 138, 60, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 2) {
        const nx = x / width;
        const envelope = Math.pow(Math.sin(nx * Math.PI), 1.3);
        const y =
          height * 0.5 +
          Math.sin(nx * 12 + time * 3.2) * 20 * envelope * ampScale +
          Math.sin(nx * 29 - time * 5.0) * 6 * envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.restore();

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="h-28 w-full border border-[#D4DCE6]/15 bg-[#070B12]/90"
      aria-label="Animated harmonic carrier signal waveform"
    />
  );
}
