# Dellivery NDR rescue · Pilot decision note

**Decision.** Start with a chat-first pilot on selected COD brands. Give the delivery desk control over exceptions. Treat a confirmed TMS change as an intermediate outcome. Only a courier delivery scan establishes recovery.

## Who needs what

The 40-person Gurugram desk calls from a spreadsheet, reaches roughly 35% of customers and often reaches them after the return decision. About 18% of COD shipments fail the first attempt. Each return costs the brand ₹150–200 in freight. Those figures come from the client brief. The pilot pack contains failures only and cannot validate the overall failure rate.

- **Customers** need a clear reason for contact, a choice in their language and a way to decline without being pressed.
- **Fatima’s desk** needs the latest NDR, messages, current owner and a reliable way to intervene. A reminder may be sent once. Continued silence goes to a person.
- **Couriers and Karan’s team** need one instruction per confirmed change. A duplicate booking can penalise the courier.
- **Ritu and the brands** need measured reductions in returns, re-attempt success and cost. They also need control over language, tone and actions.

## Proposed workflow and boundaries

1. Poll paginated NDRs. Deduplicate by incident and associate the conversation with its AWB. Prioritise first contact within 30 minutes of the failed attempt. Measure ingestion lag separately.
2. Ask about a failed contact, future delivery, address issue, COD problem or refused order. Follow language changes. For a disputed order, allow the customer to check with family. Request confirmation before returning it.
3. Read back the exact date and slot, corrected address, payment-link request or return. Use IST, today through day three, excluding Sundays. Require house or flat, street, landmark and serviceable PIN. The pilot retains the original city. A serviceable PIN alone does not prove the address is correct.
4. Apply only the confirmed action with a stable idempotency key. Keep the chat and TMS timeline accessible. STOP takes precedence over automation and human takeover. Close abuse politely. Never negotiate compensation.

The pilot uses a WhatsApp-style web inbox and mock TMS. Real WhatsApp onboarding, live voice, cross-city routing, refunds, discounts, payment collection and courier dispatch are outside scope. A prepaid link is not proof of payment.

## Four-week scorecard

| Measure | Definition and decision |
| --- | --- |
| Pilot RTO | Final RTOs / eligible first-failure COD shipments in a mature cohort. Baseline 31%, target below 24%. Verify denominator with Ritu before launch. |
| Re-attempt success | Delivered on the next attempt / completed next attempts. Target above 70%. Report pending runs separately. |
| Speed and reach | Aim for every eligible initial message within 30 minutes. Compare customer reply rate with the 35% phone reach benchmark. Median time to confirmed resolution under two hours. |
| Cost | Messaging, model, infrastructure and attributable desk cost / verified rescues. Investigate above ₹10. Show estimated messaging cost separately. |
| Safety | Zero duplicate bookings, post-opt-out outreach or unauthorised offers. Review wrong dates, PIN mismatches, handoffs and language errors daily. |

## Rollout and risks

Randomise eligible AWBs within brand, region and failure reason against business-as-usual calls. Keep repeat incidents in the same arm. In week one inspect ingestion gaps, unconfirmed writes, duplicate events, opt-outs, silence and operator workload. Reconcile attempts against courier scans daily. Review samples in all four languages with native speakers. Freeze the affected action after a wrong booking or privacy incident. Restore it only after reconciliation and a regression test. Validate return outcomes after both cohorts mature, including confidence intervals and outstanding shipments.
