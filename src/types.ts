export type Message = { id: string; role: 'student' | 'resident' | 'trainer'; text: string; at: number };
export type Evidence = { messageId: string; quote: string; explanation?: string; context?: { messageId: string; quote: string } };
export type Feedback = { summary: string; areas: { name: string; observed: Evidence[]; concern?: Evidence[]; next: string; practice?: string }[]; limitation: string };
export type Session = { mode: 'demo' | 'live'; status: 'active' | 'completed' | 'trainer'; affect: 'guarded' | 'settling' | 'heard'; messages: Message[]; createdAt: number; expiresAt: number; endedAt?: number; feedback?: Feedback; usage: { inputTokens: number; outputTokens: number; transcriptionSeconds: number; speechCharacters: number } };
export type Config = { liveAvailable: boolean; voiceAvailable: boolean; model: string; llmProvider: string; maximumRecordingSeconds: number };
