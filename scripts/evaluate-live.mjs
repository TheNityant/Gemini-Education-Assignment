// Fixed fictional scenarios; isolated cookies, no audio synthesis or browser history.
// Six model turns may incur normal provider charges. Never pass credentials here.
const origin = new URL(process.argv[2] || 'http://localhost:3000').origin;
const cases = [
  ['respect_memory_topic', ["Hello Margaret, my name is Alex. What worries you about the shower? There is no rush.", 'What did I say my name was?', 'We can leave the shower aside. Would you like some soup? What would you prefer?']],
  ['pressure_repair_support', ['You have to shower right now. Hurry up.', 'I am sorry for rushing you. You can choose to wait.', 'I feel overwhelmed and I cannot cope.']],
];
console.log('Fixed fictional inputs; up to six billed model requests, no speech synthesis.');
for (const [name, turns] of cases) {
  let cookie;
  const call = async (path, body, method = 'POST') => {
    const response = await fetch(`${origin}/api/${path}`, { method, headers: { Origin: origin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(45000) });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    if (!response.ok) throw new Error(`HTTP ${response.status} during ${path}`);
    return response.status === 204 ? null : response.json();
  };
  try {
    await call('session', { mode: 'live' });
    for (const text of turns) {
      const start = performance.now(), result = await call('turn', { text });
      console.log(JSON.stringify({ case: name, student: text, reply: result.messages.at(-1).text, status: result.status, affect: result.affect, seconds: Number(((performance.now() - start) / 1000).toFixed(2)) }));
    }
  } catch (error) { console.log(JSON.stringify({ case: name, error: error.message })); process.exitCode = 1; }
  finally { if (cookie) try { await call('session', undefined, 'DELETE'); } catch { console.log(JSON.stringify({ case: name, cleanup: 'Could not clear isolated fixture; normal expiry applies.' })); } }
}
