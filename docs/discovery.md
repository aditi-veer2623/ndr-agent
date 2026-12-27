# Discovery note

## Users
- Ops team: monitors failed deliveries and takes over hard cases.
- Customers: reply in chat to fix the delivery.
- Brands: lose money on returns (RTO).

## Today's process
About 18% of COD orders fail on the first attempt (unreachable, wrong address, not ordered, refused). Ops calls customers by hand. Each RTO costs a brand Rs 150-200.

## Success metrics
- RTO rate on failed deliveries
- Re-attempt success rate
- Customer reply and resolution rate
- Time to resolve
- Wrong or duplicate reschedules (target: zero)

## In scope
Web chat, reschedule, address update with pincode check, prepaid, RTO after confirmation, opt-out, one reminder, TMS write-back, ops console with human takeover.

## Not in scope
Real WhatsApp, voice calls, per-brand settings, refunds or discounts.

## Risks and current limits
- Wrong reschedule from a misread message
- LLM unavailable: only simple phrases are understood
- Partial PII masking and simple address parsing
- Hindi and Tamil replies are incomplete
- Free hosting may sleep and lose saved conversations
- Limited testing; no eval on the 300 sample conversations
