# NDR recovery agent
Recovers failed COD deliveries over web chat and writes results to the TMS.

Live: https://ndr-agent-wzyf.onrender.com/

## Setup
1. npm install
2. Copy .env.example to .env and fill it in
3. node --env-file=.env server.js

## Test login
Open the live link. The console password is given in the submission form.
Eval hooks need EVAL_HOOKS=true.

## Feature status
- Tested by hand: TMS sync, chat, reschedule, address update, ops list
- Built, not tested: prepaid, RTO, opt-out, takeover, reminder, webhook
- Partial: PII masking, Hindi/Tamil replies, address parsing, Gemini (not verified)
- Not built: automated tests, eval on sample chats, per-brand config, voice

## AI usage log
An AI assistant (Claude) wrote most of the code and documents, and helped with debugging and deployment.
I ran the setup, applied fixes, tested manually and deployed.
