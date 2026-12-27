# NDR recovery agent
TMS events -> agent (LLM classifies, code decides) -> web chat -> TMS write-back -> ops console.

Run: `npm install`, set the variables in `.env.example`, `npm start` (or `node --env-file=.env server.js`).
Console: `/` (CONSOLE_TOKEN). Webhook: `/webhook/ndr?secret=<CONSOLE_TOKEN>`. Eval hooks: `EVAL_HOOKS=true`.

Trade-offs: reschedules and address changes are written once details are complete and echoed back; RTO and prepaid need a "yes".
Limits: single instance; state is one JSON record; addresses are parsed by rules; name/street masking is partial for non-address messages.
