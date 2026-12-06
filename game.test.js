import assert from 'node:assert/strict';
import test from 'node:test';
import { createBrain, learn, predict } from './brain.js';
import { accuracy, act, advance, beginBattle, compatible, createRun, exportPet, importPet, playerPrediction, resetWeights, sentinelIntent } from './game.js';
import { defaultPet, elements, getReaction, petSkills, stages } from './rules.js';

function bestAnchor(id) {
  return Object.keys(elements).filter(anchor => getReaction(anchor, id).kind === 'good')
    .sort((a, b) => getReaction(b, id).factor - getReaction(a, id).factor)[0];
}

function coach(run) {
  if (run.battle.frozen) return {};
  const choices = playerPrediction(run).outputs.filter(o => o.available).sort((a, b) => b.chance - a.chance);
  if (!choices.length) return {};
  const [first] = choices;
  const anchor = bestAnchor(first.id);
  if (!run.battle.toolCooldowns.wager && (!anchor || first.chance < 0.55)) {
    const active = choices.find(o => petSkills[o.id].damage && petSkills[o.id].element);
    if (active && (petSkills[active.id].mana * 2 <= run.battle.mp || first.id !== 'charge')) {
      return { anchor: bestAnchor(active.id), tool: 'wager', target: active.id };
    }
  }
  return { anchor: anchor ?? 'stone' };
}

test('all configured elemental pairs resolve deterministically', () => {
  assert.equal(getReaction('fire', 'surge').factor, 1.8);
  assert.equal(getReaction('water', 'surge').stun, true);
  assert.equal(getReaction('water', 'flash').delay, true);
  assert.equal(getReaction('volt', 'ember').self, 0.05);
  assert.equal(getReaction('fire', 'flash').self, 0.08);
  assert.equal(getReaction('water', 'ember').jam, 1);
  assert.equal(getReaction('volt', 'surge').freeze, true);
  assert.equal(getReaction('volt', 'flash').name, '白挂');
  for (const id of Object.keys(petSkills)) assert.equal(getReaction('stone', id).name, '锚定');
  assert.equal(compatible(['volt', 'stone'], ['surge', 'flash', 'guard']), false);
});

test('the brain fires and delayed reward can change an earlier skill', () => {
  const brain = createBrain();
  const prediction = predict({ hp: 100, mp: 60, history: [], cooldowns: {} }, brain, defaultPet, {}, 0.16);
  assert.equal(prediction.spikes.length, 12);
  assert(prediction.spikes.every(train => train.length > 0));
  learn(brain, prediction, { id: 'surge', tick: 7 }, 0);
  assert(brain.traces.surge.some(Boolean));
  learn(brain, prediction, { id: 'flash', tick: 5 }, 22);
  assert(brain.weights.surge.some(Boolean));
  assert(brain.weights.flash.some(Boolean));
  assert(brain.weights.guard.every(value => value === 0));
});

test('the pet responds to the chosen anchor and conserves mana when it cannot afford the combo', () => {
  const run = createRun({ seed: 0 });
  beginBattle(run);
  const neutral = playerPrediction(run);
  const fire = playerPrediction(run, { anchor: 'fire' });
  const water = playerPrediction(run, { anchor: 'water' });
  const chance = (prediction, id) => prediction.outputs.find(output => output.id === id).chance;
  assert(chance(fire, 'surge') > chance(neutral, 'surge'));
  assert(chance(fire, 'flash') < chance(neutral, 'flash'));
  assert(chance(water, 'flash') > chance(fire, 'flash'));
  assert.equal(water.comboChance, chance(water, 'surge') + chance(water, 'flash'));
  assert.equal(act(run, { anchor: 'fire' }).skill, 'surge');
  assert.equal(act(run, { anchor: 'water' }).chain, true);

  run.battle.mp = 5;
  const tired = playerPrediction(run, { anchor: 'water' });
  assert.equal(tired.comboChance, 0);
  assert(chance(tired, 'charge') > 0.9);
});

test('rest raises focus, and Boss cannot be defeated without meeting the resonance gate', () => {
  const run = createRun({ race: true, seed: 0 });
  beginBattle(run);
  const event = act(run, { rest: true });
  assert(event.rest && event.incoming > 0);
  assert(run.battle.focus);
  assert(playerPrediction(run).heat < run.temperature);
  run.battle.enemy = 1;
  const hit = act(run, { anchor: 'stone', tool: 'wager', target: 'ember' });
  assert.equal(hit.damage, 0);
  assert.equal(run.battle.enemy, 1);
  assert.equal(run.phase, 'battle');
});

test('the sentinel telegraph stays stable and exposes three distinct tactical responses', () => {
  const battle = seed => { const run = createRun({ seed }); beginBattle(run); return run; };
  const find = type => {
    for (let seed = 0; seed < 50; seed += 1) if (sentinelIntent(battle(seed)).move.telegraph === type) return seed;
    assert.fail(`No seed for ${type}`);
  };
  const heavy = find('heavy');
  const run = battle(heavy);
  const warning = sentinelIntent(run);
  assert.deepEqual(sentinelIntent(run), warning);
  const taken = act(battle(heavy), { tool: 'wager', target: 'ember' });
  const guarded = act(run, { anchor: 'stone', tool: 'wager', target: 'ember' });
  assert.equal(guarded.announcedMove, warning.move.name);
  assert.equal(guarded.sentinelOutcome, 'guard');
  assert.equal(guarded.incoming + guarded.blocked, taken.incoming);
  assert.equal(guarded.incoming, 11);

  const delayed = battle(heavy);
  const shock = act(delayed, { anchor: 'water', tool: 'wager', target: 'flash' });
  assert.equal(shock.sentinelOutcome, 'delay');
  assert.equal(shock.incoming, 0);
  assert.equal(sentinelIntent(delayed).delayed, true);
  assert.equal(sentinelIntent(delayed).move.name, warning.move.name);
  assert.equal(act(delayed, { anchor: 'water' }).sentinelOutcome, 'interrupt');

  const vent = battle(find('vent'));
  const steam = act(vent, { anchor: 'fire', tool: 'wager', target: 'surge' });
  assert.equal(steam.sentinelOutcome, 'vent');
  assert.equal(steam.damage, 40);
  const fast = act(battle(find('quick')), { anchor: 'water', tool: 'wager', target: 'surge' });
  assert.equal(fast.sentinelOutcome, 'quick');
  assert.equal(fast.incoming, 14);
});

test('the sentinel reads a delayed attack from an older save', () => {
  const run = createRun({ seed: 0 });
  beginBattle(run);
  run.battle.bossDelay = { name: '熔核撞击', element: 'fire', damage: 10, score: 66 };
  const warning = sentinelIntent(run);
  assert.equal(warning.move.telegraph, 'heavy');
  const event = act(run, { rest: true });
  assert.equal(event.incoming, warning.move.damage);
});

test('default loadout can finish 128 full campaigns by reading the sentinel without pet predictions', () => {
  const tactics = ['water', 'fire', 'water', 'volt'];
  for (let seed = 0; seed < 128; seed += 1) {
    const run = createRun({ seed });
    for (const [index, stage] of stages.entries()) {
      if (run.phase === 'diagnosis') {
        const altered = run.altered;
        assert(altered);
        const before = [...run.brain.weights[altered]];
        assert(resetWeights(run));
        assert.deepEqual(run.brain.weights[altered], before.map(weight => weight * 0.34));
      }
      assert(beginBattle(run));
      for (let turn = 0; turn < 30 && run.phase === 'battle'; turn += 1) {
        let anchor = tactics[turn % tactics.length];
        if (index === 0) {
          const { move } = sentinelIntent(run);
          anchor = run.battle.mp < 25 ? 'stone' : move.telegraph === 'heavy' ? 'water' : 'fire';
        }
        act(run, run.battle.frozen ? {} : { anchor });
      }
      assert.equal(run.phase, index === 3 ? 'won' : 'cleared', `Seed ${seed}, stage ${index + 1}`);
      if (stage.gate) assert(accuracy(run.battle) >= stage.gate);
      advance(run);
    }
  }
});

test('pet codes round-trip weights and privacy, and race attempts share a fixed starting point', () => {
  const story = createRun({ seed: 4 });
  beginBattle(story);
  act(story, coach(story));
  const code = exportPet(story, false, true);
  const imported = importPet(code);
  assert(!imported.visible);
  assert(imported.altered);
  assert.notDeepEqual(imported.brain.weights, story.brain.weights);
  assert.deepEqual(importPet(exportPet(story, true, false)).brain.weights, story.brain.weights);
  assert.throws(() => importPet('S1.invalid'));
  const racer = createRun(imported);
  assert(resetWeights(racer));
  assert.equal(racer.maintenanceSeconds, 10);
  beginBattle(racer, 1000);
  const initial = structuredClone(racer.brain);
  const event = act(racer, coach(racer), 1200);
  racer.phase = 'lost';
  beginBattle(racer, 2000);
  assert.deepEqual(racer.brain, initial);
  assert.deepEqual(act(racer, coach(racer), 2200), event);
  for (let turn = 0; turn < 60 && racer.phase === 'battle'; turn += 1) act(racer, coach(racer), 3310);
  assert.equal(racer.phase, 'won');
  assert.equal(racer.seconds, 11.3);
});
