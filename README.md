# Factory Floor Traffic & Bay Interlock System — Operator Console

> **Scope Notice:** Per current project scope, the **Frontend Operator Console** (Section 4 of the assessment) is fully implemented in Next.js 16 + React 19 + TypeScript + Tailwind CSS. The backend domain engine, database persistence, and PLC controller adapter are designed below and tracked under [Implementation Status & Next Steps](#5-implementation-status--next-steps).

---

## Quick Start
Live: [https://factory-floor-traffic-system-fronte.vercel.app/](https://factory-floor-traffic-system-fronte.vercel.app/)
### Prerequisites
- Node.js 20+ and npm

### Run Locally
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment & Backend Connection
By default, the console runs in **Live Backend API** mode targeting same-origin `/api/*` (or `NEXT_PUBLIC_API_BASE_URL` if set):

```bash
# Optional: point the frontend to an external backend server
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000 npm run dev
```

You can also update the **Backend API Base URL**, switch between **HTTP Polling** (`1s`/`2s`/`5s`) and **SSE** (`/api/junctions/:id/stream`), or toggle **UI Sandbox (Mock)** mode directly from the header **Config** bar (or from the offline banner when no backend server is running).

### Verification Scripts
```bash
npx tsc --noEmit   # TypeScript typechecking
npm run lint       # ESLint (eslint-config-next)
npm run build      # Production Next.js build
```

---

## Frontend Features Implemented

| Assessment Requirement | Implementation | Key Files |
| --- | --- | --- |
| **Live Intersection & Telemetry View** | 2D crossroad diagram showing `desired_signals` vs. `actual_signals`, signal divergence warnings, per-direction queue counts & vehicle-type breakdowns (`EMERGENCY`, `TRUCK`, `FORKLIFT`, `EMPLOYEE_VEHICLE`), active mode (`AUTOMATIC`, `MANUAL`, `EMERGENCY`, `DEGRADED`), controller status, interlock countdown (`YELLOW 5s → ALL_RED 2s → GREEN`), and live updates via Polling or SSE. | [`IntersectionView.tsx`](components/console/IntersectionView.tsx), [`StatusBadges.tsx`](components/console/StatusBadges.tsx) |
| **Operator Control & Simulation Panel** | Trigger `VEHICLE_ARRIVED` / `VEHICLE_CLEARED` events (with custom `sequence_no` and `event_id` replay), 1-click Emergency preemption triggers, `MANUAL_GREEN_REQUEST` / `RETURN_TO_AUTOMATIC` commands, controller `ACK` / `NACK` / `OFFLINE` / `DELAYED_ACK` simulation, and a 1-click **Concurrent Stress Test** dispatching 5 simultaneous calls via `Promise.allSettled` with a live latency/result trace. | [`ControlPanel.tsx`](components/console/ControlPanel.tsx) |
| **Filterable Audit & Event History** | Displays immutable junction history with **event type**, **direction/phase**, **mode**, and **text search** filters, switchable between **Server Query** (query params to `GET /api/junctions/:id/history`) and **Client Filter**, plus expandable JSON payload details. | [`AuditLogPanel.tsx`](components/console/AuditLogPanel.tsx) |
| **Junction Management & Error Handling** | Dynamic junction switcher (no hardcoded Junction A), **New Junction** creation modal (`POST /api/junctions`), loading skeletons, optimistic/disabled button locks during active clearance transitions, and separate **Backend Offline** and **Command Rejected** error banners. | [`JunctionHeader.tsx`](components/console/JunctionHeader.tsx), [`CreateJunctionModal.tsx`](components/console/CreateJunctionModal.tsx), [`ErrorBanner.tsx`](components/console/ErrorBanner.tsx) |

---

## Expected Backend REST / SSE Contract

The live HTTP client ([`httpClient.ts`](lib/api/httpClient.ts)) integrates with the following endpoints, with response normalization in [`normalizers.ts`](lib/api/normalizers.ts):

- `GET /api/junctions` — List all configured junctions and current states.
- `GET /api/junctions/:id` — Fetch full state for a single junction (`desired_signals`, `actual_signals`, `mode`, `controller_status`, `transition_state`, `queues`, `sequence_no`).
- `POST /api/junctions` — Dynamically create/configure a new junction (e.g., `junction-b`).
- `POST /api/telemetry/events` — Ingest `VEHICLE_ARRIVED` / `VEHICLE_CLEARED` telemetry (`event_id`, `junction_id`, `vehicle_id`, `vehicle_type`, `direction`, `sequence_no`, `timestamp`).
- `POST /api/junctions/:id/commands` — Submit operator intents (`MANUAL_GREEN_REQUEST`, `RETURN_TO_AUTOMATIC`).
- `POST /api/controller/ack` — Simulate physical PLC controller responses (`ACK`, `NACK`, `OFFLINE`, `DELAYED_ACK`).
- `GET /api/junctions/:id/history` — Query immutable audit logs with optional `?event_type=&direction=&mode=&limit=`.
- `GET /api/junctions/:id/stream` *(optional SSE)* — Stream live junction state updates over `EventSource`.

---

## Mandatory Assessment Documentation

### 1. Architecture & Concurrency Strategy

#### Frontend Architecture (Implemented)
The frontend strictly separates UI presentation from API transport and contracts:
- **Contracts (`lib/types/traffic.ts`)**: Shared domain/UI types for signals, corridor phases, vehicle priorities, commands, and audit entries.
- **API & Transport Layer (`lib/api/`)**:
  - `httpClient.ts`: REST + SSE client with configurable base URL, request timeouts, and structured error classification (`TrafficApiError` separating `isOffline` network/5xx errors from `isRejected` 4xx invariant rejections).
  - `normalizers.ts`: Normalizes backend payloads safely so minor schema variations don't break UI state.
  - `mockTransport.ts`: Self-contained `SandboxMockApiClient` strictly for **UI preview/testing** when no backend server is running.
- **Console Components (`components/console/`)**: `OperatorConsole.tsx` coordinates polling/SSE synchronization, junction selection, pending command locks, and error banners across `IntersectionView`, `ControlPanel`, `AuditLogPanel`, `JunctionHeader`, and `CreateJunctionModal`.

#### Planned Backend Separation & Concurrency Design
- **Architectural Separation**:
  1. **Transport Layer**: Thin REST handlers (plus optional SSE/MQTT) validating payloads and delegating intents—never mutating signal states directly or using blocking `sleep()` calls.
  2. **Domain Engine**: Pure, framework-agnostic state machine, phase scorer, and safety invariant validator testable without HTTP or a browser.
  3. **Persistence Layer**: Transactional SQLite/PostgreSQL store for junction snapshots, deduplicated `event_id` records, and append-only audit logs.
  4. **Controller Adapter**: Async PLC command dispatcher tracking `desired_signals` vs. `actual_signals` and timeouts.
- **Race-Condition Prevention**:
  - Serialize state transitions per `junction_id` via a **per-junction actor/command queue** backed by **optimistic locking (`version` / `sequence_no`)** or database row locks (`SELECT ... FOR UPDATE`).
  - Enforce idempotency on `POST /api/telemetry/events` using a unique index on `event_id`.
  - The frontend's **1-Click Concurrent Stress Test** sends 5 simultaneous requests (`TRUCK` arrival + `FORKLIFT` arrival + `MANUAL_GREEN_REQUEST` + `EMERGENCY` arrival + `VEHICLE_CLEARED`) via `Promise.allSettled` so evaluators can visually inspect deterministic convergence and rejection handling.

---

### 2. Scheduling & State Machine

#### Hard Safety Invariants
1. **No Conflicting Greens**: `NORTH+SOUTH` (`NS`) and `EAST+WEST` (`EW`) can never be `GREEN` simultaneously.
2. **Mandatory Clearance Sequence**: Every phase change must execute `GREEN → YELLOW (5s) → ALL_RED (2s) → GREEN`. Direct `GREEN → GREEN` switches are forbidden.
3. **Intent-Only Commands**: Clients submit commands (`MANUAL_GREEN_REQUEST`, `RETURN_TO_AUTOMATIC`) and telemetry events—never raw signal states.
4. **Desired vs. Actual Divergence**: If controller feedback is `NACK`, `OFFLINE`, or times out, `desired_signals` and `actual_signals` diverge and the junction enters `DEGRADED` / `FAIL_SAFE`.

#### Deterministic Phase Scoring Formula (Planned Backend Policy)
For `AUTOMATIC` mode, evaluate each opposing corridor (`NS` and `EW`) using:

```text
PhaseScore(P) =
  (QueueSize(P) * 5)
  + Sum(VehiclePriorityWeight)        // EMERGENCY=1000, TRUCK=15, FORKLIFT=8, EMPLOYEE_VEHICLE=3
  + (MaxWaitSeconds(P) * 2)
  + StarvationBonus(P)                // +50 if WaitSeconds(P) >= 30s
```

#### Arbitration & Conflict Policies
- **Emergency During Manual Mode**: `EMERGENCY` preemption immediately overrides `MANUAL` mode and triggers a safe `YELLOW (5s) → ALL_RED (2s) → GREEN` clearance toward the emergency corridor.
- **Conflicting Operator Commands**: Manual green requests are rejected (`409 Conflict`) while `EMERGENCY` preemption is active, while `DEGRADED` mode is active (until controller `ACK` restores sync), or mid-transition during an active clearance sequence (also enforced via disabled button states in the UI).
- **Manual Override Expiration**: `MANUAL` overrides carry an expiration TTL (e.g., 60s), automatically emitting `RETURN_TO_AUTOMATIC` if not renewed.

---

### 3. Crash Recovery Protocol

1. **Persistent State**: Every accepted event, transition step, queue count, `sequence_no`, `desired_signals`, `actual_signals`, `transition_state` (`stage`, `started_at`, `deadline_at`, `target_phase`), and immutable audit record is committed atomically in the persistence layer before returning HTTP `2xx`.
2. **Mid-Transition Crash Handling**:
   - On backend startup, the recovery routine scans all junctions with `transition_state.active = true`.
   - If the process crashed during `YELLOW`, it either resumes the remaining `YELLOW` duration (if `now < deadline_at`) or immediately advances to `ALL_RED (2s)` so physical traffic never sees an unguarded transition.
   - If the process crashed during `ALL_RED`, it guarantees at least the remaining `ALL_RED` dwell time (or a fresh 2s `ALL_RED` safety buffer) before querying the controller adapter.
   - If the physical PLC controller cannot confirm `actual_signals` via `ACK` within the recovery timeout, the junction transitions to `DEGRADED` (`ALL_RED` fail-safe) and logs a `DEGRADED_ENTERED` audit event for operator inspection.

---

### 4. Assumptions / Questions / Requirement Issues

- **Frontend-Only Milestone**: Because only the frontend portion was requested in this milestone, an optional **UI Sandbox (Mock)** mode was included alongside **Live Backend API** mode so evaluators can test both real API integration (including offline/rejection error banners) and interactive UI state transitions standalone.
- **API Base URL & Payload Flexibility**: Different backend frameworks may expose APIs on `:8000`, `:4000`, or same-origin `/api`, and use slightly varied JSON envelopes (e.g., `{ junctions: [...] }` vs `[...]`). The frontend makes the base URL configurable at runtime and normalizes response shapes in [`normalizers.ts`](lib/api/normalizers.ts).
- **SSE vs. Polling Fallback**: Real-time updates default to `1s` HTTP polling (guaranteed to work with standard REST backends) while offering an **SSE (`/api/junctions/:id/stream`)** option for event-push backends.
- **Out-of-Order `sequence_no` Ambiguity**: Whether out-of-order telemetry updates queue counts immediately or only updates `sequence_no` monotonically depends on sensor semantics; the UI lets operators supply a custom `sequence_no` and replay the previous `event_id` to test whichever policy the backend implements.
- **Manual Override Locking During Clearance**: The UI disables `MANUAL_GREEN_REQUEST` buttons while `transition_state.active` is true to prevent accidental double-submits, while keeping `RETURN_TO_AUTOMATIC`, `Emergency`, and `Controller ACK/NACK/OFFLINE` controls accessible.

---

### 5. Implementation Status & Next Steps

#### Completed
- [x] Full Next.js App Router Operator Console UI (`app/page.tsx`, `components/console/*`).
- [x] Live Intersection & Telemetry View (`desired_signals` vs. `actual_signals`, queues, mode & controller badges, clearance timer display, Polling & SSE support).
- [x] Operator Control & Simulation Panel (arrivals/clearances, emergency triggers, manual overrides, controller `ACK`/`NACK`/`OFFLINE`/`DELAYED_ACK`, and 1-click Concurrent Stress Test).
- [x] Filterable Audit & Event History (event type, direction, mode, search, server/client filter toggle, expandable metadata).
- [x] Dynamic Junction Management & Error Handling (junction switcher, Create Junction form modal, loading/disabled transition states, offline & command-rejected banners).
- [x] Typed HTTP client, normalizers, and standalone UI Preview Sandbox transport.
- [x] Verified clean `tsc --noEmit`, `npm run lint`, and `npm run build`.

#### Remaining / Next Steps (Backend Scope)
- [ ] Implement framework-agnostic Domain Engine (state machine, safety invariants, deterministic phase scheduler, non-blocking transition timers).
- [ ] Implement Persistence Layer (PostgreSQL / SQLite schema for junctions, deduplicated events, and immutable audit log + crash recovery loader).
- [ ] Implement Controller Adapter (simulated PLC hardware with `ACK`/`NACK`/`OFFLINE`/timeout divergence handling).
- [ ] Implement REST API routes & optional SSE `/api/junctions/:id/stream` matching the endpoints above.
- [ ] Add unit & concurrency integration tests for the domain engine and API endpoints + API collection/docs.

---

### 6. AI / Tool Usage

- **Antigravity (Google Deepmind AI Coding Assistant)**: Used to analyze `description.pdf`, design the TypeScript domain/API contracts, implement the Next.js 16 Operator Console components, create the response normalizers and optional UI Sandbox mock adapter, resolve Next.js 16 `cacheComponents` prerendering and React 19 ESLint checks, and draft this `README.md`.
- **Verification**: All code changes were verified locally using `npx tsc --noEmit`, `npm run lint`, and `npm run build`.
