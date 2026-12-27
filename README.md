# Relay | Dellivery NDR Rescue

[Live console](https://dellivery-relay.vercel.app/) · [Discovery note](docs/discovery.md) · [Demo and ops walkthrough](docs/walkthrough.md)

Relay handles a failed delivery in English, Hindi, Hinglish or Tamil. The customer can correct a slot, supply a missing landmark, switch from COD to a prepaid payment link, decline the order or opt out. The agent asks for confirmation before a commercial action. The desk can pause automation, respond and resume it.

![The Relay pilot console with its live queue and customer chat](docs/console.png)

## Try it in under a minute

1. Open **New simulation**. Select Unreachable and English. This creates a new NDR on the hosted sandbox.
2. Send “Tomorrow morning please”. If tomorrow is Sunday, use one of the valid dates in the reply. Try changing the slot to evening before confirming.
3. Click **Confirm**. Open **Timeline** to read back the actual shipment from the TMS.
4. For two screens, open another simulation and use the external-link icon next to **Take over**. Keep the customer tab open while an operator replies from the desk.
5. Use **Analytics** to inspect the outcome mix and change the assumed messaging cost. Use **Settings** to change brand policies.

This is a shared synthetic pilot. Use invented details only. The list began with 2,000 sandbox NDRs. Scripted conversations marked *Pilot replay* exercised the same agent and real sandbox writes. Subsequent simulations affect the counts. The initial responses in web chat do not send any WhatsApp messages or calls to real customers.

## How it works

```text
Dellivery sandbox    paginated NDR feed
        ↓
TMS client           rate reservation → retry with jitter → stable write identity
        ↓
Agent                local language and intent detection → collect → validate → confirm
        ↕
Web chat             customer simulation or separate customer tab
        ↓
TMS action           reattempt / address / payment-mode / rto / opt-out
        ↓
Operations           live queue, manual takeover, carrier timeline and analytics
```

- **Agent.** A local nearest-centroid word classifier trained on the pack works alongside explicit multilingual patterns for slots, addresses, corrections, consent and high-risk intents. The model cannot author promises or directly invoke tools. The server enforces the brand policy and validates the date again on confirmation. A PIN is checked with the TMS before an address proposal. No remote LLM, raw prompts or third-party AI logs.
- **Integration.** `lib/tms.js` follows `next_page`, reserves requests against a rolling 30-per-minute budget per key and respects Retry-After. The hosted functions share a durable budget. A retried POST uses the same Idempotency-Key derived from tenant, NDR, AWB and action. A lost success response cannot create a second instruction for the same action. A failed write never produces a success bubble.
- **Persistence.** Private Vercel Blob stores gzip-compressed AES-256-GCM records with conditional writes. The desk and evaluator use separate records. The evaluator's key is encrypted at rest and stays on the server. Timeline entries contain labels and timestamps. The app does not log message bodies, customer contact details or credentials.
- **Timing.** The visible console refreshes every 15 seconds. It asks for new events every five minutes using the first and last two pages. The refresh button polls immediately. A daily Vercel cron runs the same sweep when the app is idle. Each active desk or customer read checks for overdue reminders. At 30 minutes without a reply the desk sends one reminder, then after another 30 minutes of silence it flags the case for ops. Idle sweeps can run late. A production deployment needs a continuous worker and full feed reconciliation. Run `npm run poll` for a full backfill.
- **UI.** React, Vite and a lazy-loaded Three.js orthographic street model. The vehicle, route and city are procedurally built in `src/route.js`. The still fallback comes from that scene. The interface respects reduced motion.

## Evaluation contract

Production has `EVAL_ENABLED=true`. The two routes are independent of the public desk. Use the AWB and key from the same evaluator tenant.

```http
POST /api/eval/conversations
Content-Type: application/json

{"awb":"<AWB>","tms_api_key":"<sandbox key>"}
```

Returns `{"conversation_id":"…","messages":[{"text":"…"}]}`.

```http
POST /api/eval/conversations/{id}/messages
Content-Type: application/json

{"text":"कल शाम को भेज दीजिए"}
```

The response is `{"messages":[{"text":"…"}]}` after the action finishes. Send `हाँ, सही है` to confirm. STOP acknowledges once. Further messages after opt-out return `{"messages":[]}`. The evaluator is request/response only. Timed outbound reminders are demonstrated in the web channel and deterministic harness.

## Reproduce

Use Node 24, npm, a fresh [sandbox tenant](https://d2fx6o52qv8n2b.cloudfront.net/) and a **private** Vercel Blob store. Create the tenant with `POST /v1/sandbox/tenants` and a JSON body containing a name. Keep secrets in untracked `.env.local` and in the deployment environment.

| Variable | Use |
| --- | --- |
| TMS_API_KEY | Dedicated desk sandbox tenant |
| BLOB_READ_WRITE_TOKEN | Private Blob store read/write token |
| STATE_SECRET | 32 random bytes encoded as 64 hex characters, stable across deployments |
| EVAL_ENABLED | Set to `true` to expose the two evaluation hooks |
| CRON_SECRET | Random bearer token for `/api/sweep` |

```sh
npm ci
npm run poll
# Optional, only on a fresh demo tenant. Makes real sandbox writes.
npm run seed
npm run dev
```

Use `npx vercel link` to link a separate project, connect private storage, configure the environment variables above and run `npx vercel deploy --prod`. The function and cron are declared in `vercel.json`.

## Verification

```sh
npm test
npm run build
npm run eval
```

The unit suite exercises lost write responses, duplicate confirmations, retries, pagination, throttling, IST and Sunday boundaries, PIN repair, handoff, consent and policy. Unit tests and the build work without secrets.

For evaluation, extract the [pilot pack](https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797841775583-dellivery_pack_v1.1.zip) into `.private/` or pass the JSONL path to `npm run eval -- <path>`. The raw dataset is intentionally excluded. `npm run train` regenerates the local model from that directory.

| Supplied cases | Correct / total |
| --- | ---: |
| Re-attempt date and slot | 97 / 97 |
| Address, landmark, PIN and rejection check | 55 / 55 |
| Prepaid link | 31 / 31 |
| Return | 26 / 26 |
| Opt out | 15 / 15 |
| No reply | 21 / 21 |
| Abuse | 20 / 20 |
| Redirect | 18 / 18 |
| Commercial offer refused | 17 / 17 |
| **Total** | **300 / 300** |

The offline replay uses five folds for the learned component, a fixed Monday and a fake TMS. Rules were developed with visibility into the sample pack. This measures regression coverage on the supplied examples. It does not estimate unseen accuracy, production RTO lift or actual delivered parcels.

To exercise the hosted contract, set `RELAY_URL` to the deployment origin and `SMOKE_TMS_KEY` to an isolated tenant. Run `npm run smoke`. It creates five fresh sandbox NDRs, drives the two public hooks and checks the resulting shipment timelines, including duplicate confirmation and STOP.

## Metrics and deployment boundary

Contacted counts shipments with an outbound message. Resolved counts confirmed TMS rescues and returns. Rescue rate divides accepted re-attempts, address updates and payment-link requests by those resolutions. Median time runs from chat creation to resolution and includes fast scripted cases. Prepaid remains pending until payment. These are leading indicators. The analytics calculator includes only outbound messaging at an editable assumed rate. The web channel itself incurs no carrier fee.

The public demo intentionally allows shared operator access to the synthetic desk. Before real use add authenticated operator roles, tenant-scoped customer links, a retention policy, audit access controls, per-shipment transactional storage, a durable dispatch queue, final delivery reconciliation and native-speaker QA. The demo does not place outbound voice calls. See the [walkthrough](docs/walkthrough.md) for the wrong-booking response and week-one rollout.
