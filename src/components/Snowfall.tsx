import React, { useEffect, useRef } from 'react';

const AREA_PER_FLAKE = 11000; // px² of screen for each flake
const MAX_FLAKES = 170;
const MAX_WIND = 260;         // px per second
const WIND_FADE_SECONDS = 1.4;

interface Flake {
  x: number;
  y: number;
  radius: number;
  fallSpeed: number;
  sway: number;
  phase: number;
  opacity: number;
}

function createFlake(width: number, height: number): Flake {
  const depth = Math.random(); // 0 = far away, 1 = close: closer flakes are bigger, faster and clearer
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    radius: 1 + depth * 2.2,
    fallSpeed: 28 + depth * 50,
    sway: 6 + Math.random() * 12,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.35 + depth * 0.5
  };
}

const wrap = (value: number, max: number) => ((value % max) + max) % max;

/** Snow over the whole page. Moving the mouse makes wind that carries the flakes the same way. */
export const Snowfall: React.FC<{ darkMode: boolean }> = ({ darkMode }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorRef = useRef('');
  // White flakes would be invisible on the light theme, so they are ice blue there
  colorRef.current = darkMode ? '#ffffff' : '#7fb2dc';

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let wind = 0;
    let targetWind = 0;
    let lastPointer: { x: number; time: number } | null = null;
    let lastFrame = performance.now();
    let frameId = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const oldWidth = width || window.innerWidth;
      const oldHeight = height || window.innerHeight;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      const count = Math.min(MAX_FLAKES, Math.round((width * height) / AREA_PER_FLAKE));
      flakes = Array.from({ length: count }, (_, i) =>
        flakes[i]
          ? { ...flakes[i], x: (flakes[i].x / oldWidth) * width, y: (flakes[i].y / oldHeight) * height }
          : createFlake(width, height)
      );
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (lastPointer) {
        const seconds = Math.max((e.timeStamp - lastPointer.time) / 1000, 0.008);
        // After a pause the pointer may be somewhere else entirely; that jump is not a gust
        if (seconds < 0.25) {
          const push = ((e.clientX - lastPointer.x) / seconds) * 0.35;
          targetWind = Math.max(-MAX_WIND, Math.min(MAX_WIND, targetWind * 0.7 + push * 0.3));
        }
      }
      lastPointer = { x: e.clientX, time: e.timeStamp };
    };

    const draw = (now: number) => {
      // Capped so flakes don't leap after the tab was in the background
      const dt = Math.min((now - lastFrame) / 1000, 0.05);
      lastFrame = now;
      targetWind *= Math.exp(-dt / WIND_FADE_SECONDS);
      wind += (targetWind - wind) * Math.min(1, dt * 5);

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = colorRef.current;
      for (const flake of flakes) {
        const closeness = flake.radius / 3.2;
        flake.phase += dt;
        flake.x += (wind * (0.4 + closeness * 0.6) + Math.sin(flake.phase) * flake.sway) * dt;
        flake.y += flake.fallSpeed * dt;

        const margin = flake.radius * 2;
        if (flake.y > height + margin) {
          flake.y = -margin;
          flake.x = Math.random() * width;
        }
        flake.x = wrap(flake.x + margin, width + margin * 2) - margin;

        ctx.globalAlpha = flake.opacity;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      frameId = requestAnimationFrame(draw);
    };

    resize();
    frameId = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      id="snowfall"
      aria-hidden="true"
      data-html2canvas-ignore="true"
      className="fixed inset-0 z-40 w-full h-full pointer-events-none no-print"
    />
  );
};
