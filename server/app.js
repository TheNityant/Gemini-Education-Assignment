import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { randomBytes } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { opening, trainerMessage, message, signals, demoReply, feedback } from './scenario.js';
import { configuration, replyAdapterVersion, ProviderError, residentReply, transcribe, synthesize } from './providers.js';

const TTL = 30 * 60 * 1000;
export function createApp({ config = configuration(), providers = { residentReply, transcribe, synthesize }, now = Date.now, sessionStore = new Map(), rateLimitEnabled = true } = {}) {
  const app = express(), sessions = sessionStore;
  const production = process.env.NODE_ENV === 'production';
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: production ? undefined : false, strictTransportSecurity: production ? undefined : false }));
  app.use(cookieParser());
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.get('origin');
      const expected = process.env.APP_ORIGIN || `${req.protocol}://${req.get('host')}`;
      if ((origin && origin !== expected) || req.get('sec-fetch-site') === 'cross-site') return res.status(403).json({ error: 'This request must come from the practice application.' });
    }
    if (sessions.prune) sessions.prune(now());
    else for (const [key, value] of sessions) if (now() - value.createdAt >= TTL) sessions.delete(key);
    next();
  });
  if (rateLimitEnabled) app.use('/api', rateLimit({ windowMs: 60000, limit: 80, standardHeaders: 'draft-8', legacyHeaders: false, handler: (_req, res) => res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' }) }));
  app.use(express.json({ limit: '32kb' }));
  const publicSession = s => ({ mode: s.mode, status: s.status, affect: s.affect, messages: s.messages, createdAt: s.createdAt, expiresAt: s.createdAt + TTL, feedback: s.feedback, endedAt: s.endedAt, usage: s.usage });
  const find = (req, res, next) => {
    const s = sessions.get(req.cookies.margaret_session);
    if (!s) return res.status(401).json({ error: 'This practice has expired. Start a new session.' });
    req.session = s; next();
  };
  const lock = async (s, fn) => {
    if (s.busy) throw new ProviderError('A turn is still processing. Please wait.', 409);
    s.busy = true;
    try { return await fn(); } finally { s.busy = false; }
  };
  const active = s => { if (s.status !== 'active') throw new ProviderError('This practice has ended. Start a new session to continue.', 409); };
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.get('/api/config', (_req, res) => res.json({ liveAvailable: Boolean(config.llmKey && config.model), voiceAvailable: Boolean(config.assemblyKey), model: config.model, replyAdapterVersion, llmProvider: config.llmProvider, maximumTurns: 30, maximumRecordingSeconds: 45 }));
  app.post('/api/session', (req, res) => {
    const { mode } = z.object({ mode: z.enum(['demo', 'live']) }).strict().parse(req.body);
    if (mode === 'live' && !config.llmKey) throw new ProviderError('Live AI is not configured. Choose offline practice or configure the server API key.', 503);
    if (sessions.size >= 500) throw new ProviderError('The practice room is full. Please try again later.', 503);
    const previous = req.cookies.margaret_session;
    if (previous) sessions.delete(previous);
    const token = randomBytes(32).toString('hex');
    const s = { mode, status: 'active', affect: 'guarded', messages: [message('resident', opening)], createdAt: now(), busy: false, audio: new Map(), speechPending: new Map(), usage: { inputTokens: 0, outputTokens: 0, transcriptionSeconds: 0, speechCharacters: 0 } };
    sessions.set(token, s);
    res.cookie('margaret_session', token, { httpOnly: true, sameSite: 'strict', secure: production, maxAge: TTL, path: '/' }).status(201).json(publicSession(s));
  });
  app.get('/api/session', find, (req, res) => res.json(publicSession(req.session)));
  app.delete('/api/session', find, (req, res) => { sessions.delete(req.cookies.margaret_session); res.clearCookie('margaret_session', { path: '/', secure: production, sameSite: 'strict', httpOnly: true }); res.status(204).end(); });
  app.post('/api/turn', find, async (req, res) => {
    const { text } = z.object({ text: z.string().trim().min(1).max(6000) }).strict().parse(req.body);
    const s = req.session;
    await lock(s, async () => {
      active(s);
      if (s.messages.filter(m => m.role === 'student').length >= 30) throw new ProviderError('This practice has reached 30 turns. Finish to review your feedback.', 409);
      const distressed = signals(text).distress;
      const response = distressed ? { mode: 'trainer', affect: 'guarded', reply: trainerMessage } : s.mode === 'demo' ? demoReply(s, text) : await providers.residentReply(config, s, text);
      if (s.status !== 'active' || !sessions.has(req.cookies.margaret_session)) throw new ProviderError('This practice was paused or cleared while the reply was being prepared.', 409);
      const trainer = response.mode === 'trainer';
      s.messages.push(message('student', text), message(trainer ? 'trainer' : 'resident', trainer ? trainerMessage : response.reply));
      s.affect = response.affect;
      if (response.usage) { s.usage.inputTokens += response.usage.inputTokens; s.usage.outputTokens += response.usage.outputTokens; }
      if (trainer) { s.status = 'trainer'; s.endedAt = now(); s.feedback = feedback(s); }
      sessions.set(req.cookies.margaret_session, s);
      res.json(publicSession(s));
    });
  });
  app.post('/api/pause', find, (req, res) => {
    const s = req.session;
    // A wellbeing pause must preempt an in-flight provider request.
    if (s.status === 'active') { s.status = 'trainer'; s.endedAt = now(); s.messages.push(message('trainer', trainerMessage)); s.feedback = feedback(s); }
    sessions.set(req.cookies.margaret_session, s);
    res.json(publicSession(s));
  });
  app.post('/api/finish', find, async (req, res) => {
    const s = req.session;
    await lock(s, async () => { if (s.status === 'active') { s.status = 'completed'; s.endedAt = now(); } s.feedback ||= feedback(s); sessions.set(req.cookies.margaret_session, s); res.json(publicSession(s)); });
  });
  app.post('/api/transcribe', find, express.raw({ type: ['audio/*', 'video/webm', 'application/octet-stream'], limit: '6mb' }), async (req, res) => {
    const s = req.session;
    await lock(s, async () => {
      active(s);
      if (s.mode === 'demo' || !config.assemblyKey) throw new ProviderError('Microphone transcription needs a live session and an AssemblyAI key. You can type in offline practice.', 503);
      if (!Buffer.isBuffer(req.body) || req.body.length < 300) throw new ProviderError('The recording was empty or unsupported. Please record again.', 422);
      const result = await providers.transcribe(config, req.body);
      if (s.status !== 'active' || !sessions.has(req.cookies.margaret_session)) throw new ProviderError('The exercise was paused or cleared during transcription.', 409);
      s.usage.transcriptionSeconds += result.seconds; if (sessions.has(req.cookies.margaret_session)) sessions.set(req.cookies.margaret_session, s);
      res.json({ text: result.text });
    });
  });
  app.post('/api/speech', find, async (req, res) => {
    const { messageId } = z.object({ messageId: z.string().uuid() }).strict().parse(req.body);
    const s = req.session;
    if (s.mode === 'demo' || !config.assemblyKey) throw new ProviderError('Spoken replies need a live session with AssemblyAI configured.', 503);
    const m = s.messages.find(m => m.id === messageId && m.role !== 'student');
    if (!m) throw new ProviderError('This reply was not found.', 404);
    let audio = s.audio.get(messageId);
    if (!audio) {
      let pending = s.speechPending.get(messageId);
      if (!pending) {
        if (s.speechPending.size >= 2) throw new ProviderError('A voice reply is still being prepared. Please wait or continue by typing.', 409);
        pending = providers.synthesize(config, m.text).then(result => { s.usage.speechCharacters += result.characters; if (sessions.has(req.cookies.margaret_session)) sessions.set(req.cookies.margaret_session, s); s.audio.set(messageId, result.bytes); if (s.audio.size > 2) s.audio.delete(s.audio.keys().next().value); return result.bytes; }).finally(() => s.speechPending.delete(messageId));
        s.speechPending.set(messageId, pending);
      }
      audio = await pending;
    }
    res.type('audio/wav').send(audio);
  });
  const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
  app.use(express.static(dist));
  app.get('/{*path}', (req, res, next) => req.path.startsWith('/api/') ? next() : res.sendFile(resolve(dist, 'index.html')));
  app.use((err, _req, res, _next) => {
    const status = err instanceof z.ZodError ? 400 : err.status || 500;
    res.status(status).json({ error: err instanceof z.ZodError ? 'Please check your input and try again.' : status < 500 || err instanceof ProviderError ? err.message : 'Something went wrong. Please try again.' });
  });
  return app;
}
