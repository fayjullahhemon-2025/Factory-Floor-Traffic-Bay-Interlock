"use client";

import {
  ControllerStatus,
  JunctionMode,
  SignalColor,
} from "@/lib/types/traffic";

const MODE_STYLES: Record<JunctionMode, string> = {
  AUTOMATIC:
    "bg-emerald-500/15 text-emerald-300 border-emerald-500/40 ring-emerald-500/20",
  MANUAL: "bg-sky-500/15 text-sky-300 border-sky-500/40 ring-sky-500/20",
  EMERGENCY:
    "bg-rose-500/20 text-rose-200 border-rose-500/60 ring-rose-500/30 animate-pulse",
  DEGRADED:
    "bg-amber-500/20 text-amber-200 border-amber-500/60 ring-amber-500/30",
};

const CONTROLLER_STYLES: Record<ControllerStatus, string> = {
  ONLINE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  DELAYED: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  NACK_ERROR: "bg-rose-500/15 text-rose-300 border-rose-500/50",
  OFFLINE: "bg-red-500/20 text-red-200 border-red-500/60",
};

const SIGNAL_DOT_STYLES: Record<SignalColor, string> = {
  GREEN: "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.85)]",
  YELLOW: "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.85)]",
  RED: "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.75)]",
};

const SIGNAL_TEXT_STYLES: Record<SignalColor, string> = {
  GREEN: "text-emerald-300",
  YELLOW: "text-amber-300",
  RED: "text-rose-300",
};

export function ModeBadge({ mode }: { mode: JunctionMode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold tracking-wider ring-1 ${MODE_STYLES[mode]}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          mode === "AUTOMATIC"
            ? "bg-emerald-400"
            : mode === "MANUAL"
              ? "bg-sky-400"
              : mode === "EMERGENCY"
                ? "bg-rose-400"
                : "bg-amber-400"
        }`}
      />
      {mode}
    </span>
  );
}

export function ControllerBadge({ status }: { status: ControllerStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold tracking-wider ${CONTROLLER_STYLES[status]}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          status === "ONLINE"
            ? "bg-emerald-400"
            : status === "DELAYED"
              ? "bg-amber-400"
              : "bg-rose-400"
        }`}
      />
      PLC: {status}
    </span>
  );
}

export function SignalPill({
  label,
  color,
  dimmed = false,
}: {
  label: string;
  color: SignalColor;
  dimmed?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border border-slate-700/80 bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] font-medium ${
        dimmed ? "opacity-75" : ""
      }`}
    >
      <span className={`h-2.5 w-2.5 rounded-full ${SIGNAL_DOT_STYLES[color]}`} />
      <span className="text-slate-400">{label}</span>
      <span className={`font-semibold ${SIGNAL_TEXT_STYLES[color]}`}>
        {color}
      </span>
    </span>
  );
}
