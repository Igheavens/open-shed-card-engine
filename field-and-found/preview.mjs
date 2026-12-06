import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import app from './dist/server/index.js';
import { createProposalHandler } from './proposal-practice.mjs';
import { createLangfuseExporter, createTraceHandler } from './langfuse.mjs';
import { createSession9Chat } from './session9-chat.mjs';

const port = Number(process.argv[2] ?? 8777);
const origin = 'http://127.0.0.1:' + port;
const reviewerCode = process.env.FIELD_FOUND_REVIEWER_CODE || randomBytes(12).toString('hex');
const reviewProposal = createProposalHandler(origin, { reviewerCode });
const recordTrace = createTraceHandler(origin, process.env);
const session9Chat = createSession9Chat({
  app, origin, model: process.env.OPENAI_MODEL, apiKey: process.env.OPENAI_API_KEY,
  exportTrace: createLangfuseExporter(process.env)
});
createServer(async (incoming, outgoing) => {
  try {
    const hasBody = !['GET', 'HEAD'].includes(incoming.method);
    const request = new Request(origin + incoming.url, {
      method: incoming.method,
      headers: incoming.headers,
      ...(hasBody ? { body: Readable.toWeb(incoming), duplex: 'half' } : {})
    });
    let response;
    switch (incoming.url) {
      case '/api/local-proposals': response = await reviewProposal(request); break;
      case '/api/local-traces': response = await recordTrace(request); break;
      case '/api/session9-chat': response = await session9Chat(request); break;
      default: response = await app.fetch(request);
    }
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    outgoing.writeHead(500).end('The local preview could not complete this request.');
  }
}).listen(port, '127.0.0.1', () => console.log('Field & Found practice preview: ' + origin));
