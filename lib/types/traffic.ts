export type Direction = "NORTH" | "SOUTH" | "EAST" | "WEST";

export type CorridorPhase = "NS" | "EW" | "ALL_RED";

export type SignalColor = "GREEN" | "YELLOW" | "RED";

export type SignalMap = Record<Direction, SignalColor>;

export type JunctionMode = "AUTOMATIC" | "MANUAL" | "EMERGENCY" | "DEGRADED";

export type ControllerStatus = "ONLINE" | "OFFLINE" | "DELAYED" | "NACK_ERROR";

export type VehicleType =
  | "EMERGENCY"
  | "TRUCK"
  | "FORKLIFT"
  | "EMPLOYEE_VEHICLE";

export type TelemetryEventType = "VEHICLE_ARRIVED" | "VEHICLE_CLEARED";

export type CommandType = "MANUAL_GREEN_REQUEST" | "RETURN_TO_AUTOMATIC";

export type ControllerAckAction = "ACK" | "NACK" | "OFFLINE" | "DELAYED_ACK";

export type TransportMode = "LIVE" | "SANDBOX";

export type RealtimeTransport = "POLLING" | "SSE";

export interface DirectionQueue {
  total: number;
  EMERGENCY: number;
  TRUCK: number;
  FORKLIFT: number;
  EMPLOYEE_VEHICLE: number;
  wait_seconds?: number;
  priority_score?: number;
}

export interface TransitionState {
  active: boolean;
  stage: "YELLOW" | "ALL_RED" | "NONE";
  remaining_seconds: number;
  target_phase?: CorridorPhase | null;
}

export interface JunctionState {
  id: string;
  name: string;
  corridor_labels: {
    ns: string;
    ew: string;
  };
  mode: JunctionMode;
  desired_signals: SignalMap;
  actual_signals: SignalMap;
  signals_diverged: boolean;
  controller_status: ControllerStatus;
  transition_state: TransitionState;
  queues: Record<Direction, DirectionQueue>;
  sequence_no: number;
  last_updated: string;
  manual_override_expires_at?: string | null;
  degraded_reason?: string | null;
  active_phase?: CorridorPhase;
}

export interface JunctionSummary {
  id: string;
  name: string;
  mode: JunctionMode;
  controller_status: ControllerStatus;
}

export interface AuditLogEntry {
  id: string;
  junction_id: string;
  timestamp: string;
  event_type: string;
  direction?: Direction | CorridorPhase | "ALL" | null;
  mode: JunctionMode;
  actor?: string;
  summary: string;
  details?: Record<string, unknown>;
}

export interface TelemetryEventPayload {
  event_id: string;
  junction_id: string;
  event_type: TelemetryEventType;
  vehicle_id: string;
  vehicle_type: VehicleType;
  direction: Direction;
  sequence_no: number;
  timestamp: string;
}

export interface JunctionCommandPayload {
  command_id: string;
  command: CommandType;
  direction?: Direction;
  phase?: "NS" | "EW";
  reason?: string;
  operator_id?: string;
}

export interface ControllerAckPayload {
  junction_id: string;
  status: ControllerAckAction;
  delay_ms?: number;
  reason?: string;
}

export interface CreateJunctionPayload {
  id: string;
  name: string;
  ns_label?: string;
  ew_label?: string;
  initial_mode?: "AUTOMATIC" | "MANUAL";
  yellow_duration_sec?: number;
  all_red_duration_sec?: number;
}

export interface HistoryFilterParams {
  event_type?: string;
  direction?: string;
  mode?: string;
  limit?: number;
}

export interface StressTestEventResult {
  label: string;
  endpoint: string;
  dispatched_at: string;
  duration_ms: number;
  status: "ACCEPTED" | "REJECTED" | "ERROR";
  http_status?: number;
  message: string;
}

export interface ApiClient {
  listJunctions(): Promise<JunctionState[]>;
  getJunction(id: string): Promise<JunctionState>;
  createJunction(payload: CreateJunctionPayload): Promise<JunctionState>;
  sendTelemetryEvent(payload: TelemetryEventPayload): Promise<unknown>;
  sendCommand(
    junctionId: string,
    payload: JunctionCommandPayload
  ): Promise<unknown>;
  sendControllerAck(payload: ControllerAckPayload): Promise<unknown>;
  getHistory(
    junctionId: string,
    filters?: HistoryFilterParams
  ): Promise<AuditLogEntry[]>;
}
