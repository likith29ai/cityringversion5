"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import gsap from "gsap";

export interface CarouselRing {
  id: string;
  name?: string;
  title?: string;
  poster_url?: string | null;
  image_url?: string | null;
}

interface HeroCarouselProps {
  rings: CarouselRing[];
  loading?: boolean;
}

export default function HeroCarousel({
  rings,
  loading = false,
}: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPaused, setAutoPaused] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const didDrag = useRef(false);
  const isFirstLayout = useRef(true);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const count = rings.length;
  const ringsKey = rings.map((r) => r.id).join(",");

  useEffect(() => {
    setActiveIndex(0);
    isFirstLayout.current = true;
  }, [ringsKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => {
      media.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (count < 2 || autoPaused || prefersReduced) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 4000);
    return () => {
      clearInterval(interval);
    };
  }, [count, autoPaused, prefersReduced]);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  const goTo = useCallback(
    (direction: number) => {
      if (count < 2) return;
      setActiveIndex((prev) => (prev + direction + count) % count);
      setAutoPaused(true);
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
      resumeTimer.current = setTimeout(() => setAutoPaused(false), 6000);
    },
    [count]
  );

  useEffect(() => {
    if (!containerRef.current || count === 0) return;
    const cards = containerRef.current.querySelectorAll<HTMLElement>("[data-card]");
    if (cards.length === 0) return;

    const duration = isFirstLayout.current || prefersReduced ? 0 : 0.7;
    isFirstLayout.current = false;

    cards.forEach((card, i) => {
      let offset = i - activeIndex;
      if (offset > count / 2) offset -= count;
      if (offset < -count / 2) offset += count;

      const absOffset = Math.abs(offset);
      const isVisible = absOffset <= 2;

      const xShift = offset * 130;
      const zShift = -absOffset * 80;
      const rotation = -offset * 12;
      const cardScale = Math.max(0.65, 1 - absOffset * 0.14);
      const cardOpacity = isVisible ? Math.max(0.35, 1 - absOffset * 0.28) : 0;

      gsap.killTweensOf(card);
      if (isVisible) {
        gsap.set(card, { display: "block", pointerEvents: "auto" });
      } else {
        gsap.set(card, { pointerEvents: "none" });
      }

      gsap.to(card, {
        x: xShift,
        z: zShift,
        rotateY: rotation,
        scale: cardScale,
        opacity: cardOpacity,
        zIndex: 50 - absOffset,
        duration,
        ease: "power2.out",
        onComplete: () => {
          if (!isVisible) {
            gsap.set(card, { display: "none", pointerEvents: "none" });
          }
        },
      });
    });

    return () => {
      gsap.killTweensOf(cards);
    };
  }, [activeIndex, count, ringsKey, prefersReduced]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointerStart.current = { x: e.clientX, y: e.clientY };
    didDrag.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStart.current) return;
    const dx = e.clientX - pointerStart.current.x;
    const dy = e.clientY - pointerStart.current.y;
    if (Math.hypot(dx, dy) > 8) {
      didDrag.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStart.current) return;
    const dx = e.clientX - pointerStart.current.x;
    const dy = e.clientY - pointerStart.current.y;
    pointerStart.current = null;

    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      didDrag.current = true;
      goTo(dx > 0 ? -1 : 1);
      window.setTimeout(() => {
        didDrag.current = false;
      }, 80);
    }
  };

  const handlePointerCancel = () => {
    pointerStart.current = null;
    didDrag.current = false;
  };

  if (loading) {
    return (
      <div className="w-full h-[220px] sm:h-[300px] flex items-center justify-center">
        <div className="flex gap-3 items-end">
          <div className="w-24 h-32 rounded-xl bg-white/5 animate-pulse" />
          <div className="w-32 h-44 rounded-xl bg-white/5 animate-pulse" />
          <div className="w-24 h-32 rounded-xl bg-white/5 animate-pulse" />
        </div>
      </div>
    );
  }

  if (count === 0) return null;

  return (
    <div
      className="relative w-full h-[220px] sm:h-[280px] lg:h-[340px] select-none overflow-hidden"
      style={{ touchAction: "pan-y" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <div className="pointer-events-none absolute bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 w-[75%] sm:w-[55%] h-[40px] sm:h-[55px] z-0">
        <div
          className="orbit-ring w-full h-full rounded-[50%]"
          style={{
            background: "radial-gradient(ellipse, rgba(56,189,248,0.12) 0%, transparent 70%)",
            boxShadow: "0 0 60px rgba(56,189,248,0.1), 0 0 120px rgba(56,189,248,0.05)",
          }}
        />
      </div>

      <div
        ref={containerRef}
        className="relative w-full h-full flex items-center justify-center"
        style={{ perspective: "1000px", transformStyle: "preserve-3d" }}
      >
        {rings.map((ring, i) => {
          let offset = i - activeIndex;
          if (offset > count / 2) offset -= count;
          if (offset < -count / 2) offset += count;
          const absOffset = Math.abs(offset);
          const isVisible = absOffset <= 2;
          const isActive = i === activeIndex;
          const ringTitle = ring.title || ring.name || "Ring";
          const posterSrc = ring.poster_url || ring.image_url || "/poster-fallback.png";

          return (
            <div
              key={ring.id}
              data-card
              aria-hidden={!isVisible}
              className="absolute"
              style={{
                width: "clamp(120px, 28vw, 170px)",
                transformStyle: "preserve-3d",
                zIndex: 50 - absOffset,
                pointerEvents: isVisible ? "auto" : "none",
              }}
            >
              <Link
                href={`/ring/${ring.id}`}
                tabIndex={isVisible ? 0 : -1}
                aria-label={`Open ${ringTitle}`}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                onClick={(e) => {
                  if (didDrag.current) {
                    e.preventDefault();
                    e.stopPropagation();
                    didDrag.current = false;
                  }
                }}
                className="block w-full h-full relative rounded-2xl overflow-hidden cursor-pointer transition-shadow duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                style={{
                  aspectRatio: "3 / 4.2",
                  boxShadow: isActive
                    ? "0 0 25px rgba(56,189,248,0.35), 0 15px 50px rgba(0,0,0,0.5)"
                    : "0 8px 30px rgba(0,0,0,0.4)",
                  border: isActive
                    ? "1.5px solid rgba(56,189,248,0.5)"
                    : "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <img
                  src={posterSrc}
                  alt={ringTitle}
                  className="pointer-events-none w-full h-full object-cover"
                  draggable={false}
                  onDragStart={(e) => e.preventDefault()}
                  onError={(e) => {
                    const img = e.currentTarget as HTMLImageElement;
                    if (!img.dataset.tried) {
                      img.dataset.tried = "1";
                      img.src = "/poster-fallback.png";
                    }
                  }}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-2.5 pt-6">
                  <p className="text-white text-[11px] sm:text-xs font-semibold truncate">
                    {ringTitle}
                  </p>
                </div>
                {isActive && (
                  <div
                    className="pointer-events-none absolute inset-0 rounded-2xl"
                    style={{ boxShadow: "inset 0 0 20px rgba(56,189,248,0.1)" }}
                  />
                )}
              </Link>
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous"
            onClick={(e) => {
              e.stopPropagation();
              goTo(-1);
            }}
            className="absolute left-1 sm:left-3 top-1/2 -translate-y-1/2 z-[60] w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/50 backdrop-blur-sm border border-white/10 text-white/70 hover:text-white hover:border-sky-400/40 transition-all flex items-center justify-center cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Next"
            onClick={(e) => {
              e.stopPropagation();
              goTo(1);
            }}
            className="absolute right-1 sm:right-3 top-1/2 -translate-y-1/2 z-[60] w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/50 backdrop-blur-sm border border-white/10 text-white/70 hover:text-white hover:border-sky-400/40 transition-all flex items-center justify-center cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}