export const elements = {
  fire: { name: '焰', color: '#f48a6b', icon: 'flame', tactic: '破防' },
  water: { name: '潮', color: '#6ac9f0', icon: 'droplet', tactic: '控场' },
  volt: { name: '雷', color: '#e7c674', icon: 'zap', tactic: '爆发' },
  stone: { name: '岩', color: '#b99cec', icon: 'hexagon', tactic: '稳守' },
};

export const coachSkills = {
  ...Object.fromEntries(Object.entries(elements).map(([id, info]) => [id, { ...info, description: id === 'stone' ? '锚定，免除元素反噬' : `铺设${info.name}元素锚` }])),
  urge: { name: '催', icon: 'chevrons', color: '#a0b0c9', description: '伤害 +20%，耗蓝 +5', cooldown: 2 },
  wager: { name: '押', icon: 'target', color: '#f4a694', description: '引导一个技能，降低噪声并强化其学习', cooldown: 1 },
  inspect: { name: '看', icon: 'eye', color: '#7ee2ca', description: '降低本回合探索噪声，显示详细预测', cooldown: 2 },
  interrupt: { name: '断', icon: 'scissors', color: '#b99cec', description: '打断 Boss 动作，冷却 3 回合', cooldown: 3 },
};

export const petSkills = {
  ember: { name: '焰击', element: 'fire', icon: 'flame', damage: 23, mana: 8, self: 3, cooldown: 1 },
  surge: { name: '潮涌', element: 'water', icon: 'droplet', damage: 17, mana: 6, cooldown: 0 },
  flash: { name: '雷闪', element: 'volt', icon: 'zap', damage: 24, mana: 9, cooldown: 1 },
  guard: { name: '岩护', element: 'stone', icon: 'shield', protect: 0.72, mana: 2, cooldown: 2 },
  heal: { name: '回血', icon: 'heart', heal: 24, mana: 9, cooldown: 3 },
  charge: { name: '回蓝', icon: 'battery', charge: 23, mana: 0, cooldown: 2 },
  dodge: { name: '位移', icon: 'chevrons', protect: 0.93, mana: 5, cooldown: 2 },
  counter: { name: '反制', icon: 'swords', damage: 15, protect: 0.55, mana: 7, cooldown: 2 },
};

export const defaultCoach = ['fire', 'water', 'volt', 'stone', 'wager'];
export const defaultPet = ['ember', 'surge', 'flash', 'guard', 'charge'];

const reaction = (name, factor, description, effect = {}) => ({ kind: 'good', name, factor, description, ...effect });
const backlash = (name, description, effect) => ({ kind: 'bad', name, factor: 1, description, ...effect });
const neutral = (name, description) => ({ kind: 'neutral', name, factor: 1, description });
const plain = neutral('普通行动', '本回合没有元素反应');
const same = neutral('白挂', '轻档 · 仅失去本回合的锚');
const locked = neutral('锚定', '稳妥 · 免除元素反噬');
const unpaired = neutral('未成对', '该技能不触发元素反应');

export const reactions = {
  fire: {
    fire: same,
    water: reaction('蒸汽爆发', 1.8, '×1.8 · 下一击破防', { expose: true }),
    volt: backlash('热失控', '中档 · 损失 8% 最大生命', { self: 0.08 }),
    stone: unpaired,
  },
  water: {
    fire: backlash('回流', '重档 · 焰击额外冷却 1 回合', { jam: 1 }),
    water: reaction('冻结', 1.2, '×1.2 · Boss 停动一回合', { stun: true }),
    volt: reaction('感电', 1.5, '×1.5 · 延迟 Boss 行动一回合', { delay: true }),
    stone: unpaired,
  },
  volt: {
    fire: reaction('过载', 1.5, '×1.5 · 承受 5% 最大生命反伤', { self: 0.05 }),
    water: backlash('逆导', '重档 · 宠物冻结一回合', { freeze: true }),
    volt: same,
    stone: unpaired,
  },
  stone: { fire: locked, water: locked, volt: locked, stone: locked },
};

export function getReaction(anchor, skill) {
  if (anchor === 'stone') return locked;
  if (!anchor) return plain;
  return reactions[anchor]?.[petSkills[skill]?.element] ?? unpaired;
}

const attack = (name, element, damage, weight, effect = {}) => ({ name, element, damage, weight, ...effect });
export const sentinelGuard = 0.6;
export const sentinelVent = 1.3;
export const stages = [
  {
    name: '裂隙哨兵', area: '初识裂隙', type: '重击蓄力型', hp: 124, gate: 0, tint: '#f86d63', shape: 0,
    tip: '胸口发红时准备重击，护甲张开时可用蒸汽抢攻。选择前先看它的架势。',
    moves: [attack('熔核撞击', 'fire', 28, 33, { telegraph: 'heavy' }), attack('回声脉冲', 'volt', 14, 32, { telegraph: 'quick' }), attack('排热震荡', 'stone', 11, 35, { telegraph: 'vent' })],
  },
  {
    name: '潮相织机', area: '潮汐回廊', type: '双相节奏型', hp: 133, gate: 0.5, tint: '#51cbe7', shape: 1,
    tip: '每两回合切换潮汐／蓄雷阶段。两阶段的出招概率不同。',
    moves: [attack('折潮', 'water', 10, 57), attack('蓄雷', 'volt', 14, 16), attack('雾幕', 'stone', 6, 27, { shield: true })],
  },
  {
    name: '棱镜行刑者', area: '棱镜断层', type: '反制型', hp: 151, gate: 0.55, tint: '#c094ff', shape: 2,
    tip: '连续重复宠物技能会抬高镜返概率。利用冷却、轮换元素。',
    moves: [attack('镜返', 'stone', 8, 22, { punish: true }), attack('针状雷暴', 'volt', 15, 45), attack('裂焰', 'fire', 12, 33)],
  },
  {
    name: '拟态主脑', area: '主脑中枢', type: '在线适应型', hp: 173, gate: 0.6, tint: '#ff527f', shape: 3,
    tip: '它会统计锚和技能。常用元素会被压制，固定套路更容易引来拟态反制。',
    moves: [attack('拟态反制', 'stone', 12, 24, { punish: true }), attack('中枢涌流', 'water', 12, 40), attack('意识灼烧', 'fire', 16, 36)],
  },
];
