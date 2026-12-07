import {
  AuditLogEntry,
  ControllerStatus,
  CorridorPhase,
  Direction,
  DirectionQueue,
  JunctionMode,
  JunctionState,
  SignalColor,
  SignalMap,
  TransitionState,
} from "@/lib/types/traffic";

const DIRECTIONS: Direction[] = ["NORTH", "SOUTH", "EAST", "WEST"];

function normalizeSignalColor(val: unknown): SignalColor {
  const s = String(val ?? "RED").toUpperCase();
  if (s === "GREEN" || s === "YELLOW" || s === "RED") return s;
  return "RED";
}

function normalizeSignalMap(raw: unknown): SignalMap {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    NORTH: normalizeSignalColor(obj.NORTH ?? obj.north ?? obj.N),
    SOUTH: normalizeSignalColor(obj.SOUTH ?? obj.south ?? obj.S),
    EAST: normalizeSignalColor(obj.EAST ?? obj.east ?? obj.E),
    WEST: normalizeSignalColor(obj.WEST ?? obj.west ?? obj.W),
  };
}

function normalizeMode(val: unknown): JunctionMode {
  const s = String(val ?? "AUTOMATIC").toUpperCase();
  if (
    s === "AUTOMATIC" ||
    s === "MANUAL" ||
    s === "EMERGENCY" ||
    s === "DEGRADED"
  ) {
    return s;
  }
  if (s === "FAIL_SAFE") return "DEGRADED";
  return "AUTOMATIC";
}

function normalizeControllerStatus(val: unknown): ControllerStatus {
  const s = String(val ?? "ONLINE").toUpperCase();
  if (
    s === "ONLINE" ||
    s === "OFFLINE" ||
    s === "DELAYED" ||
    s === "NACK_ERROR"
  ) {
    return s;
  }
  if (s === "NACK") return "NACK_ERROR";
  return "ONLINE";
}

function normalizeQueue(raw: unknown): DirectionQueue {
  if (typeof raw === "number") {
    return {
      total: Math.max(0, raw),
      EMERGENCY: 0,
      TRUCK: 0,
      FORKLIFT: 0,
      EMPLOYEE_VEHICLE: 0,
    };
  }
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const emergency = Number(obj.EMERGENCY ?? obj.emergency ?? 0) || 0;
  const truck = Number(obj.TRUCK ?? obj.truck ?? 0) || 0;
  const forklift = Number(obj.FORKLIFT ?? obj.forklift ?? 0) || 0;
  const employee =
    Number(obj.EMPLOYEE_VEHICLE ?? obj.employee_vehicle ?? 0) || 0;
  const totalRaw = obj.total ?? obj.count ?? obj.size;
  const computed = emergency + truck + forklift + employee;
  const total =
    totalRaw !== undefined ? Math.max(0, Number(totalRaw) || 0) : computed;

  return {
    total,
    EMERGENCY: emergency,
    TRUCK: truck,
    FORKLIFT: forklift,
    EMPLOYEE_VEHICLE: employee,
    wait_seconds:
      obj.wait_seconds !== undefined ? Number(obj.wait_seconds) : undefined,
    priority_score:
      obj.priority_score !== undefined
        ? Number(obj.priority_score)
        : undefined,
  };
}

function normalizeTransition(raw: unknown): TransitionState {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const stageRaw = String(obj.stage ?? "NONE").toUpperCase();
  const stage: TransitionState["stage"] =
    stageRaw === "YELLOW" || stageRaw === "ALL_RED" ? stageRaw : "NONE";
  return {
    active: Boolean(obj.active ?? stage !== "NONE"),
    stage,
    remaining_seconds: Math.max(
      0,
      Number(obj.remaining_seconds ?? obj.remainingSeconds ?? 0) || 0
    ),
    target_phase: (obj.target_phase ?? obj.targetPhase ?? null) as
      | CorridorPhase
      | null,
  };
}

export function normalizeJunction(raw: unknown): JunctionState {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const desired = normalizeSignalMap(
    obj.desired_signals ?? obj.desiredSignals ?? obj.desired_state
  );
  const actual = normalizeSignalMap(
    obj.actual_signals ?? obj.actualSignals ?? obj.actual_state ?? desired
  );
  const diverged =
    typeof obj.signals_diverged === "boolean"
      ? obj.signals_diverged
      : DIRECTIONS.some((dir) => desired[dir] !== actual[dir]);

  const rawQueues = (obj.queues && typeof obj.queues === "object"
    ? obj.queues
    : {}) as Record<string, unknown>;

  const queues: Record<Direction, DirectionQueue> = {
    NORTH: normalizeQueue(rawQueues.NORTH ?? rawQueues.north),
    SOUTH: normalizeQueue(rawQueues.SOUTH ?? rawQueues.south),
    EAST: normalizeQueue(rawQueues.EAST ?? rawQueues.east),
    WEST: normalizeQueue(rawQueues.WEST ?? rawQueues.west),
  };

  const corridorLabels = (obj.corridor_labels ??
    obj.corridorLabels ??
    {}) as Record<string, unknown>;

  return {
    id: String(obj.id ?? obj.junction_id ?? "junction-a"),
    name: String(obj.name ?? obj.label ?? obj.id ?? "Junction A"),
    corridor_labels: {
      ns: String(corridorLabels.ns ?? obj.ns_label ?? "North-South Corridor"),
      ew: String(corridorLabels.ew ?? obj.ew_label ?? "East-West Corridor"),
    },
    mode: normalizeMode(obj.mode),
    desired_signals: desired,
    actual_signals: actual,
    signals_diverged: diverged,
    controller_status: normalizeControllerStatus(
      obj.controller_status ?? obj.controllerStatus
    ),
    transition_state: normalizeTransition(
      obj.transition_state ?? obj.transitionState
    ),
    queues,
    sequence_no: Number(obj.sequence_no ?? obj.sequenceNo ?? 0) || 0,
    last_updated: String(
      obj.last_updated ?? obj.updated_at ?? new Date().toISOString()
    ),
    manual_override_expires_at:
      (obj.manual_override_expires_at as string | null | undefined) ?? null,
    degraded_reason:
      (obj.degraded_reason as string | null | undefined) ?? null,
    active_phase: (obj.active_phase as CorridorPhase | undefined) ?? undefined,
  };
}

export function normalizeJunctionList(raw: unknown): JunctionState[] {
  if (Array.isArray(raw)) {
    return raw.map(normalizeJunction);
  }
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const list = obj.junctions ?? obj.items ?? obj.data;
    if (Array.isArray(list)) {
      return list.map(normalizeJunction);
    }
  }
  return [];
}

export function normalizeAuditLogList(raw: unknown): AuditLogEntry[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? ((raw as Record<string, unknown>).history ??
        (raw as Record<string, unknown>).logs ??
        (raw as Record<string, unknown>).events ??
        (raw as Record<string, unknown>).items ??
        (raw as Record<string, unknown>).data ??
        [])
      : [];

  if (!Array.isArray(arr)) return [];

  return arr.map((item, idx) => {
    const obj = (item && typeof item === "object" ? item : {}) as Record<
      string,
      unknown
    >;
    return {
      id: String(obj.id ?? obj.event_id ?? `audit-${idx}`),
      junction_id: String(obj.junction_id ?? obj.junctionId ?? "junction-a"),
      timestamp: String(
        obj.timestamp ?? obj.created_at ?? new Date().toISOString()
      ),
      event_type: String(obj.event_type ?? obj.eventType ?? "STATE_CHANGE"),
      direction: (obj.direction as AuditLogEntry["direction"]) ?? null,
      mode: normalizeMode(obj.mode),
      actor: obj.actor ? String(obj.actor) : undefined,
      summary: String(
        obj.summary ??
          obj.message ??
          `${obj.event_type ?? "EVENT"} (${obj.mode ?? "AUTOMATIC"})`
      ),
      details:
        obj.details && typeof obj.details === "object"
          ? (obj.details as Record<string, unknown>)
          : undefined,
    };
  });
}
