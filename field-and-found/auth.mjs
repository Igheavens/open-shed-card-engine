const authUrl = 'https://wklnabvqeiziuddmbbcj.supabase.co/auth/v1';
const authKey = 'sb_publishable_gG6RFBTZZqybPbIqyUpp8g_AFJ3577T';
const authCookie = '__Host-field-found-session';
const authPaths = new Set(['/sign-in', '/account', '/sign-out']);

function authRequest(path, options = {}, token) {
  const headers = new Headers(options.headers);
  headers.set('apikey', authKey);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  // Workers support manual redirects. Never forward credentials to a redirect target.
  return fetch(authUrl + path, { ...options, headers, redirect: 'manual' });
}

function sessionCookie(value, age) {
  return authCookie + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + age;
}

function authRedirect(location, cookie) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'private, no-store' });
  if (cookie) headers.set('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

function authPage(title, content, status = 200, head = false) {
  return new Response(head ? null : `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | Field &amp; Found</title><link rel="stylesheet" href="/shop.css"></head>
<body><div class="top">THE EVERYDAY DEPARTMENT STORE</div>
<main class="account-panel"><a class="brand" href="/">Field<span>&amp;</span>Found<span>.</span></a>
<h1>${title}</h1>${content}</main></body></html>`, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

function signInPage(message = '', status = 200, head = false) {
  return authPage('Sign in', `${message ? '<p role="alert">' + message + '</p>' : ''}
<form action="/sign-in" method="post">
<label>Email <input name="email" type="email" autocomplete="username" required maxlength="254"></label>
<label>Password <input name="password" type="password" autocomplete="current-password" required maxlength="1024"></label>
<button class="primary" type="submit">Sign in</button>
</form>`, status, head);
}

async function handleAuth(request, url) {
  const { pathname } = url;
  const method = request.method;
  const allowed = pathname === '/account' ? 'GET, HEAD' : pathname === '/sign-out' ? 'POST' : 'GET, HEAD, POST';
  if (!allowed.split(', ').includes(method)) {
    return new Response(null, { status: 405, headers: { Allow: allowed } });
  }

  const token = request.headers.get('Cookie')?.split('; ').find(cookie => cookie.startsWith(authCookie + '='))?.slice(authCookie.length + 1);
  if (method === 'POST' && request.headers.get('Origin') !== url.origin) {
    return new Response('Forbidden.', { status: 403 });
  }

  try {
    if (pathname === '/sign-out') {
      if (token) await authRequest('/logout?scope=local', { method: 'POST' }, token);
      return authRedirect('/sign-in', sessionCookie('', 0));
    }

    if (pathname === '/account') {
      if (!token) return authRedirect('/sign-in');
      const response = await authRequest('/user', {}, token);
      if (response.status === 401 || response.status === 403) return authRedirect('/sign-in', sessionCookie('', 0));
      if (!response.ok) throw new Error('Account verification failed');
      const user = await response.json();
      if (!user.id || user.is_anonymous) return authRedirect('/sign-in', sessionCookie('', 0));
      const email = String(user.email ?? '').replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]);
      return authPage('Your account', `<p>Signed in as <strong>${email}</strong></p>
<form action="/sign-out" method="post"><button class="primary">Sign out</button></form>
<p><a href="/">Continue shopping</a></p>`, 200, method === 'HEAD');
    }

    if (method !== 'POST') return signInPage('', 200, method === 'HEAD');
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/x-www-form-urlencoded') {
      return signInPage('Submit the sign-in form to continue.', 415);
    }
    const fields = new URLSearchParams(await request.text());
    const email = fields.get('email')?.trim();
    const password = fields.get('password');
    if (!email || email.length > 254 || !password || password.length > 1024) {
      return signInPage('Enter your email and password.', 400);
    }

    const response = await authRequest('/token?grant_type=password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    if (response.status === 429) return signInPage('Too many attempts. Try again in a few minutes.', 429);
    if ([400, 401, 422].includes(response.status)) return signInPage('Check your email and password and try again.', 401);
    if (!response.ok) throw new Error('Supabase token endpoint returned HTTP ' + response.status);

    const session = await response.json();
    if (!/^[A-Za-z0-9_.-]+$/.test(session.access_token ?? '') || !Number.isInteger(session.expires_in) || session.expires_in < 1) {
      throw new Error('Invalid session response');
    }
    return authRedirect('/account', sessionCookie(session.access_token, session.expires_in));
  } catch (error) {
    console.error('Field & Found Auth:', pathname, String(error));
    return authPage('Account service unavailable', '<p>Please try again shortly.</p><p><a href="/">Return to the store</a></p>', 503, method === 'HEAD');
  }
}
