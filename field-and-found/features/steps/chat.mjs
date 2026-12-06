import assert from 'node:assert/strict';
import { After, AfterAll, Before, BeforeAll, Given, Then, When, setDefaultTimeout } from '@cucumber/cucumber';
import { chromium } from 'playwright';
import app from '../../dist/server/index.js';

const origin = 'http://127.0.0.1:8805';
const knownQuestion = 'How much does the Woven Cotton Throw cost?';
const sampleRecords = Array.from({ length: 6 }, (_, index) => ({
  position: index + 1,
  question: index === 5 ? knownQuestion : 'Sample question ' + (index + 1),
  answer: index === 5 ? '£36.' : 'Sample answer ' + (index + 1)
}));
let browser;

setDefaultTimeout(15000);
BeforeAll(async () => {
  browser = await chromium.launch({ args: ['--disable-background-networking', '--disable-component-update', '--disable-sync'] });
});
AfterAll(async () => { await browser?.close(); });

Before(async function () {
  this.requests = [];
  this.context = await browser.newContext({ serviceWorkers: 'block' });
  this.page = await this.context.newPage();
  this.messages = this.page.getByRole('log', { name: 'Conversation' });
  this.retry = this.page.getByRole('button', { name: 'Retry', exact: true });
  await this.context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/practice-questions') return route.fulfill({ json: sampleRecords });
    if (url.pathname === '/api/local-traces') return route.fulfill({ status: 204 });
    if (url.pathname === '/api/session9-chat') {
      const status = this.simulateOutage && this.requests.length === 0 ? 503 : 200;
      this.requests.push({ method: request.method(), question: request.postData(), status });
      if (this.simulateOutage && status === 200) await this.retryGate;
      return route.fulfill({ status, json: status === 503 ? { error: 'Simulated outage' } : { mode: 'practice' } });
    }
    const response = await app.fetch(new Request(url, { method: request.method() }));
    return route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: Buffer.from(await response.arrayBuffer())
    });
  });
});

After(async function () {
  this.releaseRetry?.();
  await this.context?.close();
});

Given('Field & Found Chat is open against an isolated sample-data service', async function () {
  await this.page.goto(origin, { waitUntil: 'domcontentloaded' });
  await this.page.getByRole('link', { name: 'Chat', exact: true }).click();
  await this.page.getByRole('button', { name: knownQuestion, exact: true }).waitFor();
});

Given('sample record {int} contains the Woven Cotton Throw price of £{int}', function (id, price) {
  assert.deepEqual(sampleRecords.find(row => row.position === id), {
    position: id, question: knownQuestion, answer: '£' + price + '.'
  });
});

Given('no sample record contains Sunday closing hours', function () {
  assert.ok(sampleRecords.every(row => !/sunday/i.test(row.question)));
});

Given('the sample service returns HTTP 503 for the first request only', function () {
  this.simulateOutage = true;
  this.retryGate = new Promise(resolve => { this.releaseRetry = resolve; });
});

When('I ask {string}', async function (question) {
  await this.page.getByRole('textbox', { name: 'Your question' }).fill(question);
  await this.page.getByRole('button', { name: 'Ask', exact: true }).click();
});

Then('Chat displays {string}', async function (reply) {
  await this.messages.getByText('Field & Found ' + reply, {
    exact: reply !== 'The question could not be checked. Please try again.'
  }).waitFor();
});

Then('the source is {string}', async function (source) {
  await this.messages.getByText('Source ' + source, { exact: true }).waitFor();
});

Then('the source line says {string}', async function (source) {
  await this.messages.getByText('Source ' + source, { exact: true }).waitFor();
});

Then('no Retry button is shown', async function () {
  assert.equal(await this.retry.count(), 0);
});

Then('no answer or source is shown for that attempt', async function () {
  assert.deepEqual(await this.messages.locator('p').allTextContents(), [
    'You ' + knownQuestion,
    'Field & Found The question could not be checked. Please try again. Retry'
  ]);
  assert.deepEqual(this.requests, [{ method: 'POST', question: knownQuestion, status: 503 }]);
});

When('I click Retry without retyping the question', async function () {
  await this.retry.click();
});

Then('Retry is disabled while the request is pending', async function () {
  assert.equal(await this.retry.isEnabled(), false);
});

Then('exactly one retry sends the original question and receives HTTP 200', async function () {
  const response = this.page.waitForResponse(response =>
    response.url() === origin + '/api/session9-chat' && response.status() === 200,
  );
  this.releaseRetry();
  await response;
  await this.retry.waitFor({ state: 'detached' });
  assert.deepEqual(this.requests, [
    { method: 'POST', question: knownQuestion, status: 503 },
    { method: 'POST', question: knownQuestion, status: 200 }
  ]);
});
