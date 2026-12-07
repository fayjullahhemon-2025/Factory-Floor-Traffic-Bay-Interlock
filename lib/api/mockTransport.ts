import { TrafficApiError } from "@/lib/api/errors";
import {
  ApiClient,
  AuditLogEntry,
  ControllerAckPayload,
  CorridorPhase,
  CreateJunctionPayload,
  Direction,
  HistoryFilterParams,
  JunctionCommandPayload,
  JunctionMode,
  JunctionState,
  SignalMap,
  TelemetryEventPayload,
} from "@/lib/types/traffic";

function makeSignalsForPhase(
  phase: CorridorPhase,
  color: "GREEN" | "YELLOW" | "RED"
): SignalMap {
  if (phase === "ALL_RED" || color === "RED") {
    return { NORTH: "RED", SOUTH: "RED", EAST: "RED", WEST: "RED" };
  }
  if (phase === "NS") {
    return { NORTH: color, SOUTH: color, EAST: "RED", WEST: "RED" };
  }
  return { NORTH: "RED", SOUTH: "RED", EAST: color, WEST: color };
}

function phaseForDirection(dir: Direction): "NS" | "EW" {
  return dir === "NORTH" || dir === "SOUTH" ? "NS" : "EW";
}

function emptyQueue() {
  return {
    total: 0,
    EMERGENCY: 0,
    TRUCK: 0,
    FORKLIFT: 0,
    EMPLOYEE_VEHICLE: 0,
    wait_seconds: 0,
    priority_score: 0,
  };
}

function createInitialJunction(
  id: string,
  name: string,
  nsLabel = "Bay Corridor A (N/S)",
  ewLabel = "Shipping Lane 1 (E/W)",
  mode: "AUTOMATIC" | "MANUAL" = "AUTOMATIC"
): JunctionState {
  const initialSignals = makeSignalsForPhase("NS", "GREEN");
  return {
    id,
    name,
    corridor_labels: { ns: nsLabel, ew: ewLabel },
    mode,
    desired_signals: { ...initialSignals },
    actual_signals: { ...initialSignals },
    signals_diverged: false,
    controller_status: "ONLINE",
    transition_state: {
      active: false,
      stage: "NONE",
      remaining_seconds: 0,
      target_phase: null,
    },
    queues: {
      NORTH: {
        total: 2,
        EMERGENCY: 0,
        TRUCK: 1,
        FORKLIFT: 1,
        EMPLOYEE_VEHICLE: 0,
        wait_seconds: 6,
        priority_score: 18,
      },
      SOUTH: {
        total: 1,
        EMERGENCY: 0,
        TRUCK: 0,
        FORKLIFT: 1,
        EMPLOYEE_VEHICLE: 0,
        wait_seconds: 4,
        priority_score: 9,
      },
      EAST: {
        total: 3,
        EMERGENCY: 0,
        TRUCK: 1,
        FORKLIFT: 1,
        EMPLOYEE_VEHICLE: 1,
        wait_seconds: 11,
        priority_score: 21,
      },
      WEST: emptyQueue(),
    },
    sequence_no: 14,
    last_updated: new Date().toISOString(),
    manual_override_expires_at: null,
    degraded_reason: null,
    active_phase: "NS",
  };
}

export class SandboxMockApiClient implements ApiClient {
  private junctions = new Map<string, JunctionState>();
  private auditLogs = new Map<string, AuditLogEntry[]>();
  private seenEvents = new Set<string>();
  private timers = new Map<string, ReturnType<typeof setInterval>>();

  constructor() {
    const junctionA = createInitialJunction(
      "junction-a",
      "Junction A",
      "Main AGV Spine (N/S)",
      "Bay 1–4 Loading Dock (E/W)"
    );
    this.junctions.set(junctionA.id, junctionA);
    this.auditLogs.set(junctionA.id, [
      {
        id: "evt-init-1",
        junction_id: junctionA.id,
        timestamp: new Date(Date.now() - 45000).toISOString(),
        event_type: "JUNCTION_CREATED",
        direction: "ALL",
        mode: "AUTOMATIC",
        actor: "SYSTEM",
        summary: "Junction A initialized in AUTOMATIC mode (NS GREEN).",
      },
      {
        id: "evt-init-2",
        junction_id: junctionA.id,
        timestamp: new Date(Date.now() - 18000).toISOString(),
        event_type: "VEHICLE_ARRIVED",
        direction: "EAST",
        mode: "AUTOMATIC",
        actor: "GATE-SENSOR-E",
        summary: "TRUCK TRK-402 arrived at EAST approach.",
        details: { vehicle_id: "TRK-402", vehicle_type: "TRUCK", sequence_no: 13 },
      },
      {
        id: "evt-init-3",
        junction_id: junctionA.id,
        timestamp: new Date(Date.now() - 8000).toISOString(),
        event_type: "VEHICLE_ARRIVED",
        direction: "NORTH",
        mode: "AUTOMATIC",
        actor: "GATE-SENSOR-N",
        summary: "FORKLIFT FRK-109 arrived at NORTH approach.",
        details: { vehicle_id: "FRK-109", vehicle_type: "FORKLIFT", sequence_no: 14 },
      },
    ]);
  }

  private appendLog(
    junctionId: string,
    entry: Omit<AuditLogEntry, "id" | "junction_id" | "timestamp">
  ) {
    const list = this.auditLogs.get(junctionId) ?? [];
    list.unshift({
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      junction_id: junctionId,
      timestamp: new Date().toISOString(),
    });
    this.auditLogs.set(junctionId, list.slice(0, 200));
  }

  private clearTransitionTimer(junctionId: string) {
    const t = this.timers.get(junctionId);
    if (t) {
      clearInterval(t);
      this.timers.delete(junctionId);
    }
  }

  private startSafeTransition(
    junction: JunctionState,
    targetPhase: "NS" | "EW",
    nextMode: JunctionMode,
    reason: string
  ) {
    const currentPhase = junction.active_phase ?? "NS";
    if (currentPhase === targetPhase && !junction.transition_state.active) {
      junction.mode = nextMode;
      junction.last_updated = new Date().toISOString();
      return;
    }

    this.clearTransitionTimer(junction.id);

    // Step 1: YELLOW (5s) on current active phase
    junction.mode = nextMode;
    junction.transition_state = {
      active: true,
      stage: "YELLOW",
      remaining_seconds: 5,
      target_phase: targetPhase,
    };
    const yellowSignals = makeSignalsForPhase(
      currentPhase === "ALL_RED" ? targetPhase : currentPhase,
      "YELLOW"
    );
    junction.desired_signals = { ...yellowSignals };
    if (junction.controller_status === "ONLINE") {
      junction.actual_signals = { ...yellowSignals };
      junction.signals_diverged = false;
    } else {
      junction.signals_diverged = true;
    }
    junction.last_updated = new Date().toISOString();

    this.appendLog(junction.id, {
      event_type: "SIGNAL_TRANSITION",
      direction: targetPhase,
      mode: junction.mode,
      actor: "INTERLOCK_ENGINE",
      summary: `Clearance started: YELLOW (5s) -> ALL_RED (2s) -> ${targetPhase} GREEN (${reason}).`,
    });

    const timer = setInterval(() => {
      const j = this.junctions.get(junction.id);
      if (!j || !j.transition_state.active) {
        this.clearTransitionTimer(junction.id);
        return;
      }

      if (j.transition_state.remaining_seconds > 1) {
        j.transition_state.remaining_seconds -= 1;
        j.last_updated = new Date().toISOString();
        return;
      }

      if (j.transition_state.stage === "YELLOW") {
        // Step 2: ALL_RED (2s)
        j.transition_state.stage = "ALL_RED";
        j.transition_state.remaining_seconds = 2;
        const allRed = makeSignalsForPhase("ALL_RED", "RED");
        j.desired_signals = { ...allRed };
        if (j.controller_status === "ONLINE") {
          j.actual_signals = { ...allRed };
          j.signals_diverged = false;
        } else {
          j.signals_diverged = true;
        }
        j.active_phase = "ALL_RED";
        j.last_updated = new Date().toISOString();
        this.appendLog(j.id, {
          event_type: "SIGNAL_TRANSITION",
          direction: "ALL",
          mode: j.mode,
          actor: "INTERLOCK_ENGINE",
          summary: "Mandatory ALL_RED interlock clearance (2s) active.",
        });
        return;
      }

      if (j.transition_state.stage === "ALL_RED") {
        // Step 3: GREEN for target phase
        const target = (j.transition_state.target_phase ?? targetPhase) as
          | "NS"
          | "EW";
        j.transition_state = {
          active: false,
          stage: "NONE",
          remaining_seconds: 0,
          target_phase: null,
        };
        const greenSignals = makeSignalsForPhase(target, "GREEN");
        j.desired_signals = { ...greenSignals };
        if (j.controller_status === "ONLINE") {
          j.actual_signals = { ...greenSignals };
          j.signals_diverged = false;
        } else {
          j.signals_diverged = true;
          j.mode = "DEGRADED";
          j.degraded_reason = `Controller ${j.controller_status} failed to ACK ${target} GREEN transition.`;
        }
        j.active_phase = target;
        j.last_updated = new Date().toISOString();
        this.appendLog(j.id, {
          event_type: "SIGNAL_TRANSITION",
          direction: target,
          mode: j.mode,
          actor: "INTERLOCK_ENGINE",
          summary: `Target phase ${target} reached GREEN.`,
        });
        this.clearTransitionTimer(j.id);
      }
    }, 1000);

    this.timers.set(junction.id, timer);
  }

  public async listJunctions(): Promise<JunctionState[]> {
    return Array.from(this.junctions.values()).map((j) => structuredClone(j));
  }

  public async getJunction(id: string): Promise<JunctionState> {
    const j = this.junctions.get(id);
    if (!j) {
      throw new TrafficApiError({
        message: `Junction "${id}" not found.`,
        status: 404,
        code: "JUNCTION_NOT_FOUND",
        isRejected: true,
      });
    }
    return structuredClone(j);
  }

  public async createJunction(
    payload: CreateJunctionPayload
  ): Promise<JunctionState> {
    const id = payload.id.trim().toLowerCase();
    if (!id || !payload.name.trim()) {
      throw new TrafficApiError({
        message: "Junction ID and Name are required.",
        status: 400,
        code: "VALIDATION_ERROR",
        isRejected: true,
      });
    }
    if (this.junctions.has(id)) {
      throw new TrafficApiError({
        message: `Junction "${id}" already exists.`,
        status: 409,
        code: "DUPLICATE_JUNCTION",
        isRejected: true,
      });
    }

    const created = createInitialJunction(
      id,
      payload.name.trim(),
      payload.ns_label?.trim() || "North-South Corridor",
      payload.ew_label?.trim() || "East-West Corridor",
      payload.initial_mode ?? "AUTOMATIC"
    );
    this.junctions.set(id, created);
    this.auditLogs.set(id, [
      {
        id: `log-create-${Date.now()}`,
        junction_id: id,
        timestamp: new Date().toISOString(),
        event_type: "JUNCTION_CREATED",
        direction: "ALL",
        mode: created.mode,
        actor: "OPERATOR",
        summary: `Created ${created.name} (${created.id}) in ${created.mode} mode.`,
      },
    ]);
    return structuredClone(created);
  }

  public async sendTelemetryEvent(
    payload: TelemetryEventPayload
  ): Promise<unknown> {
    const j = this.junctions.get(payload.junction_id);
    if (!j) {
      throw new TrafficApiError({
        message: `Unknown junction "${payload.junction_id}".`,
        status: 404,
        isRejected: true,
      });
    }

    if (this.seenEvents.has(payload.event_id)) {
      this.appendLog(j.id, {
        event_type: "COMMAND_REJECTED",
        direction: payload.direction,
        mode: j.mode,
        actor: "TELEMETRY_INGEST",
        summary: `Duplicate event_id "${payload.event_id}" ignored (idempotent).`,
      });
      return { deduplicated: true, event_id: payload.event_id };
    }
    this.seenEvents.add(payload.event_id);

    const q = j.queues[payload.direction];
    j.sequence_no = Math.max(j.sequence_no, payload.sequence_no);

    if (payload.event_type === "VEHICLE_ARRIVED") {
      q.total += 1;
      q[payload.vehicle_type] += 1;
      q.wait_seconds = (q.wait_seconds ?? 0) + 2;
      this.appendLog(j.id, {
        event_type:
          payload.vehicle_type === "EMERGENCY"
            ? "EMERGENCY_PREEMPTION"
            : "VEHICLE_ARRIVED",
        direction: payload.direction,
        mode: j.mode,
        actor: "TELEMETRY",
        summary: `${payload.vehicle_type} ${payload.vehicle_id} arrived at ${payload.direction} (seq ${payload.sequence_no}).`,
        details: { ...payload },
      });

      if (payload.vehicle_type === "EMERGENCY") {
        const targetPhase = phaseForDirection(payload.direction);
        this.startSafeTransition(
          j,
          targetPhase,
          "EMERGENCY",
          `Emergency vehicle ${payload.vehicle_id} on ${payload.direction}`
        );
      }
    } else {
      if (q.total > 0) {
        q.total -= 1;
      }
      if (q[payload.vehicle_type] > 0) {
        q[payload.vehicle_type] -= 1;
      }
      this.appendLog(j.id, {
        event_type: "VEHICLE_CLEARED",
        direction: payload.direction,
        mode: j.mode,
        actor: "TELEMETRY",
        summary: `${payload.vehicle_type} ${payload.vehicle_id} cleared ${payload.direction} (queue=${q.total}).`,
        details: { ...payload },
      });
    }

    j.last_updated = new Date().toISOString();
    return { ok: true, junction: structuredClone(j) };
  }

  public async sendCommand(
    junctionId: string,
    payload: JunctionCommandPayload
  ): Promise<unknown> {
    const j = this.junctions.get(junctionId);
    if (!j) {
      throw new TrafficApiError({
        message: `Unknown junction "${junctionId}".`,
        status: 404,
        isRejected: true,
      });
    }

    if (j.mode === "EMERGENCY" && payload.command === "MANUAL_GREEN_REQUEST") {
      this.appendLog(j.id, {
        event_type: "COMMAND_REJECTED",
        direction: payload.direction ?? payload.phase ?? "ALL",
        mode: j.mode,
        actor: payload.operator_id ?? "OPERATOR",
        summary:
          "Rejected MANUAL_GREEN_REQUEST: EMERGENCY preemption holds priority.",
      });
      throw new TrafficApiError({
        message:
          "Command rejected: Manual override cannot preempt active EMERGENCY mode.",
        status: 409,
        code: "EMERGENCY_PRIORITY_LOCK",
        isRejected: true,
      });
    }

    if (j.mode === "DEGRADED" && payload.command === "MANUAL_GREEN_REQUEST") {
      this.appendLog(j.id, {
        event_type: "COMMAND_REJECTED",
        direction: payload.direction ?? payload.phase ?? "ALL",
        mode: j.mode,
        actor: payload.operator_id ?? "OPERATOR",
        summary:
          "Rejected MANUAL_GREEN_REQUEST: Junction is DEGRADED/FAIL_SAFE until controller ACK recovers.",
      });
      throw new TrafficApiError({
        message:
          "Command rejected: Junction is in DEGRADED mode. Restore controller ACK first.",
        status: 409,
        code: "DEGRADED_LOCK",
        isRejected: true,
      });
    }

    if (payload.command === "MANUAL_GREEN_REQUEST") {
      const targetPhase =
        payload.phase ??
        (payload.direction ? phaseForDirection(payload.direction) : "NS");
      j.manual_override_expires_at = new Date(
        Date.now() + 60_000
      ).toISOString();
      this.appendLog(j.id, {
        event_type: "COMMAND_ACCEPTED",
        direction: targetPhase,
        mode: "MANUAL",
        actor: payload.operator_id ?? "OPERATOR",
        summary: `Accepted MANUAL_GREEN_REQUEST for ${targetPhase}.`,
      });
      this.startSafeTransition(
        j,
        targetPhase,
        "MANUAL",
        `Manual request for ${targetPhase}`
      );
      return { ok: true, junction: structuredClone(j) };
    }

    if (payload.command === "RETURN_TO_AUTOMATIC") {
      j.manual_override_expires_at = null;
      j.mode = "AUTOMATIC";
      j.degraded_reason = null;
      j.last_updated = new Date().toISOString();
      this.appendLog(j.id, {
        event_type: "COMMAND_ACCEPTED",
        direction: "ALL",
        mode: "AUTOMATIC",
        actor: payload.operator_id ?? "OPERATOR",
        summary: "Returned junction to AUTOMATIC deterministic scheduling.",
      });
      return { ok: true, junction: structuredClone(j) };
    }

    throw new TrafficApiError({
      message: `Unsupported command "${String(payload.command)}".`,
      status: 400,
      isRejected: true,
    });
  }

  public async sendControllerAck(
    payload: ControllerAckPayload
  ): Promise<unknown> {
    const j = this.junctions.get(payload.junction_id);
    if (!j) {
      throw new TrafficApiError({
        message: `Unknown junction "${payload.junction_id}".`,
        status: 404,
        isRejected: true,
      });
    }

    if (payload.status === "ACK") {
      j.controller_status = "ONLINE";
      j.actual_signals = { ...j.desired_signals };
      j.signals_diverged = false;
      j.degraded_reason = null;
      if (j.mode === "DEGRADED") {
        j.mode = "AUTOMATIC";
      }
      this.appendLog(j.id, {
        event_type: "CONTROLLER_ACK",
        direction: "ALL",
        mode: j.mode,
        actor: "PLC_CONTROLLER",
        summary: "Controller ACK received: actual_signals synchronized with desired_signals.",
      });
    } else if (payload.status === "NACK") {
      j.controller_status = "NACK_ERROR";
      // Actual signals stay stale / fail-safe red while desired diverges
      j.actual_signals = makeSignalsForPhase("ALL_RED", "RED");
      j.signals_diverged = true;
      j.mode = "DEGRADED";
      j.degraded_reason =
        payload.reason ?? "Controller returned NACK; actual signals fell back to ALL_RED.";
      this.appendLog(j.id, {
        event_type: "CONTROLLER_NACK",
        direction: "ALL",
        mode: "DEGRADED",
        actor: "PLC_CONTROLLER",
        summary: "Controller NACK simulated: desired vs actual diverged -> DEGRADED.",
      });
    } else if (payload.status === "OFFLINE") {
      j.controller_status = "OFFLINE";
      j.actual_signals = makeSignalsForPhase("ALL_RED", "RED");
      j.signals_diverged = true;
      j.mode = "DEGRADED";
      j.degraded_reason = "PLC controller heartbeat lost (OFFLINE).";
      this.appendLog(j.id, {
        event_type: "CONTROLLER_OFFLINE",
        direction: "ALL",
        mode: "DEGRADED",
        actor: "PLC_CONTROLLER",
        summary: "Controller OFFLINE simulated: entered DEGRADED / FAIL_SAFE.",
      });
    } else if (payload.status === "DELAYED_ACK") {
      j.controller_status = "DELAYED";
      j.signals_diverged = true;
      const delay = Math.min(Math.max(payload.delay_ms ?? 2500, 500), 8000);
      this.appendLog(j.id, {
        event_type: "CONTROLLER_ACK",
        direction: "ALL",
        mode: j.mode,
        actor: "PLC_CONTROLLER",
        summary: `Controller ACK delayed by ${delay}ms (desired vs actual temporarily diverged).`,
      });
      setTimeout(() => {
        const current = this.junctions.get(payload.junction_id);
        if (!current) return;
        current.controller_status = "ONLINE";
        current.actual_signals = { ...current.desired_signals };
        current.signals_diverged = false;
        current.last_updated = new Date().toISOString();
      }, delay);
    }

    j.last_updated = new Date().toISOString();
    return { ok: true, junction: structuredClone(j) };
  }

  public async getHistory(
    junctionId: string,
    filters?: HistoryFilterParams
  ): Promise<AuditLogEntry[]> {
    let list = [...(this.auditLogs.get(junctionId) ?? [])];
    if (filters?.event_type && filters.event_type !== "ALL") {
      list = list.filter((e) => e.event_type === filters.event_type);
    }
    if (filters?.direction && filters.direction !== "ALL") {
      list = list.filter((e) => e.direction === filters.direction);
    }
    if (filters?.mode && filters.mode !== "ALL") {
      list = list.filter((e) => e.mode === filters.mode);
    }
    if (filters?.limit) {
      list = list.slice(0, filters.limit);
    }
    return structuredClone(list);
  }
}
