"use client";

import {
  AlertOctagon,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Siren,
} from "@/components/console/Icons";
import {
  Direction,
  DirectionQueue,
  JunctionState,
  SignalColor,
} from "@/lib/types/traffic";
import {
  ControllerBadge,
  ModeBadge,
  SignalPill,
} from "@/components/console/StatusBadges";

interface IntersectionViewProps {
  junction: JunctionState | null;
  loading: boolean;
  lastSyncedAt: string | null;
}

const LAMP_BG: Record<SignalColor, string> = {
  GREEN:
    "bg-emerald-400 border-emerald-200 shadow-[0_0_16px_rgba(52,211,153,0.9)]",
  YELLOW:
    "bg-amber-400 border-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.9)]",
  RED: "bg-rose-500 border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.75)]",
};

function ApproachCard({
  direction,
  desired,
  actual,
  queue,
}: {
  direction: Direction;
  desired: SignalColor;
  actual: SignalColor;
  queue: DirectionQueue;
}) {
  const diverged = desired !== actual;
  const DirectionIcon =
    direction === "NORTH"
      ? ArrowDown
      : direction === "SOUTH"
        ? ArrowUp
        : direction === "EAST"
          ? ArrowLeft
          : ArrowRight;

  return (
    <div
      className={`rounded-lg border p-3 transition ${
        diverged
          ? "border-amber-500/70 bg-amber-950/25 shadow-[0_0_18px_rgba(245,158,11,0.12)]"
          : "border-slate-800 bg-slate-900/85"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <DirectionIcon className="h-4 w-4 text-slate-400" />
          <span className="font-mono text-xs font-bold tracking-wider text-slate-200">
            {direction}
          </span>
        </div>
        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs font-semibold text-slate-200">
          Q: {queue.total}
        </span>
      </div>

      {/* Desired vs Actual Signal Lamps */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-800/90 bg-slate-950/70 px-2.5 py-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-3.5 w-3.5 rounded-full border ${LAMP_BG[actual]}`}
            title={`Actual Signal: ${actual}`}
          />
          <div className="flex flex-col">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Actual
            </span>
            <span className="font-mono text-xs font-bold text-slate-100">
              {actual}
            </span>
          </div>
        </div>

        <div className="h-6 w-px bg-slate-800" />

        <div className="flex items-center gap-2">
          <span
            className={`h-3.5 w-3.5 rounded-full border opacity-90 ${LAMP_BG[desired]}`}
            title={`Desired Signal: ${desired}`}
          />
          <div className="flex flex-col text-right">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Desired
            </span>
            <span className="font-mono text-xs font-bold text-slate-100">
              {desired}
            </span>
          </div>
        </div>
      </div>

      {diverged && (
        <div className="mt-2 flex items-center gap-1.5 rounded bg-amber-500/15 px-2 py-1 font-mono text-[11px] font-medium text-amber-300">
          <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
          DESIRED / ACTUAL DIVERGENCE
        </div>
      )}

      {/* Vehicle Type Breakdown */}
      <div className="mt-2.5 grid grid-cols-4 gap-1 text-center font-mono text-[10px]">
        <div
          className={`rounded px-1 py-1 ${
            queue.EMERGENCY > 0
              ? "bg-rose-500/25 text-rose-200 ring-1 ring-rose-500/50"
              : "bg-slate-950/60 text-slate-500"
          }`}
          title="Emergency Vehicles"
        >
          EMG {queue.EMERGENCY}
        </div>
        <div
          className={`rounded px-1 py-1 ${
            queue.TRUCK > 0
              ? "bg-amber-500/20 text-amber-200"
              : "bg-slate-950/60 text-slate-500"
          }`}
          title="Delivery Trucks"
        >
          TRK {queue.TRUCK}
        </div>
        <div
          className={`rounded px-1 py-1 ${
            queue.FORKLIFT > 0
              ? "bg-sky-500/20 text-sky-200"
              : "bg-slate-950/60 text-slate-500"
          }`}
          title="Forklifts / AGVs"
        >
          FRK {queue.FORKLIFT}
        </div>
        <div
          className={`rounded px-1 py-1 ${
            queue.EMPLOYEE_VEHICLE > 0
              ? "bg-slate-700/60 text-slate-200"
              : "bg-slate-950/60 text-slate-500"
          }`}
          title="Employee Vehicles"
        >
          EMP {queue.EMPLOYEE_VEHICLE}
        </div>
      </div>
    </div>
  );
}

export function IntersectionView({
  junction,
  loading,
  lastSyncedAt,
}: IntersectionViewProps) {
  if (loading && !junction) {
    return (
      <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-56 rounded bg-slate-800" />
          <div className="grid grid-cols-3 gap-4">
            <div className="col-start-2 h-32 rounded-lg bg-slate-800/80" />
            <div className="col-start-1 h-32 rounded-lg bg-slate-800/80" />
            <div className="col-start-2 h-32 rounded-lg bg-slate-800/60" />
            <div className="col-start-3 h-32 rounded-lg bg-slate-800/80" />
            <div className="col-start-2 h-32 rounded-lg bg-slate-800/80" />
          </div>
        </div>
      </section>
    );
  }

  if (!junction) {
    return (
      <section className="flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
        <ShieldAlert className="h-10 w-10 text-slate-500" />
        <h2 className="mt-3 text-base font-semibold text-slate-200">
          No Junction Telemetry Available
        </h2>
        <p className="mt-1 max-w-md text-xs text-slate-400">
          Connect to the backend API or switch to UI Preview Sandbox Mode from
          the banner above to inspect live intersection telemetry.
        </p>
      </section>
    );
  }

  const nsGreen =
    junction.actual_signals.NORTH === "GREEN" ||
    junction.actual_signals.SOUTH === "GREEN";
  const ewGreen =
    junction.actual_signals.EAST === "GREEN" ||
    junction.actual_signals.WEST === "GREEN";
  const conflictDetected = nsGreen && ewGreen;

  const totalQueued =
    junction.queues.NORTH.total +
    junction.queues.SOUTH.total +
    junction.queues.EAST.total +
    junction.queues.WEST.total;

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl sm:p-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold tracking-tight text-white">
              {junction.name}
            </h2>
            <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-slate-400">
              {junction.id}
            </span>
            <ModeBadge mode={junction.mode} />
            <ControllerBadge status={junction.controller_status} />
          </div>
          <p className="mt-1.5 font-mono text-xs text-slate-400">
            N/S: {junction.corridor_labels.ns} · E/W:{" "}
            {junction.corridor_labels.ew}
          </p>
        </div>

        {/* Invariant Health Chip */}
        <div className="flex flex-col items-end gap-1.5">
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${
              conflictDetected || junction.signals_diverged
                ? "border-rose-500/60 bg-rose-500/15 text-rose-200"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {conflictDetected ? (
              <>
                <AlertOctagon className="h-3.5 w-3.5 text-rose-400" />
                INVARIANT VIOLATION: CONFLICTING GREENS
              </>
            ) : junction.signals_diverged ? (
              <>
                <AlertOctagon className="h-3.5 w-3.5 text-amber-400" />
                FAIL-SAFE: SIGNAL DIVERGENCE
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                INTERLOCK INVARIANTS OK
              </>
            )}
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            Seq #{junction.sequence_no} · Queued: {totalQueued} · Sync:{" "}
            {lastSyncedAt
              ? new Date(lastSyncedAt).toLocaleTimeString()
              : "—"}
          </span>
        </div>
      </div>

      {/* Mode Callouts (Degraded / Emergency / Manual Expiry) */}
      {junction.mode === "DEGRADED" && (
        <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-amber-500/50 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <AlertOctagon className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            <strong>DEGRADED / FAIL-SAFE ACTIVE:</strong>{" "}
            {junction.degraded_reason ??
              "Desired and actual PLC signal states diverged or controller timed out."}
          </span>
        </div>
      )}

      {junction.mode === "EMERGENCY" && (
        <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-rose-500/60 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100">
          <Siren className="h-4 w-4 shrink-0 text-rose-400" />
          <span>
            <strong>EMERGENCY PREEMPTION ACTIVE:</strong> Priority corridor
            cleared via mandatory YELLOW (5s) → ALL_RED (2s) → GREEN interlock.
          </span>
        </div>
      )}

      {/* Visual Crossroad Grid */}
      <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-3 lg:items-center">
        {/* NORTH Approach (top center on lg) */}
        <div className="lg:col-start-2">
          <ApproachCard
            direction="NORTH"
            desired={junction.desired_signals.NORTH}
            actual={junction.actual_signals.NORTH}
            queue={junction.queues.NORTH}
          />
        </div>

        {/* WEST Approach (middle left on lg) */}
        <div className="lg:col-start-1 lg:row-start-2">
          <ApproachCard
            direction="WEST"
            desired={junction.desired_signals.WEST}
            actual={junction.actual_signals.WEST}
            queue={junction.queues.WEST}
          />
        </div>

        {/* CENTRAL INTERLOCK BOX */}
        <div className="lg:col-start-2 lg:row-start-2">
          <div
            className={`relative flex min-h-[164px] flex-col items-center justify-center rounded-xl border-2 p-4 text-center transition ${
              junction.transition_state.active
                ? "border-amber-500/70 bg-amber-950/20"
                : junction.mode === "DEGRADED"
                  ? "border-red-500/60 bg-red-950/25"
                  : "border-slate-700 bg-slate-950/90"
            }`}
          >
            {/* Corridor cross lines decoration */}
            <div className="pointer-events-none absolute inset-x-6 top-1/2 h-px -translate-y-1/2 bg-slate-800/80" />
            <div className="pointer-events-none absolute inset-y-6 left-1/2 w-px -translate-x-1/2 bg-slate-800/80" />

            <div className="relative z-10 flex flex-col items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/95 px-4 py-3 shadow-lg">
              <span className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
                Bay Interlock Box
              </span>

              {junction.transition_state.active ? (
                <>
                  <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-amber-300">
                    <Clock className="h-4 w-4 animate-spin" />
                    {junction.transition_state.stage} (
                    {junction.transition_state.remaining_seconds}s)
                  </span>
                  <span className="font-mono text-[11px] text-slate-300">
                    Target: {junction.transition_state.target_phase ?? "—"} GREEN
                  </span>
                  <div className="mt-1 flex items-center gap-1 font-mono text-[10px] text-slate-400">
                    <span
                      className={
                        junction.transition_state.stage === "YELLOW"
                          ? "font-bold text-amber-300"
                          : ""
                      }
                    >
                      YELLOW 5s
                    </span>
                    <span>→</span>
                    <span
                      className={
                        junction.transition_state.stage === "ALL_RED"
                          ? "font-bold text-rose-300"
                          : ""
                      }
                    >
                      ALL_RED 2s
                    </span>
                    <span>→</span>
                    <span>GREEN</span>
                  </div>
                </>
              ) : (
                <>
                  <span className="font-mono text-sm font-bold text-white">
                    {nsGreen
                      ? "N+S CORRIDOR GREEN"
                      : ewGreen
                        ? "E+W CORRIDOR GREEN"
                        : "ALL_RED INTERLOCK"}
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <SignalPill
                      label="N/S"
                      color={junction.actual_signals.NORTH}
                    />
                    <SignalPill
                      label="E/W"
                      color={junction.actual_signals.EAST}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* EAST Approach (middle right on lg) */}
        <div className="lg:col-start-3 lg:row-start-2">
          <ApproachCard
            direction="EAST"
            desired={junction.desired_signals.EAST}
            actual={junction.actual_signals.EAST}
            queue={junction.queues.EAST}
          />
        </div>

        {/* SOUTH Approach (bottom center on lg) */}
        <div className="lg:col-start-2 lg:row-start-3">
          <ApproachCard
            direction="SOUTH"
            desired={junction.desired_signals.SOUTH}
            actual={junction.actual_signals.SOUTH}
            queue={junction.queues.SOUTH}
          />
        </div>
      </div>

      {/* Desired vs Actual Signal Matrix Strip */}
      <div className="mt-5 grid grid-cols-1 gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3 sm:grid-cols-2">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Desired Signals (Domain Intent)
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <SignalPill label="N" color={junction.desired_signals.NORTH} dimmed />
            <SignalPill label="S" color={junction.desired_signals.SOUTH} dimmed />
            <SignalPill label="E" color={junction.desired_signals.EAST} dimmed />
            <SignalPill label="W" color={junction.desired_signals.WEST} dimmed />
          </div>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Actual Signals (PLC Feedback)
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <SignalPill label="N" color={junction.actual_signals.NORTH} />
            <SignalPill label="S" color={junction.actual_signals.SOUTH} />
            <SignalPill label="E" color={junction.actual_signals.EAST} />
            <SignalPill label="W" color={junction.actual_signals.WEST} />
          </div>
        </div>
      </div>
    </section>
  );
}
