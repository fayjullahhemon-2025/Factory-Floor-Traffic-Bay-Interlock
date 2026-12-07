"use client";

import { AlertTriangle, RefreshCw, ShieldAlert, WifiOff, X } from "@/components/console/Icons";

interface ErrorBannerProps {
  offlineError: string | null;
  rejectedError: string | null;
  transportMode: "LIVE" | "SANDBOX";
  onRetryConnection: () => void;
  onSwitchToSandbox: () => void;
  onDismissRejected: () => void;
}

export function ErrorBanner({
  offlineError,
  rejectedError,
  transportMode,
  onRetryConnection,
  onSwitchToSandbox,
  onDismissRejected,
}: ErrorBannerProps) {
  if (!offlineError && !rejectedError) return null;

  return (
    <div className="space-y-2">
      {offlineError && transportMode === "LIVE" && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-red-500/50 bg-red-950/60 px-4 py-3 text-sm text-red-100 shadow-lg sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <p className="font-semibold text-red-200">
                Backend API Offline / Unreachable
              </p>
              <p className="mt-0.5 font-mono text-xs text-red-200/90">
                {offlineError}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetryConnection}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-400/50 bg-red-900/60 px-3 py-1.5 text-xs font-medium text-red-100 transition hover:bg-red-800/70"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Now
            </button>
            <button
              type="button"
              onClick={onSwitchToSandbox}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:bg-amber-500/30"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Preview UI in Sandbox Mode
            </button>
          </div>
        </div>
      )}

      {rejectedError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-amber-500/50 bg-amber-950/50 px-4 py-3 text-sm text-amber-100 shadow"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-amber-200">
                Command / Event Rejected by Safety Interlock
              </p>
              <p className="mt-0.5 font-mono text-xs text-amber-100/90">
                {rejectedError}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissRejected}
            aria-label="Dismiss rejection alert"
            className="rounded p-1 text-amber-300 transition hover:bg-amber-900/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
