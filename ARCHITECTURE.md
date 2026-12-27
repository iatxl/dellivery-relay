# Relay architecture

Relay turns a non-delivery report (NDR) into a customer conversation and a confirmed instruction to the transport management system (TMS). The shipment tracking number (AWB) connects the queue, conversation and carrier timeline.

## System map

```mermaid
flowchart LR
    TMS[Dellivery sandbox] -->|NDR pages| Client[TMS client]
    Client -->|Incident| Service[Relay service]
    Web[Customer web chat] <--> API[Vercel API]
    Desk[Operations console] <--> API
    Eval[Evaluation hooks] <--> API
    API <--> Service
    Service <--> Agent[Local conversation engine]
    Service <--> State[Private Blob storage]
    Service -->|Delayed follow-up| Queue[Vercel Queues]
    Queue --> Worker[Reminder worker]
    Worker <--> State
    Agent -->|Validate PIN or submit action| Client
    Client -->|Authenticated request| TMS
```

The React client is built with Vite. The dashboard loads its Three.js street scene separately from the operational controls. [The API entry point](api/relay.js) routes requests to [the service](lib/service.js), which loads conversation state, applies brand policy and supplies the appropriate TMS client.

## From failure to resolution

1. **Ingest.** [The backfill script](scripts/poll.js) follows the sandbox's pagination through all open reports. While the console is visible, it checks for new events every five minutes. Incremental polling checks the first and last two pages. A daily authenticated sweep provides an idle fallback. The feed uses NDR IDs for deduplication and the pilot desk keeps one conversation per AWB.
2. **Start.** The [agent](lib/agent.js) uses the failure reason, brand tone and language preference to compose the opening. It handles unreachable customers, address issues, COD problems, refused orders and future delivery requests.
3. **Interpret.** A [local nearest-centroid classifier](lib/intent.js) compares word features with learned intent profiles. Explicit multilingual rules handle consent, corrections, dates and sensitive actions. [Message templates](lib/copy.js) support English, Hinglish, Hindi and Tamil. The classifier has no direct write permission.
4. **Validate and confirm.** The agent stores a draft, asks for missing fields and reads the proposed change back. A correction replaces the draft before confirmation. Disabled actions and unsupported languages route to the desk. Human takeover clears the pending proposal and pauses automation.
5. **Write and observe.** The agent waits for a successful carrier response before reporting success. The desk records state changes and messages. Opening Timeline also reads the carrier's shipment record so operators can compare the two histories.

| Action | Guard | Carrier endpoint under `/v1/shipments/{awb}/` |
| --- | --- | --- |
| Re-attempt | Confirmed morning, afternoon or evening slot from today through day three in IST, excluding Sundays | `reattempt` |
| Address update | House or flat details, landmark and six-digit PIN checked against `GET /v1/pincodes/{pin}`. The pilot retains the original city. | `address` |
| Online payment | Confirm the switch from COD. The TMS issues the link and payment remains pending. | `payment-mode` |
| Return | Confirm refusal before marking return to origin | `rto` |
| STOP | Overrides human takeover. Acknowledge once and suppress subsequent messages. | `opt-out` |

Abusive messages close politely without a return instruction. Requests for compensation receive a fixed response that makes no commercial promise.

## Failure handling and storage

The [TMS client](lib/tms.js) reserves a request slot before each attempt. Hosted requests share a rolling budget of 30 requests per minute per tenant key. Network errors, timeouts, 429s and server failures receive bounded retries with exponential backoff, jitter and support for Retry-After.

**Lost response example.** The carrier schedules a morning re-attempt, then the response is lost. Relay retries with the same Idempotency-Key derived from the tenant, NDR, AWB and action path. The sandbox deduplicates that key. A repeated confirmation on a closed conversation cannot schedule another attempt. The [regression suite](test/relay.test.js) simulates this exact failure.

[Storage](lib/store.js) compresses records and encrypts them with AES-256-GCM before writing to private Vercel Blob. Conditional writes use entity tags to detect concurrent changes. The pilot keeps the desk in one record and evaluator conversations in separate records. The carrier write and the state update are separate operations. If retries are exhausted, reconcile the carrier timeline before issuing any replacement instruction.

## Follow-ups and consent

[The reminder scheduler](lib/reminders.js) submits a signed target and due time to [the worker](api/followups.js). No customer text or phone number is placed in the job. The worker reloads the current state before acting. After 30 minutes of silence it sends one reminder. A further 30 minutes of silence hands the case to ops. Repeated jobs check the same recorded reminder and deadline.

The optional simulation turns the first reminder into an in-app voice invitation after 20 seconds without an initial reply. The browser speaks a fixed reminder if a matching voice is available. The feature does not dial a phone number. The web channel and evaluation hooks use synthetic sandbox data.

## Evaluation and isolation

With `EVAL_ENABLED=true`, `POST /api/eval/conversations` looks up the supplied AWB with the caller's sandbox key. It derives an opaque conversation ID from the tenant and incident. `POST /api/eval/conversations/{id}/messages` processes one turn, including any write-back, before returning the replies. Evaluator credentials stay in encrypted server-side storage. Those transcripts are isolated from the shared demo desk. No customer data is sent to an external LLM.

Run `npm test` for deterministic checks, `npm run eval` for the supplied conversation replay, `npm run browser` for the UI and `npm run smoke` for a live isolated tenant. [The README](README.md) documents configuration and test inputs.

## Pilot limits and rollout

The dashboard counts accepted slot, address and payment changes as operational rescues. Rescue rate divides those changes by confirmed changes plus confirmed returns. A successful carrier write alone cannot establish delivery. The cost calculator estimates messaging spend and excludes operator time and infrastructure.

Before using real customer data, add authenticated operator roles, scoped customer links, retention limits and per-incident transactional storage. Combine webhooks with continuous feed reconciliation to meet the first-contact target when the console is closed. Compare final delivery scans, mature returns and fully loaded cost per rescue against a manual-call cohort. See the [discovery note](docs/discovery.md) and [walkthrough](docs/walkthrough.md).
