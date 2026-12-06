const TAU = Math.PI * 2;
const colors = { fire: '#ff733b', water: '#42d6ff', volt: '#ffe674', stone: '#c699ff', mint: '#6effbc', rose: '#ff7196', white: '#fff9ec' };
const lerp = (a, b, t) => a + (b - a) * t;
const point = (a, b, t, lift = 0) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) - lift * Math.sin(t * Math.PI) });
const clamp = t => Math.max(0, Math.min(1, t));
const fade = t => 1 - t;
const ease = t => 1 - (1 - t) ** 3;
const noise = i => { const n = Math.sin(i * 91.73 + 78.27) * 43758.5453; return n - Math.floor(n); };

function painters(ctx) {
  function line(draw, color, width, opacity = 1, glow = 12) {
    ctx.save();
    ctx.globalAlpha = clamp(opacity);
    ctx.strokeStyle = ctx.shadowColor = color;
    ctx.lineWidth = width;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.shadowBlur = glow * 0.35;
    ctx.beginPath(); draw(); ctx.stroke(); ctx.restore();
  }
  function beam(points, color, width, opacity = 1, glow = 12) {
    line(() => points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)), color, width, opacity, glow);
  }
  function halo(p, radius, color, alpha) {
    ctx.fillStyle = color;
    for (const [factor, brightness] of [[.72,.15],[.43,.27],[.20,.58],[.08,.90]]) {
      const size = Math.max(2, Math.round(radius * factor * .52));
      const x = Math.round(p.x), y = Math.round(p.y);
      ctx.globalAlpha = clamp(alpha * brightness);
      ctx.fillRect(x - size, y - Math.floor(size * .57), size * 2 + 1, Math.floor(size * 1.14) + 1);
      ctx.fillRect(x - Math.floor(size * .57), y - size, Math.floor(size * 1.14) + 1, size * 2 + 1);
    }
    ctx.globalAlpha = 1;
  }
  function ring(p, rx, ry, color, width, opacity, start = 0, end = TAU, rotation = 0) {
    line(() => ctx.ellipse(p.x, p.y, Math.max(1, rx), Math.max(1, ry), rotation, start, end), color, width, opacity);
  }
  function glyph(p, radius, sides, angle, color, opacity, width = 2) {
    const vertices = Array.from({ length: sides + 1 }, (_, i) => ({ x: p.x + Math.cos(angle + i * TAU / sides) * radius, y: p.y + Math.sin(angle + i * TAU / sides) * radius }));
    beam(vertices, color, width, opacity);
  }
  function bolt(a, b, color, opacity, seed, width = 3) {
    const segments = 9;
    const angle = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    const points = Array.from({ length: segments + 1 }, (_, i) => {
      const t = i / segments;
      const spread = (noise(i + seed * 13) - 0.5) * 35 * Math.sin(Math.PI * t);
      return { x: lerp(a.x, b.x, t) + Math.cos(angle) * spread, y: lerp(a.y, b.y, t) + Math.sin(angle) * spread };
    });
    beam(points, color, width * 3.3, opacity * 0.38, 20);
    beam(points, color, width, opacity, 8);
    beam(points, colors.white, width * 0.38, opacity, 2);
  }
  function particles(p, t, color, count, reach, shape = 'streak', seed = 0) {
    for (let i = 0; i < count; i += 1) {
      const a = noise(i + seed) * TAU;
      const speed = 0.3 + noise(i + seed + 36) * 0.7;
      const d = (0.08 + t) * reach * speed;
      const x = p.x + Math.cos(a) * d;
      const y = p.y + Math.sin(a) * d + t * t * 19;
      const size = 1.5 + noise(i + 68) * 4;
      const alpha = fade(t) * (0.5 + speed * 0.5);
      if (shape === 'shard') glyph({ x, y }, size * 1.8, 3, a + t * 2, color, alpha, 1.4);
      else if (shape === 'dot') halo({ x, y }, size * 2.2, color, alpha);
      else beam([{ x, y }, { x: x - Math.cos(a) * size * 2.5, y: y - Math.sin(a) * size * 2.5 }], color, 1.2 + size * 0.36, alpha, 7);
    }
  }
  function cross(p, size, color, alpha) {
    beam([{ x: p.x - size, y: p.y }, { x: p.x + size, y: p.y }], color, 2.4, alpha, 8);
    beam([{ x: p.x, y: p.y - size }, { x: p.x, y: p.y + size }], color, 2.4, alpha, 8);
  }
  function wave(p, radius, color, opacity, rotation = 0) {
    line(() => { ctx.moveTo(p.x - radius, p.y + radius * 0.1); ctx.quadraticCurveTo(p.x, p.y - radius * 0.98, p.x + radius, p.y + radius * 0.1); }, color, 4, opacity, 15);
    ring(p, radius, radius * 0.31, colors.white, 1.1, opacity * 0.7, rotation, rotation + 2.2);
  }
  return { line, beam, halo, ring, glyph, bolt, particles, cross, wave };
}

function createEffects(v) {
  const { beam, halo, ring, glyph, bolt, particles, cross, wave } = v;
  const anchors = {
    fire(p, t) {
      const r = 23 + 20 * ease(t);
      halo(p, r * 1.7, colors.fire, 0.64 * fade(t));
      ring(p, r, r * 0.49, colors.fire, 3, fade(t));
      for (let i = 0; i < 6; i += 1) {
        const x = p.x + Math.cos(i * TAU / 6 + t) * r;
        const y = p.y + Math.sin(i * TAU / 6 + t) * r * 0.42;
        beam([{ x: x - 5, y }, { x, y: y - 20 * (0.6 + noise(i)) }, { x: x + 6, y }], '#ffb271', 2, fade(t), 13);
      }
      particles(p, t, colors.fire, 15, 59, 'dot', 14);
    },
    water(p, t) {
      for (let i = 0; i < 3; i += 1) ring(p, 17 + i * 11 + t * 17, 8 + i * 4 + t * 7, i === 1 ? colors.white : colors.water, 2.6, fade(t) * 0.85);
      particles({ x: p.x, y: p.y - 7 }, t, colors.water, 18, 53, 'dot', 72);
    },
    volt(p, t) {
      glyph(p, 29 + ease(t) * 15, 3, -Math.PI / 2, colors.volt, fade(t), 2);
      bolt({ x: p.x - 14, y: p.y - 61 }, p, colors.volt, fade(t) * 0.9, Math.floor(t * 9), 2);
      particles(p, t, colors.volt, 15, 68, 'streak', 53);
    },
    stone(p, t) {
      glyph(p, 27 + ease(t) * 12, 6, t * 0.28, colors.stone, fade(t), 3);
      for (let i = 0; i < 5; i += 1) {
        const angle = i * TAU / 5 + t * 1.3;
        glyph({ x: p.x + Math.cos(angle) * 39, y: p.y + Math.sin(angle) * 17 - t * 15 }, 5 + noise(i) * 6, 4, angle, colors.stone, fade(t), 2);
      }
    },
  };
  const tools = {
    urge(pet, boss, t) {
      for (let i = 0; i < 3; i += 1) {
        const x = pet.x - 46 + i * 18 + t * 15;
        beam([{ x, y: pet.y - 12 }, { x: x + 13, y: pet.y }, { x, y: pet.y + 12 }], '#ffae62', 3, fade(t), 15);
      }
    },
    wager(pet, boss, t) {
      const p = { x: pet.x, y: pet.y - 23 };
      const r = 25 - 12 * ease(t);
      ring(p, r, r, colors.rose, 2, fade(t) + 0.1);
      for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) beam([{ x: p.x + Math.cos(a) * (r + 7), y: p.y + Math.sin(a) * (r + 7) }, { x: p.x + Math.cos(a) * (r - 4), y: p.y + Math.sin(a) * (r - 4) }], colors.rose, 2.4, fade(t));
    },
    inspect(pet, boss, t) {
      const p = { x: pet.x, y: pet.y - 9 };
      ring(p, 39, 25, colors.mint, 1.5, fade(t) * 0.8);
      ring(p, 29, 17, colors.mint, 1.5, fade(t) * 0.7, t * TAU, (t + 0.33) * TAU);
      beam([{ x: p.x - 34, y: p.y - 22 + t * 42 }, { x: p.x + 34, y: p.y - 22 + t * 42 }], '#b9fff2', 2.2, fade(t));
    },
    interrupt(pet, boss, t) {
      const r = 49 - t * 19;
      beam([{ x: boss.x - r, y: boss.y - r * 0.61 }, { x: boss.x + r, y: boss.y + r * 0.61 }], colors.rose, 4, fade(t), 18);
      beam([{ x: boss.x - r, y: boss.y + r * 0.61 }, { x: boss.x + r, y: boss.y - r * 0.61 }], colors.stone, 4, fade(t), 18);
    },
  };
  const skills = {
    ember(pet, boss, t) {
      const head = point(pet, boss, ease(t), 41);
      for (let i = 9; i >= 0; i -= 1) {
        const tail = point(pet, boss, ease(Math.max(0, t - i * 0.035)), 41);
        halo(tail, 13 + (9 - i) * 2.3, i < 2 ? '#ffad53' : colors.fire, fade(t) * (0.8 - i * 0.048));
      }
      halo(head, 15, colors.white, fade(t));
      particles(head, t, colors.fire, 14, 48, 'streak', 31);
    },
    surge(pet, boss, t) {
      for (let i = 2; i >= 0; i -= 1) {
        const p = point(pet, boss, ease(Math.max(0, t - i * 0.08)), 9);
        wave({ x: p.x, y: p.y + 7 + i * 3 }, 26 + t * 18, i ? '#258afb' : colors.water, fade(t) * (1 - i * 0.22));
        particles(p, Math.min(0.98, t + i * 0.1), colors.water, 9, 47, 'dot', 39 + i);
      }
    },
    flash(pet, boss, t) {
      const head = point(pet, boss, clamp(t * 4));
      bolt(pet, head, colors.volt, fade(t), Math.floor(t * 15), 4.2);
      if (t > 0.15) bolt({ x: head.x + 7, y: head.y - 77 }, head, colors.volt, fade(t) * 0.8, 3, 2.3);
      halo(head, 45, colors.volt, fade(t) * 0.48);
    },
    guard(pet, boss, t) {
      const r = 37 + ease(t) * 12;
      halo(pet, r * 1.45, colors.stone, fade(t) * 0.48);
      glyph(pet, r, 6, Math.PI / 6, colors.stone, fade(t) + 0.13, 3.4);
      glyph(pet, r * 0.72, 6, Math.PI / 6, '#ead7ff', fade(t) * 0.65, 1.5);
      particles(pet, t, colors.stone, 12, 64, 'shard', 47);
    },
    heal(pet, boss, t) {
      halo(pet, 67, colors.mint, fade(t) * 0.56);
      ring({ x: pet.x, y: pet.y + 21 }, 32 + 21 * t, 10 + 8 * t, colors.mint, 2.6, fade(t));
      for (let i = 0; i < 7; i += 1) cross({ x: pet.x + (noise(i + 17) - 0.5) * 91, y: pet.y + 28 - t * (47 + noise(i) * 55) - i % 3 * 13 }, 3 + noise(i + 7) * 5, colors.mint, fade(t));
    },
    charge(pet, boss, t) {
      for (let i = 0; i < 3; i += 1) ring(pet, 12 + (i + 1) * 11 - t * 9, 7 + i * 5, colors.water, 2.4, fade(t), t * TAU + i, t * TAU + i + 4, -0.16 + i * 0.19);
      bolt({ x: pet.x - 4, y: pet.y - 57 }, pet, '#75e6ff', fade(t) * 0.74, 4, 2);
      halo(pet, 44, '#4daaff', fade(t) * 0.63);
    },
    dodge(pet, boss, t) {
      for (let i = 0; i < 4; i += 1) {
        const p = { x: pet.x - (i + 1) * 12, y: pet.y + i * 2 };
        glyph(p, 17 - i * 2, 4, 0, '#97fff0', fade(t) * (0.74 - i * 0.13), 1.7);
        beam([{ x: p.x - 22, y: p.y + i * 5 - 15 }, { x: p.x + 10, y: p.y + i * 5 - 22 }], '#aad7ff', 1.6, fade(t) * 0.85);
      }
    },
    counter(pet, boss, t) {
      ring(pet, 40, 48, colors.stone, 3.5, fade(t), -1.15, 1.15);
      const p = point(pet, boss, ease(t), 16);
      for (const side of [-1, 1]) beam([{ x: p.x - 24, y: p.y - side * 19 }, { x: p.x + 24, y: p.y + side * 19 }], side > 0 ? '#f2d0ff' : '#e585ff', 4.4, fade(t), 16);
      particles(p, t, colors.stone, 13, 61, 'shard', 53);
    },
  };
  const reactions = {
    steam(p, t) {
      for (let i = 0; i < 16; i += 1) {
        const angle = i * TAU / 16;
        const radius = ease(t) * (24 + noise(i + 32) * 55);
        halo({ x: p.x + Math.cos(angle) * radius, y: p.y + Math.sin(angle) * radius * 0.61 - 24 * t }, 25 + noise(i) * 25 + t * 15, i % 3 ? '#c4efff' : '#ffbd97', fade(t) * 0.52);
      }
      ring(p, 13 + 75 * ease(t), 7 + 33 * ease(t), '#ffe6c9', 3, fade(t));
      particles(p, t, colors.white, 24, 102, 'streak', 22);
    },
    shock(p, t) {
      ring(p, 18 + ease(t) * 74, 13 + ease(t) * 34, colors.water, 3.2, fade(t));
      for (let i = 0; i < 6; i += 1) {
        const a = i * TAU / 6 + t * 0.74;
        bolt(p, { x: p.x + Math.cos(a) * (32 + 53 * ease(t)), y: p.y + Math.sin(a) * (28 + 43 * ease(t)) }, i % 2 ? '#99f3ff' : '#40bcff', fade(t), i + Math.floor(t * 6), 2.2);
      }
      halo(p, 85, colors.water, fade(t) * 0.55);
    },
    freeze(p, t) {
      const size = 27 + 41 * ease(t);
      glyph(p, size, 6, t * 0.24, '#91eaff', fade(t) + 0.12, 3);
      glyph(p, size * 0.7, 6, Math.PI / 6 + t * 0.24, '#e1fcff', fade(t) + 0.1, 1.6);
      for (let i = 0; i < 6; i += 1) {
        const angle = i * TAU / 6;
        const q = { x: p.x + Math.cos(angle) * size, y: p.y + Math.sin(angle) * size };
        beam([p, q], '#a8f4ff', 1.7, fade(t));
        glyph(q, 7, 3, angle, '#edffff', fade(t));
      }
      particles(p, t, '#90dcff', 29, 91, 'shard', 16);
    },
    overload(p, t) {
      halo(p, 121, '#ff683d', fade(t) * 0.75);
      halo(p, 42 + t * 45, '#fff0a0', fade(t) * 0.78);
      for (let i = 0; i < 3; i += 1) ring(p, 10 + ease(t) * (43 + i * 25), 8 + ease(t) * (29 + i * 19), i % 2 ? colors.fire : '#ffcb60', 3.6 - i * 0.7, fade(t) * (1 - i * 0.17));
      particles(p, t, '#ffbb5c', 32, 126, 'streak', 61);
    },
    backlash(p, t) {
      halo(p, 60, colors.rose, fade(t) * 0.63);
      glyph(p, 22 + 35 * ease(t), 3, -Math.PI / 2, colors.rose, fade(t), 3);
      particles(p, t, '#ff527e', 20, 74, 'shard', 57);
    },
    chain(p, t) {
      const r = 24 + 82 * ease(t);
      for (const rotation of [-0.42, 0.42]) ring(p, r, r * 0.29, '#ffe395', 3.5, fade(t), 0, TAU, rotation);
      glyph(p, r * 0.67, 4, Math.PI / 4 + t * 0.5, '#fff4bd', fade(t), 2.4);
      cross(p, 23 + 15 * ease(t), '#fff4bd', fade(t));
      particles(p, t, '#ffd45f', 27, 115, 'streak', 67);
    },
  };
  return { anchors, tools, skills, reactions };
}

export const turnDuration = 1080;
const skillColors = { ember: colors.fire, surge: colors.water, flash: colors.volt, guard: colors.stone, heal: colors.mint, charge: colors.water, dodge: '#97fff0', counter: '#e585ff' };
const commandColors = { fire: colors.fire, water: colors.water, volt: colors.volt, stone: colors.stone, urge: '#ffae62', wager: colors.rose, inspect: colors.mint, interrupt: colors.rose };
const reactionNames = { 蒸汽爆发: 'steam', 感电: 'shock', 冻结: 'freeze', 过载: 'overload' };

export function initBattleEffects(canvas, getPositions) {
  const context = canvas.getContext('2d');
  if (!context) return { preview() {}, play() {} };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const v = painters(context);
  const { anchors, tools, skills, reactions } = createEffects(v);
  let animation = 0;
  let width = 0;
  let height = 0;
  let turn = null;
  let preview = null;
  const clear = () => context.clearRect(0, 0, width, height);

  function frame(now) {
    clear();
    const positions = getPositions() ?? { pet: { x: width * 0.33, y: height * 0.57 }, boss: { x: width * 0.66, y: height * 0.47 } };
    let { pet, boss } = positions;
    const scale = Math.min(1.25, Math.max(0.56, width / 720));
    context.save();
    context.scale(scale, scale);
    pet = { x: pet.x / scale, y: pet.y / scale };
    boss = { x: boss.x / scale, y: boss.y / scale };
    const origin = positions.trainer ? { x: positions.trainer.x / scale, y: positions.trainer.y / scale } : { x: pet.x - 70, y: pet.y - 44 };
    const transmit = (id, t) => {
      const tint = commandColors[id];
      if (!tint) return;
      const target = id === 'interrupt' ? boss : pet;
      const head = point(origin, target, ease(t), 22);
      const tail = point(origin, target, ease(Math.max(0, t - 0.28)), 22);
      v.halo(origin, 29, tint, fade(t) * 0.72);
      v.beam([origin, tail, head], tint, 1.9, fade(t) * 0.75, 9);
      v.halo(head, 19, tint, fade(t) * 0.8);
    };
    const stage = (age, start, duration, draw) => {
      if (age >= start && age < start + duration) draw(motion.matches ? 0.32 : (age - start) / duration);
    };
    if (preview) {
      const age = now - preview.started;
      stage(age, 0, 390, t => {
        transmit(preview.id, t);
        anchors[preview.id]?.(pet, t);
        tools[preview.id]?.(pet, boss, t);
      });
      if (age >= 390) preview = null;
    }
    if (turn) {
      const { event } = turn;
      const age = now - turn.started;
      stage(age, 0, 320, t => {
        transmit(event.anchor ?? event.tool, t);
        anchors[event.anchor]?.(pet, t);
        tools[event.tool]?.(pet, boss, t);
        if (event.frozen) reactions.freeze(pet, t);
        if (event.rest) {
          v.ring(pet, 22 + 17 * t, 22 + 17 * t, '#bfa4ff', 2.4, fade(t), 0.25, 4.8, -0.45);
          v.particles({ x: pet.x, y: pet.y - 23 }, t, colors.stone, 10, 56, 'dot', 38);
        }
      });
      stage(age, 160, 435, t => skills[event.skill]?.(pet, boss, t));
      stage(age, 495, 510, t => {
        const effect = reactionNames[event.result.name];
        if (effect && event.result.kind === 'good') reactions[effect](boss, t);
        else if (event.result.kind === 'bad') reactions.backlash(pet, t);
        else if (event.damage > 0) {
          v.halo(boss, 54, skillColors[event.skill] ?? colors.white, fade(t) * 0.7);
          v.particles(boss, t, skillColors[event.skill] ?? colors.white, 14, 70, 'streak', 22);
        }
        if (event.chain) reactions.chain({ x: boss.x, y: boss.y - 9 }, t);
      });
      stage(age, 770, 300, t => {
        if (!event.incoming) return;
        const tint = colors[event.bossElement] ?? '#ff776c';
        const end = point(boss, pet, ease(t), 16);
        v.beam([point(boss, pet, ease(Math.max(0, t - 0.28)), 16), end], tint, 3.2, fade(t) * 0.8, 11);
        v.halo(end, 28, tint, fade(t) * 0.7);
        if (event.blocked && t > 0.28) {
          const alpha = fade(t) * 1.2;
          v.glyph(pet, 33 + t * 19, 6, Math.PI / 6, colors.stone, alpha, 3.7);
          v.particles(pet, t, colors.stone, 15, 55, 'shard', 45);
        }
      });
      if (age >= turnDuration) turn = null;
    }
    context.restore();
    animation = turn || preview ? requestAnimationFrame(frame) : 0;
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = width < 530 ? 0.61 : 0.43;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const wake = () => { if (!animation) animation = requestAnimationFrame(frame); };
  return {
    preview(id) {
      preview = { id, started: performance.now() };
      wake();
    },
    play(event) {
      preview = null;
      turn = { event, started: performance.now() };
      wake();
    },
  };
}
