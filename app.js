import { preference } from './brain.js';
import { initBattleEffects, turnDuration } from './fx.js';
import { accuracy, act, advance, beginBattle, bossOdds, compatible, createRun, exportPet, importPet, MAX_HP, MAX_MP, playerPrediction, RACE_SEED, resetWeights, sentinelIntent, validCoach, validPet } from './game.js';
import { icon } from './icons.js';
import { coachSkills, elements, getReaction, petSkills, sentinelGuard, sentinelVent, stages } from './rules.js';

const $ = id => document.getElementById(id);
const format = number => String(number).padStart(2, '0');
const percent = value => `${Math.round(value * 100)}%`;
const glyph = (name, size) => icon(name, size);
const dialog = $('modal');
const story = readStored('synapse-story-v1') ?? createRun();
let run = story;
let practice = null;
let intent = {};
let modalType = null;
let guideFromLoadout = false;
let draft;
let expandedLog = false;
let toastTimer;
let resolving = false;
let view;
let raceRecord = readStored('synapse-record-v1');
const scene = import('./scene.js').then(module => { view = module.initArena($('scene')); return view; }).catch(() => null);
const effects = initBattleEffects($('battle-fx'), () => view?.positions());
if (run.phase === 'ready' && !run.totalTurns) beginBattle(run);
$('brand-mark').innerHTML = glyph('logo', 23);

const pill = (text, tone = '') => `<span class="pill ${tone}">${text}</span>`;
const button = (action, text, name, classes = 'button', extra = '') => `<button type="button" class="${classes}" data-action="${action}" ${extra}>${name ? glyph(name, 16) : ''}<span>${text}</span></button>`;
const styleColor = color => `style="--tone:${color}"`;
const spot = (mark, color) => `<span class="sigil" ${styleColor(color)}>${glyph(mark, 17)}</span>`;
function timeText(seconds) {
  const tenths = Math.floor(seconds * 10 + 1e-6);
  return `${format(Math.floor(tenths / 600))}:${format(Math.floor(tenths / 10) % 60)}.${tenths % 10}`;
}

function readStored(key) {
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}

function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* The session still runs if storage is disabled. */ }
}

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('shown'), 2500);
}

function renderHeader() {
  $('nav').innerHTML = [
    ['story', '战斗训练', 'swords'], ['loadout', '技能配置', 'layers'], ['guide', '规则与反应', 'book'], ['exchange', '宠物交换', 'swap'],
  ].map(([id, label, mark]) => button(id, label, mark, `nav-button ${(!modalType && id === 'story') || modalType === id ? 'active' : ''}`, resolving && id !== 'guide' ? 'disabled' : '')).join('');
  const practicing = run === practice;
  $('heading').innerHTML = `<div><div class="eyebrow"><span></span>${run.race ? '交换挑战 / 计时赛' : practicing ? '独立练习' : '训练档案 / 裂隙试炼'}</div><h1>${run.race ? '交换速通' : practicing ? '哨兵演练' : '裂隙试炼'}</h1></div>
    ${practicing ? button('story', '返回主线', 'right', 'button secondary', resolving ? 'disabled' : '') : run.race ? `<div class="race-chip">${glyph('clock', 17)} <span id="timer">${timeText(run.seconds)}</span><small>固定种子 ${RACE_SEED}</small></div>` : `<ol class="stages" aria-label="关卡进度">${stages.map((stage, index) => `<li class="${index === run.stage ? 'current' : index < run.stage ? 'done' : ''}"><span>${index < run.stage ? glyph('check', 12) : format(index + 1)}</span>${stage.area}</li>`).join('')}</ol>`}`;
}

function meter(kind, value, maximum) {
  return `<div class="resource ${kind}"><span class="resource-label">${kind === 'mp' ? 'MP' : 'HP'}</span><div class="meter" role="meter" aria-label="${kind === 'mp' ? '蓝量' : '生命'}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${maximum}"><i style="width:${value / maximum * 100}%"></i></div><span class="resource-value">${value}<small> / ${maximum}</small></span></div>`;
}

function telegraph(intent) {
  if (!intent) return '';
  const { move, delayed } = intent;
  const type = move.telegraph;
  const title = delayed ? '感电延后的攻击' : { heavy: '红光蓄力', vent: '护甲张开', quick: '快速脉冲' }[type];
  const mark = { heavy: 'alert', vent: 'spark', quick: 'activity' }[type];
  return `<span class="boss-intent ${type}">${glyph(mark, 14)}<span><strong>${title}</strong><small>${move.name} · ${move.damage} 伤害</small></span></span>`;
}

function sentinelFeedback(event) {
  switch (event?.sentinelOutcome) {
    case 'finish': return '抢攻成功，哨兵来不及重击';
    case 'interrupt': return `截断「${event.announcedMove}」`;
    case 'delay': return `「${event.announcedMove}」推迟到下回合`;
    case 'vent': return `命中张开的护甲，本击额外增伤 ${percent(sentinelVent - 1)}`;
    case 'guard': return `岩锚挡下 ${event.blocked} 伤害`;
    case 'quick': return '脉冲抢先发出，未被冻住或延迟';
    default: return '';
  }
}

function renderArena() {
  const stage = stages[run.stage];
  const b = run.battle;
  const warning = !resolving ? sentinelIntent(run) : null;
  void scene.then(view => {
    view?.setStage(stage);
    view?.setStance(warning?.move.telegraph);
  });
  $('hud').innerHTML = `<div class="fighter pet"><div class="fighter-id">${spot('logo', '#81eddb')}<div><small>你的宠物</small><strong>零号 · N-01</strong></div></div>${meter('hp', b?.hp ?? MAX_HP, MAX_HP)}${meter('mp', b?.mp ?? MAX_MP, MAX_MP)}</div>
    <div class="fighter boss"><div class="fighter-id">${spot('hexagon', stage.tint)}<div><small>关卡首领</small><strong>${stage.name}</strong></div></div>${meter('enemy', b?.enemy ?? stage.hp, stage.hp)}${telegraph(warning)}</div>`;
  $('round').innerHTML = `<b>回合 ${format(b ? (run.phase === 'battle' ? b.turn : b.turn - 1) : 1)}</b>`;
  const event = b?.lastEvent;
  const feedback = sentinelFeedback(event);
  $('battle-event').innerHTML = event ? `<span class="event-token ${event.result.kind} ${event.chain ? 'chain' : ''}">${glyph(event.chain || event.result.kind === 'good' ? 'spark' : event.result.kind === 'bad' ? 'alert' : 'activity', 15)} ${event.chain ? '连携 · ' : event.result.kind === 'good' ? '合击 · ' : ''}${event.rest ? '休眠' : event.frozen ? '冻结' : event.result.kind === 'neutral' ? petSkills[event.skill]?.name ?? '待机' : event.result.name}${event.damage ? ` <b>−${event.damage}</b>` : ''}${event.recovered ? ` <b>+${event.recovered} HP</b>` : ''}${event.replenished ? ` <b>+${event.replenished} MP</b>` : ''}</span>${feedback ? `<span class="tactic-feedback">${feedback}</span>` : ''}` : '';
  const gate = stage.gate ? ` · 共振 ${percent(accuracy(b ?? { guesses: [] }))} / ${percent(stage.gate)}` : '';
  $('arena-footer').innerHTML = `<span><i></i> ${stage.area}</span><span>${resolving ? '指令结算中' : run.phase === 'battle' ? b.frozen ? '宠物被冻结' : '等待教练指令' : '战斗暂停'}${gate}</span>`;
  const result = $('result');
  result.hidden = resolving || run.phase === 'battle';
  if (result.hidden) return;
  const phases = {
    ready: ['play', stage.area, stage.tip, button('begin', '开始战斗', 'play', 'button primary')],
    cleared: run === practice ? ['check', '演练完成', `已击败${stage.name}。`, button('story', '返回主线', 'right', 'button primary')] : ['check', '关卡通过', `已击败${stage.name}。下一关会沿用当前宠物权重。`, button('advance', '前往下一关', 'right', 'button primary')],
    diagnosis: ['activity', '发现异常偏好', `训练干扰让宠物过度依赖「${petSkills[run.altered]?.name ?? '未知技能'}」。遗忘会同时削弱已有习惯。`, button('forget', '遗忘并修复', 'activity', 'button primary')],
    lost: ['alert', '神经链路中断', '可以带着已经学到的权重重试，也可以先调整技能。', button('begin', '重新挑战', 'play', 'button primary')],
    won: ['spark', run.race ? '速通完成' : '训练通关', run.race ? `${timeText(run.seconds)} · ${run.totalTurns} 回合 · 连携 ${b?.link ?? 0} 次` : `零号经过 ${run.totalTurns} 个回合，带着你教出的习惯击败了拟态主脑。`, run.race ? button('exchange', '返回交换', 'swap', 'button primary') : button('exchange', '生成宠物码', 'swap', 'button primary')],
  };
  const [mark, title, detail, action] = phases[run.phase];
  result.innerHTML = `<div class="result-card"><span>${glyph(mark, 24)}</span><h2>${title}</h2><p>${detail}</p>${action}</div>`;
}

function renderControls(prediction) {
  const b = run.battle;
  const playing = !resolving && run.phase === 'battle';
  const disable = !playing || b.frozen;
  const chosen = intent.anchor || intent.tool;
  const top = prediction.outputs.filter(output => output.available).sort((a, b) => b.chance - a.chance)[0];
  const partners = prediction.outputs.filter(output => output.available && output.reaction.kind === 'good');
  const warning = playing ? sentinelIntent(run) : null;
  let hint = '先选本回合的战术，零号会优先寻找能配合的招式。';
  if (resolving) hint = '当前回合结算中。';
  else if (!playing) hint = '可在开战前调整配装和噪声。';
  else if (b.frozen) hint = '本回合无法出招，推进战斗以解除冻结。';
  else if (intent.anchor === 'stone') hint = warning ? `本回合哨兵伤害降低 ${percent(sentinelGuard)}。零号会寻找回蓝或回血的机会。` : '稳守指令已收到。本回合免除元素反噬。';
  else if (!run.visible && intent.anchor) hint = `${elements[intent.anchor].tactic}指令已收到，观察它如何回应。`;
  else if (intent.anchor && !partners.length) hint = '当前没有能配合这道锚的招式。可以换锚，或等冷却和蓝量恢复。';
  else if (warning?.move.telegraph === 'vent' && intent.anchor === 'fire') hint = `蒸汽爆发命中敞开的护甲，本击再增伤 ${percent(sentinelVent - 1)}。`;
  else if (warning?.move.telegraph === 'heavy' && intent.anchor === 'water') hint = warning.delayed ? '冻结可截断这记重击。它已经被延迟过一次。' : '冻结可截断重击，感电可把重击推迟一回合。';
  else if (warning?.move.telegraph === 'quick' && intent.anchor === 'water') hint = '快速脉冲会照常发出。冰、电合击仍可造成伤害。';
  else if (intent.anchor) hint = top.reaction.kind === 'good' ? `零号倾向用${petSkills[top.id].name}响应你的指令。` : `零号更可能先用${petSkills[top.id].name}，仍有机会打出合击。`;
  else if (!top && run.visible) hint = '技能暂时不可用，可以等待蓝量恢复。';
  else if (warning?.move.telegraph === 'heavy') hint = '哨兵准备重击。可以控场、稳守，或在它出手前抢攻收尾。';
  else if (warning?.move.telegraph === 'vent') hint = '哨兵正在排热，护甲张开。可趁机抢攻。';
  else if (warning?.move.telegraph === 'quick') hint = '快速脉冲不会被元素控制。可抢伤害，或稳守恢复。';
  $('controls').innerHTML = `<div class="panel-head"><div class="panel-title">${glyph('target', 18)}<h2>教练指令</h2></div>${button('reactions', '反应图鉴', 'book', 'text-button')}</div>
    <div class="command-grid">${run.coach.map((id, index) => {
      const skill = coachSkills[id];
      const active = intent.anchor === id || intent.tool === id;
      return `<button type="button" class="command ${active ? 'selected' : ''}" ${styleColor(skill.color)} data-command="${id}" aria-pressed="${active}" title="${skill.description}" ${disable || b?.toolCooldowns[id] ? 'disabled' : ''}>${spot(skill.icon, skill.color)}<span><strong>${skill.name}</strong><small>${b?.toolCooldowns[id] ? `冷却 ${b.toolCooldowns[id]}` : skill.tactic ?? '干预工具'}</small></span><kbd>${index + 1}</kbd></button>`;
    }).join('')}</div>
    ${intent.tool === 'wager' ? `<div class="wager" role="group" aria-label="押注技能">${prediction.outputs.map(output => button(`wager-${output.id}`, petSkills[output.id].name, petSkills[output.id].icon, `button mini ${intent.target === output.id ? 'chosen' : ''}`, output.available ? '' : 'disabled')).join('')}</div>` : ''}
    <div class="control-footer"><div class="command-response"><p>${hint}</p>${playing && run.visible && intent.anchor && intent.anchor !== 'stone' ? `<span class="combo-chance" role="status">合击概率 <b>${percent(prediction.comboChance)}</b></span>` : ''}</div><div class="action-buttons">${button('rest', '休眠', 'moon', 'button secondary', playing && !b.frozen ? 'title="放弃行动，下回合降低噪声并加倍学习"' : 'disabled')}${button('commit', chosen ? '确认指令' : '推进回合', 'play', 'button primary', playing ? '' : 'disabled')}</div></div>`;
}

function renderBrain(prediction) {
  const b = run.battle;
  const sorted = [...prediction.outputs].filter(output => output.available).sort((a, b) => b.chance - a.chance);
  const top = sorted[0];
  const preferred = [...run.loadout].sort((a, b) => preference(run.brain, b) - preference(run.brain, a))[0];
  const adapted = preference(run.brain, preferred) > 0.11;
  const character = run.altered ? '部分突触出现异常偏置' : adapted ? ['charge', 'heal', 'guard', 'dodge'].includes(preferred) ? `偏稳健，常用${petSkills[preferred].name}` : `偏主动，逐渐习惯${petSkills[preferred].name}` : '正在形成战斗习惯';
  const following = intent.anchor ? sorted.find(output => output.reaction.kind === 'good') : null;
  const showChance = Boolean(intent.anchor || intent.tool === 'inspect');
  const frequent = Object.entries(b?.reactionCounts ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  $('brain').innerHTML = `<div class="panel-head"><div class="panel-title">${glyph('activity', 19)}<h2>偏好网络</h2></div>${pill(run.visible ? '实时学习' : '权重隐藏', run.visible ? 'active-pill' : '')}</div>
    <div class="brain-tag">${glyph('spark', 15)}<span>${run.visible ? character : '通过出招记录推测宠物习惯'}</span></div>
    ${run.visible ? `<div class="brain-label"><span>技能倾向</span><span>${showChance ? '出招概率' : '放电率'}</span></div>
    <div class="brain-rows">${prediction.outputs.map(output => {
      const skill = petSkills[output.id];
      const color = elements[skill.element]?.color ?? '#84dfc3';
      const value = showChance ? output.chance : output.rate;
      const weight = preference(run.brain, output.id);
      const match = output.available && output.reaction.kind === 'good';
      return `<div class="brain-row ${output.id === top?.id ? 'likely' : ''} ${match ? 'can-combo' : ''}" ${styleColor(color)} title="${skill.name}：权重 ${weight.toFixed(2)}，出招概率 ${percent(output.chance)}${match ? `，可触发${output.reaction.name}` : ''}"><span class="row-name">${glyph(skill.icon, 15)}${skill.name}</span><div class="neural-bar"><i style="width:${percent(value)}"></i></div><span class="row-value">${output.available ? percent(value) : b?.frozen ? '冻结' : b?.cooldowns[output.id] ? '冷却' : '耗尽'}</span><span class="weight ${weight > 0.02 ? 'up' : weight < -0.02 ? 'down' : ''}">${weight > 0 ? '+' : ''}${weight.toFixed(2)}</span></div>`;
    }).join('')}</div>
    <div class="prediction"><span>${glyph('zap', 15)} ${intent.anchor ? '战术响应' : '反应偏好'}</span><strong>${following ? `${petSkills[following.id].name} → ${following.reaction.name}` : intent.anchor === 'stone' ? '锚定 · 免反噬' : intent.anchor ? '暂无可合击招式' : frequent ?? '挂锚后查看响应'}</strong></div>` : `<div class="hidden-brain">${glyph('eye', 26)}<p>${b?.lastSkill ? `上次使用${petSkills[b.lastSkill].name}` : '开战后可查看每回合出招'}</p>${run.altered ? '<small>检测到异常突触，可在开战前遗忘。</small>' : ''}</div>`}
    <div class="brain-foot"><span><i></i> 12 个隐层神经元</span><span>探索温度 ${run.temperature.toFixed(2)}</span></div>`;
}

function renderIntel() {
  const stage = stages[run.stage];
  const moves = bossOdds(run);
  const total = moves.reduce((sum, move) => sum + move.score, 0);
  $('intel').innerHTML = `<div class="panel-head"><div class="panel-title">${glyph('eye', 18)}<h2>首领情报</h2></div>${pill(stage.type)}</div>
    <div class="boss-about">${spot('hexagon', stage.tint)}<div><strong>${stage.name}</strong><small>${stage.area}</small></div></div>
    <div class="move-list">${moves.map(move => `<div class="move" ${styleColor(elements[move.element].color)} title="基础伤害 ${move.damage}"><span>${glyph(elements[move.element].icon, 15)}${move.name}</span><div class="move-bar"><i style="width:${percent(move.score / total)}"></i></div><b>${percent(move.score / total)}</b></div>`).join('')}</div>
    <p class="boss-note">${glyph('alert', 15)}<span>${stage.tip}</span></p>`;
}

function renderLogs() {
  const log = run.battle?.log ?? [];
  $('logs').innerHTML = `<div class="panel-head"><div class="panel-title">${glyph('book', 17)}<h2>战斗记录</h2></div>${log.length > 3 ? button('logs', expandedLog ? '收起' : '展开记录', null, 'text-button') : ''}</div>
    ${log.length ? `<div class="log-list">${log.slice(0, expandedLog ? 20 : 3).map(event => {
      const feedback = sentinelFeedback(event);
      return `<div><code>R${format(event.turn)}</code><span>${event.rest ? '宠物休眠' : event.frozen ? '宠物被冻结' : event.skill ? `零号施放${petSkills[event.skill].name}` : '宠物待机'}${event.result.kind !== 'neutral' ? ` · <strong class="${event.result.kind}">${event.result.name}</strong>` : ''}${event.damage ? ` · 对 Boss 造成 ${event.damage} 伤害` : ''}${feedback ? ` · <strong class="${event.sentinelOutcome === 'quick' ? 'bad' : 'good'}">${feedback}</strong>` : ''}${event.boss ? ` · ${event.boss} ${event.incoming} 伤害` : event.cancelled && !feedback ? ' · Boss 行动受阻' : ''}${event.self ? ` · 自损 ${event.self}` : ''}${event.recovered ? ` · 回血 ${event.recovered}` : ''}${event.replenished ? ` · 回蓝 ${event.replenished}` : ''}</span></div>`;
    }).join('')}</div>` : '<p class="empty-log">等待首回合结算。</p>'}`;
}

function render() {
  const prediction = playerPrediction(run, intent);
  renderHeader();
  renderArena();
  renderControls(prediction);
  renderBrain(prediction);
  renderIntel();
  renderLogs();
}

function modalShell(title, label, body) {
  return `<header class="modal-head"><div><div class="eyebrow"><span></span>${label}</div><h2 id="modal-title">${title}</h2></div><button type="button" class="icon-button" data-action="close" aria-label="关闭">${glyph('close', 19)}</button></header>${body}`;
}

function showModal(type) {
  modalType = type;
  renderHeader();
  if (type === 'loadout') draft = { coach: [...run.coach], loadout: [...run.loadout], temperature: run.temperature };
  renderModal();
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function reactionPreview(anchor, skill) {
  const effect = getReaction(anchor, skill);
  const mark = { good: 'spark', bad: 'alert', neutral: 'shield' }[effect.kind];
  return `<div class="guide-outcome ${effect.kind}">${glyph(mark, 19)}<div><strong>${effect.name}</strong><small>${effect.description}</small></div></div>`;
}

function renderGuide() {
  const pairs = ['ember', 'surge', 'flash', 'guard'];
  const links = [
    ['fire', 'surge'], ['water', 'flash'], ['water', 'surge'], ['volt', 'ember'],
  ];
  const optionList = (pool, selected) => Object.entries(pool).map(([id, info]) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${info.name}</option>`).join('');
  return modalShell('规则与元素反应', '新手指南', `<div class="modal-body guide-body">
    ${modalType === 'guide' ? `<section aria-labelledby="guide-turn"><h3 id="guide-turn">一回合怎么打</h3>
    <ol class="guide-steps"><li><strong>你先决定战术</strong><p>需要拖住 Boss 就挂潮锚，想为下一击破防就挂焰锚。雷锚适合爆发，岩锚可免反噬。</p></li><li><strong>宠物回应指令</strong><p>挂锚后，可配合的技能更容易被选中。看看合击概率，再决定是否用「押」加强引导。冷却、蓝量、血量和习惯都会影响实际出招。</p></li><li><strong>合击后调整下一回合</strong><p>战斗记录会显示实际用了哪招、有没有合击。合击条件不足时，可以改挂别的锚，或让宠物先恢复。</p></li></ol>
    <p class="guide-example">面对裂隙哨兵，<strong>红光蓄力</strong>时可用潮锚打断或延迟重击，缺血缺蓝时也可用岩锚减伤恢复。<strong>护甲张开</strong>时用焰锚打蒸汽爆发，有额外增伤。<strong>快速脉冲</strong>会照常发出，可抢伤害或稳守。</p>
    ${button('practice', '演练第一关', 'play', 'button secondary', resolving ? 'disabled' : '')}</section>` : ''}
    <section aria-labelledby="guide-elements"><h3 id="guide-elements">试一组元素搭配</h3><p>先选你挂的锚，再选宠物实际出的招，结果会立即更新。</p>
    <div class="guide-picker"><label for="guide-anchor">教练挂锚<select id="guide-anchor"><option value="">不挂锚</option>${optionList(elements, 'water')}</select></label><span aria-hidden="true">＋</span><label for="guide-skill">宠物实际出招<select id="guide-skill">${optionList(petSkills, 'flash')}</select></label><div id="guide-outcome" role="status">${reactionPreview('water', 'flash')}</div></div>
    <div class="guide-pairs" aria-label="四种有效反应">${links.map(([anchor, skill]) => {
      const result = getReaction(anchor, skill);
      return `<div><strong>${elements[anchor].name}锚 ＋ ${petSkills[skill].name}</strong><span>${result.name} <small>×${result.factor}</small></span></div>`;
    }).join('')}</div>
    <p><strong>拿不准就挂岩。</strong>岩锚免反噬，伤害维持原倍率。焰配焰击、雷配雷闪会白挂，潮配潮涌是特例，会冻结 Boss。有效反应最多消耗两倍蓝量，蓝量不够时增伤会减弱。</p>
    <details class="guide-details" ${modalType === 'reactions' ? 'open' : ''}><summary>查看完整反应表</summary><div class="reaction-table" tabindex="0" role="region" aria-label="完整反应表，可横向滚动"><table><thead><tr><th scope="col">锚 / 技能</th>${pairs.map(id => `<th scope="col">${petSkills[id].name}</th>`).join('')}</tr></thead><tbody>${Object.keys(elements).map(anchor => `<tr><th scope="row" ${styleColor(elements[anchor].color)}>${elements[anchor].name}</th>${pairs.map(id => {
      const effect = getReaction(anchor, id);
      return `<td class="${effect.kind}"><strong>${effect.name}</strong><small>${effect.description}</small></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div><p>回血、回蓝、位移和反制没有元素。热失控、回流和逆导是错配反噬，过载反伤是成功触发过载的代价。</p></details></section>
    ${modalType === 'guide' ? `<section aria-labelledby="guide-rules"><h3 id="guide-rules">怎样配招、训练和过关</h3><dl class="guide-rules">
    <div><dt>配招</dt><dd>双方各选 5 招。先保留一个能配合宠物输出的锚，再考虑要留多少格给回血、回蓝、减伤或干预。</dd></div>
    <div><dt>训练</dt><dd>宠物会根据战斗结果调整权重。「押」能引导练习，休眠会放弃当前行动来加强下回合学习，遗忘则会一并削弱好习惯和坏习惯。</dd></div>
    <div><dt>过关</dt><dd>首关打空 Boss 血量即可。后续关卡看最近 5 次元素输出，至少打过 3 次，反应率分别达到 ${stages.filter(stage => stage.gate).map(stage => percent(stage.gate)).join('、')} 才能打出终结一击。回血和回蓝不计入。</dd></div>
    <div><dt>交换</dt><dd>导入伙伴的宠物码可参加固定种子速通。用时较短者胜，同分比较连携次数。连续两回合成功打出元素反应就会触发连携。</dd></div>
    </dl></section>` : ''}
    </div><footer class="modal-actions">${guideFromLoadout ? button('back-to-loadout', '返回技能配置', 'layers', 'button secondary') : ''}${button('close', '关闭', null, 'button primary')}</footer>`);
}

function renderModal() {
  let body;
  if (modalType === 'loadout') {
    const skillList = (key, pool) => Object.entries(pool).map(([id, skill]) => {
      const color = skill.color ?? elements[skill.element]?.color ?? '#83debf';
      const desc = skill.description ?? [skill.damage && `伤害 ${skill.damage}`, skill.protect && `减伤 ${percent(skill.protect)}`, skill.heal && `恢复 ${skill.heal} HP`, skill.charge && `恢复 ${skill.charge} MP`, skill.self && `自损 ${skill.self}`, `耗蓝 ${skill.mana}`, skill.cooldown && `冷却 ${skill.cooldown}`].filter(Boolean).join(' · ');
      const selected = draft[key].includes(id);
      return `<button type="button" class="skill-choice ${selected ? 'chosen' : ''}" data-pool="${key}" data-id="${id}" aria-pressed="${selected}" ${run.race && key === 'loadout' ? 'disabled' : ''}>${spot(skill.icon, color)}<span><strong>${skill.name}</strong><small>${desc}</small></span>${selected ? glyph('check', 15) : ''}</button>`;
    }).join('');
    body = modalShell('技能配置', '训练准备', `<div class="modal-body"><p>${run.race ? '交换挑战沿用借来的宠物配装和统一的探索温度。开战前可调整教练技能。' : '双方从各自的技能池中选 5 个技能。配装至少保留一组有效的元素搭配。'}</p>
      <h3>教练技能 <small>${draft.coach.length} / 5</small></h3><div class="skill-grid">${skillList('coach', coachSkills)}</div>
      <h3>宠物技能 <small>${draft.loadout.length} / 5</small></h3><div class="skill-grid">${skillList('loadout', petSkills)}</div>
      <label class="range-label">探索温度 <input id="temperature" type="range" min="0.04" max="0.38" step="0.01" value="${draft.temperature}" ${run.race ? 'disabled' : ''}><output id="temperature-value">${draft.temperature.toFixed(2)}</output></label>
      <p id="modal-error" role="alert"></p></div><footer class="modal-actions loadout-actions">${button('guide-from-loadout', '规则与反应', 'book', 'button secondary')}${button('forget', '遗忘权重', 'activity', 'button secondary', !['ready', 'diagnosis', 'cleared', 'lost'].includes(run.phase) ? 'disabled' : '')}${button('apply', '保存配置', 'check', 'button primary', run.race && run.phase === 'battle' ? 'disabled' : '')}</footer>`);
  } else if (modalType === 'exchange') {
    body = modalShell('宠物交换', '固定种子速通', `<div class="modal-body"><p>把宠物码交给伙伴。对方可以携带原有技能和训练权重，挑战同种子下的拟态主脑。用时更短者胜，用时相同则比较连携次数。</p>
      <h3>交换你的宠物</h3><div class="checks"><label><input id="privacy" type="checkbox" checked> 隐藏实时偏好网络</label><label><input id="obstacle" type="checkbox"> 植入可修复偏置</label></div>
      <textarea id="export-code" aria-label="导出宠物码" readonly placeholder="生成后复制，发给伙伴"></textarea>${button('export', '生成并复制', 'swap', 'button secondary', run.race ? 'disabled' : '')}
      <h3>借用宠物</h3><textarea id="import-code" aria-label="导入宠物码" spellcheck="false" placeholder="粘贴 S1. 开头的宠物码"></textarea>
      <p class="record">${raceRecord ? `本机最好成绩 ${timeText(raceRecord.seconds)} · 连携 ${raceRecord.link} 次` : '本机尚无速通成绩'}</p><p id="modal-error" role="alert"></p></div>
      <footer class="modal-actions">${button('sample-race', '试用样本宠物', 'spark', 'button secondary')}${button('import', '导入并准备挑战', 'right', 'button primary')}</footer>`);
  } else {
    body = renderGuide();
  }
  $('modal-content').innerHTML = body;
}

function command(id) {
  if (resolving || run.phase !== 'battle' || run.battle.frozen || !run.coach.includes(id) || run.battle.toolCooldowns[id]) return;
  if (elements[id]) intent.anchor = intent.anchor === id ? null : id;
  else {
    intent.tool = intent.tool === id ? null : id;
    intent.target = null;
    if (intent.tool === 'wager') {
      const available = playerPrediction(run, intent).outputs.filter(output => output.available);
      if (run.visible) available.sort((a, b) => b.chance - a.chance);
      intent.target = available[0]?.id;
      if (!intent.target) intent.tool = null;
    }
  }
  if (intent.anchor === id || intent.tool === id) {
    view?.preview(id);
    effects.preview(id);
  }
  render();
}

function turn(rest) {
  if (resolving) return;
  const event = act(run, rest || run.battle?.frozen ? { rest } : intent);
  if (!event) return;
  resolving = true;
  effects.play(event);
  view?.play(event);
  const commands = [event.anchor, event.tool].filter(Boolean).map(id => coachSkills[id].name + (elements[id] ? '锚' : ''));
  const announce = (label, mark) => { $('battle-event').innerHTML = `<span class="event-token casting">${glyph(mark, 15)} ${label}</span>`; };
  if (commands.length) announce(commands.join(' ＋ '), 'target');
  else if (event.rest) announce('休眠', 'moon');
  else $('battle-event').replaceChildren();
  setTimeout(() => {
    if (event.skill) announce(petSkills[event.skill].name, petSkills[event.skill].icon);
  }, 160);
  intent = {};
  renderHeader();
  renderControls(playerPrediction(run));
  $('arena-footer').lastElementChild.textContent = '指令结算中';
  if (run.phase === 'won' && run.race) {
    const result = { seconds: run.seconds, link: run.battle.link };
    if (!raceRecord || result.seconds < raceRecord.seconds || (result.seconds === raceRecord.seconds && result.link > raceRecord.link)) {
      raceRecord = result;
      store('synapse-record-v1', result);
    }
  }
  if (run === story) store('synapse-story-v1', story);
  setTimeout(() => {
    render();
    $('battle-event').firstElementChild?.classList.add('impact');
  }, 490);
  setTimeout(() => {
    resolving = false;
    render();
  }, turnDuration);
}

function startRace(options) {
  run = createRun({ ...options, race: true, seed: RACE_SEED });
  intent = {};
  dialog.close();
  render();
}

document.addEventListener('click', event => {
  const pressed = event.target.closest('button');
  if (!pressed || pressed.disabled) return;
  if (pressed.dataset.command) { command(pressed.dataset.command); return; }
  if (pressed.dataset.pool) {
    const list = draft[pressed.dataset.pool];
    const index = list.indexOf(pressed.dataset.id);
    if (index >= 0) list.splice(index, 1);
    else if (list.length < 5) list.push(pressed.dataset.id);
    else { toast('先取消一个技能，再选择新的技能。'); return; }
    const key = pressed.dataset.pool;
    const id = pressed.dataset.id;
    renderModal();
    dialog.querySelector(`[data-pool="${key}"][data-id="${id}"]`)?.focus();
    return;
  }
  const action = pressed.dataset.action;
  if (resolving && ['story', 'loadout', 'exchange'].includes(action)) return;
  if (action?.startsWith('wager-')) {
    intent.target = action.slice(6);
    render();
    document.querySelector(`[data-action="${action}"]`)?.focus();
    return;
  }
  switch (action) {
    case 'story':
      if (run !== story) { run = story; intent = {}; render(); }
      break;
    case 'practice':
      if (resolving) return;
      practice = createRun();
      run = practice;
      intent = {};
      beginBattle(run);
      dialog.close();
      render();
      break;
    case 'loadout': case 'guide': case 'exchange': case 'reactions': showModal(action); break;
    case 'guide-from-loadout':
      guideFromLoadout = true;
      showModal('guide');
      dialog.querySelector('[data-action="close"]').focus();
      break;
    case 'back-to-loadout':
      guideFromLoadout = false;
      modalType = 'loadout';
      renderHeader();
      renderModal();
      dialog.querySelector('[data-action="guide-from-loadout"]').focus();
      break;
    case 'close': dialog.close(); break;
    case 'commit': turn(false); break;
    case 'rest': turn(true); break;
    case 'logs': expandedLog = !expandedLog; renderLogs(); break;
    case 'begin': beginBattle(run); if (run === story) store('synapse-story-v1', story); intent = {}; render(); break;
    case 'advance': advance(run); store('synapse-story-v1', story); intent = {}; render(); break;
    case 'forget':
      if (resetWeights(run)) { if (run === story) store('synapse-story-v1', story); if (dialog.open) dialog.close(); intent = {}; render(); toast('训练权重已衰减。'); }
      break;
    case 'apply': {
      if (!validCoach(draft.coach) || !validPet(draft.loadout) || !compatible(draft.coach, draft.loadout)) { $('modal-error').textContent = '请为双方各选 5 项，并保留至少一组能触发反应的锚和输出。'; return; }
      run.coach = draft.coach;
      run.loadout = draft.loadout;
      run.temperature = draft.temperature;
      if (run === story) store('synapse-story-v1', story);
      intent = {};
      dialog.close();
      render();
      toast('技能配置已保存。');
      break;
    }
    case 'export': {
      const code = exportPet(story, !$('privacy').checked, $('obstacle').checked);
      $('export-code').value = code;
      $('export-code').select();
      if (navigator.clipboard) void navigator.clipboard.writeText(code).then(() => toast('宠物码已复制。'), () => toast('宠物码已生成，可以手动复制。'));
      else toast('宠物码已生成，可以手动复制。');
      break;
    }
    case 'import':
      try { startRace(importPet($('import-code').value)); }
      catch (error) { $('modal-error').textContent = error.message; }
      break;
    case 'sample-race': startRace(importPet(exportPet(createRun(), false, true))); break;
  }
});

$('help').addEventListener('click', () => showModal('guide'));
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => { modalType = null; guideFromLoadout = false; renderHeader(); });
dialog.addEventListener('change', event => {
  if (['guide-anchor', 'guide-skill'].includes(event.target.id)) $('guide-outcome').innerHTML = reactionPreview($('guide-anchor').value, $('guide-skill').value);
});
dialog.addEventListener('input', event => {
  if (event.target.id === 'temperature') {
    draft.temperature = Number(event.target.value);
    $('temperature-value').textContent = draft.temperature.toFixed(2);
  }
});
document.addEventListener('keydown', event => {
  if (dialog.open || event.repeat || event.ctrlKey || event.metaKey || event.altKey || run.phase !== 'battle') return;
  if (/^[1-5]$/.test(event.key)) {
    event.preventDefault();
    command(run.coach[Number(event.key) - 1]);
  } else if (event.key === ' ' && !event.target.closest('button')) {
    event.preventDefault();
    turn(false);
  }
});
setInterval(() => {
  const timer = $('timer');
  if (timer && run.race && run.phase === 'battle') timer.textContent = timeText((Date.now() - run.startedAt) / 1000 + run.maintenanceSeconds);
}, 100);

render();
