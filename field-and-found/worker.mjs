const answerPrices = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

function lookupAnswer(query) {
  const term = query.trim().toLowerCase();
  const matches = products.filter(product => matchesQuery(product, term)).map(product => ({
    question: product.name,
    answer: answerPrices.format(product.price)
  }));
  return { matches, message: matches.length ? '' : 'No products match.' };
}

async function practiceQuestions(request) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const token = request.headers.get('Cookie')?.split('; ').find(cookie => cookie.startsWith(authCookie + '='))?.slice(authCookie.length + 1);
  const signIn = () => Response.json({ error: 'Sign in to use the practice chat.' }, { status: 401, headers });
  if (!token) return signIn();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const endpoint = new URL('/rest/v1/session_6_practice_questions', authUrl);
    endpoint.search = new URLSearchParams({ select: 'position:ID,question,answer', order: 'ID.asc', limit: '6' });
    const response = await fetch(endpoint.href, {
      headers: { apikey: authKey, Authorization: 'Bearer ' + token },
      redirect: 'manual',
      signal: controller.signal
    });
    if (response.status === 401 || response.status === 403) return signIn();
    if (!response.ok) throw new Error('Supabase returned HTTP ' + response.status);
    return Response.json(await response.json(), { headers });
  } catch (error) {
    console.error('Practice questions request failed:', error.name, error.message);
    return Response.json({ error: 'The practice chat is temporarily unavailable.' }, { status: 503, headers });
  } finally {
    clearTimeout(timer);
  }
}

export default {
  fetch(request) {
    const url = new URL(request.url);
    if (authPaths.has(url.pathname)) return handleAuth(request, url);
    if (url.pathname === '/mcp') return handleMcp(request, lookupAnswer);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed.', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    if (url.pathname === '/api/answers') {
      const query = url.searchParams.get('q');
      const valid = url.searchParams.size === 1 && validQuery(query);
      const headers = { 'Cache-Control': 'private, no-store' };
      if (request.method === 'HEAD') {
        return new Response(null, { status: valid ? 200 : 400, headers });
      }
      return valid
        ? Response.json(lookupAnswer(query), { headers })
        : Response.json({ error: 'Send only q, with 1 to 80 characters of text.' }, { status: 400, headers });
    }

    if (url.pathname === '/api/practice-questions') {
      return request.method === 'GET'
        ? practiceQuestions(request)
        : new Response(null, { status: 405, headers: { Allow: 'GET' } });
    }

    const asset = storefrontAssets[url.pathname];
    if (!Object.hasOwn(storefrontAssets, url.pathname)) {
      return new Response('Not found.', { status: 404 });
    }
    return new Response(request.method === 'HEAD' ? null : asset.body, {
      headers: { 'Content-Type': asset.contentType, 'Cache-Control': 'private, no-store' }
    });
  }
};
