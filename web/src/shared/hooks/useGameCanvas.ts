import { useEffect, useRef, type RefObject } from "react";

interface UseGameCanvasCallbacks {
  onResize: (width: number, height: number, dpr: number) => void;
  onFrame: (ctx: CanvasRenderingContext2D, dt: number, dpr: number) => void;
}

export function useGameCanvas(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  callbacks: UseGameCanvasCallbacks
): void {
  const callbacksRef = useRef(callbacks);

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let dpr = 1;
    const syncSize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth || window.innerWidth;
      const height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      callbacksRef.current.onResize(width, height, dpr);
    };

    syncSize();
    window.addEventListener("resize", syncSize);

    let rafId = 0;
    let lastTs = 0;

    const loop = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      callbacksRef.current.onFrame(ctx, dt, dpr);
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncSize);
    };
  }, [canvasRef]);
}
