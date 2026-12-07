"use client";

import { useState } from "react";
import {
  Activity,
  Cpu,
  Flame,
  Hand,
  Loader2,
  RotateCcw,
  Send,
  Siren,
  Truck,
  Zap,
} from "@/components/console/Icons";
import {
  ControllerAckAction,
  Direction,
  JunctionState,
  StressTestEventResult,
  TelemetryEventType,
  VehicleType,
} from "@/lib/types/traffic";

interface ControlPanelProps {
  junction: JunctionState | null;
  pendingAction: string | null;
  stressResults: StressTestEventResult[];
  isRunningStressTest: boolean;
  onSendTelemetry: (input: {
    event_type: TelemetryEventType;
    vehicle_type: VehicleType;
    direction: Direction;
    vehicle_id: string;
    sequence_no: number;
    event_id?: string;
  }) => Promise<void>;
  onSendCommand: (
    command: "MANUAL_GREEN_REQUEST" | "RETURN_TO_AUTOMATIC",
    phase?: "NS" | "EW",
    direction?: Direction
  ) => Promise<void>;
  onSendControllerAck: (
    status: ControllerAckAction,
    delayMs?: number
  ) => Promise<void>;
  onRunConcurrentStressTest: () => Promise<void>;
}

const DIRECTIONS: Direction[] = ["NORTH", "SOUTH", "EAST", "WEST"];
const VEHICLE_TYPES: { value: VehicleType; label: string }[] = [
  { value: "EMERGENCY", label: "EMERGENCY (P1)" },
  { value: "TRUCK", label: "TRUCK (P2)" },
  { value: "FORKLIFT", label: "FORKLIFT / AGV (P3)" },
  { value: "EMPLOYEE_VEHICLE", label: "EMPLOYEE (P4)" },
];

function suggestVehicleId(type: VehicleType): string {
  const prefix =
    type === "EMERGENCY"
      ? "EMG"
      : type === "TRUCK"
        ? "TRK"
        : type === "FORKLIFT"
          ? "FRK"
          : "EMP";
  return `${prefix}-${Math.floor(100 + Math.random() * 899)}`;
}

export function ControlPanel({
  junction,
  pendingAction,
  stressResults,
  isRunningStressTest,
  onSendTelemetry,
  onSendCommand,
  onSendControllerAck,
  onRunConcurrentStressTest,
}: ControlPanelProps) {
  const [direction, setDirection] = useState<Direction>("NORTH");
  const [vehicleType, setVehicleType] = useState<VehicleType>("FORKLIFT");
  const [vehicleId, setVehicleId] = useState<string>("FRK-204");
  const [customSeq, setCustomSeq] = useState<string>("");
  const [lastEventId, setLastEventId] = useState<string>("");
  const [reuseLastEventId, setReuseLastEventId] = useState<boolean>(false);
  const [delayMs, setDelayMs] = useState<number>(2500);

  const disabled = !junction;
  const isTransitioning = Boolean(junction?.transition_state.active);
  const isBusy = Boolean(pendingAction) || isRunningStressTest;

  const handleVehicleTypeChange = (next: VehicleType) => {
    setVehicleType(next);
    setVehicleId(suggestVehicleId(next));
  };

  const triggerTelemetry = async (eventType: TelemetryEventType) => {
    if (!junction) return;
    const seq =
      customSeq.trim() !== ""
        ? Number(customSeq)
        : junction.sequence_no + 1;
    const eventId =
      reuseLastEventId && lastEventId
        ? lastEventId
        : `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setLastEventId(eventId);
    await onSendTelemetry({
      event_type: eventType,
      vehicle_type: vehicleType,
      direction,
      vehicle_id: vehicleId.trim() || suggestVehicleId(vehicleType),
      sequence_no: Number.isFinite(seq) ? seq : junction.sequence_no + 1,
      event_id: eventId,
    });
  };

  return (
    <aside className="space-y-4">
      {/* 1. Telemetry & Emergency Simulator */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-bold tracking-wide text-slate-100">
              Telemetry Event Simulator
            </h3>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            POST /api/telemetry/events
          </span>
        </div>

        <div className="mt-3 space-y-3">
          {/* Direction Selector */}
          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Approach Direction
            </label>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {DIRECTIONS.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  disabled={disabled}
                  onClick={() => setDirection(dir)}
                  className={`rounded-md border px-2 py-1.5 font-mono text-xs font-semibold transition ${
                    direction === dir
                      ? "border-sky-400 bg-sky-500/20 text-sky-200"
                      : "border-slate-700 bg-slate-950/70 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                  } disabled:opacity-50`}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>

          {/* Vehicle Type & ID */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="vehicle-type"
                className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
              >
                Vehicle Type
              </label>
              <select
                id="vehicle-type"
                disabled={disabled}
                value={vehicleType}
                onChange={(e) =>
                  handleVehicleTypeChange(e.target.value as VehicleType)
                }
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-50"
              >
                {VEHICLE_TYPES.map((vt) => (
                  <option key={vt.value} value={vt.value}>
                    {vt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="vehicle-id"
                className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
              >
                Vehicle ID
              </label>
              <div className="mt-1 flex gap-1.5">
                <input
                  id="vehicle-id"
                  type="text"
                  disabled={disabled}
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setVehicleId(suggestVehicleId(vehicleType))}
                  title="Generate random vehicle ID"
                  className="rounded-md border border-slate-700 bg-slate-800 px-2 font-mono text-[11px] text-slate-300 hover:bg-slate-700 disabled:opacity-50"
                >
                  New
                </button>
              </div>
            </div>
          </div>

          {/* Optional Sequence & Idempotency Testing */}
          <div className="grid grid-cols-1 gap-2 rounded-md border border-slate-800/90 bg-slate-950/60 p-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="seq-override"
                className="block font-mono text-[10px] uppercase tracking-wider text-slate-400"
              >
                Sequence No (blank = auto)
              </label>
              <input
                id="seq-override"
                type="number"
                placeholder={junction ? String(junction.sequence_no + 1) : "1"}
                disabled={disabled}
                value={customSeq}
                onChange={(e) => setCustomSeq(e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-3 font-mono text-[11px] text-slate-300">
              <input
                type="checkbox"
                disabled={disabled || !lastEventId}
                checked={reuseLastEventId}
                onChange={(e) => setReuseLastEventId(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-sky-500"
              />
              <span>Replay last event_id</span>
            </label>
          </div>

          {/* Primary Arrive / Clear Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={disabled || isBusy}
              onClick={() => triggerTelemetry("VEHICLE_ARRIVED")}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pendingAction === "VEHICLE_ARRIVED" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Vehicle Arrived
            </button>
            <button
              type="button"
              disabled={disabled || isBusy}
              onClick={() => triggerTelemetry("VEHICLE_CLEARED")}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pendingAction === "VEHICLE_CLEARED" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Activity className="h-3.5 w-3.5" />
              )}
              Vehicle Cleared
            </button>
          </div>

          {/* Quick Emergency Preemption Triggers */}
          <div className="border-t border-slate-800 pt-2.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-rose-300/90">
              Quick Emergency Preemption
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={disabled || isBusy}
                onClick={() =>
                  onSendTelemetry({
                    event_type: "VEHICLE_ARRIVED",
                    vehicle_type: "EMERGENCY",
                    direction: "NORTH",
                    vehicle_id: suggestVehicleId("EMERGENCY"),
                    sequence_no: (junction?.sequence_no ?? 0) + 1,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-rose-500/50 bg-rose-500/15 px-2.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
              >
                <Siren className="h-3.5 w-3.5 text-rose-400" />
                Emergency N/S
              </button>
              <button
                type="button"
                disabled={disabled || isBusy}
                onClick={() =>
                  onSendTelemetry({
                    event_type: "VEHICLE_ARRIVED",
                    vehicle_type: "EMERGENCY",
                    direction: "EAST",
                    vehicle_id: suggestVehicleId("EMERGENCY"),
                    sequence_no: (junction?.sequence_no ?? 0) + 1,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-rose-500/50 bg-rose-500/15 px-2.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
              >
                <Siren className="h-3.5 w-3.5 text-rose-400" />
                Emergency E/W
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Manual Override Controls */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Hand className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold tracking-wide text-slate-100">
              Manual Override Arbitration
            </h3>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            POST /commands
          </span>
        </div>

        {isTransitioning && (
          <p className="mt-2.5 rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 font-mono text-[11px] text-amber-200">
            Clearance sequence in progress ({junction?.transition_state.stage}{" "}
            {junction?.transition_state.remaining_seconds}s) — manual green
            requests locked until interlock completes.
          </p>
        )}

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={disabled || isBusy || isTransitioning}
            onClick={() => onSendCommand("MANUAL_GREEN_REQUEST", "NS", "NORTH")}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {pendingAction === "MANUAL_NS" && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            Manual Green N+S
          </button>
          <button
            type="button"
            disabled={disabled || isBusy || isTransitioning}
            onClick={() => onSendCommand("MANUAL_GREEN_REQUEST", "EW", "EAST")}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {pendingAction === "MANUAL_EW" && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            Manual Green E+W
          </button>
        </div>

        <button
          type="button"
          disabled={disabled || isBusy}
          onClick={() => onSendCommand("RETURN_TO_AUTOMATIC")}
          className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/90 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {pendingAction === "RETURN_TO_AUTOMATIC" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5" />
          )}
          Return to Automatic Scheduling
        </button>
      </section>

      {/* 3. PLC Controller Simulation */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-purple-400" />
            <h3 className="text-sm font-bold tracking-wide text-slate-100">
              Controller ACK / Fault Simulation
            </h3>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            POST /api/controller/ack
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={disabled || isBusy}
            onClick={() => onSendControllerAck("ACK")}
            className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-2 font-mono text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
          >
            ACK (Sync)
          </button>
          <button
            type="button"
            disabled={disabled || isBusy}
            onClick={() => onSendControllerAck("NACK")}
            className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-2 font-mono text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
          >
            NACK (Fault)
          </button>
          <button
            type="button"
            disabled={disabled || isBusy}
            onClick={() => onSendControllerAck("OFFLINE")}
            className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-2 font-mono text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
          >
            OFFLINE
          </button>
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <input
            type="number"
            min={500}
            max={10000}
            step={500}
            disabled={disabled}
            value={delayMs}
            onChange={(e) => setDelayMs(Number(e.target.value) || 2500)}
            aria-label="Delayed ACK milliseconds"
            className="w-24 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-purple-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={disabled || isBusy}
            onClick={() => onSendControllerAck("DELAYED_ACK", delayMs)}
            className="flex-1 rounded-md border border-purple-500/40 bg-purple-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-purple-200 transition hover:bg-purple-500/25 disabled:opacity-50"
          >
            Simulate Delayed ACK ({delayMs}ms)
          </button>
        </div>
      </section>

      {/* 4. 1-Click Concurrent Stress Test */}
      <section className="rounded-xl border border-indigo-500/40 bg-indigo-950/25 p-4 shadow-lg">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-indigo-200">
              <Flame className="h-4 w-4 text-orange-400" />
              Concurrent Stress Test
            </h3>
            <p className="mt-1 text-xs text-slate-300/90">
              Fires 5 simultaneous events milliseconds apart (Truck + Forklift +
              Emergency + Manual Override + Clearance) to test race-condition
              locking.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={disabled || isBusy}
          onClick={onRunConcurrentStressTest}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow transition hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isRunningStressTest ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Dispatching 5 Concurrent Requests...
            </>
          ) : (
            <>
              <Zap className="h-4 w-4" />
              Run 1-Click Concurrent Stress Test
            </>
          )}
        </button>

        {stressResults.length > 0 && (
          <div className="mt-3 space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/80 p-2.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <span>Race-Condition Dispatch Trace</span>
              <span>{stressResults.length} calls</span>
            </div>
            <div className="space-y-1">
              {stressResults.map((res, idx) => (
                <div
                  key={`${res.label}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded bg-slate-900/90 px-2 py-1.5 font-mono text-[11px]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          res.status === "ACCEPTED"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : res.status === "REJECTED"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {res.status}
                      </span>
                      <span className="truncate font-semibold text-slate-200">
                        {res.label}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-slate-400">
                      {res.message}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-slate-500">
                    {res.duration_ms}ms
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}
