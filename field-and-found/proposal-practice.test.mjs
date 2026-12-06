import assert from 'node:assert/strict';
import test from 'node:test';
import { createProposalHandler } from './proposal-practice.mjs';

const origin = 'http://127.0.0.1:8779';
const url = origin + '/api/local-proposals';

function fixture(options = {}) {
  const handler = createProposalHandler(origin, { reviewerCode: 'test-only', ...options });
  const post = (fields, requestOrigin = origin) => handler(new Request(url, {
    method: 'POST', headers: { Origin: requestOrigin }, body: new URLSearchParams(fields)
  }));
  return {
    async propose(label) {
      const response = await post({ action: 'propose', label });
      return (await response.json()).drafts.at(-1);
    },
    decide: (id, action, reviewerCode = 'test-only') => post({ action, id, reviewerCode }),
    async read() { return (await handler(new Request(url))).json(); },
    post
  };
}

test('approval writes once, rejection and stale approval leave the record unchanged', async () => {
  const app = fixture();
  const phone = await app.propose('Phones');
  const fragrance = await app.propose('Fragrance');
  const rejected = await app.propose('Phones');
  assert.deepEqual((await app.read()).record, { label: 'Perfumes', version: 1 });
  assert.match((await (await app.decide(rejected.id, 'reject')).json()).message, /^Rejected/);
  assert.deepEqual((await app.read()).record, { label: 'Perfumes', version: 1 });
  assert.match((await (await app.decide(phone.id, 'approve')).json()).message, /^Approved/);
  assert.match((await (await app.decide(phone.id, 'approve')).json()).message, /already been reviewed/);
  assert.match((await (await app.decide(fragrance.id, 'approve')).json()).message, /^Stale/);
  assert.deepEqual((await app.read()).record, { label: 'Phones', version: 2 });
});

test('missing or incorrect reviewer code and a different origin are blocked', async () => {
  const app = fixture();
  const draft = await app.propose('Phones');
  for (const code of ['', 'wrong-code']) {
    assert.equal((await app.decide(draft.id, 'approve', code)).status, 403);
  }
  assert.equal((await app.post({ action: 'approve', id: draft.id, reviewerCode: 'test-only' }, 'http://127.0.0.1:9999')).status, 403);
  const state = await app.read();
  assert.deepEqual(state.record, { label: 'Perfumes', version: 1 });
  assert.equal(state.drafts[0].status, 'Pending');
});

test('approval at the expiry boundary is blocked', async () => {
  let time = 0;
  const app = fixture({ now: () => time, ttl: 300_000 });
  const draft = await app.propose('Phones');
  time = draft.expiresAt;
  const result = await (await app.decide(draft.id, 'approve')).json();
  assert.equal(result.drafts[0].status, 'Expired');
  assert.deepEqual(result.record, { label: 'Perfumes', version: 1 });
});
