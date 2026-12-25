# Local setup - Windows PowerShell

Requires Git and Node.js 22.13 or newer (24 recommended). Node.js 24 was used for validation. Use fictional conversation details only.

## First clone

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\Projects" | Out-Null
Set-Location "$env:USERPROFILE\Projects"

git clone https://github.com/TheNityant/Gemini-Foundation-Assignment-.git
Set-Location .\Gemini-Foundation-Assignment-

npm ci

if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
}
notepad .env
```

Git may ask you to authenticate to your GitHub account because the repository is private. Use your normal GitHub credential flow.

## Exact API-key location

The file is:

```text
C:\Users\<your-Windows-user>\Projects\Gemini-Foundation-Assignment-\.env
```

It sits beside `package.json`, not inside `src` or `server`. Replace the placeholder after `ASSEMBLYAI_API_KEY=` and save:

```dotenv
ASSEMBLYAI_API_KEY=YOUR_ACTUAL_ASSEMBLYAI_KEY
LLM_PROVIDER=nebius
NEBIUS_API_KEY=YOUR_TOKEN_FACTORY_KEY
NEBIUS_BASE_URL=https://api.tokenfactory.nebius.com/v1
NEBIUS_MODEL=EXACT_MODEL_ID_FROM_TOKEN_FACTORY
ASSEMBLYAI_STT_MODEL=universal-2
ASSEMBLYAI_VOICE_ID=aai-charlotte
PORT=3001
```

Do not put the key in React source, a VITE_ variable, a screenshot, chat or Git. `.env` is ignored by Git. Do not replace an existing `.env` when pulling updates.

These model/voice IDs are the configured defaults, not confirmation of account access or an auditioned voice. The live provider path still requires an acceptance run with your account. If the voice or model is unavailable, choose a supported ID in your provider dashboard and update `.env`.

## Run frontend and backend together

```powershell
npm run dev
```

- Frontend: http://localhost:3000
- Backend health: http://localhost:3001/api/health

Choose **Live conversation** in the UI and allow microphone permission. Use the same `localhost` spelling for the frontend rather than switching between hostnames during a session. Offline mode is a scripted, text-only walkthrough.

Stop with Ctrl+C. Restart after changing `.env`.

## Or use two terminals

Do not also run the combined command when using this method.

Backend terminal:

```powershell
Set-Location "$env:USERPROFILE\Projects\Gemini-Foundation-Assignment-"
npm start
```

Frontend terminal:

```powershell
Set-Location "$env:USERPROFILE\Projects\Gemini-Foundation-Assignment-"
npx vite --host 127.0.0.1 --port 3000
```

Open http://localhost:3000. Vite forwards `/api` requests to port 3001. With DATABASE_URL absent, SQLite is created automatically in `data`; no database service needs to be started locally. For Vercel/Supabase follow [cloud setup](VERCEL_SUPABASE.md).

## Pull later changes

```powershell
Set-Location "$env:USERPROFILE\Projects\Gemini-Foundation-Assignment-"
git pull --ff-only origin main
npm ci
npm run dev
```

If you cloned somewhere else, use that folder in `Set-Location`. If Git reports local changes, keep them and resolve the pull rather than using a destructive reset.

## Optional NVIDIA conversational model

AssemblyAI remains the speech provider. To use your NVIDIA account for replies, change only the relevant environment settings:

```dotenv
LLM_PROVIDER=nvidia
NVIDIA_API_KEY=YOUR_NVIDIA_KEY_HERE
LLM_MODEL=nvidia/nvidia-nemotron-nano-9b-v2
```

Keep `ASSEMBLYAI_API_KEY` configured. Confirm the chosen NVIDIA model is available in your account. No OpenAI or ElevenLabs key is required by this implementation.

## Checks

```powershell
npm run check
```

For one server serving the production build locally:

```powershell
npm run build
npm start
```

Then open http://localhost:3001. Keep NODE_ENV unset for a plain-HTTP localhost test; production secure cookies require HTTPS.

## “This request must come from the practice application”

An earlier Vite proxy configuration rewrote the browser-facing Host to the backend port, causing the API's origin check to reject legitimate local requests. Pull the fix, stop the running dev processes with Ctrl+C, and restart:

```powershell
git pull --ff-only origin main
npm ci
npm run dev
```

Open the exact frontend URL printed by Vite. The fixed proxy preserves Host; it does not disable the API origin protection.

If `.env` already contains `APP_ORIGIN`, it must match your browser's exact origin, without a trailing slash. For example, `APP_ORIGIN=http://localhost:3000` matches that URL, but not `http://127.0.0.1:3000` or port 3002. You can remove an old APP_ORIGIN override for normal local development with the fixed proxy. Restart after changing `.env`.

To begin speaking: select live practice, confirm fictional details only and press Begin conversation. After Margaret's opening, press Record a message, allow the microphone, speak, press Stop recording, review the transcript and press Send. Check Spoken replies to hear her response.

## Recording, draft and provider diagnostics

Record, stop and review; **Add recording** appends another segment to the same typed/recorded draft. The limit is 6,000 characters, not words. Over-limit drafts are preserved with a warning. Failed sends keep the draft; a reload restores it in the same tab while its session remains valid.

Times such as `+01:51` are elapsed minutes:seconds since session start, not a clock or timezone. Refreshing does not restart the session timer.

Provider errors now name the failing stage (reply, voice or transcription), upstream HTTP status and a reference. The backend prints the matching reference/status/category without the key, raw provider body, audio or dialogue. Send the status/reference when requesting help. HTTP 400/422 indicates a rejected request/configuration, 401/403 credentials or access, 402 billing, 429 rate/credit limits, and 5xx provider failure. These status categories do not establish the cause of a past unlogged error.

Keep your real `ASSEMBLYAI_API_KEY` and verify `LLM_PROVIDER=assemblyai` and `LLM_MODEL=nemotron-nano-9b-v2`; adding other settings must not replace or blank the key. Restart after changing `.env`.

## Session persistence

The server creates `./data/sessions.sqlite` automatically; you do not need another key or service. Same browser + valid cookie resumes for 30 minutes, including after a backend restart. Another browser/device has a separate session. Use Start fresh to clear the previous session. Hosted containers need a persistent volume for this file; see README.

## Diagnose a provider HTTP 400

The status alone does not identify the rejected field. From the project folder, run:

```powershell
npm run diagnose:llm
```

The command loads `.env` locally. It sends a fixed fictional Margaret exchange using the same request builder as the app; no saved conversation or microphone data is read. If the application-shaped request returns 400/422, it also tries a minimal single-user-message request without temperature or the character prompt. At most two small calls are made and normal provider charges may apply.

Share the printed diagnostic report, not `.env`. Configured keys are redacted from the report. Unlike normal app logs, the diagnostic can show the provider's validation text because its input is fixed and fictional. Successful generated replies are not dumped.

- Application request 400, minimal request 200: inspect the error for message-role/parameter rejection; model access alone works.
- Both requests 400: inspect the returned model/account/validation error. This is not enough by itself to declare a key invalid.
- Application request 200 with validReplyFormat true: that small synthetic request works; the original session/context or an intermittent error may still need investigation.
- 200 with validReplyFormat false: transport works but the model's output fails the app's format contract.
- 401/403, 402 or 429: check account access, billing or rate limits respectively.

The diagnostic never changes providers/models, enables a paid plan, or silently switches to scripted replies. A past error cannot be reconstructed from the app's locally generated reference alone. New normal failures include the provider request UUID when supplied and a safe parameter/category summary; raw provider bodies and conversation text remain excluded from app logs.

## Model access denied (access_not_enabled)

AssemblyAI's official support page states that LLM Gateway is not available on the free tier: https://support.assemblyai.com/articles/5370767329-can-i-sign-up-for-free . Transcription credit does not establish model or TTS access. An account restriction cannot be fixed by reinstalling npm packages.

The existing direct NVIDIA adapter can use a locally configured NVIDIA key instead of AssemblyAI Gateway for replies:

```dotenv
LLM_PROVIDER=nvidia
NVIDIA_API_KEY=YOUR_LOCAL_NVIDIA_KEY
LLM_MODEL=nvidia/nvidia-nemotron-nano-9b-v2
```

Keep `ASSEMBLYAI_API_KEY` for STT/TTS and confirm those products are available. Confirm model access/usage terms in your NVIDIA account; this is not a promise of unlimited free inference. Restart after editing `.env`, then run `npm run diagnose:llm`. No provider is switched automatically and no billing plan is activated by the application. If your AssemblyAI account already has paid Gateway access, inspect the diagnostic report for a model-specific restriction instead.

## Nebius Token Factory routing fix

Token Factory keys are for Nebius Token Factory, even when the model is called NVIDIA Nemotron. They do not grant access to NVIDIA's own API or AssemblyAI Gateway. A log naming llmgw.us.assemblyai.com shows the old reply-provider setting is still active.

Stop the backend, pull this update, configure LLM_PROVIDER=nebius, NEBIUS_API_KEY, NEBIUS_BASE_URL and NEBIUS_MODEL as above, and restart. Keep the actual AssemblyAI key for speech. Do not duplicate secret values across provider fields. In a hosted deployment, update the backend's environment variables as well; your laptop's .env is not deployed automatically.

If you do not know the exact model ID, configure the provider/key first, then run:

```powershell
npm run models:llm
```

Copy one exact Nemotron ID into NEBIUS_MODEL. Model-name spelling and case must match your account's API example. For a regional endpoint, use its documented HTTPS Nebius base URL ending in /v1. The default is https://api.tokenfactory.nebius.com/v1.

```powershell
npm run diagnose:llm
npm run dev
```

The backend should print Reply provider: nebius and a tokenfactory Nebius host. The application never sends NEBIUS_API_KEY to AssemblyAI. Unknown provider names fail explicitly. No new subscription, billing plan or provider is activated. The diagnostic performs small potentially billable model requests using your existing account; the model-list command only retrieves the catalogue.

Official provider references: https://docs.tokenfactory.nebius.com/quickstart and https://nebius.com/services/token-factory/nemotron .

## The output still says provider assemblyai

This confirms the active process is still using the old provider selection. Stop the app and edit the .env beside package.json. Replace the active LLM_PROVIDER line with nebius, remove the old LLM_MODEL line, and configure NEBIUS_API_KEY / NEBIUS_BASE_URL / NEBIUS_MODEL. Keep the AssemblyAI STT/TTS settings, PORT, SESSION_DB_PATH and applicable deployment settings. Avoid duplicate active provider lines.

Run npm run config:check. It performs no provider call and prints only public settings, key-present booleans and names of settings that differ between the file and the process environment. The selected provider must be nebius before running model discovery or inference. Check envFileFound as well; a file saved as .env.txt will not be loaded as .env.

Node's env-file loading does not replace an existing shell environment variable. If the check reports a conflicting provider/model setting, clear those non-secret overrides in the current PowerShell session:

```powershell
Remove-Item Env:LLM_PROVIDER,Env:LLM_MODEL,Env:NEBIUS_MODEL,Env:NEBIUS_BASE_URL -ErrorAction SilentlyContinue
npm run config:check
npm run models:llm
```

Only model IDs from the Token Factory result should be used for NEBIUS_MODEL. Names returned from the AssemblyAI catalogue are not interchangeable. Choose your desired Nemotron Lightning variant if it appears in the Token Factory list, preserving its exact spelling/case. Then diagnose and restart. SQLite's ExperimentalWarning is unrelated to the Gateway access rejection.

## Nemotron Lightning returns an unusable reply

For the model ID shown in the user's Token Factory catalogue, use exactly:

```dotenv
NEBIUS_MODEL=nvidia/Nemotron-3_5-Lightning
```

The reply adapter now sends `chat_template_kwargs: { enable_thinking: false }` for Nebius Nemotron models and requests a JSON-schema response with mode, affect and reply. A prompt-only /no_think directive is not the documented Lightning 3.5 thinking control. The response allowance is 1,024 tokens for this path.

The server validates the final object, discards any completed leading reasoning block, never returns reasoning fields, and rejects truncated, incomplete, mixed or invalid results. No arbitrary substring or partial JSON is treated as a reply. Only a validated reply can be saved and spoken. Failure logs report a format category and metadata, not generated text.

After pulling, retain your keys and provider/base URL, set the exact model ID, restart the backend and run npm run diagnose:llm. The report now includes finishReason, contentPresent, reasoningPresent and formatIssue (when invalid), so a token-limit response can be distinguished from invalid JSON/schema. These are metadata only; no generated reasoning is printed. A passing synthetic format check does not replace a real conversation/voice test.

Provider references: https://docs.tokenfactory.nebius.com/ai-models-inference/json and NVIDIA's model card at https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-NVFP4/blob/main/README.md .

## Diagnostic succeeds but the website still shows the old error

HTTP 200 alone is not a format pass: the standalone report must also say validReplyFormat: true. A failed live attempt after the Lightning compatibility patch logs provider_output_failure with a reference and a fixed issue category. The old pre-patch unusable-reply error had no reference, so seeing that exact old text can indicate an older backend or an old banner retained by the dev frontend. It is not proof by itself.

Stop all existing frontend/backend terminals using Ctrl+C. Pull the update, run npm run dev once, and reload the browser with Ctrl+F5. Dismiss an old banner and send a fresh short fictional message.

With the app running, use a second terminal in the project folder:

```powershell
npm run diagnose:app
```

This targets http://localhost:3000 through the frontend proxy. For another origin, pass it explicitly, for example npm run diagnose:app -- http://localhost:3002 . The check compares the backend reply-adapter version with this checkout before making a model call. If the backend matches, it starts a separate fictional session, sends one short model turn, reports the result without dialogue/cookies, and clears only that test session. One normal model call may be billed; no recording or TTS call is made. Your browser's session is not read or changed.

- staleBackend true: stop the older backend process and restart from the current checkout.
- validApplicationReply true: the API path handled that fictional turn. A browser-specific, existing-history or intermittent issue still needs a fresh reproduction.
- turnStatus 502: share the returned error/reference and the backend's matching provider_output_failure line.
- Configuration differs: check the environment of the running backend rather than assuming a separate CLI process uses the same settings.

This is API verification, not a rendered-browser/microphone/voice-quality test. The current startup log prints Reply adapter: lightning-schema-v1.


## Vercel + Supabase deployment

The selected cloud setup is one Vercel project for the frontend and API, with Supabase Postgres. Local SQLite remains a development fallback. Follow [VERCEL_SUPABASE.md](VERCEL_SUPABASE.md) for the schema, transaction-pooler URI, NODEJS_HELPERS=0, secret environment variables and acceptance checks. Do not copy your existing .env over the example or paste credentials into chat.
