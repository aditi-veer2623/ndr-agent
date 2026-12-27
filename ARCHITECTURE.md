# Architecture

```mermaid
flowchart LR
  TMS -->|sync / webhook| Server --> Agent --> Chat[Customer chat]
  Agent -->|classify| LLM
  Agent -->|idempotent writes| TMS
  Console[Ops console] --> Server
```

## Data model
Conversation: id, awb, TMS key, language, status, pending, outcome, sequence, events (timeline).

## Trade-offs
- The LLM reads intent; code decides what is written.
- Reschedule and address save once complete; RTO and prepaid need a yes.
- One JSON record is simple but supports only one instance.
- The TMS key is stored with each conversation; this should be changed.
