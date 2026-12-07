import { readGraph } from '/read-graph.js';
import { products } from '/catalogue.mjs';

const chat = document.querySelector('#practice-chat');
const status = document.querySelector('#practice-status');
const signIn = document.querySelector('#practice-sign-in');
const prompts = document.querySelector('#practice-prompts');
const messages = document.querySelector('#practice-messages');
const form = document.querySelector('#practice-form');
const input = document.querySelector('#practice-question');
let questions;
let signedOutPractice = false;
let loading = false;
document.querySelector('a[href="#practice-chat"]').addEventListener('click', () => {
  chat.open = true;
});

function addMessage(speaker, text) {
  const message = document.createElement('p');
  const label = document.createElement('strong');
  label.textContent = speaker + ' ';
  message.append(label, text);
  messages.append(message);
  messages.scrollTop = messages.scrollHeight;
}

const demoQuestions = [
  'How much does the Woven Cotton Throw cost?',
  'What time does the Field & Found store close on Sundays?'
];

function addPrompt(question) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = question;
  button.addEventListener('click', () => ask(question));
  prompts.append(button);
}

async function ask(question) {
  addMessage('You', question);
  try {
    if (signedOutPractice) {
      const product = products.find(item => item.id === 'woven');
      const isPriceQuestion = /\b(?:how much|price|cost)\b/i.test(question);
      const match = product && isPriceQuestion && /\bwoven cotton throw\b/i.test(question);
      const price = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
      addMessage('Field & Found', match ? price.format(product.price) : "Sorry, I don't have an answer for that. Please ask another question.");
      addMessage('Source', match ? 'Fictional storefront catalogue · ' + product.id : 'No matching record');
      addMessage('Data mode', 'Signed-out classroom practice');
      return;
    }
    if (!questions) {
      addMessage('Field & Found', 'Sign in to read saved answers.');
      return;
    }
    if (location.hostname === '127.0.0.1') {
      const response = await fetch('/api/session9-chat', { method: 'POST', body: question });
      if (response.status === 502) {
        const failure = await response.json().catch(() => null);
        if (failure?.error === 'OpenAI API quota unavailable.') {
          addMessage('Field & Found', 'Live Chat is temporarily unavailable because the OpenAI API quota has been reached. Signed-out classroom practice is available.');
          return;
        }
      }
      if (!response.ok && response.status !== 404 && response.status !== 405) throw new Error('Live chat failed');
      if (response.ok) {
        const live = await response.json();
        if (live.mode === 'live') {
          addMessage('Field & Found', live.answer);
          addMessage('Source', live.source ?? 'No matching record');
          addMessage('Data mode', 'Live OpenAI · Supabase read-only');
          addMessage('OPENAI_MODEL', live.selectedModel);
          addMessage('Reported model', live.reportedModel);
          addMessage('Local server trace ID', live.traceId);
          addMessage('LangGraph steps', live.steps.join(' → '));
          addMessage('Langfuse export', live.langfuse);
          return;
        }
      }
    }
    const startedAt = performance.now();
    const result = await readGraph.invoke({ question, records: questions });
    const durationMs = performance.now() - startedAt;
    addMessage('Field & Found', result.answer);
    addMessage('Source', result.source ?? 'No matching record');
    addMessage('Data mode', 'Practice · Supabase read-only');
    addMessage('LangGraph steps', result.steps.join(' → '));
    if (location.hostname === '127.0.0.1') {
      void fetch('/api/local-traces', {
        method: 'POST',
        body: new URLSearchParams({ record: result.record?.position ?? 'none', durationMs })
      }).catch(() => {});
    }
  } catch {
    addMessage('Field & Found', 'The question could not be checked. Please try again.');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Retry';
    retry.addEventListener('click', async () => {
      retry.disabled = true;
      try {
        await ask(question);
      } finally {
        retry.remove();
      }
    }, { once: true });
    messages.lastElementChild.append(' ', retry);
  }
}

chat.addEventListener('toggle', async () => {
  if (!chat.open || questions || signedOutPractice || loading) return;
  loading = true;
  status.textContent = 'Loading practice questions…';
  signIn.hidden = true;
  try {
    const response = await fetch('/api/practice-questions');
    if (response.status === 401) {
      signedOutPractice = true;
      status.textContent = 'Classroom practice uses the fictional storefront catalogue. Sign in for Supabase and live model checks.';
      demoQuestions.forEach(addPrompt);
      signIn.hidden = false;
      form.hidden = false;
      return;
    }
    if (!response.ok) throw new Error('Practice questions unavailable');
    const rows = await response.json();
    if (rows.length !== 6) throw new Error('Practice questions missing');
    questions = rows;
    questions.forEach(item => addPrompt(item.question));
    status.textContent = 'Choose a question or enter its number (1–6).';
    form.hidden = false;
  } catch {
    status.textContent = 'Could not load the questions. Close and reopen to retry.';
  } finally {
    loading = false;
  }
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question) return;
  ask(question);
  form.reset();
});
