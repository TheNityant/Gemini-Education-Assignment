import express from 'express';
import { safeError } from './safe-error.js';
import helmet from 'helmet';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { randomBytes, randomUUID } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { opening, trainerMessage, message, signals, demoReply, feedback } from './scenario.js';
import { configuration, replyAdapterVersion, ProviderError, residentReply, transcribe, synthesize, streamingToken } from './providers.js';
import { repositoryFor, SESSION_TTL as TTL, expiredSession } from './session-repository.js';

export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const LEASE_MS = 180000;
export function createApp({ config = configuration(), providers = { residentReply, transcribe, synthesize, streamingToken }, now = Date.now, sessionStore = new Map(), rateLimitEnabled = true, serveFrontend = true } = {}) {
  const app = express(), sessions = repositoryFor(sessionStore, now);
  const production = process.env.NODE_ENV === 'production';
  if (process.env.VERCEL === '1' || process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: production ? undefined : false, strictTransportSecurity: production ? undefined : false }));
  app.use(cookieParser());
  app.use('/api', async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.get('origin');
      const expected = process.env.APP_ORIGIN || `${req.protocol}://${req.get('host')}`;
      if ((origin && origin !== expected) || req.get('sec-fetch-site') === 'cross-site') return res.status(403).json({ error: 'This request must come from the practice application.' });
    }
    if (req.path !== '/health' && req.path !== '/config') await sessions.prune(now());
    next();
  });
  if (rateLimitEnabled && sessions.rateLimit) app.use('/api', async (req, res, next) => {
    const result = await sessions.rateLimit(ipKeyGenerator(req.ip || 'unknown'), now());
    res.set('RateLimit-Limit', '80'); res.set('RateLimit-Remaining', String(result.remaining)); res.set('RateLimit-Reset', String(result.reset));
    if (!result.allowed) return res.set('Retry-After', String(result.reset)).status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    next();
  });
  else if (rateLimitEnabled) app.use('/api', rateLimit({ windowMs: 60000, limit: 80, standardHeaders: 'draft-8', legacyHeaders: false, handler: (_req, res) => res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' }) }));
  app.use(express.json({ limit: '32kb' }));
  const publicSession = s => ({ mode: s.mode, status: s.status, affect: s.affect, messages: s.messages, createdAt: s.createdAt, expiresAt: s.createdAt + TTL, feedback: s.feedback, endedAt: s.endedAt, usage: s.usage });
  const find = async (req, _res, next) => {
    const s = await sessions.get(req.cookies.margaret_session);
    if (!s) throw expiredSession();
    req.session = s; next();
  };
  const active = s => { if (s.status !== 'active') throw new ProviderError('This practice has ended. Start a new session to continue.', 409); };
  const reserve = (token, slot, check) => sessions.transact(token, record => {
    const { session: s, leases } = record;
    check(s);
    for (const [key, lease] of Object.entries(leases)) if (lease.until <= now()) delete leases[key];
    if (leases[slot]) throw new ProviderError('A request is still processing. Please wait.', 409);
    if (slot.startsWith('speech:') && Object.keys(leases).filter(key => key.startsWith('speech:')).length >= 2) throw new ProviderError('A voice reply is still being prepared. Please wait or continue by typing.', 409);
    const lease = { id: randomUUID(), until: now() + LEASE_MS }; leases[slot] = lease;
    return { session: s, id: lease.id, slot };
  });
  const release = (token, task) => task.completed ? Promise.resolve() : sessions.transact(token, record => { if (record.leases[task.slot]?.id === task.id) delete record.leases[task.slot]; }).catch(() => {});
  const complete = async (token, task, fn) => {
    try { const result = await sessions.transact(token, record => {
      const lease = record.leases[task.slot];
      if (lease?.id !== task.id || lease.until <= now()) throw new ProviderError('The exercise changed while this request was being prepared. Please review the session.', 409);
      const result = fn(record.session); delete record.leases[task.slot]; return result;
    }); task.completed = true; return result; } catch (error) { if (error.status === 401) throw new ProviderError('This practice was cleared or expired while the reply was being prepared.', 409); throw error; }
  };
  app.get('/api/health', async (_req, res) => { await sessions.health(); res.json({ ok: true, storage: sessions.distributed ? 'postgres' : 'local' }); });
  app.get('/api/config', (_req, res) => res.json({ liveAvailable: Boolean(config.llmKey && config.model), voiceAvailable: Boolean(config.assemblyKey), model: config.model, replyAdapterVersion, llmProvider: config.llmProvider, voiceId: config.voice, maximumTurns: 30, maximumRecordingSeconds: 45, maximumAudioBytes: MAX_AUDIO_BYTES }));
  app.post('/api/session', async (req, res) => {
    const { mode } = z.object({ mode: z.enum(['demo', 'live']) }).strict().parse(req.body);
    if (mode === 'live' && (!config.llmKey || !config.model)) throw new ProviderError('Live AI is not configured. Choose offline practice or configure the server API key.', 503);
    const token = randomBytes(32).toString('hex');
    const s = { mode, status: 'active', affect: 'guarded', messages: [message('resident', opening)], createdAt: now(), busy: false, audio: new Map(), speechPending: new Map(), usage: { inputTokens: 0, outputTokens: 0, transcriptionSeconds: 0, speechCharacters: 0 } };
    await sessions.create(token, s, req.cookies.margaret_session);
    res.cookie('margaret_session', token, { httpOnly: true, sameSite: 'strict', secure: production, maxAge: TTL, path: '/' }).status(201).json(publicSession(s));
  });
  app.get('/api/session', find, (req, res) => res.json(publicSession(req.session)));
  app.delete('/api/session', find, async (req, res) => { await sessions.delete(req.cookies.margaret_session); res.clearCookie('margaret_session', { path: '/', secure: production, sameSite: 'strict', httpOnly: true }); res.status(204).end(); });
  app.post('/api/turn', find, async (req, res) => {
    const { text } = z.object({ text: z.string().trim().min(1).max(6000) }).strict().parse(req.body);
    const token = req.cookies.margaret_session;
    const task = await reserve(token, 'turn', s => { active(s); if (s.messages.filter(m => m.role === 'student').length >= 30) throw new ProviderError('This practice has reached 30 turns. Finish to review your feedback.', 409); });
    try {
      const s = task.session;
      const response = signals(text).distress ? { mode: 'trainer', affect: 'guarded', reply: trainerMessage } : s.mode === 'demo' ? demoReply(s, text) : await providers.residentReply(config, s, text);
      const result = await complete(token, task, current => {
        active(current); const trainer = response.mode === 'trainer';
        current.messages.push(message('student', text), message(trainer ? 'trainer' : 'resident', trainer ? trainerMessage : response.reply)); current.affect = response.affect;
        if (response.usage) { current.usage.inputTokens += response.usage.inputTokens; current.usage.outputTokens += response.usage.outputTokens; }
        if (trainer) { current.status = 'trainer'; current.endedAt = now(); current.feedback = feedback(current); }
        return publicSession(current);
      });
      res.json(result);
    } finally { await release(token, task); }
  });
  app.post('/api/pause', find, async (req, res) => {
    const result = await sessions.transact(req.cookies.margaret_session, record => {
      const s = record.session;
      if (s.status === 'active') { s.status = 'trainer'; s.endedAt = now(); s.messages.push(message('trainer', trainerMessage)); s.feedback = feedback(s); }
      record.leases = {}; // Invalidate pending work on every Vercel instance.
      return publicSession(s);
    });
    res.json(result);
  });
  app.post('/api/finish', find, async (req, res) => {
    const token = req.cookies.margaret_session;
    const task = await reserve(token, 'turn', () => {});
    try { res.json(await complete(token, task, s => { if (s.status === 'active') { s.status = 'completed'; s.endedAt = now(); } s.feedback ||= feedback(s); return publicSession(s); })); }
    finally { await release(token, task); }
  });
  app.post('/api/stream-token', find, async (req, res) => {
    const token = req.cookies.margaret_session;
    const task = await reserve(token, 'turn', s => { active(s); if (s.mode !== 'live' || !config.assemblyKey) throw new ProviderError('Live captions require live practice.', 409); if ((s.streamingTokensIssued || 0) >= 60) throw new ProviderError('Live caption limit reached. Use recording transcription.', 429); });
    try {
      // Count attempts before minting: provider success followed by a lost response
      // must not allow unlimited token issuance for one exercise.
      await complete(token, task, s => { s.streamingTokensIssued = (s.streamingTokensIssued || 0) + 1; });
      res.json(await (providers.streamingToken || streamingToken)(config));
    } finally { await release(token, task); }
  });
  app.post('/api/transcribe', find, express.raw({ type: ['audio/*', 'video/webm', 'application/octet-stream'], limit: MAX_AUDIO_BYTES }), async (req, res) => {
    const token = req.cookies.margaret_session;
    const task = await reserve(token, 'turn', active);
    try {
      if (task.session.mode === 'demo' || !config.assemblyKey) throw new ProviderError('Microphone transcription needs a live session and an AssemblyAI key. You can type in offline practice.', 503);
      if (!Buffer.isBuffer(req.body) || req.body.length < 300) throw new ProviderError('The recording was empty or unsupported. Please record again.', 422);
      const result = await providers.transcribe(config, req.body);
      await complete(token, task, s => { active(s); s.usage.transcriptionSeconds += result.seconds; });
      res.json({ text: result.text });
    } finally { await release(token, task); }
  });
  app.post('/api/speech', find, async (req, res) => {
    const { messageId } = z.object({ messageId: z.string().uuid() }).strict().parse(req.body);
    const token = req.cookies.margaret_session;
    if (req.session.mode === 'demo' || !config.assemblyKey) throw new ProviderError('Spoken replies need a live session with AssemblyAI configured.', 503);
    const cached = req.session.audio.get(messageId);
    if (cached) return res.type('audio/wav').send(cached);
    const task = await reserve(token, `speech:${messageId}`, s => { if (!s.messages.some(m => m.id === messageId && m.role !== 'student')) throw new ProviderError('This reply was not found.', 404); });
    try {
      const m = task.session.messages.find(m => m.id === messageId);
      const result = await providers.synthesize(config, m.text);
      if (result.bytes.length > MAX_AUDIO_BYTES) throw new ProviderError('The spoken reply was too large. Please read the transcript and continue.', 502);
      await complete(token, task, s => { s.usage.speechCharacters += result.characters; s.audio.set(messageId, result.bytes); if (s.audio.size > 2) s.audio.delete(s.audio.keys().next().value); });
      res.set('X-Practice-Voice-Verified', String(Boolean(result.voiceVerified)));
      if (result.voiceId) res.set('X-Practice-Voice-Id', result.voiceId);
      res.type('audio/wav').send(result.bytes);
    } finally { await release(token, task); }
  });
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
  if (serveFrontend) {
    const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
    app.use(express.static(dist));
    app.get('/{*path}', (_req, res) => res.sendFile(resolve(dist, 'index.html')));
  }
  app.use((err, _req, res, _next) => {
    const status = err instanceof z.ZodError ? 400 : err.status || 500;
    if (status >= 500 && !(err instanceof ProviderError)) console.error('[request_failure]', safeError(err));
    res.status(status).json({ error: err instanceof z.ZodError ? 'Please check your input and try again.' : status === 413 ? 'Recording is too large. Use a shorter segment; your existing draft is safe.' : status < 500 || err instanceof ProviderError ? err.message : 'The session service is unavailable. Please retry; your draft has not been cleared.' });
  });
  return app;
}
