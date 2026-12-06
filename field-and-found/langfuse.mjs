import { randomBytes } from 'node:crypto';

const attribute = (key, stringValue) => ({ key, value: { stringValue } });

export function createLangfuseExporter(env, send = fetch) {
  const { LANGFUSE_PUBLIC_KEY: publicKey, LANGFUSE_SECRET_KEY: secretKey } = env;
  const baseUrl = env.LANGFUSE_BASE_URL || 'https://cloud.langfuse.com';
  return async ({ traceId, durationMs, steps, source, mode, selectedModel, reportedModel }) => {
    if (!publicKey || !secretKey) return 'not configured';
    const end = BigInt(Date.now()) * 1_000_000n;
    const span = {
      traceId,
      spanId: randomBytes(8).toString('hex'),
      name: mode === 'live' ? 'Field & Found · Session 9' : 'Ask Field & Found',
      kind: 1,
      startTimeUnixNano: String(end - BigInt(Math.round(durationMs * 1_000_000))),
      endTimeUnixNano: String(end),
      attributes: [
        attribute('langfuse.observation.type', 'chain'),
        attribute('langfuse.observation.metadata.data_mode', mode + ' · Supabase read-only'),
        attribute('langfuse.observation.metadata.source', source ?? 'No matching record'),
        attribute('langfuse.observation.metadata.langgraph_steps', steps.join(' → ')),
        attribute('langfuse.observation.output', source ? 'Saved answer returned' : 'No matching answer'),
        ...(selectedModel ? [attribute('langfuse.observation.metadata.selected_model', selectedModel)] : []),
        ...(reportedModel ? [attribute('langfuse.observation.metadata.reported_model', reportedModel)] : [])
      ]
    };
    try {
      const response = await send(new URL('/api/public/otel/v1/traces', baseUrl), {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(publicKey + ':' + secretKey).toString('base64'),
          'Content-Type': 'application/json',
          'x-langfuse-ingestion-version': '4'
        },
        body: JSON.stringify({ resourceSpans: [{
          resource: { attributes: [attribute('service.name', 'field-and-found-session-07')] },
          scopeSpans: [{ scope: { name: 'field-and-found' }, spans: [span] }]
        }] }),
        redirect: 'error',
        signal: AbortSignal.timeout(3000)
      });
      if (response.ok) return 'sent';
      console.warn('Langfuse trace export returned HTTP ' + response.status);
    } catch {
      console.warn('Langfuse trace export failed.');
    }
    return 'failed';
  };
}

export function createTraceHandler(origin, env, send = fetch) {
  const exportTrace = createLangfuseExporter(env, send);
  return async request => {
    if (request.method !== 'POST' || request.headers.get('Origin') !== origin) {
      return new Response(null, { status: 403 });
    }
    if (!env.LANGFUSE_PUBLIC_KEY || !env.LANGFUSE_SECRET_KEY) return new Response(null, { status: 204 });
    const body = new URLSearchParams(await request.text());
    const record = body.get('record');
    const durationMs = Number(body.get('durationMs'));
    if (!/^(none|[1-6])$/.test(record) || !body.has('durationMs') ||
        !Number.isFinite(durationMs) || durationMs < 0 || durationMs > 60_000) {
      return new Response(null, { status: 400 });
    }
    const matched = record !== 'none';
    const steps = ['Choose a path · read', matched ? 'Read the question · match' : 'Read the question · no match',
      matched ? 'Return the saved answer' : 'Return a no-match reply'];
    const status = await exportTrace({
      traceId: randomBytes(16).toString('hex'), durationMs, steps, mode: 'practice',
      source: matched ? 'session_6_practice_questions · ID ' + record : null
    });
    return new Response(null, { status: status === 'failed' ? 502 : 204 });
  };
}
