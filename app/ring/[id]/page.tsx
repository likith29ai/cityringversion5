"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabaseClient";
import {
  formatDuration,
  formatIst,
  formatRemaining,
  getValidityStatus,
  hasValidity,
  isJoinBlocked,
  useNow,
} from "../../lib/groupValidity";
import RingParticleEntry from "../../components/RingParticleEntry";
import "./ring-particles.css";

type Group = {
  id: string;
  title: string;
  city: string;
  interest: string;
  area?: string | null;
  description: string;
  platforms: string[];
  poster_url?: string | null;
  validity_enabled?: boolean | null;
  start_at?: string | null;
  expires_at?: string | null;
};

export default function RingDetailsPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      const { data } = await supabase
        .from("groups")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (cancelled) return;
      setGroup((data as Group) || null);
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Group Validity: ticks only when the group has validity enabled
  const validityOn = hasValidity(group);
  const now = useNow(validityOn ? 1000 : 0);

  const status = getValidityStatus(group, now);
  const joinBlocked = isJoinBlocked(status);

  return (
    <main className="cr-ring-shell text-white">
      {/* Cosmic deep space backdrop */}
      <div className="fixed inset-0 -z-10 bg-[#02040a]">
        <div className="absolute inset-0 bg-[radial-gradient(900px_520px_at_18%_22%,rgba(56,189,248,0.10),transparent_65%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(820px_500px_at_82%_75%,rgba(139,92,246,0.12),transparent_65%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(700px_420px_at_50%_50%,rgba(34,211,238,0.05),transparent_70%)]" />
      </div>

      {/* Stage 1 -> Stage 2 -> Stage 3 Particle Formation Engine */}
      <RingParticleEntry
        ringId={group?.id ?? null}
        ready={!loading && !!group}
        containerRef={containerRef}
      />

      {!loading && !group ? (
        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <Link
            href="/join"
            className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white transition"
          >
            ← Back to Join
          </Link>
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-md p-6 sm:p-8 text-center">
            <h1 className="text-xl sm:text-2xl font-semibold text-white">Ring not found</h1>
            <p className="mt-2 text-sm text-white/60">
              This ring may have been removed or the link is unavailable.
            </p>
          </div>
        </div>
      ) : group ? (
        <div
          ref={containerRef}
          data-particle-root
          className="relative z-10 max-w-5xl mx-auto px-3.5 sm:px-6 py-6 sm:py-10 lg:py-12"
        >
          <div data-particle-target="back" className="cr-particle-node inline-block">
            <Link
              href="/join"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-white/75 hover:text-sky-300 transition"
            >
              ← Back to Join
            </Link>
          </div>

          <div
            data-particle-target="title"
            className="cr-particle-node mt-4 sm:mt-6"
          >
            <h1 className="text-2xl min-[360px]:text-3xl sm:text-4xl font-semibold tracking-tight text-white break-words">
              {group.title}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-sky-200/75 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{group.city}</span>
              {group.area ? (
                <>
                  <span className="text-white/30">•</span>
                  <span>{group.area}</span>
                </>
              ) : null}
              {group.interest ? (
                <>
                  <span className="text-white/30">•</span>
                  <span className="text-cyan-300/85">{group.interest}</span>
                </>
              ) : null}
            </p>
          </div>

          {/* Main Ring Container — Stacked on Mobile/Tablet, Split on Desktop */}
          <div className="mt-6 sm:mt-8 rounded-2xl sm:rounded-3xl border border-white/10 bg-[#050a16]/75 backdrop-blur-md overflow-hidden shadow-[0_20px_70px_rgba(0,0,0,0.65)]">
            <div className="p-4 sm:p-6 lg:p-8 flex flex-col lg:grid lg:grid-cols-[minmax(0,360px)_1fr] lg:gap-8 lg:items-start">
              {/* Poster */}
              {group.poster_url ? (
                <div
                  data-particle-target="poster"
                  className="cr-particle-node w-full max-w-[300px] sm:max-w-sm lg:max-w-none mx-auto lg:mx-0 rounded-xl sm:rounded-2xl overflow-hidden border border-white/10 bg-black/50 shrink-0"
                >
                  <img
                    src={group.poster_url}
                    alt={group.title}
                    className="w-full h-auto max-h-[60vh] lg:max-h-[520px] object-contain mx-auto"
                    loading="eager"
                  />
                </div>
              ) : null}

              {/* Details & Controls */}
              <div
                className={`min-w-0 ${
                  group.poster_url ? "mt-6 lg:mt-0" : "lg:col-span-2"
                }`}
              >
                {/* Group Validity — Status, Duration, Countdown & Valid Until */}
                {status && (
                  <div
                    data-particle-target="validity"
                    className="cr-particle-node mb-6"
                  >
                    <ValidityCard
                      status={status}
                      startAt={group.start_at as string}
                      expiresAt={group.expires_at as string}
                      now={now}
                    />
                  </div>
                )}

                <h2
                  data-particle-target="about"
                  className="cr-particle-node text-lg sm:text-xl font-semibold text-white"
                >
                  About this ring
                </h2>

                <p
                  data-particle-target="description"
                  className="cr-particle-node mt-3 text-sm sm:text-base text-white/75 leading-relaxed break-words whitespace-pre-line"
                >
                  {group.description}
                </p>

                <div
                  className={`mt-6 grid gap-3 sm:gap-4 ${
                    group.area
                      ? "grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3"
                      : "grid-cols-1 min-[360px]:grid-cols-2"
                  }`}
                >
                  <div data-particle-target="interest" className="cr-particle-node">
                    <InfoCard title="Interest" value={group.interest} />
                  </div>

                  <div data-particle-target="city" className="cr-particle-node">
                    <InfoCard title="City" value={group.city} />
                  </div>

                  {group.area ? (
                    <div
                      data-particle-target="area"
                      className="cr-particle-node min-[360px]:col-span-2 sm:col-span-1"
                    >
                      <InfoCard title="Area" value={group.area} />
                    </div>
                  ) : null}
                </div>

                <div
                  data-particle-target="join"
                  className="cr-particle-node mt-7 sm:mt-8 max-w-sm"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (joinBlocked) return;
                      window.location.href = `/ring/${group.id}/join`;
                    }}
                    disabled={joinBlocked}
                    className={
                      joinBlocked
                        ? "w-full px-4 sm:px-6 py-3.5 sm:py-4 rounded-2xl bg-white/10 border border-white/10 text-white/50 text-sm sm:text-base font-medium cursor-not-allowed"
                        : "w-full px-4 sm:px-6 py-3.5 sm:py-4 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-violet-600 hover:brightness-110 text-white text-sm sm:text-base font-semibold shadow-[0_0_28px_rgba(56,189,248,0.3)] transition cursor-pointer active:scale-[0.99]"
                    }
                  >
                    {status === "expired"
                      ? "Group Expired"
                      : status === "upcoming"
                      ? "Not Open Yet"
                      : "Join Now"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function InfoCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="h-full rounded-2xl border border-white/10 bg-black/35 p-3.5 sm:p-4">
      <div className="text-xs text-white/60">{title}</div>
      <div className="mt-1.5 sm:mt-2 font-semibold text-sm sm:text-base text-white break-words">
        {value}
      </div>
    </div>
  );
}

const STATUS_STYLES = {
  upcoming: {
    label: "UPCOMING",
    dot: "bg-sky-400",
    badge: "border-sky-400/30 bg-sky-400/10 text-sky-300",
  },
  active: {
    label: "ACTIVE",
    dot: "bg-emerald-400",
    badge: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  },
  expiring_soon: {
    label: "EXPIRING SOON",
    dot: "bg-amber-400",
    badge: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  },
  expired: {
    label: "EXPIRED",
    dot: "bg-red-400",
    badge: "border-red-400/30 bg-red-400/10 text-red-300",
  },
} as const;

function ValidityCard({
  status,
  startAt,
  expiresAt,
  now,
}: {
  status: "upcoming" | "active" | "expiring_soon" | "expired";
  startAt: string;
  expiresAt: string;
  now: number;
}) {
  const st = STATUS_STYLES[status];
  const duration = formatDuration(startAt, expiresAt);
  const remainingMs = new Date(expiresAt).getTime() - now;
  const untilStartMs = new Date(startAt).getTime() - now;

  return (
    <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${st.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
          {st.label}
        </span>
        {duration && (
          <span className="text-xs text-white/60">
            Duration: <span className="font-semibold text-white/85">{duration}</span>
          </span>
        )}
      </div>

      <div className="mt-4">
        {status === "upcoming" && (
          <>
            <div className="text-xs text-white/60">Starts on</div>
            <div className="mt-1 font-semibold text-sm sm:text-base">{formatIst(startAt)}</div>
            <div className="mt-1 text-xs text-white/55">Opens in {formatRemaining(untilStartMs)}</div>
          </>
        )}

        {(status === "active" || status === "expiring_soon") && (
          <>
            <div className="text-xs text-white/60">Expires in</div>
            <div className="mt-1 font-semibold text-sm sm:text-base">{formatRemaining(remainingMs)}</div>
            <div className="mt-1 text-xs text-white/55">Valid until {formatIst(expiresAt)}</div>
          </>
        )}

        {status === "expired" && (
          <>
            <div className="text-xs text-white/60">Expired on</div>
            <div className="mt-1 font-semibold text-sm sm:text-base">{formatIst(expiresAt)}</div>
            <div className="mt-1 text-xs text-white/55">
              This ring is no longer accepting join requests.
            </div>
          </>
        )}
      </div>
    </div>
  );
}