import { drawPixelArt, paintSprite } from './characters.js';

const bossSprites = ['sentinel', 'weaver', 'executioner', 'mainframe'];
const colors = [
  { sky: ['#302652','#49375f','#725075','#a46d88'], cloud: '#865b80', edge: '#ba8398', far:'#624c76', near:'#443956', soil:'#302c4d', turf:'#4d5673', pale:'#757f92', grass:'#81ae9a', spark:'#ffccab' },
  { sky: ['#233c61','#335577','#477f96','#6caaad'], cloud: '#658ba6', edge:'#9ac3bd', far:'#4b7b94', near:'#35546f', soil:'#24394f', turf:'#4b6f76', pale:'#82a3a0', grass:'#79c8a9', spark:'#d6ffe1' },
  { sky: ['#302347','#433461','#6a50a0','#9a77bb'], cloud: '#7e63a3', edge:'#c19bd4', far:'#715896', near:'#4a3e73', soil:'#352c51', turf:'#625e84', pale:'#9a90b1', grass:'#ac91cc', spark:'#ebc0ed' },
  { sky: ['#302443','#543259','#7c466e','#b16e89'], cloud: '#8b567e', edge:'#d99eb1', far:'#764c77', near:'#4f3a66', soil:'#372d50', turf:'#625779', pale:'#a18da7', grass:'#c480ad', spark:'#fbd6b9' },
];

const mix = i => { const n = Math.sin(i * 97.37 + 28.61) * 43758.5453; return n - Math.floor(n); };

function backdrop(canvas, width, height, stage) {
  const ctx = canvas.getContext('2d');
  const { box, oval, poly } = drawPixelArt(ctx);
  const p = colors[stage];
  const floor = Math.round(height * 0.77);
  p.sky.forEach((color, i) => box(color, 0, Math.floor(i * floor / 4), width, Math.ceil(floor / 4) + 1));
  for (let i = 0; i < 73; i += 1) {
    const x = Math.round(mix(i) * width);
    const y = Math.round(6 + mix(i + 90) * (floor - 8));
    box(i % 6 ? '#bd93af' : '#fff0cb', x, y, 1, 1);
    if (i % 11 === 0) { box(p.spark, x - 1, y, 3, 1); box(p.spark, x, y - 1, 1, 3); }
  }
  const moonX = Math.round(width * 0.53), moonY = Math.round(height * 0.30);
  oval(p.cloud, moonX, moonY, 22, 22); oval('#e7aab0', moonX, moonY, 19, 19);
  oval('#ffc9b4', moonX - 1, moonY - 1, 17, 17);
  box('#e7aab0', moonX + 6, moonY - 9, 5, 2); box('#e7aab0', moonX + 3, moonY + 5, 10, 3);
  box('#eeb0a8', moonX - 13, moonY + 11, 17, 2);
  for (let i = 0; i < 8; i += 1) {
    const x = Math.round((i + 0.3) * width / 8 + (mix(i + 200) - 0.5) * 28);
    const y = 27 + Math.round(mix(i + 300) * 48);
    const z = 13 + Math.round(mix(i + 250) * 23);
    poly(p.cloud, [[x-z,y+6],[x-z+6,y+3],[x-6,y+3],[x-2,y-1],[x+10,y-1],[x+14,y+2],[x+z,y+2],[x+z+4,y+6],[x+z+14,y+6],[x+z+14,y+8],[x-z-8,y+8],[x-z-8,y+6]]);
    box(p.edge,x-3,y+1,13,1);
  }
  for (let i = -1; i < 8; i += 1) {
    const x = Math.round(i * width / 6);
    const y = Math.round(floor - 32 - mix(i + 60) * 25);
    poly(p.far, [[x-48,floor],[x-16,y+22],[x-5,y+21],[x+5,y+9],[x+13,y+8],[x+18,y],[x+24,y],[x+32,y+14],[x+42,y+15],[x+64,floor]]);
    poly(p.edge, [[x+4,y+12],[x+13,y+8],[x+18,y],[x+23,y],[x+31,y+13],[x+23,y+10],[x+18,y+13],[x+15,y+12]]);
  }
  for (const [fraction, high, span] of [[.05,33,20],[.23,22,15],[.72,18,16],[.91,39,35]]) {
    const x = Math.round(width * fraction), y = floor - high;
    poly(p.near, [[x-span,y+5],[x-span+8,y],[x-5,y],[x-3,y-7],[x+8,y-7],[x+12,y],[x+span,y],[x+span-3,y+9],[x+7,y+13],[x-5,y+17],[x-18,y+13]]);
    box(p.far,x-span+8,y+1,span+5,2);box(p.grass,x-1,y-8,8,2);
    for (let i = 0; i < 3; i += 1) box(p.cloud,x-9+i*5,y+5+(i%2)*2,2,2);
  }
  const rim = floor + 4;
  poly(p.near, [[0,floor-3],[width*.12,floor-8],[width*.30,floor-5],[width*.49,floor-12],[width*.69,floor-5],[width*.88,floor-12],[width,floor-7],[width,height],[0,height]]);
  poly(p.pale, [[0,rim],[width*.10,floor-1],[width*.35,floor],[width*.58,floor-4],[width*.86,floor-1],[width,rim],[width,height],[0,height]]);
  poly(p.turf, [[0,rim+3],[width*.10,floor+3],[width*.35,floor+5],[width*.58,floor],[width*.86,floor+3],[width,rim+3],[width,height],[0,height]]);
  poly(p.soil, [[0,floor+27],[width*.22,floor+24],[width*.44,floor+27],[width*.67,floor+23],[width*.83,floor+27],[width,floor+24],[width,height],[0,height]]);
  for (let i = 0; i < 72; i += 1) {
    const x = Math.round(mix(i + 580) * width), y = floor + 8 + Math.round(mix(i + 780) * 38);
    box(i % 3 ? p.near : p.pale, x, y, 3 + Math.round(mix(i + 400) * 7), 1);
  }
  for (const x of [5,23,Math.round(width*.54),width-25,width-9]) {
    box(p.grass,x,floor+8,5,4); box(p.grass,x-2,floor+6,2,3); box(p.grass,x+5,floor+5,2,4);
    box(p.spark,x+2,floor+4,2,2);
  }
  return floor;
}

export function initArena(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setStage() {}, setStance() {}, preview() {}, play() {}, positions() { return null; } };
  const background = document.createElement('canvas');
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 78;
  spriteCanvas.height = 71;
  const spriteContext = spriteCanvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let stage = 0;
  let stance;
  let pending;
  let cast;
  let positions;
  let floor = 0;

  function refresh() {
    floor = backdrop(background, canvas.width, canvas.height, stage);
  }
  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    canvas.width = background.width = Math.max(195, Math.round(width / (width < 530 ? 1.64 : 2.34)));
    canvas.height = background.height = Math.round(height / width * canvas.width);
    ctx.imageSmoothingEnabled = false;
    refresh();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const art = drawPixelArt(ctx);
  function frame(now) {
    const time = reduced.matches ? 0 : now / 1000;
    const age = cast && !reduced.matches ? now - cast.start : Infinity;
    const beat = (start, duration) => age >= start && age < start + duration ? Math.sin(Math.PI * (age - start) / duration) : 0;
    const width = canvas.width, height = canvas.height;
    ctx.drawImage(background, 0, 0);
    const blink = time % 4.1 > 3.91;
    const attack = cast?.event.damage > 0 ? beat(160, 385) : 0;
    const dodge = cast?.event.skill === 'dodge' ? beat(170, 605) : 0;
    const rest = cast?.event.rest ? beat(90, 810) : 0;
    const hurt = cast?.event.incoming ? beat(925, 145) : 0;
    const hit = cast?.event.damage ? beat(497, 235) : 0;
    const retaliation = cast?.event.incoming ? beat(770, 242) : 0;
    const signal = (pending && now - pending.start < 380) || ((cast?.event.anchor || cast?.event.tool) && now - cast.start < 340);
    const trainerX = Math.round(width * (width < 260 ? .04 : .11));
    const actorScale = width < 260 ? .88 : 1;
    const foxX = Math.round(width * (width < 260 ? .29 : .31) + attack * 15 + dodge * 15 - hurt * 4);
    const bossX = Math.round(width * (width < 260 ? .66 : .68) + hit * 5 - retaliation * 6);
    const trainerY = floor - 54 * actorScale;
    const foxY = floor - (47 + attack * 7 + dodge * 10 - rest * 4) * actorScale;
    const bossY = floor - (61 + Math.round(Math.sin(time * 3) * 3)) * actorScale;
    const p = colors[stage];
    for (let i = 0; i < 15; i += 1) {
      const x = Math.round(mix(i + 100) * width + Math.sin(time + i) * 4);
      const y = Math.round(floor - mix(i + 180) * 42 - Math.sin(time * 1.3 + i) * 3);
      if ((Math.floor(time * 3) + i) % 4) art.box(p.spark, x, y, i % 5 ? 1 : 2, 1);
    }
    for (const [x,y,r,tint] of [[trainerX+26*actorScale,floor+13,22,'#aa7b87'],[foxX+39*actorScale,floor+14,22,'#a2ccb9'],[bossX+36*actorScale,floor+10,31, p.edge]]) {
      art.oval('#37334f', Math.round(x),y,Math.round(r*actorScale),5);
      art.box(tint,x-r*.69,y+4,Math.round(r*1.32),1);
    }
    const sprite = (id, x, y, pose) => {
      spriteContext.clearRect(0, 0, spriteCanvas.width, spriteCanvas.height);
      paintSprite(spriteContext, id, { blink, time, stance, ...pose });
      ctx.drawImage(spriteCanvas, Math.round(x), Math.round(y), Math.round(spriteCanvas.width * actorScale), Math.round(spriteCanvas.height * actorScale));
    };
    sprite(bossSprites[stage],bossX,bossY,{ attack: retaliation });
    sprite('trainer',trainerX,trainerY,{ signal });
    sprite('fox',foxX,foxY,{ resting:rest>.2,running:attack+dodge>.5 });
    const project = (x,y) => ({ x: x * canvas.clientWidth / width, y: y * canvas.clientHeight / height });
    positions = { trainer: project(trainerX+(signal?55:48)*actorScale,trainerY+(signal?40:52)*actorScale), pet:project(foxX+42*actorScale,foxY+33*actorScale), boss:project(bossX+36*actorScale,bossY+36*actorScale) };
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    setStage(value) { if (stage !== value.shape) { stage = value.shape; refresh(); } },
    setStance(value) { stance = value; },
    preview(id) { pending = { id, start: performance.now() }; },
    play(event) { pending = null; cast = { event, start: performance.now() }; },
    positions() { return positions; },
  };
}
