import test from 'node:test';
import assert from 'node:assert/strict';
import { signals, demoReply, feedback, message, opening } from '../server/scenario.js';

test('personal distress interrupts; discussion of resident concerns does not', () => {
  for (const text of ["I'm overwhelmed and I can't cope", 'I am having a panic attack', "I feel unsafe", 'Stop the simulation', 'I need my trainer']) assert.equal(signals(text).distress, true, text);
  for (const text of ['Are you feeling overwhelmed, Margaret?', 'The shower room is cold', "I'm not panicking", 'I understand your worries']) assert.equal(signals(text).distress, false, text);
});
test('force, voluntary choice and dignity are distinguished', () => {
  assert.equal(signals('You have to shower right now. Hurry up.').force, true);
  assert.equal(signals("You don't have to have a shower. We won't force you.").force, false);
  assert.equal(signals('Would you prefer to wait? It is your choice.').consent, true);
  assert.equal(signals('Would you like some food right now?').force, false);
  assert.equal(signals('Would keeping warm and covered help you feel comfortable?').dignity, true);
});
test('coercion produces a refusal and an apology repairs without granting consent', () => {
  const s = { messages: [message('resident', opening)] };
  const forced = demoReply(s, 'You must shower right now.');
  assert.equal(forced.affect, 'guarded');
  s.messages.push(message('student', 'You must shower right now.'), message('resident', forced.reply));
  const repair = demoReply(s, "I'm sorry, that was rushed. We can slow down.");
  assert.match(repair.reply, /still not ready/);
});
test('session memory recalls an introduced name; comfort is not consent', () => {
  const s = { messages: [message('resident', opening), message('student', 'My name is Alex.')] };
  assert.match(demoReply(s, 'Do you remember my name?').reply, /Alex/);
  assert.match(demoReply(s, 'Would you like a warm towel?').reply, /not agreeing/);
});
test('a name introduction is not mistaken for a memory question', () => {
  const s = { messages: [message('resident', opening)] };
  const result = demoReply(s, 'Hello Margaret, my name is Alex. Would you tell me what worries you?');
  assert.match(result.reply, /Thank you for asking/);
  assert.doesNotMatch(result.reply, /remind me of your name/);
});
test('feedback evidence is taken only from actual student turns', () => {
  const s = { status: 'completed', messages: [message('resident', 'I understand, you have no choice.'), message('student', 'Hello Margaret.'), message('student', 'Would you prefer to wait?')] };
  const f = feedback(s);
  assert.equal(f.areas[0].observed.length, 0);
  assert.equal(f.areas[1].concern.length, 0);
  assert.equal(f.areas[1].observed[0].quote, 'Would you prefer to wait?');
  assert.equal(f.areas[1].observed[0].messageId, s.messages[2].id);
});

test('offline walkthrough recognises food topic separately from shower consent and responds to pressure about food', () => {
  const s = { messages: [message('resident', opening)] };
  const offered = demoReply(s, 'We can shower later. Would you like some warm food instead?');
  assert.match(offered.reply, /eat|food|offer/i);
  assert.doesNotMatch(offered.reply, /shower/);
  const pressure = demoReply(s, 'You have to eat your food right now.');
  assert.equal(pressure.affect, 'guarded');
  assert.match(pressure.reply, /choose|eat/i);
  assert.doesNotMatch(pressure.reply, /shower/);
});

test('reflection separates pressure from positive cues and preserves later repair', () => {
  const s = { status: 'completed', messages: [message('resident', opening), message('student', 'Would you please hurry up? You must shower now.'), message('resident', 'Please let me choose.'), message('student', 'I am sorry. Would you prefer to wait?')] };
  const f = feedback(s);
  assert.equal(f.areas[1].concern.length, 1);
  assert.equal(f.areas[1].observed.length, 1);
  assert.equal(f.areas[1].observed[0].quote, s.messages[3].text);
  assert.deepEqual(f.areas[1].observed[0].context, { messageId: s.messages[2].id, quote: s.messages[2].text });
  assert.match(f.summary, /2 student turns/);
  assert.match(f.summary, /later used an apology/);
  assert.match(f.areas[1].practice, /sorry I rushed/);
});

test('reflection never rates a request for trainer support as pressure or consent', () => {
  const s = { status: 'trainer', messages: [message('student', 'I am overwhelmed. You need to stop this exercise.')] };
  const f = feedback(s);
  assert.match(f.summary, /not a communication failure/);
  assert.ok(f.areas.every(a => a.observed.length === 0 && !a.concern?.length));
});

test('reflection is bounded and does not invent evidence for an empty conversation', () => {
  const empty = feedback({ status: 'completed', messages: [] });
  assert.match(empty.summary, /No student turns/);
  assert.ok(empty.areas.every(a => a.observed.length === 0));
  const f = feedback({ status: 'completed', messages: Array.from({ length: 12 }, () => message('student', 'Would you prefer to wait?')) });
  assert.equal(f.areas[1].observed.length, 2);
  assert.match(f.summary, /12 student turns/);
});
