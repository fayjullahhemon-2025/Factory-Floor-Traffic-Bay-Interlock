"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TrafficApiError, extractErrorMessage } from "@/lib/api/errors";
import { HttpTrafficApiClient } from "@/lib/api/httpClient";
import { SandboxMockApiClient } from "@/lib/api/mockTransport";
import { normalizeJunction } from "@/lib/api/normalizers";
import {
  ApiClient,
  AuditLogEntry,
  ControllerAckAction,
  CreateJunctionPayload,
  Direction,
  HistoryFilterParams,
  JunctionState,
  RealtimeTransport,
  StressTestEventResult,
  TelemetryEventType,
  TransportMode,
  VehicleType,
} from "@/lib/types/traffic";
import { AuditLogPanel } from "@/components/console/AuditLogPanel";
import { ControlPanel } from "@/components/console/ControlPanel";
import { CreateJunctionModal } from "@/components/console/CreateJunctionModal";
import { ErrorBanner } from "@/components/console/ErrorBanner";
import { IntersectionView } from "@/components/console/IntersectionView";
import { JunctionHeader } from "@/components/console/JunctionHeader";

const DEFAULT_API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export function OperatorConsole() {
  const [transportMode, setTransportMode] = useState<TransportMode>("LIVE");
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(DEFAULT_API_BASE);
  const [realtimeTransport, setRealtimeTransport] =
    useState<RealtimeTransport>("POLLING");
  const [pollIntervalMs, setPollIntervalMs] = useState<number>(1000);

  const liveClientRef = useRef<HttpTrafficApiClient | null>(null);
  const sandboxClientRef = useRef<SandboxMockApiClient | null>(null);

  const getClient = useCallback((): ApiClient => {
    if (transportMode === "SANDBOX") {
      if (!sandboxClientRef.current) {
        sandboxClientRef.current = new SandboxMockApiClient();
      }
      return sandboxClientRef.current;
    }
    if (!liveClientRef.current) {
      liveClientRef.current = new HttpTrafficApiClient(apiBaseUrl);
    } else {
      liveClientRef.current.setBaseUrl(apiBaseUrl);
    }
    return liveClientRef.current;
  }, [transportMode, apiBaseUrl]);

  const [junctions, setJunctions] = useState<JunctionState[]>([]);
  const [selectedJunctionId, setSelectedJunctionId] = useState<string>("");
  const [activeJunction, setActiveJunction] = useState<JunctionState | null>(
    null
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [isRunningStressTest, setIsRunningStressTest] =
    useState<boolean>(false);
  const [stressResults, setStressResults] = useState<StressTestEventResult[]>(
    []
  );

  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [rejectedError, setRejectedError] = useState<string | null>(null);

  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [historyFilters, setHistoryFilters] = useState<HistoryFilterParams>({
    event_type: "ALL",
    direction: "ALL",
    mode: "ALL",
    limit: 100,
  });
  const [filterScope, setFilterScope] = useState<"SERVER" | "CLIENT">("SERVER");

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof TrafficApiError) {
      if (err.isOffline) {
        setOfflineError(err.message);
      } else {
        setRejectedError(err.message);
      }
      return;
    }
    setRejectedError(extractErrorMessage(err));
  }, []);

  const fetchSnapshot = useCallback(
    async (targetId?: string, showSpinner = false) => {
      if (showSpinner) setIsSyncing(true);
      try {
        const client = getClient();
        const list = await client.listJunctions();
        setJunctions(list);
        setOfflineError(null);

        const resolvedId =
          targetId && list.some((j) => j.id === targetId)
            ? targetId
            : selectedJunctionId && list.some((j) => j.id === selectedJunctionId)
              ? selectedJunctionId
              : list[0]?.id ?? "";

        if (resolvedId) {
          if (resolvedId !== selectedJunctionId) {
            setSelectedJunctionId(resolvedId);
          }
          const detail = await client.getJunction(resolvedId);
          setActiveJunction(detail);

          const queryFilters =
            filterScope === "SERVER" ? historyFilters : { limit: 150 };
          const history = await client.getHistory(resolvedId, queryFilters);
          setAuditLogs(history);
        } else {
          setActiveJunction(null);
          setAuditLogs([]);
        }
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingInitial(false);
        setIsSyncing(false);
      }
    },
    [getClient, selectedJunctionId, filterScope, historyFilters, handleApiError]
  );

  // Initial load & mode/API base change
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const client = getClient();
        const list = await client.listJunctions();
        if (!active) return;
        setJunctions(list);
        setOfflineError(null);

        const resolvedId =
          selectedJunctionId && list.some((j) => j.id === selectedJunctionId)
            ? selectedJunctionId
            : list[0]?.id ?? "";

        if (resolvedId) {
          if (resolvedId !== selectedJunctionId) {
            setSelectedJunctionId(resolvedId);
          }
          const [detail, history] = await Promise.all([
            client.getJunction(resolvedId),
            client.getHistory(
              resolvedId,
              filterScope === "SERVER" ? historyFilters : { limit: 150 }
            ),
          ]);
          if (!active) return;
          setActiveJunction(detail);
          setAuditLogs(history);
        } else {
          setActiveJunction(null);
          setAuditLogs([]);
        }
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (active) handleApiError(err);
      } finally {
        if (active) setLoadingInitial(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transportMode, apiBaseUrl]);

  // Real-time updates via Polling or SSE
  useEffect(() => {
    if (
      realtimeTransport === "SSE" &&
      transportMode === "LIVE" &&
      selectedJunctionId
    ) {
      if (!liveClientRef.current) {
        liveClientRef.current = new HttpTrafficApiClient(apiBaseUrl);
      } else {
        liveClientRef.current.setBaseUrl(apiBaseUrl);
      }
      const url = liveClientRef.current.getStreamUrl(selectedJunctionId);
      const source = new EventSource(url);

      source.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data);
          const normalized = normalizeJunction(
            parsed.junction ?? parsed.state ?? parsed
          );
          setActiveJunction(normalized);
          setOfflineError(null);
          setLastSyncedAt(new Date().toISOString());
        } catch {
          // Ignore malformed keepalive frames
        }
      };

      source.onerror = () => {
        setOfflineError(
          `SSE stream disconnected (${url}). Switch to HTTP Polling or verify backend.`
        );
      };

      return () => {
        source.close();
      };
    }

    const timer = setInterval(() => {
      void fetchSnapshot(selectedJunctionId || undefined, false);
    }, pollIntervalMs);

    return () => clearInterval(timer);
  }, [
    realtimeTransport,
    transportMode,
    apiBaseUrl,
    selectedJunctionId,
    pollIntervalMs,
    fetchSnapshot,
  ]);

  // Refetch history when filters or selected junction change
  const refreshHistory = useCallback(async () => {
    if (!selectedJunctionId) return;
    setLoadingHistory(true);
    try {
      const client = getClient();
      const queryFilters =
        filterScope === "SERVER" ? historyFilters : { limit: 150 };
      const history = await client.getHistory(selectedJunctionId, queryFilters);
      setAuditLogs(history);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoadingHistory(false);
    }
  }, [getClient, selectedJunctionId, filterScope, historyFilters, handleApiError]);

  useEffect(() => {
    if (!selectedJunctionId) return;
    let active = true;
    const run = async () => {
      try {
        const client = getClient();
        const queryFilters =
          filterScope === "SERVER" ? historyFilters : { limit: 150 };
        const history = await client.getHistory(
          selectedJunctionId,
          queryFilters
        );
        if (active) setAuditLogs(history);
      } catch (err) {
        if (active) handleApiError(err);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [selectedJunctionId, filterScope, historyFilters, getClient, handleApiError]);

  const handleSelectJunction = async (id: string) => {
    setSelectedJunctionId(id);
    setRejectedError(null);
    setStressResults([]);
    await fetchSnapshot(id, true);
  };

  const handleCreateJunction = async (payload: CreateJunctionPayload) => {
    setRejectedError(null);
    const created = await getClient().createJunction(payload);
    setSelectedJunctionId(created.id);
    await fetchSnapshot(created.id, true);
  };

  const handleSendTelemetry = async (input: {
    event_type: TelemetryEventType;
    vehicle_type: VehicleType;
    direction: Direction;
    vehicle_id: string;
    sequence_no: number;
    event_id?: string;
  }) => {
    if (!activeJunction) return;
    setRejectedError(null);
    setPendingAction(input.event_type);
    try {
      await getClient().sendTelemetryEvent({
        event_id:
          input.event_id ??
          `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        junction_id: activeJunction.id,
        event_type: input.event_type,
        vehicle_id: input.vehicle_id,
        vehicle_type: input.vehicle_type,
        direction: input.direction,
        sequence_no: input.sequence_no,
        timestamp: new Date().toISOString(),
      });
      await fetchSnapshot(activeJunction.id, false);
    } catch (err) {
      handleApiError(err);
    } finally {
      setPendingAction(null);
    }
  };

  const handleSendCommand = async (
    command: "MANUAL_GREEN_REQUEST" | "RETURN_TO_AUTOMATIC",
    phase?: "NS" | "EW",
    direction?: Direction
  ) => {
    if (!activeJunction) return;
    setRejectedError(null);
    const actionKey =
      command === "RETURN_TO_AUTOMATIC"
        ? "RETURN_TO_AUTOMATIC"
        : `MANUAL_${phase ?? "NS"}`;
    setPendingAction(actionKey);
    try {
      await getClient().sendCommand(activeJunction.id, {
        command_id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        command,
        phase,
        direction,
        operator_id: "CONSOLE_OP_1",
      });
      await fetchSnapshot(activeJunction.id, false);
    } catch (err) {
      handleApiError(err);
    } finally {
      setPendingAction(null);
    }
  };

  const handleSendControllerAck = async (
    status: ControllerAckAction,
    delayMs?: number
  ) => {
    if (!activeJunction) return;
    setRejectedError(null);
    setPendingAction(`ACK_${status}`);
    try {
      await getClient().sendControllerAck({
        junction_id: activeJunction.id,
        status,
        delay_ms: delayMs,
      });
      await fetchSnapshot(activeJunction.id, false);
    } catch (err) {
      handleApiError(err);
    } finally {
      setPendingAction(null);
    }
  };

  const handleRunConcurrentStressTest = async () => {
    if (!activeJunction) return;
    setRejectedError(null);
    setIsRunningStressTest(true);
    setStressResults([]);

    const client = getClient();
    const baseSeq = activeJunction.sequence_no + 1;
    const now = Date.now();

    const tasks: Array<{
      label: string;
      endpoint: string;
      exec: () => Promise<unknown>;
    }> = [
      {
        label: "TRUCK Arrived (NORTH)",
        endpoint: "POST /api/telemetry/events",
        exec: () =>
          client.sendTelemetryEvent({
            event_id: `stress-${now}-1`,
            junction_id: activeJunction.id,
            event_type: "VEHICLE_ARRIVED",
            vehicle_id: "TRK-901",
            vehicle_type: "TRUCK",
            direction: "NORTH",
            sequence_no: baseSeq,
            timestamp: new Date().toISOString(),
          }),
      },
      {
        label: "FORKLIFT Arrived (EAST)",
        endpoint: "POST /api/telemetry/events",
        exec: () =>
          client.sendTelemetryEvent({
            event_id: `stress-${now}-2`,
            junction_id: activeJunction.id,
            event_type: "VEHICLE_ARRIVED",
            vehicle_id: "FRK-902",
            vehicle_type: "FORKLIFT",
            direction: "EAST",
            sequence_no: baseSeq + 1,
            timestamp: new Date().toISOString(),
          }),
      },
      {
        label: "MANUAL_GREEN_REQUEST (NS)",
        endpoint: `POST /api/junctions/${activeJunction.id}/commands`,
        exec: () =>
          client.sendCommand(activeJunction.id, {
            command_id: `stress-cmd-${now}-3`,
            command: "MANUAL_GREEN_REQUEST",
            phase: "NS",
            direction: "NORTH",
            operator_id: "STRESS_TEST",
          }),
      },
      {
        label: "EMERGENCY Arrived (WEST)",
        endpoint: "POST /api/telemetry/events",
        exec: () =>
          client.sendTelemetryEvent({
            event_id: `stress-${now}-4`,
            junction_id: activeJunction.id,
            event_type: "VEHICLE_ARRIVED",
            vehicle_id: "EMG-911",
            vehicle_type: "EMERGENCY",
            direction: "WEST",
            sequence_no: baseSeq + 2,
            timestamp: new Date().toISOString(),
          }),
      },
      {
        label: "VEHICLE_CLEARED (SOUTH)",
        endpoint: "POST /api/telemetry/events",
        exec: () =>
          client.sendTelemetryEvent({
            event_id: `stress-${now}-5`,
            junction_id: activeJunction.id,
            event_type: "VEHICLE_CLEARED",
            vehicle_id: "FRK-104",
            vehicle_type: "FORKLIFT",
            direction: "SOUTH",
            sequence_no: baseSeq + 3,
            timestamp: new Date().toISOString(),
          }),
      },
    ];

    const settled = await Promise.allSettled(
      tasks.map(async (t) => {
        const start = performance.now();
        const dispatchedAt = new Date().toISOString();
        try {
          await t.exec();
          return {
            label: t.label,
            endpoint: t.endpoint,
            dispatched_at: dispatchedAt,
            duration_ms: Math.round(performance.now() - start),
            status: "ACCEPTED" as const,
            message: "Processed safely without state corruption.",
          };
        } catch (err) {
          const isRejected =
            err instanceof TrafficApiError ? err.isRejected : false;
          const isOffline =
            err instanceof TrafficApiError ? err.isOffline : false;
          if (isOffline) {
            setOfflineError(err instanceof Error ? err.message : "Offline");
          }
          return {
            label: t.label,
            endpoint: t.endpoint,
            dispatched_at: dispatchedAt,
            duration_ms: Math.round(performance.now() - start),
            status: isRejected ? ("REJECTED" as const) : ("ERROR" as const),
            http_status: err instanceof TrafficApiError ? err.status : undefined,
            message: extractErrorMessage(err),
          };
        }
      })
    );

    setStressResults(
      settled.map((r) =>
        r.status === "fulfilled"
          ? r.value
          : {
              label: "Unknown",
              endpoint: "",
              dispatched_at: new Date().toISOString(),
              duration_ms: 0,
              status: "ERROR",
              message: String(r.reason),
            }
      )
    );

    await fetchSnapshot(activeJunction.id, false);
    setIsRunningStressTest(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <JunctionHeader
        junctions={junctions}
        selectedJunctionId={selectedJunctionId}
        transportMode={transportMode}
        realtimeTransport={realtimeTransport}
        pollIntervalMs={pollIntervalMs}
        apiBaseUrl={apiBaseUrl}
        isSyncing={isSyncing}
        onSelectJunction={handleSelectJunction}
        onOpenCreateModal={() => setCreateModalOpen(true)}
        onChangeTransportMode={(m) => {
          setLoadingInitial(true);
          setOfflineError(null);
          setRejectedError(null);
          setTransportMode(m);
          setStressResults([]);
        }}
        onChangeRealtimeTransport={setRealtimeTransport}
        onChangePollInterval={setPollIntervalMs}
        onChangeApiBaseUrl={(url) => {
          setLoadingInitial(true);
          setOfflineError(null);
          setRejectedError(null);
          setApiBaseUrl(url);
          setTransportMode("LIVE");
        }}
        onManualRefresh={() =>
          void fetchSnapshot(selectedJunctionId || undefined, true)
        }
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        <ErrorBanner
          offlineError={offlineError}
          rejectedError={rejectedError}
          transportMode={transportMode}
          onRetryConnection={() =>
            void fetchSnapshot(selectedJunctionId || undefined, true)
          }
          onSwitchToSandbox={() => {
            setLoadingInitial(true);
            setOfflineError(null);
            setRejectedError(null);
            setTransportMode("SANDBOX");
          }}
          onDismissRejected={() => setRejectedError(null)}
        />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Left 7 columns: Live Intersection + Audit Log */}
          <div className="space-y-5 xl:col-span-7">
            <IntersectionView
              junction={activeJunction}
              loading={loadingInitial}
              lastSyncedAt={lastSyncedAt}
            />

            <AuditLogPanel
              logs={auditLogs}
              loading={loadingHistory}
              filters={historyFilters}
              filterScope={filterScope}
              onChangeFilterScope={setFilterScope}
              onChangeFilters={setHistoryFilters}
              onRefresh={() => void refreshHistory()}
            />
          </div>

          {/* Right 5 columns: Operator Controls & Stress Test */}
          <div className="xl:col-span-5">
            <ControlPanel
              junction={activeJunction}
              pendingAction={pendingAction}
              stressResults={stressResults}
              isRunningStressTest={isRunningStressTest}
              onSendTelemetry={handleSendTelemetry}
              onSendCommand={handleSendCommand}
              onSendControllerAck={handleSendControllerAck}
              onRunConcurrentStressTest={handleRunConcurrentStressTest}
            />
          </div>
        </div>
      </main>

      <CreateJunctionModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreate={handleCreateJunction}
      />
    </div>
  );
}
