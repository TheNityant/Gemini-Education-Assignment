# Margaret assignment: requirement review

Reviewed against the recruiter's message supplied by the applicant. The student is the human user; Margaret is the fictional resident. This record separates code-path verification from live service acceptance.

## Voice interpretation

The message requires voice input and voice output. It does not explicitly require full-duplex audio, automatic silence detection, continuous listening or interruption of Margaret mid-sentence. The implemented mode is turn-based voice: record a segment, stop, review/edit transcription, optionally add segments, send, then hear the reply. Typing and visible text provide fallback and accessibility; typing alone would not demonstrate the voice requirement.

This is an interpretation of the supplied wording, not an assurance of a recruiter's unstated preference. A smooth hands-free mode could be a later enhancement after reliable live voice acceptance; it is not claimed as implemented. Browser mic permission plus HTTPS/localhost are required.

## Requirement mapping

| Requirement | Implementation | Evidence / remaining limit |
| --- | --- | --- |
| Voice input and spoken reply | AssemblyAI STT, configurable Nemotron reply adapter, AssemblyAI TTS, replay/stop and editable transcript | Combined adapter/API contract test and React recording tests pass with simulated services. Applicant reports the live website works. Independent physical-microphone and voice-quality acceptance remains pending. |
| Character and history | Fixed adult persona; server-owned ordered history on every live model turn; bounded session store | Request/history tests and offline name recall pass. Live model quality and repeated-name/topic tests still need real access. |
| Different response to pressure and respect | Live model receives contextual persona and pressure cues. No live shortcut to a canned shower refusal; offline walkthrough stays explicitly scripted | Food-pressure routing and scripted examples tested. A live-model evaluation is pending; accepting food must not be treated as shower consent. |
| Step out on personal distress and direct to trainer | Explicit distress guard, model trainer mode, manual preemptive pause, canonical support message | API, race, UI and combined voice-path tests. No real trainer is contacted. Detection can miss nuance. |
| Short communication/consent/dignity feedback | Three areas quote actual messages; View this turn focuses and highlights the source turn. No fabricated competency score | Evidence/source matching tested. This is formative wording feedback, not a validated assessment. |
| Code, 3-minute demo and one-page note | Versioned Node/React repo, demo script, rendered/inspected one-page PDF | Actual live demo video is not recorded. User should record after account, voice and visual acceptance. |

## User-reported issues

| Issue | Current handling |
| --- | --- |
| Generic frontend | Graphite voice console with prominent recording control, paper transcript, collapsible resident brief and source-linked reflection. Source/static checks pass; rendered desktop/mobile review is still pending. No paid or authenticated UI component was used. |
| Recording a second segment loses the first | Append to the same typed/recorded draft. Tested with the actual React composer and simulated microphone. |
| Failed send/reload loses work | Preserve failed draft and restore same-session draft from the tab. Transient session restore failures show retry and do not erase it. |
| Send seems unavailable during voice preparation | New send/record interrupts voice preparation; it is not disabled by TTS loading. Late playback completion cannot restore stopped state. |
| Word/length confusion | Explicit 6,000-character limit; no silent truncation, preserve over-limit drafts and show a warning. |
| Chat time confused with timezone | Message time is +elapsed minutes:seconds; session timer is elapsed. Actual finish time is retained. |
| Margaret ignores food and repeats shower refusal | Removed the live scripted pressure shortcut; persona follows the actual topic and keeps consent specific. Actual output quality remains a live-model acceptance item. |
| Reopening/restarting loses session | Cookie-owned Postgres session on Vercel, SQLite locally; 30-minute lifetime and start-fresh control. Database leases preserve coordination across cloud instances. |
| New recording/voice callbacks after support pause | Epoch and ownership guards, release a late microphone grant, ignore stale permission denial and playback completion; covered in React DOM tests. |

## Provider resolution (current)

Earlier Gateway access errors were resolved by routing replies to the applicant's actual provider, Nebius Token Factory, with `nvidia/Nemotron-3_5-Lightning`. Structured final-output handling was corrected. The applicant now reports the website works. AssemblyAI remains responsible for transcription and speech. The working provider contract is preserved. See [local configuration](LOCAL_SETUP_WINDOWS.md#nebius-token-factory-routing-fix). Never paste a key into chat.

The recruiter does not explicitly request emotion parameters or a voice-tone classifier. Believable variation is appropriate: spoken-language instructions distinguish firmer boundaries from warmer responses using wording and normal punctuation. No guaranteed emotional control is claimed. See [voice review](VOICE_DELIVERY.md).

## Frontend acceptance boundary

The managed browser previously blocked the local preview. No alternate browser mechanism was used to bypass that restriction. React DOM interaction tests, static UI lint and build checks support the implementation, but do not establish rendered mobile layout, screen-reader experience, physical microphone behaviour or voice quality. The user’s local rendered review remains necessary. The frontend is a reviewable submission draft; it is not described as production-accepted.
