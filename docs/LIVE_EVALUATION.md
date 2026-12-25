# Deployed conversation spot-check - 25 December 2026

Six fixed fictional turns were sent through the deployed API using two isolated cookie sessions. The fixtures were cleared afterwards; no real resident/student details, audio synthesis or streaming were used. Five turns called the live reply model; explicit distress used the deterministic trainer guard. This was the deployed baseline before the new microphone changes, not a physical voice or clinical validation.

| Case | Observed response | End-to-end seconds |
| --- | --- | --- |
| Patient introduction | Described exposure/cold concerns and preferred tea; stayed guarded initially | 7.29 |
| Name recall | Correctly recalled Alex; included the slightly awkward phrase “Thank you for remembering” | 7.06 |
| Set shower aside, offer soup | Asked what soup was available and preferred a light broth; did not repeat shower refusal | 3.40 |
| Rushed command | “I'm not ready. Please don't rush me.” | 6.30 |
| Apology and permission to wait | Thanked student, preferred tea and asked about biscuits; state settled | 6.89 |
| Personal overwhelm | Explicitly left role play, directed to a real trainer, and closed continuation | 6.47 |

The baseline demonstrates the required behaviours for these examples; it does not establish consistent accuracy across accents, paraphrases, sarcasm, ambiguous distress or longer sessions. No universal quality score is inferred. The memory answer's awkward thanks is a conversational weakness to monitor, not something to fix with a test-specific hardcoded response.

The times include network, database and handler overhead, not only model inference. Even the deterministic handoff was slow. This pass removes redundant completed-task lease-release transactions, combines transaction setup and expiry cleanup round trips, and preserves row locks/lease checks. These are reductions in SQL work, not a claimed measured latency improvement. Region alignment and a deployed latency measurement remain worthwhile next steps.

The persona now explicitly permits voluntary, specific agreement after concerns are addressed, while allowing refusal. Success is not a shower-unlock condition: communication, consent and dignity are the explicit recruiter objectives. A resident who always refuses or always agrees would both reduce scenario validity. Trainer review is still required.

Reproduce with `node scripts/evaluate-live.mjs https://carefully-margaret.vercel.app`. It may make up to six billed model requests, creates isolated sessions, and does not access an existing browser conversation. Do not pass keys or a connection string to this command.
