import { TrafficApiError } from "@/lib/api/errors";
import {
  normalizeAuditLogList,
  normalizeJunction,
  normalizeJunctionList,
} from "@/lib/api/normalizers";
import {
  ApiClient,
  AuditLogEntry,
  ControllerAckPayload,
  CreateJunctionPayload,
  HistoryFilterParams,
  JunctionCommandPayload,
  JunctionState,
  TelemetryEventPayload,
} from "@/lib/types/traffic";

export class HttpTrafficApiClient implements ApiClient {
  private baseUrl: string;
  private timeoutMs: number;

  constructor(baseUrl = "", timeoutMs = 5000) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.timeoutMs = timeoutMs;
  }

  public setBaseUrl(url: string) {
    this.baseUrl = url.replace(/\/+$/, "");
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  private buildUrl(path: string): string {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    return `${this.baseUrl}${cleanPath}`;
  }

  private async request<T>(
    path: string,
    init?: RequestInit,
    options?: { treat404AsOffline?: boolean }
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(this.buildUrl(path), {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(init?.headers ?? {}),
        },
        signal: controller.signal,
      });

      const contentType = response.headers.get("content-type") ?? "";
      const isJson = contentType.includes("application/json");
      const body = isJson
        ? await response.json().catch(() => null)
        : await response.text().catch(() => "");

      if (!response.ok) {
        const msgFromBody =
          body && typeof body === "object"
            ? String(
                (body as Record<string, unknown>).message ??
                  (body as Record<string, unknown>).error ??
                  (body as Record<string, unknown>).detail ??
                  `HTTP ${response.status} ${response.statusText}`
              )
            : typeof body === "string" && body.trim()
              ? body.slice(0, 180)
              : `HTTP ${response.status} ${response.statusText}`;

        const isServerOffline =
          response.status >= 502 ||
          (Boolean(options?.treat404AsOffline) && response.status === 404);

        throw new TrafficApiError({
          message: isServerOffline
            ? `Backend API unreachable at ${this.buildUrl(path)} (HTTP ${response.status}).`
            : msgFromBody,
          status: response.status,
          code:
            body && typeof body === "object" && "code" in body
              ? String((body as Record<string, unknown>).code)
              : isServerOffline
                ? "BACKEND_OFFLINE"
                : "COMMAND_REJECTED",
          isOffline: isServerOffline,
          isRejected: !isServerOffline && response.status >= 400 && response.status < 500,
          details: body,
        });
      }

      return body as T;
    } catch (err) {
      if (err instanceof TrafficApiError) {
        throw err;
      }
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      throw new TrafficApiError({
        message: isAbort
          ? `Request timed out after ${this.timeoutMs}ms (${this.buildUrl(path)}).`
          : `Backend offline or unreachable at ${this.buildUrl(path)}.`,
        status: 0,
        code: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
        isOffline: true,
        isRejected: false,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  public async listJunctions(): Promise<JunctionState[]> {
    const raw = await this.request<unknown>("/api/junctions", undefined, {
      treat404AsOffline: true,
    });
    return normalizeJunctionList(raw);
  }

  public async getJunction(id: string): Promise<JunctionState> {
    const raw = await this.request<unknown>(
      `/api/junctions/${encodeURIComponent(id)}`,
      undefined,
      { treat404AsOffline: true }
    );
    const obj =
      raw && typeof raw === "object" && "junction" in raw
        ? (raw as Record<string, unknown>).junction
        : raw;
    return normalizeJunction(obj);
  }

  public async createJunction(
    payload: CreateJunctionPayload
  ): Promise<JunctionState> {
    const raw = await this.request<unknown>("/api/junctions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const obj =
      raw && typeof raw === "object" && "junction" in raw
        ? (raw as Record<string, unknown>).junction
        : raw;
    return normalizeJunction(obj);
  }

  public async sendTelemetryEvent(
    payload: TelemetryEventPayload
  ): Promise<unknown> {
    return this.request("/api/telemetry/events", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public async sendCommand(
    junctionId: string,
    payload: JunctionCommandPayload
  ): Promise<unknown> {
    return this.request(
      `/api/junctions/${encodeURIComponent(junctionId)}/commands`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  }

  public async sendControllerAck(
    payload: ControllerAckPayload
  ): Promise<unknown> {
    return this.request("/api/controller/ack", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  public async getHistory(
    junctionId: string,
    filters?: HistoryFilterParams
  ): Promise<AuditLogEntry[]> {
    const params = new URLSearchParams();
    if (filters?.event_type && filters.event_type !== "ALL") {
      params.set("event_type", filters.event_type);
    }
    if (filters?.direction && filters.direction !== "ALL") {
      params.set("direction", filters.direction);
    }
    if (filters?.mode && filters.mode !== "ALL") {
      params.set("mode", filters.mode);
    }
    if (filters?.limit) {
      params.set("limit", String(filters.limit));
    }
    const qs = params.toString();
    const raw = await this.request<unknown>(
      `/api/junctions/${encodeURIComponent(junctionId)}/history${qs ? `?${qs}` : ""}`
    );
    return normalizeAuditLogList(raw);
  }

  public getStreamUrl(junctionId: string): string {
    return this.buildUrl(
      `/api/junctions/${encodeURIComponent(junctionId)}/stream`
    );
  }
}
