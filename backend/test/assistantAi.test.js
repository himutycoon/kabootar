const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { stub, load, ROOT } = require('./helpers');

// Stand-in for the Anthropic SDK: first asks for a trip search, then answers
const requests = [];
let script = [];
class FakeAnthropic {
  constructor() { this.beta = { messages: { create: async (body) => { requests.push(JSON.parse(JSON.stringify(body))); return script.shift(); } } }; }
}
const sdk = require.resolve(path.join(ROOT, 'node_modules/@anthropic-ai/sdk'));
require.cache[sdk] = { id: sdk, filename: sdk, loaded: true, exports: FakeAnthropic };

const tripCalls = [];
stub('src/utils/assistant/data.js', {
  searchTrips: async (input) => { tripCalls.push(input); return [{ kind: 'trip', id: 't1', from: 'Delhi', to: 'Patna', date: '2026-12-03', pricePerKg: 120 }]; },
  searchParcels: async () => [],
  myActivity: async (user) => ({ signedIn: !!user }),
  fairPrice: async () => ({}),
  serviceCities: async () => ({}),
});
process.env.ANTHROPIC_API_KEY = 'test';
const { runAssistant } = load('src/utils/assistant/ai.js');

test('Claude loop: runs the requested tool, returns its result, and answers with cards', async () => {
  script = [
    { stop_reason: 'tool_use', content: [{ type: 'text', text: 'Let me check.' }, { type: 'tool_use', id: 'tu1', name: 'search_trips', input: { from: 'Delhi', to: 'Patna' } }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'There is 1 trip on 3 Dec at ₹120/kg.' }] },
  ];
  const out = await runAssistant({ history: [{ role: 'user', content: 'Delhi to Patna travellers this week?' }], user: { _id: 'u1', name: 'Asha Verma' }, page: 'home' });

  assert.deepEqual(tripCalls[0], { from: 'Delhi', to: 'Patna' });
  assert.equal(out.reply, 'There is 1 trip on 3 Dec at ₹120/kg.');
  assert.equal(out.cards.length, 1);
  assert.equal(out.unsure, false);

  const [first, second] = requests;
  assert.equal(first.model, 'claude-opus-5-5');
  assert.deepEqual(first.fallbacks, 'default');
  assert.ok(first.betas.includes('server-side-fallback-2026-07-01'));
  assert.equal(first.system[0].cache_control.type, 'ephemeral', 'the stable prompt is cached');
  assert.match(first.system[1].text, /signed in as Asha/);
  assert.ok(first.tools.some(t => t.name === 'search_trips'));
  // The assistant turn is passed back whole, then all tool results in one user message
  assert.equal(second.messages[1].role, 'assistant');
  assert.equal(second.messages[2].content[0].type, 'tool_result');
  assert.equal(second.messages[2].content[0].tool_use_id, 'tu1');
});

test('Claude loop: a refusal gets a polite reply instead of an error', async () => {
  script = [{ stop_reason: 'refusal', content: [] }];
  const out = await runAssistant({ history: [{ role: 'user', content: 'x' }], user: null });
  assert.match(out.reply, /can't help with that/);
});
