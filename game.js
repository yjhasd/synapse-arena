import { createBrain, forget, learn, predict, selectSkill } from './brain.js';
import { coachSkills, defaultCoach, defaultPet, elements, getReaction, petSkills, sentinelGuard, sentinelVent, stages } from './rules.js';

export const MAX_HP = 100;
export const MAX_MP = 60;
export const RACE_SEED = 140267;
const clip = (value, max) => Math.min(max, Math.max(0, value));

function stream(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6D2B79F5) >>> 0;
    let t = Math.imul(value ^ (value >>> 15), value | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = () => Math.floor(Math.random() * 0x100000000);
export const accuracy = battle => battle.guesses.filter(Boolean).length / (battle.guesses.length || 1);

export function validLoadout(list, pool, check = () => true) {
  return Array.isArray(list) && list.length === 5 && new Set(list).size === 5 && list.every(id => typeof id === 'string' && Object.hasOwn(pool, id)) && check(list);
}

export const validCoach = list => validLoadout(list, coachSkills, ids => ids.some(id => ['fire', 'water', 'volt'].includes(id)));
export const validPet = list => validLoadout(list, petSkills, ids => ids.some(id => petSkills[id].damage && petSkills[id].element));
export const compatible = (coach, loadout) => coach.some(anchor => loadout.some(skill => getReaction(anchor, skill).kind === 'good'));

export function createRun(options = {}) {
  const seed = options.seed ?? newSeed();
  return {
    seed, stage: options.race ? 3 : 0, phase: 'ready', race: !!options.race,
    coach: [...(options.coach ?? defaultCoach)], loadout: [...(options.loadout ?? defaultPet)],
    brain: options.brain ? structuredClone(options.brain) : createBrain(), raceStart: null,
    temperature: options.temperature ?? 0.16, visible: options.visible ?? true,
    altered: options.altered ?? null, totalTurns: 0, startedAt: null, seconds: 0,
    maintenanceSeconds: 0, battle: null,
  };
}

export function beginBattle(run, now = Date.now()) {
  if (!['ready', 'lost'].includes(run.phase)) return false;
  run.battle = {
    turn: 1, hp: MAX_HP, mp: MAX_MP, enemy: stages[run.stage].hp, history: [],
    cooldowns: {}, toolCooldowns: {}, guesses: [], lastSkill: null, bossMove: null, bossDelay: null,
    expose: false, shield: false, frozen: false, focus: false, streak: 0, link: 0,
    skillsSeen: {}, anchorsSeen: {}, lastEvent: null, log: [], reactionCounts: {},
  };
  if (run.race) {
    if (run.raceStart) run.brain = structuredClone(run.raceStart);
    else run.raceStart = structuredClone(run.brain);
    run.startedAt = now;
    run.seconds = 0;
    run.totalTurns = 0;
  }
  run.phase = 'battle';
  return true;
}

export function bossOdds(run) {
  const { battle: b, stage } = run;
  return stages[stage].moves.map((move, index) => {
    let score = move.weight;
    if (stage === 1 && b && Math.floor((b.turn - 1) / 2) % 2) score = [21, 65, 14][index];
    if (stage === 2 && move.punish && b?.lastSkill) score += Math.min(52, (b.skillsSeen[b.lastSkill] ?? 1) * 13);
    if (stage === 3 && b && move.punish) score += Math.min(75, Math.max(0, ...Object.values(b.anchorsSeen)) * 11);
    return { ...move, score };
  });
}

function chooseBoss(run, random) {
  const moves = bossOdds(run);
  let roll = random() * moves.reduce((sum, move) => sum + move.score, 0);
  return moves.find(move => (roll -= move.score) < 0) ?? moves.at(-1);
}

function battleSeed(run) {
  return (run.seed + Math.imul(run.stage, 0x9E3779B9) + Math.imul(run.battle.turn, 0x192ED69B)) >>> 0;
}

function delayedAttack(run) {
  const pending = run.battle.bossDelay;
  if (run.stage !== 0 || !pending || pending.telegraph) return pending;
  return stages[0].moves.find(move => move.element === pending.element) ?? null;
}

export function sentinelIntent(run) {
  if (run.stage !== 0 || run.phase !== 'battle') return null;
  const pending = delayedAttack(run);
  const move = pending ?? chooseBoss(run, stream(battleSeed(run)));
  return { move, delayed: Boolean(pending) };
}

const dominant = counts => Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
const tickDown = counts => Object.fromEntries(Object.entries(counts).flatMap(([id, n]) => n > 1 ? [[id, n - 1]] : []));

export function playerPrediction(run, intent = {}) {
  const b = run.battle ?? { history: [], hp: MAX_HP, mp: MAX_MP, cooldowns: {} };
  const cover = run.stage === 0 && intent.anchor === 'stone';
  return predict(b, run.brain, run.loadout, { ...intent, cover }, run.temperature);
}

export function act(run, intent = {}, now = Date.now()) {
  if (run.phase !== 'battle') return null;
  const b = run.battle;
  const stage = stages[run.stage];
  const { anchor, tool, target, rest } = intent;
  if (anchor && (!Object.hasOwn(elements, anchor) || !run.coach.includes(anchor))) return null;
  if (tool && (!run.coach.includes(tool) || !coachSkills[tool].cooldown || b.toolCooldowns[tool])) return null;
  if (tool === 'wager' && !run.loadout.includes(target)) return null;
  if ((rest || b.frozen) && (anchor || tool)) return null;
  const prediction = playerPrediction(run, intent);
  const turnSeed = battleSeed(run);
  const spike = rest || b.frozen ? null : selectSkill(prediction, stream(turnSeed ^ 0x42C0FFEE));
  const chosen = spike?.id ?? null;
  const skill = petSkills[chosen] ?? {};
  const result = getReaction(chosen ? anchor : null, chosen);
  const bossMove = chooseBoss(run, stream(turnSeed));
  const pending = delayedAttack(run);
  const currentMove = pending ?? bossMove;
  const wasFrozen = b.frozen;
  const resistsControl = run.stage === 0 && currentMove.telegraph === 'quick';
  const stunned = result.stun && !resistsControl;
  b.bossDelay = result.delay && !resistsControl && !pending && tool !== 'interrupt' ? currentMove : null;
  const cancelled = tool === 'interrupt' || stunned || !!b.bossDelay;
  const guarding = b.shield;
  let damage = skill.damage ?? 0;
  let cost = chosen ? skill.mana + (tool === 'urge' ? 5 : 0) : 0;
  let self = (skill.self ?? 0) + Math.round((result.self ?? 0) * MAX_HP);
  const recovered = Math.min(skill.heal ?? 0, MAX_HP - b.hp);
  const replenished = Math.min(skill.charge ?? 0, MAX_MP - b.mp);
  const attempt = !!(skill.damage && skill.element);
  const match = attempt && result.kind === 'good';
  if (attempt) b.guesses = [...b.guesses, match].slice(-5);
  if (match) b.reactionCounts[result.name] = (b.reactionCounts[result.name] ?? 0) + 1;
  if (damage && result.kind === 'good') {
    const extra = Math.min(cost, b.mp - cost);
    damage *= 1 + (result.factor - 1) * (0.45 + 0.55 * extra / Math.max(cost, 1));
    cost += extra;
  }
  if (tool === 'urge') damage *= 1.2;
  if (b.expose && damage) { damage *= 1.25; b.expose = false; }
  if (result.expose) b.expose = true;
  if (guarding) damage *= 0.73;
  const ventBreak = run.stage === 0 && currentMove.telegraph === 'vent' && !!result.expose;
  if (ventBreak) damage *= sentinelVent;
  const commonAnchor = dominant(b.anchorsSeen);
  if (run.stage === 3 && anchor && anchor === commonAnchor && b.anchorsSeen[anchor] >= 2) damage *= 0.82;

  b.streak = match ? b.streak + 1 : 0;
  const chain = b.streak >= 2;
  if (chain) { damage *= 1.26; b.link += 1; b.streak = 0; }
  if (damage && stage.gate && (b.guesses.length < 3 || accuracy(b) < stage.gate)) {
    damage = Math.min(damage * 0.69, Math.max(0, b.enemy - 1));
  }
  damage = Math.min(b.enemy, Math.round(damage));
  const repeats = chosen && chosen === b.lastSkill;
  const bossExtra = currentMove.punish && (repeats || (run.stage === 3 && anchor && anchor === commonAnchor && b.anchorsSeen[anchor] >= 2)) ? 10 : 0;
  const beforeCover = cancelled || damage >= b.enemy ? 0 : (currentMove.damage + bossExtra) * (1 - (skill.protect ?? 0));
  const cover = run.stage === 0 && anchor === 'stone' ? sentinelGuard : 0;
  const incoming = Math.round(beforeCover * (1 - cover));
  const blocked = Math.round(beforeCover) - incoming;
  let sentinelOutcome;
  if (run.stage === 0) {
    if (damage >= b.enemy && currentMove.telegraph === 'heavy') sentinelOutcome = 'finish';
    else if (tool === 'interrupt' || stunned) sentinelOutcome = 'interrupt';
    else if (b.bossDelay) sentinelOutcome = 'delay';
    else if (ventBreak) sentinelOutcome = 'vent';
    else if (blocked) sentinelOutcome = 'guard';
    else if (resistsControl && (result.stun || result.delay) && incoming) sentinelOutcome = 'quick';
  }
  b.enemy -= damage;
  b.hp = clip(b.hp + recovered - self - incoming, MAX_HP);
  b.mp = clip(b.mp - cost + replenished + (rest ? 2 : 4), MAX_MP);
  b.shield = !cancelled && b.enemy > 0 && !!currentMove.shield;
  b.frozen = !!result.freeze;
  b.cooldowns = tickDown(b.cooldowns);
  b.toolCooldowns = tickDown(b.toolCooldowns);
  if (chosen && (skill.cooldown || result.jam)) b.cooldowns[chosen] = (skill.cooldown ?? 0) + (result.jam ?? 0);
  if (tool) b.toolCooldowns[tool] = coachSkills[tool].cooldown;

  const reward = damage - incoming - self - cost * 0.42 + recovered * 0.64 + replenished * 0.55 + (match ? 4 : 0) - (result.kind === 'bad' ? 9 : 0);
  learn(run.brain, prediction, spike, reward, { focus: b.focus, guided: tool === 'wager' && chosen === target });
  if (rest) {
    for (const weights of Object.values(run.brain.weights)) weights.forEach((value, index) => { if (Math.abs(value) < 0.3) weights[index] *= 0.93; });
  }
  b.focus = rest;
  if (!cancelled && b.enemy > 0) b.history.push(currentMove.element);
  if (chosen) b.skillsSeen[chosen] = (b.skillsSeen[chosen] ?? 0) + 1;
  if (anchor) b.anchorsSeen[anchor] = (b.anchorsSeen[anchor] ?? 0) + 1;
  b.lastSkill = chosen;
  b.bossMove = cancelled || b.enemy === 0 ? null : currentMove;
  const event = {
    turn: b.turn, skill: chosen, anchor, tool, result, damage, incoming, self, recovered, replenished,
    cancelled, boss: b.bossMove?.name, bossElement: b.bossMove?.element, rest: !!rest, frozen: wasFrozen, chain,
    sentinelOutcome, blocked, announcedMove: run.stage === 0 ? currentMove.name : undefined,
  };
  b.lastEvent = event;
  b.log.unshift(event);
  b.turn += 1;
  run.totalTurns += 1;
  if (b.hp <= 0) run.phase = 'lost';
  else if (b.enemy <= 0) {
    run.phase = run.stage === stages.length - 1 ? 'won' : 'cleared';
    if (run.race) run.seconds = Math.max(0, Math.floor((now - run.startedAt) / 100) / 10) + run.maintenanceSeconds;
  }
  return event;
}

export function alterBrain(brain, loadout) {
  const target = loadout.includes('guard') ? 'guard' : loadout.includes('charge') ? 'charge' : loadout[0];
  brain.weights[target] = brain.weights[target].map(value => Math.min(2.3, value + 0.87));
  return target;
}

export function advance(run) {
  if (run.phase !== 'cleared') return false;
  run.stage += 1;
  run.battle = null;
  run.phase = run.stage === 3 ? 'diagnosis' : 'ready';
  if (run.phase === 'diagnosis') run.altered = alterBrain(run.brain, run.loadout);
  return true;
}

export function resetWeights(run) {
  if (!['ready', 'diagnosis', 'cleared', 'lost'].includes(run.phase)) return false;
  if (run.race && run.raceStart) run.brain = structuredClone(run.raceStart);
  forget(run.brain);
  run.altered = null;
  if (run.phase === 'diagnosis') run.phase = 'ready';
  if (run.race) {
    run.maintenanceSeconds += 10;
    run.raceStart = structuredClone(run.brain);
  }
  return true;
}

export function exportPet(run, visible, obstacle) {
  const brain = structuredClone(run.brain);
  const altered = obstacle ? alterBrain(brain, run.loadout) : null;
  const data = { v: 1, loadout: run.loadout, weights: brain.weights, studied: brain.studied, visible, altered };
  return `S1.${btoa(JSON.stringify(data)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}`;
}

export function importPet(code) {
  if (typeof code !== 'string' || !/^S1\.[A-Za-z0-9_-]{30,10000}$/.test(code.trim())) throw new Error('宠物码格式无效');
  let data;
  try { data = JSON.parse(atob(code.trim().slice(3).replace(/-/g, '+').replace(/_/g, '/'))); }
  catch { throw new Error('无法读取宠物码'); }
  if (data?.v !== 1 || !validPet(data.loadout) || typeof data.visible !== 'boolean') throw new Error('宠物码版本或技能组无效');
  const brain = createBrain();
  for (const id of Object.keys(petSkills)) {
    const weights = data.weights?.[id];
    if (!Array.isArray(weights) || weights.length !== brain.weights[id].length || weights.some(value => typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 2.3)) throw new Error('宠物权重无效');
    brain.weights[id] = weights;
  }
  brain.studied = Number.isSafeInteger(data.studied) ? clip(data.studied, 100000) : 0;
  return { brain, loadout: data.loadout, visible: data.visible, altered: data.loadout.includes(data.altered) ? data.altered : null, race: true, seed: RACE_SEED };
}
