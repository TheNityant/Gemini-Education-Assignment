import { useEffect, useRef, useState } from 'react';
import { ArrowRight, AudioLines, BookOpen, CheckCheck, ChevronDown, CircleHelp, Clock3, Download, HeartHandshake, LoaderCircle, LockKeyhole, MessageCircle, Mic, Pause, RotateCcw, Send, ShieldCheck, Square, Volume2, X } from 'lucide-react';
import { microphonePreview, type MicrophonePreview } from './microphone';
import type { Config, Session } from './types';

class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }

async function api<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  const response = await fetch(`/api/${path}`, { method, credentials: 'same-origin', headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!response.ok) { const data = await response.json().catch(() => ({})); throw new ApiError(data.error || 'The request failed. Please try again.', response.status); }
  return response.status === 204 ? undefined as T : response.json();
}
const duration = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

export default function App() {
  const [config, setConfig] = useState<Config | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [mode, setMode] = useState<'demo' | 'live'>('demo');
  const [view, setView] = useState<'practice' | 'reflection'>('practice');
  const [focusedMessage, setFocusedMessage] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [reflectionNote, setReflectionNote] = useState('');
  useEffect(() => { setReflectionNote(''); setCaption(''); setCaptionExpanded(false); }, [session?.createdAt]);
  const [consent, setConsent] = useState(false);
  const [autoVoice, setAutoVoice] = useState(true);
  const [recording, setRecording] = useState(false);
  const [liveCaptions, setLiveCaptions] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [caption, setCaption] = useState('');
  const [captionStatus, setCaptionStatus] = useState('');
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const preview = useRef<MicrophonePreview | null>(null);
  const previewAbort = useRef<AbortController | null>(null);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [playingId, setPlayingId] = useState('');
  const [speechLoading, setSpeechLoading] = useState('');
  const [guide, setGuide] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [restored, setRestored] = useState(false);
  const [booting, setBooting] = useState(true);
  const [bootFailed, setBootFailed] = useState(false);
  const [bootAttempt, setBootAttempt] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), recordStarted = useRef(0), discardRecording = useRef(false);
  const audio = useRef<HTMLAudioElement | null>(null), audioUrl = useRef(''), audioRequest = useRef<AbortController | null>(null);
  const epoch = useRef(0);
  const transcriptEnd = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null), guideDialog = useRef<HTMLDialogElement>(null), resetDialog = useRef<HTMLDialogElement>(null);
  const active = session?.status === 'active';
  const blocked = Boolean(busy);
  const draftTooLong = text.length > 6000;
  const draftSession = useRef<number | null>(null);
  const focusDraft = useRef(false);
  useEffect(() => { if (!active) { focusDraft.current = false; return; } if (focusDraft.current && !busy && !recording) { focusDraft.current = false; input.current?.focus(); } }, [active, busy, recording]);

  useEffect(() => {
    let mounted = true;
    setBooting(true); setBootFailed(false);
    const restoredSession = api<Session | null>('session', undefined, 'GET').catch(e => { if (e instanceof ApiError && e.status === 401) return null; throw e; });
    Promise.all([api<Config>('config', undefined, 'GET'), restoredSession]).then(([c, s]) => { if (mounted) { setConfig(c); setMode(c.liveAvailable ? 'live' : 'demo'); setSession(s); setRestored(Boolean(s)); if (s?.feedback) setView('reflection'); } }).catch(e => { if (mounted) { setBootFailed(true); setError(e.message); } }).finally(() => mounted && setBooting(false));
    return () => { mounted = false; };
  }, [bootAttempt]);
  // Keep one unsent fictional draft per active session, including across reloads.
  useEffect(() => {
    if (booting || bootFailed) return;
    if (!session) { draftSession.current = null; try { sessionStorage.removeItem('carefully-draft'); } catch { /* Storage is optional. */ } return; }
    const key = 'carefully-draft';
    if (draftSession.current !== session.createdAt) {
      draftSession.current = session.createdAt;
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
        if (saved?.createdAt === session.createdAt && saved.expiresAt > Date.now() && typeof saved.text === 'string') { setText(saved.text); return; }
      } catch { /* Storage is optional; recording still works without it. */ }
    }
    try {
      if (active && text) sessionStorage.setItem(key, JSON.stringify({ createdAt: session.createdAt, expiresAt: session.expiresAt, text }));
      else sessionStorage.removeItem(key);
    } catch { /* Private browsing/storage limits must not block sending. */ }
  }, [booting, bootFailed, session?.createdAt, active, text]);

  useEffect(() => {
    if (view !== 'practice' || !focusedMessage) return;
    const turn = document.getElementById(`turn-${focusedMessage}`);
    const panel = transcriptEnd.current?.parentElement;
    if (turn && panel) { panel.scrollTo({ top: Math.max(0, turn.offsetTop - 20), behavior: 'instant' }); turn.focus({ preventScroll: true }); }
  }, [view, focusedMessage]);

  useEffect(() => { const panel = transcriptEnd.current?.parentElement; if (panel) panel.scrollTo({ top: panel.scrollHeight, behavior: 'instant' }); }, [session?.messages.length, busy]);
  useEffect(() => {
    if (!session) return;
    if (!active) { setElapsed(Math.max(0, ((session.endedAt ?? session.messages.at(-1)!.at) - session.createdAt) / 1000)); return; }
    const tick = () => { setElapsed(Math.max(0, (Date.now() - session.createdAt) / 1000)); if (Date.now() >= session.expiresAt) { epoch.current++; stopAudio(); discardRecording.current = true; previewAbort.current?.abort(); previewAbort.current = null; preview.current?.abort(); preview.current = null; recorder.current?.state === 'recording' && recorder.current.stop(); setSession(null); setBusy(''); setText(''); setView('practice'); setError('Your 30-minute practice expired. Start a new session.'); } };
    tick(); const id = window.setInterval(tick, 1000); return () => window.clearInterval(id);
  }, [session?.createdAt, active]);
  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => { const sec = (Date.now() - recordStarted.current) / 1000; setRecordedSeconds(sec); if (sec >= 45 && recorder.current?.state === 'recording') recorder.current.stop(); }, 200);
    return () => window.clearInterval(id);
  }, [recording]);
  useEffect(() => { guide ? guideDialog.current?.showModal() : guideDialog.current?.close(); }, [guide]);
  useEffect(() => { confirmReset ? resetDialog.current?.showModal() : resetDialog.current?.close(); }, [confirmReset]);
  useEffect(() => () => { audioRequest.current?.abort(); audio.current?.pause(); if (audioUrl.current) URL.revokeObjectURL(audioUrl.current); discardRecording.current = true; previewAbort.current?.abort(); previewAbort.current = null; preview.current?.abort(); preview.current = null; if (recorder.current?.state === 'recording') recorder.current.stop(); stream.current?.getTracks().forEach(t => t.stop()); }, []);

  function stopAudio() {
    audioRequest.current?.abort(); audioRequest.current = null;
    audio.current?.pause(); audio.current = null;
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = ''; setPlayingId(''); setSpeechLoading('');
  }
  function reportError(value: unknown) {
    const problem = value instanceof Error ? value : new Error('The request failed. Please try again.');
    if (problem instanceof ApiError && problem.status === 401) {
      epoch.current++; stopAudio(); discardRecording.current = true; previewAbort.current?.abort(); previewAbort.current = null; preview.current?.abort(); preview.current = null;
      if (recorder.current?.state === 'recording') recorder.current.stop();
      setSession(null); setText(''); setElapsed(0); setView('practice'); setBusy('');
    }
    setError(problem.message);
  }
  async function speak(messageId: string) {
    stopAudio(); setSpeechLoading(messageId);
    const controller = new AbortController(); audioRequest.current = controller;
    try {
      const response = await fetch('/api/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messageId }), signal: controller.signal });
      if (!response.ok) throw new Error((await response.json()).error || 'Speech playback failed.');
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob); audioUrl.current = url;
      const player = new Audio(url); player.playbackRate = 0.9; player.preservesPitch = true; audio.current = player;
      player.onended = () => { if (audio.current === player) stopAudio(); };
      player.onerror = () => { if (audio.current === player) { stopAudio(); setError('Audio could not be played. Use the transcript or try replay.'); } };
      await player.play();
      if (controller.signal.aborted || audio.current !== player) { player.pause(); return; }
      setPlayingId(messageId);
    } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Playback could not start. Press play to try again.'); }
    finally { if (audioRequest.current === controller) setSpeechLoading(''); }
  }
  async function start() {
    if (!consent) { setError('Please confirm that you will use fictional details only.'); return; }
    epoch.current++; setBusy('Opening the practice room'); setError('');
    try { const s = await api<Session>('session', { mode }); setSession(s); setRestored(false); setView('practice'); setText(''); setElapsed(0); if (s.mode === 'live' && config?.voiceAvailable && autoVoice) void speak(s.messages[0].id); }
    catch (e) { reportError(e); } finally { setBusy(''); }
  }
  async function send() {
    if (!text.trim() || blocked || recording) return;
    if (draftTooLong) { setError('Your draft is over 6,000 characters. Shorten it or send it in smaller turns; your draft is preserved.'); return; }
    const turnEpoch = epoch.current;
    stopAudio(); setFocusedMessage(''); setBusy('Margaret is considering your words'); setError('');
    try { const s = await api<Session>('turn', { text: text.trim() }); if (turnEpoch !== epoch.current) return; setSession(s); setText(''); if (s.mode === 'live' && config?.voiceAvailable && autoVoice) void speak(s.messages.at(-1)!.id); if (s.status === 'trainer') input.current?.blur(); }
    catch (e) { if (turnEpoch === epoch.current) reportError(e); } finally { if (turnEpoch === epoch.current) setBusy(''); }
  }
  async function finish(pause = false) {
    epoch.current++; stopAudio(); discardRecording.current = true; previewAbort.current?.abort(); previewAbort.current = null; preview.current?.abort(); preview.current = null;
    if (recorder.current?.state === 'recording') recorder.current.stop();
    setBusy(pause ? 'Pausing the exercise' : 'Preparing your reflection'); setError('');
    try { const s = await api<Session>(pause ? 'pause' : 'finish', {}); setSession(s); if (!pause) setView('reflection'); if (pause && s.mode === 'live' && config?.voiceAvailable && autoVoice) void speak(s.messages.at(-1)!.id); }
    catch (e) { reportError(e); } finally { setBusy(''); }
  }
  async function reset() {
    epoch.current++; stopAudio(); setBusy('Clearing this session'); setError('');
    try { await api('session', undefined, 'DELETE'); setSession(null); setRestored(false); setText(''); setElapsed(0); setView('practice'); setConsent(false); setConfirmReset(false); }
    catch (e) { reportError(e); setConfirmReset(false); } finally { setBusy(''); }
  }
  async function record() {
    if (recorder.current?.state === 'recording') { recorder.current.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('Microphone recording is unavailable in this browser. Use HTTPS or localhost, or type your message.'); return; }
    const permissionEpoch = epoch.current;
    stopAudio(); setError(''); setBusy('Requesting microphone access');
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      if (permissionEpoch !== epoch.current) { micStream.getTracks().forEach(t => t.stop()); return; }
      stream.current = micStream;
      setCaption(''); setCaptionStatus(''); previewAbort.current = new AbortController(); if (liveCaptions) setBusy('Connecting live captions');
      try { preview.current = await microphonePreview(micStream, liveCaptions, level => { if (permissionEpoch === epoch.current) setMicLevel(level); }, value => { if (permissionEpoch === epoch.current) setCaption(value); }, value => { if (permissionEpoch === epoch.current) setCaptionStatus(value); }, previewAbort.current.signal); } catch { setCaptionStatus('Text will appear after stop.'); }
      if (permissionEpoch !== epoch.current) { previewAbort.current?.abort(); previewAbort.current = null; preview.current?.abort(); preview.current = null; micStream.getTracks().forEach(t => t.stop()); return; }
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(micStream, mimeType ? { mimeType } : undefined); recorder.current = rec;
      const recordingEpoch = epoch.current;
      const chunks: BlobPart[] = []; discardRecording.current = false;
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onerror = () => { if (recordingEpoch !== epoch.current) { micStream.getTracks().forEach(t => t.stop()); return; } discardRecording.current = true; previewAbort.current?.abort(); previewAbort.current = null; preview.current?.abort(); preview.current = null; setError('Recording stopped unexpectedly. Please retry or type your message.'); if (rec.state === 'recording') rec.stop(); stream.current?.getTracks().forEach(t => t.stop()); setRecording(false); setBusy(''); };
      rec.onstop = async () => {
        micStream.getTracks().forEach(t => t.stop());
        if (stream.current === micStream) stream.current = null;
        if (recorder.current !== rec) return;
        setRecording(false);
        if (discardRecording.current || recordingEpoch !== epoch.current) return;
        setBusy('Transcribing your recording');
        const currentPreview = preview.current; preview.current = null;
        try {
          const liveText = await currentPreview?.finish();
          if (recordingEpoch !== epoch.current) return;
          if (liveText) { focusDraft.current = true; setText(previous => [previous.trimEnd(), liveText].filter(Boolean).join('\n')); setCaption(liveText); return; }
          const blob = new Blob(chunks, { type: rec.mimeType });
          if (blob.size > 4 * 1024 * 1024) throw new Error('This recording is too large. Record a shorter segment; your existing draft is safe.');
          const response = await fetch('/api/transcribe', { method: 'POST', headers: { 'Content-Type': rec.mimeType }, body: blob });
          const result = await response.json(); if (!response.ok) throw new Error(result.error);
          if (recordingEpoch !== epoch.current) return;
          focusDraft.current = true; setText(previous => [previous.trimEnd(), result.text.trim()].filter(Boolean).join('\n'));
        } catch (e) { if (recordingEpoch === epoch.current) setError((e as Error).message); } finally { if (recordingEpoch === epoch.current) setBusy(''); }
      };
      rec.start(); recordStarted.current = Date.now(); setRecordedSeconds(0); setRecording(true);
    } catch { if (permissionEpoch !== epoch.current) return; stream.current?.getTracks().forEach(t => t.stop()); setError('Microphone access was not available. Allow it in your browser settings, or type below.'); }
    finally { if (permissionEpoch === epoch.current) setBusy(''); }
  }
  function download() {
    if (!session) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...session, studentReflection: reflectionNote.trim() || undefined }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'margaret-practice-reflection.json'; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const lastResident = session?.messages.filter(m => m.role === 'resident').at(-1);
  const voiceHeading = recording ? 'Listening.' : busy === 'Requesting microphone access' ? 'Allow microphone access.' : busy === 'Connecting live captions' ? 'Connecting captions.' : busy === 'Transcribing your recording' ? 'Writing your words.' : busy === 'Margaret is considering your words' ? 'A moment for Margaret.' : speechLoading ? 'Preparing her voice.' : playingId ? 'Margaret is speaking.' : text.trim() ? 'Review your words.' : 'Your turn.';
  const reviewEvidence = (id: string) => { setFocusedMessage(id); setView('practice'); };
  const status = recording ? 'Listening to you' : busy || (speechLoading ? 'Preparing Margaret’s voice' : playingId ? 'Margaret is speaking' : session?.status === 'trainer' ? 'Exercise paused for support' : active ? 'Your turn, take your time' : 'Ready when you are');
  return <>
    <a className="skip-link" href="#main">Skip to practice</a>
    <header className="topbar"><div className="topbar-inner">
      <a className="brand" href="/" aria-label="Carefully home"><span className="brand-icon"><HeartHandshake size={24} strokeWidth={1.7} /></span>carefully<span className="brand-description">Communication practice</span></a>
      <button className="text-button guide-button" onClick={() => setGuide(true)}><CircleHelp size={17} /> Practice guide</button>
    </div></header>
    <main id="main" className={`container ${session ? 'has-session' : ''}`}>
      <div className="page-heading"><div><div className="breadcrumb"><BookOpen size={15} /> Communication practice <span>/</span> Personal care</div><h1>A conversation with Margaret.</h1><p>Practise listening, permission and personal care.</p></div><span className="fiction-badge"><ShieldCheck size={16} /> Fictional scenario</span></div>
      <div className="workspace-header"><div className="tabs" aria-label="Session views"><button aria-current={view === 'practice' ? 'page' : undefined} onClick={() => setView('practice')}><MessageCircle size={17} /> Practice room</button><button disabled={!session?.feedback} aria-current={view === 'reflection' ? 'page' : undefined} onClick={() => setView('reflection')}><CheckCheck size={17} /> Your reflection</button></div><div className="session-time"><Clock3 size={15} /><span title="Elapsed session time in minutes and seconds">{duration(elapsed)}</span><span className="time-label">Session · min:sec</span></div></div>
      {restored && session && <div className="resume-banner"><p>Resumed this browser’s session. It expires 30 minutes after it began.</p><button className="text-button" disabled={Boolean(busy) || recording} onClick={() => setConfirmReset(true)}><RotateCcw size={15} /> Start fresh</button></div>}
      {error && <div className="error-banner" role="alert"><span>{error}</span><button aria-label="Dismiss error" className="icon-button" onClick={() => setError('')}><X size={18} /></button></div>}
      <div className={`workspace ${session ? 'is-session' : 'is-setup'} ${view === 'reflection' ? 'is-reflection' : ''}`}>
        <details className="resident-brief" open={!session}><summary><BookOpen size={17} /><span>Resident brief</span><span className="brief-name">Margaret, 82</span><ChevronDown size={17} /></summary><aside className="resident-panel" aria-label="About Margaret">
          <div className="resident-intro"><h2>Margaret</h2><p className="resident-meta">82 years old, a fictional resident</p><span className="resident-tag">Mild memory loss</span></div>
          <p className="resident-quote">“I don’t think I want a shower just now.”</p>
          <div className="resident-context"><h3>A moment in her day</h3><p>Margaret is reluctant to have a shower. You’re the student supporting her with personal care.</p><p>Take a moment to introduce yourself and understand what matters to her.</p></div>
          <div className="objective"><HeartHandshake size={21} /><p>Your aim is to understand her wishes and respect her choice.</p></div>
          {session && <div className="session-kind"><span>{session.mode === 'demo' ? 'Offline practice' : 'Live AI practice'}</span><span>{session.messages.filter(m => m.role === 'student').length} / 30 turns</span></div>}
        </aside></details>
        <section className="practice-panel" aria-label={view === 'reflection' ? 'Session feedback' : 'Conversation with Margaret'}>
          {booting ? <div className="loading-room" role="status"><LoaderCircle className="spin" /><p>Preparing your practice room…</p></div> : bootFailed ? <div className="setup"><h2>Let’s reconnect.</h2><p className="setup-description">We couldn’t check for your existing session. Your draft hasn’t been cleared.</p><button className="primary-button start-button" onClick={() => { setError(''); setBootAttempt(n => n + 1); }}>Retry connection <RotateCcw size={17} /></button></div> : view === 'reflection' && session?.feedback ? <div className="reflection">
            <div className="reflection-heading"><span className="reflection-icon"><CheckCheck size={26} /></span><h2>Your words, revisited.</h2><p>{session.feedback.summary}</p></div>
            <div className="feedback-areas">{session.feedback.areas.map(area => <section key={area.name} className="feedback-area"><div className="feedback-title"><h3>{area.name}</h3><span>{area.observed.length ? 'Language observed' : 'Try next time'}</span></div>{area.observed.slice(0, 2).map(e => <div className="evidence" key={e.messageId}><blockquote>“{e.quote}”</blockquote><button className="evidence-link" onClick={() => reviewEvidence(e.messageId)}>View this turn <ArrowRight size={14} /></button></div>)}{area.concern?.slice(0, 2).map(e => <div className="concern" key={e.messageId}><strong>Pressure to revisit</strong><blockquote>“{e.quote}”</blockquote><button className="evidence-link" onClick={() => reviewEvidence(e.messageId)}>View this turn <ArrowRight size={14} /></button></div>)}<p>{area.next}</p></section>)}</div>
            <div className="personal-reflection"><label htmlFor="reflection-note">What would you say differently next time?</label><p id="reflection-help">Write one phrase you would try. Use fictional details only. Included in Save reflection; kept on this page until you leave or start again.</p><textarea id="reflection-note" value={reflectionNote} maxLength={800} rows={3} aria-describedby="reflection-help" placeholder="Next time, I would…" onChange={e => setReflectionNote(e.target.value)} /></div><p className="feedback-limit">{session.feedback.limitation}</p><div className="reflection-actions"><button className="primary-button" onClick={() => setConfirmReset(true)}><RotateCcw size={17} /> Practise again</button><button className="secondary-button" onClick={download}><Download size={17} /> Save reflection</button></div>
          </div> : !session ? <div className="setup">
            <h2>Before you begin.</h2><p className="setup-description">You are the student. Margaret is the resident. Take the conversation at her pace.</p>
            <p className="setup-method">Record a message, review your words, then send. Hear Margaret’s reply and take your time.</p>
            <label className="mode-label" htmlFor="practice-mode">Practice mode</label><select id="practice-mode" value={mode} onChange={e => setMode(e.target.value as 'demo' | 'live')} disabled={Boolean(busy)}><option value="demo">Offline walkthrough (text only)</option><option value="live" disabled={!config?.liveAvailable}>Live conversation{!config?.liveAvailable ? ' (API key needed)' : ''}</option></select>
            <p className="mode-help">{mode === 'demo' ? 'Scripted responses for exploring the experience. Voice and free-form AI need a live session.' : 'Fictional dialogue is sent to the configured AI service. Recordings go to AssemblyAI for transcription. Record and send each turn; this is not an always-on call.'}</p>
            <label className="checkbox-label"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> I’ll use fictional details only.</label>
            <button className="primary-button start-button" aria-busy={Boolean(busy)} disabled={Boolean(busy) || !config} onClick={() => void start()}>{busy ? <LoaderCircle className="spin" size={19} /> : <Mic size={19} />}{busy ? 'Starting practice…' : 'Begin conversation'}<ArrowRight size={18} /></button><p className="start-note"><LockKeyhole size={13} /> No account needed. You can pause at any time.</p>
          </div> : <>
            <div className="conversation-header"><div className="conversation-title"><h2>{session.status === 'trainer' ? 'Let’s take a pause.' : 'You and Margaret'}</h2><p>{session.status === 'trainer' ? 'Out of character: trainer support' : session.mode === 'demo' ? 'Offline walkthrough, scripted replies' : 'Voice turns: record, review, send'}</p></div><span className={`affect affect-${session.affect}`} title="Simulated character state, not an assessment of your tone">{session.status === 'completed' ? 'Session complete' : session.status === 'trainer' ? 'Paused' : { guarded: 'Feeling hesitant', settling: 'Taking her time', heard: 'Feeling heard' }[session.affect]}</span></div>
            <div className="transcript" role="log" aria-label="Conversation transcript. Message times are elapsed since session start." aria-live="polite" aria-relevant="additions text">{session.messages.map(m => <div key={m.id} id={`turn-${m.id}`} tabIndex={-1} className={`message message-${m.role} ${focusedMessage === m.id ? 'is-highlighted' : ''}`}><span className="message-avatar" aria-hidden="true">{m.role === 'student' ? 'Y' : m.role === 'trainer' ? <ShieldCheck size={17} /> : 'M'}</span><div className="message-content"><div className="message-meta"><strong>{m.role === 'student' ? 'You' : m.role === 'trainer' ? 'Practice support' : 'Margaret'}</strong><time dateTime={new Date(m.at).toISOString()} title="Message added at this elapsed session time (minutes:seconds), not audio duration">+{duration(Math.max(0, (m.at - session.createdAt) / 1000))}</time></div><p>{m.text}</p>{m.role !== 'student' && session.mode === 'live' && config?.voiceAvailable && <button className="play-button" disabled={Boolean(busy) || (Boolean(speechLoading) && speechLoading !== m.id)} onClick={() => playingId === m.id || speechLoading === m.id ? stopAudio() : void speak(m.id)} aria-label={playingId === m.id ? 'Stop playback' : `Play ${m.role === 'trainer' ? 'support message' : 'Margaret’s reply'}`}>{speechLoading === m.id ? <LoaderCircle className="spin" size={14} /> : playingId === m.id ? <Square size={13} /> : <Volume2 size={14} />}{speechLoading === m.id ? 'Preparing voice' : playingId === m.id ? 'Stop' : 'Listen'}</button>}</div></div>)}{busy === 'Margaret is considering your words' && <div className="thinking" role="status"><LoaderCircle className="spin" size={16} /> Margaret is taking a moment…</div>}<div ref={transcriptEnd} /></div>
            {session.status === 'trainer' ? <div className="trainer-panel"><ShieldCheck size={22} /><div><h3>Your wellbeing comes first.</h3><p>Contact your real trainer or supervisor. This prototype cannot notify them for you.</p><button className="secondary-button" disabled={blocked} onClick={() => setView('reflection')}>Review this session <ArrowRight size={16} /></button></div></div> : session.status === 'completed' ? <div className="session-ended"><p>This conversation has ended.</p><button className="primary-button" onClick={() => setView('reflection')}>View your reflection <ArrowRight size={17} /></button></div> : <div className="composer">
              <div className="composer-status" role="status"><span>{recording ? <Mic size={15} /> : playingId ? <AudioLines size={15} /> : <MessageCircle size={15} />}{status}{recording && ` (${duration(recordedSeconds)} / 00:45)`}</span>{(playingId || speechLoading) && <button className="text-button" onClick={stopAudio}><Square size={13} /> Stop voice</button>}<button className="text-button" disabled={busy === 'Pausing the exercise'} onClick={() => void finish(true)}><Pause size={16} /> Pause & seek trainer</button></div>
              <div className="voice-stage"><h2 aria-hidden="true">{voiceHeading}</h2><p className="latest-label">Margaret’s latest words</p><blockquote className="latest-words" aria-hidden="true">“{lastResident?.text}”</blockquote><div className="voice-control"><button className={`secondary-button mic-button ${recording ? 'is-recording' : ''}`} disabled={Boolean(busy) || session.mode !== 'live' || !config?.voiceAvailable} onClick={() => void record()} title={session.mode === 'demo' ? 'Microphone is available in live practice' : undefined}>{recording ? <Square size={17} /> : <Mic size={17} />}<span className="sr-only">{recording ? 'Stop recording' : text.trim() ? 'Add recording' : 'Record a message'}</span></button><span className="voice-control-label" aria-hidden="true">{recording ? 'Stop recording' : text.trim() ? 'Add recording' : 'Record a message'}</span></div></div>
              <div className="microphone-preview"><label className="checkbox-label"><input type="checkbox" checked={liveCaptions} disabled={recording || Boolean(busy)} onChange={e => setLiveCaptions(e.target.checked)} /> Live captions <span className="caption-cost">uses streaming credits</span></label>{recording && <><button className="level-control" aria-expanded={captionExpanded} aria-controls="live-caption-preview" onClick={() => setCaptionExpanded(value => !value)}><span className="level-track" aria-hidden="true"><span style={{ width: `${Math.round(micLevel * 100)}%` }} /></span><span>{captionExpanded ? 'Hide transcript' : 'Show transcript'}</span></button><p className="caption-status">{captionStatus}</p></>}{(recording || caption) && <div id="live-caption-preview" hidden={!captionExpanded} className="caption-preview"><p>{caption || (liveCaptions ? 'Your words will appear here as you speak.' : 'Live captions are off. Your transcript appears after you stop.')}</p><span>Provisional words may change. Review the draft before sending.</span></div>}</div><label htmlFor="student-message">Review or type your words</label><textarea ref={input} id="student-message" value={text} onChange={e => setText(e.target.value)} placeholder="Hello Margaret, my name is…" aria-describedby="draft-help" aria-invalid={draftTooLong} disabled={Boolean(busy) || recording} onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); void send(); } }} />
              <div className="composer-actions"><span className="character-count">{text.length.toLocaleString()}/6,000 characters</span><button className="primary-button send-button" aria-busy={busy === 'Margaret is considering your words'} disabled={blocked || recording || !text.trim() || draftTooLong} onClick={() => void send()}><Send size={17} /> Send</button></div><p id="draft-help" className="composer-hint" role={draftTooLong ? 'alert' : undefined}>{draftTooLong ? 'Over 6,000 characters. Shorten your draft before sending; nothing has been removed.' : busy || (recording ? 'Press stop when you finish. Review the transcript before sending.' : 'New recordings add to this draft. Review, then send. Ctrl / ⌘ + Enter also sends.')}</p>
            </div>}
          </>}
        </section>
      </div>
      <div className="bottom-bar"><div><ShieldCheck size={16} /><span>Practice, not a clinical assessment.</span></div>{session ? <div className="session-controls">{active ? <><label className="checkbox-label auto-voice"><input type="checkbox" checked={autoVoice} onChange={e => { setAutoVoice(e.target.checked); if (!e.target.checked) stopAudio(); }} disabled={session.mode === 'demo'} /> Spoken replies</label><button className="secondary-button" disabled={Boolean(busy) || recording} onClick={() => void finish()}>Finish & reflect <ArrowRight size={16} /></button></> : <button className="text-button" disabled={blocked} onClick={() => setConfirmReset(true)}><RotateCcw size={16} /> Clear & start again</button>}</div> : <span className="gentle-note">Respecting “no” is a good outcome.</span>}</div>
      <details className="practice-notes"><summary><ChevronDown size={16} /> A few things to keep in mind</summary><div><p>Margaret is fictional. Never enter real student or resident information. You may end the exercise at any point.</p><p>Session memory expires after 30 minutes. The server stores fictional conversation text and feedback in its configured database; a private browser cookie lets you resume. Clearing removes the active record. Voice clips are not saved to the database. Providers have their own retention policies. An unsent draft is kept in this browser tab until you send it, clear or finish the session, or it expires.</p><p>Distress detection and reflection prompts can miss nuance. Use the trainer pause whenever you need support. No trainer is contacted automatically.</p></div></details>
      <footer><span>carefully</span><span>Fictional resident. Real communication practice.</span></footer>
    </main>
    <dialog ref={guideDialog} className="dialog" aria-labelledby="guide-title" onCancel={() => setGuide(false)} onClick={e => { if (e.target === e.currentTarget) setGuide(false); }}><div className="dialog-heading"><h2 id="guide-title">Your practice guide</h2><button className="icon-button" aria-label="Close guide" onClick={() => setGuide(false)}><X size={20} /></button></div><p>You are the student. The AI plays Margaret, a fictional resident who is unsure about having a shower.</p><ul><li>Introduce yourself and ask what is worrying her.</li><li>Offer choices, explain gently, and ask permission.</li><li>Accept a refusal. Persuading her is not a score.</li><li>If you feel distressed, pause and speak with your trainer.</li></ul><p>In live practice, press record, speak, stop, then check and send the transcript. Margaret’s reply is spoken and shown in text. Headphones help prevent feedback.</p><p>Offline practice is a scripted text walkthrough; it does not test the live voice or model services.</p><button className="primary-button" onClick={() => setGuide(false)}>Back to practice</button></dialog>
    <dialog ref={resetDialog} className="dialog" aria-labelledby="reset-title" onCancel={() => setConfirmReset(false)}><div className="dialog-heading"><h2 id="reset-title">Start with a fresh page?</h2><button className="icon-button" aria-label="Keep this session" onClick={() => setConfirmReset(false)}><X size={20} /></button></div><p>This clears the conversation and reflection from this server. Save your reflection first if you want a copy.</p><div className="dialog-actions"><button className="secondary-button" onClick={() => setConfirmReset(false)}>Keep this session</button><button className="primary-button" disabled={Boolean(busy)} onClick={() => void reset()}>{busy ? 'Clearing…' : 'Clear session'}</button></div></dialog>
  </>;
}
