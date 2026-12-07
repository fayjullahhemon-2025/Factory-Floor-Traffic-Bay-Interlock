"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Filter,
  History,
  RefreshCw,
  Search,
} from "@/components/console/Icons";
import { AuditLogEntry, HistoryFilterParams } from "@/lib/types/traffic";
import { ModeBadge } from "@/components/console/StatusBadges";

interface AuditLogPanelProps {
  logs: AuditLogEntry[];
  loading: boolean;
  filters: HistoryFilterParams;
  filterScope: "SERVER" | "CLIENT";
  onChangeFilterScope: (scope: "SERVER" | "CLIENT") => void;
  onChangeFilters: (next: HistoryFilterParams) => void;
  onRefresh: () => void;
}

const EVENT_TYPE_OPTIONS = [
  "ALL",
  "VEHICLE_ARRIVED",
  "VEHICLE_CLEARED",
  "SIGNAL_TRANSITION",
  "COMMAND_ACCEPTED",
  "COMMAND_REJECTED",
  "EMERGENCY_PREEMPTION",
  "CONTROLLER_ACK",
  "CONTROLLER_NACK",
  "CONTROLLER_OFFLINE",
  "DEGRADED_ENTERED",
  "JUNCTION_CREATED",
];

const DIRECTION_OPTIONS = ["ALL", "NORTH", "SOUTH", "EAST", "WEST", "NS", "EW"];
const MODE_OPTIONS = ["ALL", "AUTOMATIC", "MANUAL", "EMERGENCY", "DEGRADED"];

export function AuditLogPanel({
  logs,
  loading,
  filters,
  filterScope,
  onChangeFilterScope,
  onChangeFilters,
  onRefresh,
}: AuditLogPanelProps) {
  const [searchText, setSearchText] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const visibleLogs = useMemo(() => {
    return logs.filter((entry) => {
      if (filterScope === "CLIENT") {
        if (
          filters.event_type &&
          filters.event_type !== "ALL" &&
          entry.event_type !== filters.event_type
        ) {
          return false;
        }
        if (
          filters.direction &&
          filters.direction !== "ALL" &&
          entry.direction !== filters.direction
        ) {
          return false;
        }
        if (
          filters.mode &&
          filters.mode !== "ALL" &&
          entry.mode !== filters.mode
        ) {
          return false;
        }
      }

      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const hay = `${entry.event_type} ${entry.summary} ${entry.actor ?? ""} ${entry.direction ?? ""} ${entry.mode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [logs, filters, filterScope, searchText]);

  const eventOptions = useMemo(() => {
    const set = new Set(EVENT_TYPE_OPTIONS);
    for (const log of logs) {
      if (log.event_type) set.add(log.event_type);
    }
    return Array.from(set);
  }, [logs]);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-bold tracking-wide text-slate-100">
            Immutable Audit & Event History
          </h3>
          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {visibleLogs.length} events
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Server vs Client Filter Toggle */}
          <div className="inline-flex rounded-md border border-slate-700 bg-slate-950 p-0.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => onChangeFilterScope("SERVER")}
              className={`rounded px-2 py-1 transition ${
                filterScope === "SERVER"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Server Query
            </button>
            <button
              type="button"
              onClick={() => onChangeFilterScope("CLIENT")}
              className={`rounded px-2 py-1 transition ${
                filterScope === "CLIENT"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Client Filter
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 font-mono text-xs text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="filter-event-type"
            className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400"
          >
            <Filter className="h-3 w-3" /> Event Type
          </label>
          <select
            id="filter-event-type"
            value={filters.event_type ?? "ALL"}
            onChange={(e) =>
              onChangeFilters({ ...filters, event_type: e.target.value })
            }
            className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            {eventOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-direction"
            className="block font-mono text-[10px] uppercase tracking-wider text-slate-400"
          >
            Direction / Phase
          </label>
          <select
            id="filter-direction"
            value={filters.direction ?? "ALL"}
            onChange={(e) =>
              onChangeFilters({ ...filters, direction: e.target.value })
            }
            className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            {DIRECTION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-mode"
            className="block font-mono text-[10px] uppercase tracking-wider text-slate-400"
          >
            Mode
          </label>
          <select
            id="filter-mode"
            value={filters.mode ?? "ALL"}
            onChange={(e) =>
              onChangeFilters({ ...filters, mode: e.target.value })
            }
            className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            {MODE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-search"
            className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400"
          >
            <Search className="h-3 w-3" /> Search Summary
          </label>
          <input
            id="filter-search"
            type="text"
            placeholder="Filter text..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Log Table */}
      <div className="mt-3 max-h-[340px] overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/70">
        {loading && visibleLogs.length === 0 ? (
          <div className="p-6 text-center font-mono text-xs text-slate-400">
            Loading audit trail...
          </div>
        ) : visibleLogs.length === 0 ? (
          <div className="p-6 text-center font-mono text-xs text-slate-500">
            No audit events match the active filters.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {visibleLogs.map((entry) => {
              const isExpanded = expandedId === entry.id;
              return (
                <div key={entry.id} className="transition hover:bg-slate-900/60">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : entry.id)
                    }
                    className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left"
                  >
                    <span className="mt-0.5 text-slate-500">
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400">
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-200">
                          {entry.event_type}
                        </span>
                        {entry.direction && (
                          <span className="rounded border border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                            {entry.direction}
                          </span>
                        )}
                        <ModeBadge mode={entry.mode} />
                      </div>
                      <p className="mt-1 text-xs text-slate-200">
                        {entry.summary}
                      </p>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-800/70 bg-slate-950 px-9 py-2.5 font-mono text-[11px] text-slate-300">
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-400">
                        <span>ID: {entry.id}</span>
                        <span>Actor: {entry.actor ?? "SYSTEM"}</span>
                        <span>Junction: {entry.junction_id}</span>
                      </div>
                      {entry.details && (
                        <pre className="mt-2 overflow-x-auto rounded border border-slate-800 bg-slate-900 p-2 text-[10px] text-slate-300">
                          {JSON.stringify(entry.details, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
