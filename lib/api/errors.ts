export class TrafficApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly isOffline: boolean;
  public readonly isRejected: boolean;
  public readonly details?: unknown;

  constructor(options: {
    message: string;
    status?: number;
    code?: string;
    isOffline?: boolean;
    isRejected?: boolean;
    details?: unknown;
  }) {
    super(options.message);
    this.name = "TrafficApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? "API_ERROR";
    this.isOffline = Boolean(options.isOffline);
    this.isRejected = Boolean(options.isRejected);
    this.details = options.details;
  }
}

export function extractErrorMessage(err: unknown): string {
  if (err instanceof TrafficApiError) {
    return err.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "An unexpected error occurred.";
}
