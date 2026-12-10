// Narrative R1 · the pages in order. Each scene module mounts its own figure and answers setStep.
import { createDeck } from './deck.js';
import { mountLoop } from './loop.js';
import { mountTools } from './tools.js';
import { mountKnowledge } from './knowledge.js';
import { mountLLM } from './llm.js';
import { mountDemo } from './demo.js';
import { mountConclusion } from './conclusion.js';
import { NOTES } from './notes.js';

const $ = (s) => document.querySelector(s);
const loopRoot = $('#loop-scene'), loop = mountLoop($('#loop-fig'));
const tools = mountTools($('#tools')), knowledge = await mountKnowledge($('#knowledge')), llm = await mountLLM($('#llm')), demo = await mountDemo($('#demo')), end = await mountConclusion($('#conclusion'));

const scenes = [
  { id: 'workflow', n: '01', label: 'Workflow', title: 'Landscape workflow', anchor: $('#workflow'), root: loopRoot, steps: 5, dwell: [1500, 3200, 4300, 4300],
    enter() { loopRoot.dataset.mode = 'workflow'; }, setStep: (i, o) => loop.workflow(i, o), leave: () => loop.stop() },
  { id: 'position', n: '02', label: 'Position', title: 'Research position', anchor: $('#position'), root: loopRoot, steps: 4, dwell: [2600, 3400, 4200],
    enter() { loopRoot.dataset.mode = 'position'; }, setStep: (i, o) => loop.position(i, o), leave: () => loop.stop() },
  { id: 'tools', n: '03', label: 'Tool reuse', title: 'Tool reuse', anchor: $('#tools'), root: $('#tools'), steps: 3, dwell: [1800, 2600], setStep: tools.setStep, leave: tools.leave },
  { id: 'knowledge', n: '03', label: 'Knowledge reuse', title: 'Knowledge reuse', anchor: $('#knowledge'), root: $('#knowledge'), steps: 4, dwell: [1800, 2400, 4200], setStep: knowledge.setStep },
  { id: 'llm', n: '04', label: 'LLM', title: 'LLM', anchor: $('#llm'), root: $('#llm'), steps: 6, dwell: [2600, 4600, 3400, 5200, 4200], setStep: llm.setStep, enter: llm.enter, replay: llm.replay, leave: llm.leave },
  { id: 'demo', n: '', label: 'Demo', title: 'UBC Main Mall', anchor: $('#demo'), root: $('#demo'), steps: 1, setStep: demo.setStep, leave: demo.leave },
  { id: 'conclusion', n: '05', label: 'Designer-led', title: 'AI-assisted planting design', anchor: $('#conclusion'), root: $('#conclusion'), steps: 4, dwell: [2600, 5200, 3400], setStep: end.setStep },
];
scenes.forEach((s) => Object.assign(s, NOTES[s.id] || {}));
const deck = createDeck(scenes);
loop.onHand = () => deck.hold();
window.NARRATIVE = deck;
