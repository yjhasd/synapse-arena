import { elements, getReaction, petSkills } from './rules.js';

const hiddenCount = 12;
const ticks = 12;
const alphabet = Object.keys(elements);
const ids = Object.keys(petSkills);
const bounded = (n, min, max) => Math.max(min, Math.min(max, n));
const empty = () => Object.fromEntries(ids.map(id => [id, Array(hiddenCount).fill(0)]));
const synapse = (neuron, input) => 0.17 * Math.sin((neuron + 1) * 13 + (input + 1) * 7.17);

export function createBrain() {
  return { weights: empty(), traces: empty(), studied: 0 };
}

export function forget(brain) {
  for (const id of ids) {
    brain.weights[id] = brain.weights[id].map(weight => weight * 0.34);
    brain.traces[id].fill(0);
  }
  brain.studied = Math.floor(brain.studied / 2);
}

function encode(state, anchor) {
  const population = element => alphabet.map((id, i) => {
    if (!element) return 0.1;
    const difference = Math.abs(alphabet.indexOf(element) - i);
    return [1, 0.48, 0.15][Math.min(difference, 4 - difference)];
  });
  const band = fraction => [0.15, 0.5, 0.85].map(center => Math.max(0, 1 - Math.abs(fraction - center) * 2));
  return [
    ...population(state.history.at(-1)), ...population(state.history.at(-2)),
    ...ids.map(id => Number(id === state.lastSkill)),
    ...band(state.hp / 100), ...band(state.mp / 60),
    ...alphabet.map(id => id === anchor ? 0.8 : 0),
  ];
}

export function preference(brain, id) {
  return brain.weights[id].reduce((sum, weight) => sum + weight, 0) / hiddenCount;
}

export function predict(state, brain, wholeLoadout, intent, temperature) {
  const inputs = encode(state, intent.anchor);
  const last = alphabet.indexOf(state.history.at(-1));
  const spikes = Array.from({ length: hiddenCount }, (_, neuron) => {
    const excitation = bounded(inputs.reduce((value, signal, index) => value + signal * synapse(neuron, index), 0.31), 0.16, 0.91);
    let voltage = (neuron % 5) * 0.14;
    const events = [];
    for (let tick = 0; tick < ticks; tick += 1) {
      voltage += excitation;
      if (voltage >= 1) {
        events.push(tick);
        voltage -= 1;
      }
    }
    return events;
  });

  // Intrinsic drives encode survival and elemental tendencies. Synapse changes are learned online.
  const costExtra = intent.tool === 'urge' ? 5 : 0;
  const outputs = wholeLoadout.map(id => {
    const skill = petSkills[id];
    const base = skill.damage ? 0.83 + skill.damage * 0.01 : 0.1;
    const urgency = { charge: (1 - state.mp / 60) * 2.05, heal: (1 - state.hp / 100) ** 1.65 * 2.75, guard: state.hp < 40 ? 0.8 : 0.28, dodge: state.hp < 36 ? 1 : 0.35 }[id] ?? 0;
    const resonance = skill.damage && last >= 0 && alphabet[(last + 1) % 4] === skill.element ? 0.24 : 0;
    const learned = spikes.reduce((sum, events, index) => sum + events.length / ticks * brain.weights[id][index], 0) / 3;
    const guided = intent.tool === 'wager' && intent.target === id ? 0.72 : 0;
    const available = !state.frozen && !state.cooldowns[id] && state.mp >= skill.mana + costExtra;
    const reaction = getReaction(intent.anchor, id);
    // The coach sets the objective. The pet balances it against survival, resources and learned habits.
    const cooperation = reaction.kind === 'good' ? 0.66 : reaction.kind === 'bad' ? -0.49 : 0;
    const takeCover = intent.cover && ((id === 'charge' && state.mp < 29) || (id === 'heal' && state.hp < 68)) ? 0.76 : 0;
    const critical = id === 'heal' && state.hp <= 26 ? 0.85 : id === 'charge' && state.mp < 13 ? 0.84 : 0;
    const drive = base + urgency + resonance + learned + guided + critical + cooperation + takeCover - Number(state.lastSkill === id) * 0.23;
    return { id, available, drive, learned, reaction, rate: available ? bounded(drive / 3.1, 0.04, 1) : 0 };
  });

  const quiet = state.focus || intent.tool === 'inspect' || intent.tool === 'wager';
  const heat = Math.max(0.025, temperature * (quiet ? 0.53 : 1));
  const max = Math.max(...outputs.filter(output => output.available).map(output => output.drive));
  const scores = outputs.map(output => output.available ? Math.exp((output.drive - max) / heat) : 0);
  const total = scores.reduce((sum, value) => sum + value, 0);
  outputs.forEach((output, index) => { output.chance = total ? scores[index] / total : 0; });
  const comboChance = outputs.reduce((sum, output) => sum + (output.reaction.kind === 'good' ? output.chance : 0), 0);
  return { outputs, spikes, heat, comboChance };
}

export function selectSkill(prediction, random) {
  // Independent temperature noise sets membrane race order. The first spike inhibits all rivals.
  let winner = null;
  let first = -Infinity;
  for (const output of prediction.outputs) {
    if (!output.available) continue;
    const noise = -Math.log(-Math.log(bounded(random(), 1e-9, 1 - 1e-9)));
    const activation = output.drive + prediction.heat * noise;
    if (activation > first) {
      first = activation;
      winner = output.id;
    }
  }
  return winner ? { id: winner, tick: bounded(Math.round(10 - first * 2.1), 2, 10) } : null;
}

export function learn(brain, prediction, spike, reward, options = {}) {
  const scale = (brain.studied < 8 ? 0.2 : Math.max(0.055, 0.2 / (1 + (brain.studied - 8) / 14))) * (options.focus ? 2 : 1);
  for (const [id, weights] of Object.entries(brain.weights)) {
    for (let neuron = 0; neuron < weights.length; neuron += 1) {
      let trace = brain.traces[id][neuron] * 0.73;
      if (spike?.id === id) {
        const post = spike.tick;
        const local = prediction.spikes[neuron].reduce((sum, pre) => {
          const delta = post - pre;
          return sum + (delta >= 0 ? 1 : -0.58) * Math.exp(-Math.abs(delta) / 2.6);
        }, 0);
        trace += local * (options.guided ? 1.25 : 1);
      }
      brain.traces[id][neuron] = trace;
      weights[neuron] = bounded(weights[neuron] + scale * bounded(reward / 24, -1.2, 1.6) * trace, -2.3, 2.3);
    }
  }
  if (spike) brain.studied += 1;
}
