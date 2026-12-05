"use client";

import React, { memo, useEffect, useRef } from "react";

type TargetKey =
  | "back"
  | "poster"
  | "title"
  | "validity"
  | "description"
  | "about"
  | "interest"
  | "city"
  | "area"
  | "join";

interface MeasuredTarget {
  key: TargetKey;
  el: HTMLElement;
  docLeft: number;
  docTop: number;
  width: number;
  height: number;
  startSec: number;
  endSec: number;
}

interface Particle {
  isAmbient: boolean;
  targetKey: TargetKey | null;
  relX: number;
  relY: number;
  jitterX: number;
  jitterY: number;
  band: number;
  phase: number;
  speed: number;
  amp: number;
  size: number;
  baseAlpha: number;
  color: string;
  swirlRadius: number;
  swirlTurns: number;
  driftX: number;
  driftY: number;
  seed: number;
}

const TARGET_WINDOWS: Record<TargetKey, [number, number]> = {
  back: [0.35, 1.2],
  poster: [0.35, 1.4],
  title: [0.48, 1.48],
  validity: [0.72, 1.68],
  description: [0.85, 1.82],
  about: [0.95, 1.82],
  interest: [1.05, 1.98],
  city: [1.12, 2.04],
  area: [1.18, 2.1],
  join: [1.3, 2.25],
};

const PALETTE: Array<{ color: string; weight: number }> = [
  { color: "56, 189, 248", weight: 28 },
  { color: "59, 130, 246", weight: 22 },
  { color: "34, 211, 238", weight: 16 },
  { color: "103, 232, 249", weight: 8 },
  { color: "139, 92, 246", weight: 12 },
  { color: "168, 85, 247", weight: 10 },
  { color: "217, 70, 239", weight: 4 },
];

const TOTAL_PALETTE_WEIGHT = PALETTE.reduce((acc, p) => acc + p.weight, 0);

function pickColor(): string {
  let r = Math.random() * TOTAL_PALETTE_WEIGHT;
  for (const item of PALETTE) {
    r -= item.weight;
    if (r <= 0) return item.color;
  }
  return PALETTE[0].color;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

function sampleWavePoint(
  band: number,
  phase: number,
  tSec: number,
  speed: number,
  amp: number,
  vw: number,
  vh: number
): { x: number; y: number } {
  const progress = ((phase + tSec * speed) % 1.2 + 1.2) % 1.2 - 0.1;
  const x = progress * vw;

  const baseSlope = band === 0 ? 0.68 - progress * 0.28 : band === 1 ? 0.48 + progress * 0.14 : 0.78 - progress * 0.42;
  const wave1 = Math.sin(progress * Math.PI * 2.4 + tSec * 1.15 + band * 1.7) * (0.08 + amp * 0.06);
  const wave2 = Math.cos(progress * Math.PI * 4.1 - tSec * 0.85 + phase * 3.0) * (0.035 + amp * 0.03);
  const y = (baseSlope + wave1 + wave2) * vh;

  return { x, y };
}

function measureTargets(root: HTMLElement): Record<TargetKey, MeasuredTarget> {
  const out = {} as Record<TargetKey, MeasuredTarget>;
  const sx = window.scrollX || 0;
  const sy = window.scrollY || 0;
  const nodes = root.querySelectorAll<HTMLElement>("[data-particle-target]");

  nodes.forEach((el) => {
    const key = el.getAttribute("data-particle-target") as TargetKey | null;
    if (!key || !(key in TARGET_WINDOWS)) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const [startSec, endSec] = TARGET_WINDOWS[key];
    out[key] = {
      key,
      el,
      docLeft: rect.left + sx,
      docTop: rect.top + sy,
      width: rect.width,
      height: rect.height,
      startSec,
      endSec,
    };
  });

  return out;
}

function computeBudget(vw: number): { total: number; ambientRatio: number } {
  const cores =
    typeof navigator !== "undefined" && navigator.hardwareConcurrency
      ? navigator.hardwareConcurrency
      : 4;
  const lowPower = cores <= 4;

  if (vw < 480) {
    return { total: lowPower ? 580 : 820, ambientRatio: 0.24 };
  }
  if (vw < 768) {
    return { total: lowPower ? 800 : 1100, ambientRatio: 0.22 };
  }
  if (vw < 1200) {
    return { total: lowPower ? 1150 : 1550, ambientRatio: 0.2 };
  }
  return { total: lowPower ? 1450 : 2100, ambientRatio: 0.18 };
}

function createTargetOffset(): {
  relX: number;
  relY: number;
  jitterX: number;
  jitterY: number;
} {
  const onPerimeter = Math.random() < 0.68;
  if (onPerimeter) {
    const side = Math.floor(Math.random() * 4);
    const along = Math.random();
    if (side === 0) return { relX: along, relY: 0, jitterX: (Math.random() - 0.5) * 8, jitterY: (Math.random() - 0.5) * 6 };
    if (side === 1) return { relX: 1, relY: along, jitterX: (Math.random() - 0.5) * 6, jitterY: (Math.random() - 0.5) * 8 };
    if (side === 2) return { relX: along, relY: 1, jitterX: (Math.random() - 0.5) * 8, jitterY: (Math.random() - 0.5) * 6 };
    return { relX: 0, relY: along, jitterX: (Math.random() - 0.5) * 6, jitterY: (Math.random() - 0.5) * 8 };
  }
  return {
    relX: 0.06 + Math.random() * 0.88,
    relY: 0.1 + Math.random() * 0.8,
    jitterX: (Math.random() - 0.5) * 10,
    jitterY: (Math.random() - 0.5) * 10,
  };
}

interface RingParticleEntryProps {
  ringId: string | null;
  ready: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

const ASSEMBLY_COMPLETE_SEC = 2.8;

const RingParticleEntry = memo(function RingParticleEntry({
  ringId,
  ready,
  containerRef,
}: RingParticleEntryProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRingRef = useRef<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const root = containerRef.current;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      if (root) {
        root.setAttribute("data-assembled", "true");
      }
      canvas.style.zIndex = "0";
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();

    // Waiting for ring data -> Stage 1 empty cosmic particle field
    if (!ready || !ringId || !root) {
      const { total } = computeBudget(vw);
      const waitCount = Math.min(total, 950);
      const particles: Particle[] = Array.from({ length: waitCount }, () => ({
        isAmbient: true,
        targetKey: null,
        relX: 0,
        relY: 0,
        jitterX: 0,
        jitterY: 0,
        band: Math.floor(Math.random() * 3),
        phase: Math.random() * 1.2,
        speed: 0.03 + Math.random() * 0.045,
        amp: (Math.random() - 0.5) * 1.4,
        size: Math.random() < 0.85 ? 0.65 + Math.random() * 1.05 : 1.7 + Math.random() * 1.1,
        baseAlpha: 0.25 + Math.random() * 0.65,
        color: pickColor(),
        swirlRadius: 0,
        swirlTurns: 1,
        driftX: 0,
        driftY: 0,
        seed: Math.random() * Math.PI * 2,
      }));

      let rafId = 0;
      const startMs = performance.now();

      const drawStage1 = (nowMs: number) => {
        const tSec = (nowMs - startMs) / 1000;
        ctx.clearRect(0, 0, vw, vh);
        ctx.globalCompositeOperation = "lighter";

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const wp = sampleWavePoint(p.band, p.phase, tSec, p.speed, p.amp, vw, vh);
          const twinkle = 0.72 + 0.28 * Math.sin(tSec * 2.1 + p.seed);
          const alpha = clamp(p.baseAlpha * twinkle, 0.05, 0.95);

          ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(wp.x, wp.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalCompositeOperation = "source-over";
        rafId = window.requestAnimationFrame(drawStage1);
      };

      window.addEventListener("resize", resizeCanvas);
      rafId = window.requestAnimationFrame(drawStage1);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener("resize", resizeCanvas);
      };
    }

    // Already played entry animation for this ring ID (e.g. parent re-render)
    if (completedRingRef.current === ringId) {
      root.setAttribute("data-assembled", "true");
      canvas.style.zIndex = "0";
      return;
    }

    root.removeAttribute("data-assembled");
    canvas.style.zIndex = "20";

    let targets = measureTargets(root);
    const activeKeys = Object.keys(targets) as TargetKey[];

    if (activeKeys.length === 0) {
      root.setAttribute("data-assembled", "true");
      canvas.style.zIndex = "0";
      completedRingRef.current = ringId;
      return;
    }

    // Weight particle allocation by visual surface area so poster & text get dense coverage
    const areaWeights: Record<TargetKey, number> = {} as Record<TargetKey, number>;
    let totalAreaWeight = 0;
    for (const key of activeKeys) {
      const m = targets[key];
      const baseArea = Math.sqrt(m.width * m.height);
      const boost = key === "poster" ? 1.55 : key === "title" || key === "join" ? 1.2 : 1;
      const w = baseArea * boost;
      areaWeights[key] = w;
      totalAreaWeight += w;
    }

    const pickTargetKey = (): TargetKey => {
      let r = Math.random() * totalAreaWeight;
      for (const key of activeKeys) {
        r -= areaWeights[key];
        if (r <= 0) return key;
      }
      return activeKeys[0];
    };

    const { total, ambientRatio } = computeBudget(vw);
    const ambientCount = Math.floor(total * ambientRatio);
    const particles: Particle[] = [];

    for (let i = 0; i < total; i++) {
      const isAmbient = i < ambientCount;
      const off = isAmbient
        ? { relX: 0, relY: 0, jitterX: 0, jitterY: 0 }
        : createTargetOffset();
      const largeAccent = Math.random() > 0.88;

      particles.push({
        isAmbient,
        targetKey: isAmbient ? null : pickTargetKey(),
        relX: off.relX,
        relY: off.relY,
        jitterX: off.jitterX,
        jitterY: off.jitterY,
        band: Math.floor(Math.random() * 3),
        phase: Math.random() * 1.2,
        speed: 0.032 + Math.random() * 0.048,
        amp: (Math.random() - 0.5) * 1.5,
        size: largeAccent ? 1.7 + Math.random() * 1.15 : 0.6 + Math.random() * 1.05,
        baseAlpha: largeAccent ? 0.45 + Math.random() * 0.45 : 0.35 + Math.random() * 0.6,
        color: pickColor(),
        swirlRadius: (Math.random() < 0.5 ? -1 : 1) * (24 + Math.random() * 75),
        swirlTurns: 1 + Math.random() * 1.2,
        driftX: (Math.random() - 0.5) * 26,
        driftY: -6 - Math.random() * 20,
        seed: Math.random() * Math.PI * 2,
      });
    }

    const handleResize = () => {
      resizeCanvas();
      targets = measureTargets(root);
    };
    window.addEventListener("resize", handleResize);

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            targets = measureTargets(root);
          })
        : null;
    if (ro) ro.observe(root);

    let rafId = 0;
    let assemblyFinished = false;
    const startMs = performance.now();

    const finishAssembly = () => {
      if (assemblyFinished) return;
      assemblyFinished = true;
      completedRingRef.current = ringId;
      root.setAttribute("data-assembled", "true");
      canvas.style.zIndex = "0";
      for (const key of Object.keys(targets) as TargetKey[]) {
        const el = targets[key].el;
        el.style.opacity = "";
        el.style.filter = "";
        el.style.transform = "";
        el.style.boxShadow = "";
      }
    };

    const safetyTimer = window.setTimeout(finishAssembly, 3600);

    const frame = (nowMs: number) => {
      const tSec = (nowMs - startMs) / 1000;
      const sx = window.scrollX || 0;
      const sy = window.scrollY || 0;

      ctx.clearRect(0, 0, vw, vh);
      ctx.globalCompositeOperation = "lighter";

      const ambientDim = assemblyFinished
        ? 0.3
        : 1 - 0.7 * smoothstep(2.0, ASSEMBLY_COMPLETE_SEC, tSec);

      // Update each measured DOM element's materialization state
      if (!assemblyFinished) {
        for (const key of Object.keys(targets) as TargetKey[]) {
          const m = targets[key];
          const dur = m.endSec - m.startSec;
          const revealStart = m.startSec + dur * 0.56;
          const reveal = smoothstep(revealStart, m.endSec + 0.36, tSec);
          const blurPx = (1 - reveal) * 7.5;
          const scale = 0.986 + reveal * 0.014;
          const translateY = (1 - reveal) * 7;
          const shimmer = Math.sin(reveal * Math.PI);

          m.el.style.opacity = reveal.toFixed(3);
          m.el.style.filter = blurPx > 0.15 ? `blur(${blurPx.toFixed(2)}px)` : "none";
          m.el.style.transform =
            reveal < 0.995
              ? `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`
              : "none";

          if (key === "poster" || key === "validity" || key === "join") {
            m.el.style.boxShadow =
              shimmer > 0.04
                ? `0 0 ${Math.round(24 * shimmer)}px rgba(56, 189, 248, ${(0.28 * shimmer).toFixed(3)}), 0 0 ${Math.round(44 * shimmer)}px rgba(139, 92, 246, ${(0.22 * shimmer).toFixed(3)})`
                : "";
          }
        }
      }

      // Draw particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const wp = sampleWavePoint(p.band, p.phase, tSec, p.speed, p.amp, vw, vh);

        if (p.isAmbient || !p.targetKey || !targets[p.targetKey]) {
          const twinkle = 0.7 + 0.3 * Math.sin(tSec * 2.0 + p.seed);
          const alpha = clamp(p.baseAlpha * twinkle * ambientDim, 0, 0.95);
          if (alpha <= 0.01) continue;

          ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(wp.x, wp.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        if (assemblyFinished) continue;

        const target = targets[p.targetKey];
        const tx = target.docLeft + p.relX * target.width + p.jitterX - sx;
        const ty = target.docTop + p.relY * target.height + p.jitterY - sy;

        let x = wp.x;
        let y = wp.y;
        let alpha = p.baseAlpha * 0.85;
        let radius = p.size;

        if (tSec > target.startSec) {
          const u = clamp((tSec - target.startSec) / (target.endSec - target.startSec), 0, 1);
          const e = easeOutCubic(u);

          const dx = tx - wp.x;
          const dy = ty - wp.y;
          const dist = Math.hypot(dx, dy) || 1;
          const nx = -dy / dist;
          const ny = dx / dist;
          const arc = Math.sin(u * Math.PI * p.swirlTurns) * p.swirlRadius * (1 - e);

          x = wp.x + dx * e + nx * arc;
          y = wp.y + dy * e + ny * arc;

          if (u < 0.85) {
            alpha = p.baseAlpha * (0.75 + 0.35 * Math.sin(u * Math.PI));
            radius = p.size * (0.95 + 0.25 * u);
          } else {
            alpha = p.baseAlpha;
          }

          if (tSec > target.endSec) {
            const fadeT = clamp((tSec - target.endSec) / 0.48, 0, 1);
            x += p.driftX * fadeT;
            y += p.driftY * fadeT;
            alpha *= 1 - fadeT;
            radius *= 1 - fadeT * 0.45;
          }
        }

        alpha = clamp(alpha, 0, 1);
        if (alpha <= 0.01 || radius <= 0.08) continue;

        ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = "source-over";

      if (!assemblyFinished && tSec >= ASSEMBLY_COMPLETE_SEC) {
        finishAssembly();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(safetyTimer);
      window.removeEventListener("resize", handleResize);
      if (ro) ro.disconnect();
    };
  }, [ringId, ready, containerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20"
    />
  );
});

export default RingParticleEntry;