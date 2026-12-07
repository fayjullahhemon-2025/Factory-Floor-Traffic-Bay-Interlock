"use client";

import { useState } from "react";
import { Loader2, Plus, X } from "@/components/console/Icons";
import { CreateJunctionPayload } from "@/lib/types/traffic";

interface CreateJunctionModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: CreateJunctionPayload) => Promise<void>;
}

export function CreateJunctionModal({
  open,
  onClose,
  onCreate,
}: CreateJunctionModalProps) {
  const [name, setName] = useState("Junction B");
  const [id, setId] = useState("junction-b");
  const [nsLabel, setNsLabel] = useState("Assembly Corridor (N/S)");
  const [ewLabel, setEwLabel] = useState("Inbound Freight Bay (E/W)");
  const [initialMode, setInitialMode] = useState<"AUTOMATIC" | "MANUAL">(
    "AUTOMATIC"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    const slug = val
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    if (slug) setId(slug);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!id.trim() || !name.trim()) {
      setError("Both Junction Name and Junction ID are required.");
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({
        id: id.trim(),
        name: name.trim(),
        ns_label: nsLabel.trim(),
        ew_label: ewLabel.trim(),
        initial_mode: initialMode,
        yellow_duration_sec: 5,
        all_red_duration_sec: 2,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create junction."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-junction-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2
            id="create-junction-title"
            className="text-base font-bold text-white"
          >
            Configure New Factory Junction
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {error && (
            <div className="rounded-md border border-rose-500/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="junction-name"
                className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
              >
                Display Name
              </label>
              <input
                id="junction-name"
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Junction B"
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="junction-id"
                className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
              >
                Junction ID
              </label>
              <input
                id="junction-id"
                type="text"
                required
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="junction-b"
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ns-label"
              className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
            >
              North-South Corridor Label
            </label>
            <input
              id="ns-label"
              type="text"
              value={nsLabel}
              onChange={(e) => setNsLabel(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ew-label"
              className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
            >
              East-West Corridor Label
            </label>
            <input
              id="ew-label"
              type="text"
              value={ewLabel}
              onChange={(e) => setEwLabel(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="initial-mode"
                className="block font-mono text-[11px] uppercase tracking-wider text-slate-400"
              >
                Initial Mode
              </label>
              <select
                id="initial-mode"
                value={initialMode}
                onChange={(e) =>
                  setInitialMode(e.target.value as "AUTOMATIC" | "MANUAL")
                }
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="AUTOMATIC">AUTOMATIC</option>
                <option value="MANUAL">MANUAL</option>
              </select>
            </div>
            <div className="rounded-md border border-slate-800 bg-slate-950/70 px-3 py-2 font-mono text-[11px] text-slate-400">
              <div>Safety Interlock</div>
              <div className="mt-0.5 text-slate-200">YEL 5s · ALL_RED 2s</div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Create Junction
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
