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
ASSEMBLYAI_API_KEY=YOUR_ACTUAL_KEY_HERE
LLM_PROVIDER=assemblyai
LLM_MODEL=nemotron-nano-9b-v2
ASSEMBLYAI_STT_MODEL=universal-2
ASSEMBLYAI_VOICE_ID=aai-mary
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

Open http://localhost:3000. Vite forwards `/api` requests to port 3001. SQLite is created automatically in `data`; no separate database service needs to be started.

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
