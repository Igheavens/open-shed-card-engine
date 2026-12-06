import { Annotation, END, START, StateGraph } from '@langchain/langgraph';

const State = Annotation.Root({
  question: Annotation(),
  records: Annotation(),
  record: Annotation(),
  answer: Annotation(),
  source: Annotation(),
  steps: Annotation({ reducer: (previous, next) => [...previous, ...next], default: () => [] })
});

const normalize = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const readGraph = new StateGraph(State)
  .addNode('choose_path', () => ({ steps: ['Choose a path · read'] }))
  .addNode('read_question', ({ question, records }) => {
    const query = normalize(question);
    const record = records.find(item =>
      normalize(item.question) === query || String(item.position) === query ||
      'question ' + item.position === query);
    return { record: record ?? null, steps: [record ? 'Read the question · match' : 'Read the question · no match'] };
  })
  .addNode('saved_answer', ({ record }) => ({
    answer: record.answer,
    source: 'Supabase · session_6_practice_questions · ID ' + record.position,
    steps: ['Return the saved answer']
  }))
  .addNode('no_match', () => ({
    answer: "Sorry, I don't have an answer for that. Please ask another question.",
    source: null,
    steps: ['Return a no-match reply']
  }))
  .addEdge(START, 'choose_path')
  .addEdge('choose_path', 'read_question')
  .addConditionalEdges('read_question', ({ record }) => record ? 'saved_answer' : 'no_match',
    ['saved_answer', 'no_match'])
  .addEdge('saved_answer', END)
  .addEdge('no_match', END)
  .compile();

const EvidenceState = Annotation.Root({
  needsReview: Annotation(),
  department: Annotation(),
  ready: Annotation(),
  steps: Annotation({ reducer: (previous, next) => [...previous, ...next], default: () => [] })
});

export const evidenceGraph = new StateGraph(EvidenceState)
  .addNode('check_evidence', ({ needsReview }) => ({
    steps: ['Check evidence · ' + (needsReview ? 'needs review' : 'agrees')]
  }))
  .addNode('stop', () => ({ ready: false, steps: ['Stop before saved-record read'] }))
  .addNode('read_saved_record', async ({ department }) => {
    try {
      const response = await fetch('/api/local-proposals', { cache: 'no-store' });
      if (!response.ok) throw new Error('Saved practice record unavailable');
      const { record } = await response.json();
      const ready = record.label.trim().toLowerCase() === department;
      return { ready, steps: ['Read saved practice record · ' + (ready ? 'matches' : 'needs review')] };
    } catch {
      return { ready: false, steps: ['Read saved practice record · unavailable'] };
    }
  })
  .addNode('show_draft', () => ({ steps: ['Make read-only draft available'] }))
  .addEdge(START, 'check_evidence')
  .addConditionalEdges('check_evidence', ({ needsReview }) => needsReview ? 'stop' : 'read_saved_record', ['stop', 'read_saved_record'])
  .addConditionalEdges('read_saved_record', ({ ready }) => ready ? 'show_draft' : END, ['show_draft', END])
  .addEdge('stop', END)
  .addEdge('show_draft', END)
  .compile();
