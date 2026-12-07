"use client";

import { useState } from "react";
import {
  Factory,
  Plus,
  Radio,
  RefreshCw,
  Settings2,
} from "@/components/console/Icons";
import {
  JunctionState,
  RealtimeTransport,
  TransportMode,
} from "@/lib/types/traffic";

interface JunctionHeaderProps {
  junctions: JunctionState[];
  selectedJunctionId: string;
  transportMode: TransportMode;
  realtimeTransport: RealtimeTransport;
  pollIntervalMs: number;
  apiBaseUrl: string;
  isSyncing: boolean;
  onSelectJunction: (id: string) => void;
  onOpenCreateModal: () => void;
  onChangeTransportMode: (mode: TransportMode) => void;
  onChangeRealtimeTransport: (rt: RealtimeTransport) => void;
  onChangePollInterval: (ms: number) => void;
  onChangeApiBaseUrl: (url: string) => void;
  onManualRefresh: () => void;
}

export function JunctionHeader({
  junctions,
  selectedJunctionId,
  transportMode,
  realtimeTransport,
  pollIntervalMs,
  apiBaseUrl,
  isSyncing,
  onSelectJunction,
  onOpenCreateModal,
  onChangeTransportMode,
  onChangeRealtimeTransport,
  onChangePollInterval,
  onChangeApiBaseUrl,
  onManualRefresh,
}: JunctionHeaderProps) {
  const [showConfig, setShowConfig] = useState(false);
  const [draftUrl, setDraftUrl] = useState(apiBaseUrl);

  return (
    <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Title & Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-300">
            <Factory className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                Factory Floor Traffic & Bay Interlock
              </h1>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider ${
                  transportMode === "LIVE"
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-amber-500/50 bg-amber-500/15 text-amber-200"
                }`}
              >
                {transportMode === "LIVE"
                  ? "LIVE BACKEND API"
                  : "UI SANDBOX (MOCK)"}
              </span>
            </div>
            <p className="font-mono text-[11px] text-slate-400">
              Industrial IoT Operator Console · Multi-Junction Safety Interlock
            </p>
          </div>
        </div>

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Dynamic Junction Selector */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="junction-switcher"
              className="font-mono text-[11px] text-slate-400"
            >
              Junction:
            </label>
            <select
              id="junction-switcher"
              value={selectedJunctionId}
              onChange={(e) => onSelectJunction(e.target.value)}
              disabled={junctions.length === 0}
              className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs font-semibold text-white focus:border-sky-500 focus:outline-none disabled:opacity-50"
            >
              {junctions.length === 0 ? (
                <option value="">No junctions loaded</option>
              ) : (
                junctions.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name} [{j.mode}]
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="button"
            onClick={onOpenCreateModal}
            className="inline-flex items-center gap-1 rounded-md border border-sky-500/50 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            New Junction
          </button>

          {/* Live vs Sandbox Switch */}
          <div className="inline-flex rounded-md border border-slate-700 bg-slate-900 p-0.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => onChangeTransportMode("LIVE")}
              className={`rounded px-2 py-1 transition ${
                transportMode === "LIVE"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Live API
            </button>
            <button
              type="button"
              onClick={() => onChangeTransportMode("SANDBOX")}
              className={`rounded px-2 py-1 transition ${
                transportMode === "SANDBOX"
                  ? "bg-amber-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              UI Sandbox
            </button>
          </div>

          <button
            type="button"
            onClick={onManualRefresh}
            title="Sync now"
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 transition hover:bg-slate-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin text-sky-400" : ""}`}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              setDraftUrl(apiBaseUrl);
              setShowConfig((s) => !s);
            }}
            aria-expanded={showConfig}
            title="Connection & stream settings"
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-300 transition hover:bg-slate-800"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Config
          </button>
        </div>
      </div>

      {/* Collapsible Connection & Realtime Stream Settings */}
      {showConfig && (
        <div className="border-t border-slate-800 bg-slate-900/90 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-end gap-4">
            <div className="min-w-[240px] flex-1">
              <label
                htmlFor="api-base-url"
                className="block font-mono text-[10px] uppercase tracking-wider text-slate-400"
              >
                Backend API Base URL (empty = same-origin /api)
              </label>
              <div className="mt-1 flex gap-1.5">
                <input
                  id="api-base-url"
                  type="text"
                  value={draftUrl}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  placeholder="http://localhost:8000"
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onChangeApiBaseUrl(draftUrl.trim())}
                  className="rounded-md bg-sky-600 px-3 py-1.5 font-mono text-xs font-semibold text-white hover:bg-sky-500"
                >
                  Apply
                </button>
              </div>
            </div>

            <div>
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <Radio className="h-3 w-3" /> Real-time Sync
              </span>
              <div className="mt-1 flex items-center gap-2">
                <select
                  value={realtimeTransport}
                  onChange={(e) =>
                    onChangeRealtimeTransport(
                      e.target.value as RealtimeTransport
                    )
                  }
                  className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
                >
                  <option value="POLLING">HTTP Polling</option>
                  <option value="SSE">SSE (/stream)</option>
                </select>
                {realtimeTransport === "POLLING" && (
                  <select
                    value={pollIntervalMs}
                    onChange={(e) =>
                      onChangePollInterval(Number(e.target.value))
                    }
                    className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
                  >
                    <option value={1000}>1.0s</option>
                    <option value={2000}>2.0s</option>
                    <option value={5000}>5.0s</option>
                  </select>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
