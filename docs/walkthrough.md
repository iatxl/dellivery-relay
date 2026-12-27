# A three-minute walkthrough

Open [Relay](https://dellivery-relay.vercel.app/) in a wide window. The dashboard shows a shared, synthetic tenant. Some chats were replayed by script. Use a fresh simulation for each branch.

1. **Show a correction before booking.** Choose New simulation, Unreachable, English. Type “Please deliver tomorrow morning.” Change it with “Actually, make that evening.” If tomorrow is Sunday, choose one of the displayed valid dates. Confirm once. Open Timeline to show the TMS record and the single re-attempt.
2. **Change languages.** Create an address issue in Tamil. Send “முகவரி தவறு. B-17, Green Park Extension, Hanuman temple அருகில், பின்கோடு 60002”. Follow with “மன்னிக்கவும், 600020” and “ஆம், சரி”. Show the serviceability check and address event.
3. **Give control to ops.** Open a new COD case, then use the external-link icon to open the customer chat. Take over in the console. Send a customer message in the second tab. The bot stays quiet. Reply from ops and resume automation. Ask “UPI link bhej do”, then “Haan sahi hai”. The carrier records a payment link and pending payment.
4. **Show consent.** In a fresh case send STOP. The conversation closes and the TMS shows opt-out. Repeated messages through the eval hook return an empty message list.
5. **Show the measurement boundary.** Open Analytics and vary the assumed per-message cost. Review the outcome mix. Address changes, requested links and new slots count as operational rescues. The client’s RTO target needs downstream delivery data.

## Optional voice follow-up

Enable **In-app voice reminder** on a new simulation. Open the customer link and do not type anything. After 20 seconds, accept the incoming reminder in the chat. The browser reads the short message if a suitable device voice is available. Select **Choose a slot**, choose a date and time, then confirm the proposal. This test uses an accelerated timer. A second simulation with an immediate customer response should produce no call. No telephone numbers are dialed.

## If Ritu asks about a wrong reschedule

> I’m sorry we put the wrong slot on the courier’s run. I’ll pause automatic scheduling for the affected cases, put an operator on this AWB and check the actual run with dispatch. I won’t send another booking until we know what the courier sees. I’ll compare the customer’s last confirmation with the date, time zone and TMS record. If the customer still wants the parcel and has not opted out, we’ll agree on a valid replacement and have dispatch correct the original instruction. I’ll report the affected count, the courier impact and the next update time before we leave this call.

The mock API has no cancellation endpoint. Escalate the correction to dispatch, preserve the timeline, check other affected AWBs and add a regression case before resuming. Idempotency protects against duplicates. It cannot correct a misunderstood date.

## What to watch in week one

Track latency from failed attempt to ingestion and from ingestion to first message separately. Check the unanswered queue, invalid PIN rate, re-attempt duplicates, disputes, wrong language and opt-out compliance daily. Review the top two handoff reasons with Fatima. Compare completed re-attempts and mature RTOs to the matched call cohort, split by brand and language. Keep pending deliveries out of success claims.
