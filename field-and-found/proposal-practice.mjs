import { randomUUID, timingSafeEqual } from 'node:crypto';

export function createProposalPractice({ now = Date.now, ttl = 300_000 } = {}) {
  let record = { label: 'Perfumes', version: 1 };
  const drafts = new Map();
  const snapshot = () => ({ record, drafts: [...drafts.values()] });

  function propose(label) {
    if (!['Perfumes', 'Phones', 'Fragrance'].includes(label) || label === record.label) {
      return 'Choose an allowed label different from the current label.';
    }
    const id = randomUUID();
    drafts.set(id, { id, before: record.label, after: label, version: record.version, status: 'Pending', expiresAt: now() + ttl });
    return 'Draft created for review.';
  }

  function decide(id, decision) {
    const draft = drafts.get(id);
    if (!draft || !['approve', 'reject'].includes(decision)) return 'Invalid review decision.';
    if (draft.status !== 'Pending') return 'This draft has already been reviewed.';
    if (now() >= draft.expiresAt) {
      draft.status = 'Expired';
      return 'Expired draft. The practice record was not changed.';
    }
    if (decision === 'reject') {
      draft.status = 'Rejected';
      return 'Rejected. The practice record was not changed.';
    }
    if (record.version !== draft.version || record.label !== draft.before) {
      draft.status = 'Stale';
      return 'Stale draft. The practice record was not changed.';
    }
    record = { label: draft.after, version: record.version + 1 };
    draft.status = 'Approved';
    return 'Approved. The practice record was updated once.';
  }

  return { propose, decide, snapshot };
}

export function createProposalHandler(origin, { reviewerCode, ...options } = {}) {
  const review = createProposalPractice(options);
  const expected = Buffer.from(reviewerCode ?? '');
  return async request => {
    const headers = { 'Cache-Control': 'no-store' };
    if (request.method === 'GET') return Response.json(review.snapshot(), { headers });
    if (request.method !== 'POST' || request.headers.get('Origin') !== origin) {
      return Response.json({ error: 'Review is available only in the local preview.' }, { status: 403, headers });
    }
    const fields = await request.formData();
    const action = fields.get('action');
    if (action !== 'propose') {
      const code = Buffer.from(String(fields.get('reviewerCode') ?? ''));
      if (!expected.length || code.length !== expected.length || !timingSafeEqual(code, expected)) {
        return Response.json({ error: 'Reviewer code required. The practice record was not changed.' }, { status: 403, headers });
      }
    }
    const message = action === 'propose' ? review.propose(fields.get('label'))
      : review.decide(fields.get('id'), action);
    return Response.json({ ...review.snapshot(), message }, { headers });
  };
}
