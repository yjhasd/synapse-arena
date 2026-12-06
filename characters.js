// Sprites use a small pixel grid so they stay sharp at any display size.
export function drawPixelArt(ctx) {
  function box(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function poly(color, points) {
    const ys = points.map(point => point[1]);
    for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y += 1) {
      const scan = y + 0.5;
      const cuts = [];
      for (let i = 0; i < points.length; i += 1) {
        const [ax, ay] = points[i];
        const [bx, by] = points[(i + 1) % points.length];
        if ((ay <= scan && scan < by) || (by <= scan && scan < ay)) cuts.push(ax + (bx - ax) * (scan - ay) / (by - ay));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        const left = Math.round(cuts[i]);
        box(color, left, y, Math.round(cuts[i + 1]) - left, 1);
      }
    }
  }
  function oval(color, x, y, rx, ry) {
    for (let dy = -ry; dy <= ry; dy += 1) {
      const half = Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2));
      box(color, x - half, y + dy, half * 2 + 1, 1);
    }
  }
  return { box, poly, oval };
}

const ink = '#29213c';
const cream = '#fff1cd';
const white = '#fffaff';

function fox({ box, poly, oval }, { blink, resting, running, time }) {
  const swing = Math.round(Math.sin(time * 4.5) * 2);
  const blue = '#5864ad', sky = '#8bceeb', dark = '#3d407a', teal = '#337c8d';
  poly(ink, [[28,42],[18,34],[13,30+swing],[5,22+swing],[1,22+swing],[2,34],[8,44],[16,51],[27,52]]);
  poly(blue, [[27,45],[16,37],[9,32+swing],[3,24+swing],[4,34],[10,43],[18,49],[27,50]]);
  poly('#c2e2f8', [[3,24+swing],[8,27+swing],[10,31+swing],[8,37],[5,34]]);
  box(sky, 10, 40, 5, 2); box(teal, 15, 43, 3, 3);
  oval(ink, 35, 46, 18, 11); oval(dark, 35, 46, 16, 9); oval(sky, 38, 45, 11, 8);
  const foot = running ? -3 : 0;
  for (const [x,y] of [[24,55],[36,54],[47,55]]) {
    oval(ink,x,y,6,4); oval(blue,x+1,y-1,5,2); box(sky,x+2,y-2+foot,2,2);
  }
  poly(ink, [[20,29],[18,7],[22,3],[37,21],[45,19],[55,4],[59,4],[61,11],[59,33],[62,38],[59,45],[50,49],[32,49],[22,45],[17,39]]);
  poly(blue, [[22,28],[20,8],[22,6],[35,23],[46,22],[56,7],[58,8],[58,30],[61,38],[57,44],[50,47],[32,47],[23,43],[19,38]]);
  poly('#c2e7fc', [[24,11],[32,23],[26,25]]); poly('#d9c8fc', [[55,11],[49,23],[56,25]]);
  box(sky, 22, 12, 2, 6); box('#aafbe4', 55, 15, 2, 5);
  poly(cream, [[22,33],[28,29],[39,29],[44,32],[51,28],[57,30],[60,37],[56,44],[49,47],[33,46],[24,43],[20,38]]);
  box('#ecbc42', 39, 24, 5, 3); box('#fff293', 40, 23, 3, 5);
  if (blink || resting) { box(ink,31,36,6,2); box(ink,49,35,6,2); }
  else {
    oval(ink, 34, 35, 4, 5); oval(ink, 52, 34, 4, 5);
    box('#43b7a7',31,35,3,3); box('#43b7a7',49,34,3,3); box(white,34,32,2,2); box(white,52,31,2,2);
  }
  box('#f59fae', 25,39,5,2); box('#f59fae', 54,39,4,2);
  box(ink, 41,39,5,2); box(ink, 43,42,2,1); box('#b36986', 44,43,3,1);
  box('#57d5bc',42,49,4,4); box(white,43,49,2,2);
}

function trainer({ box, poly, oval }, { blink, signal, time }) {
  const hair = '#543a66', sapphire = '#554b83', coat = '#e9a750', gold = '#ffd980', leather = '#aa623f', skin = '#ffd3aa', scarf = '#cf617d';
  const flutter = Math.round(Math.sin(time * 5) * 2);
  poly(ink, [[22,35],[3,36+flutter],[0,43+flutter],[9,45+flutter],[18,41],[23,42]]);
  poly(scarf, [[22,37],[5,38+flutter],[3,42+flutter],[9,43+flutter],[18,39],[23,40]]);
  poly(ink, [[20,37],[34,37],[40,47],[40,54],[37,56],[38,63],[35,67],[27,67],[25,58],[24,67],[13,67],[12,62],[14,55],[13,48]]);
  box(sapphire, 17,53,9,9); box(hair,26,53,9,9); box('#765983',14,62,10,3); box('#765983',28,62,8,3);
  poly(coat, [[21,39],[32,39],[37,46],[36,51],[38,56],[29,56],[26,48],[24,57],[15,56],[16,47]]);
  box(gold,20,43,3,11); box(gold,31,43,3,10); box(leather,22,50,9,2); box('#fff3a5',26,50,3,2);
  poly(ink, [[16,41],[12,43],[8,53],[11,57],[16,55],[19,47]]); poly(coat, [[16,43],[13,45],[10,53],[12,55],[15,53],[17,47]]);
  const hand = signal ? [54,38] : [47,51];
  poly(ink, [[34,41],[40,41],[hand[0],hand[1]-2],[hand[0]+4,hand[1]+3],[hand[0],hand[1]+7],[36,50]]);
  poly(coat, [[36,43],[40,43],[hand[0],hand[1]],[hand[0]+2,hand[1]+3],[hand[0]-1,hand[1]+5],[37,48]]);
  oval(sapphire, hand[0]+1,hand[1]+2,4,3); box('#8cebe2',hand[0]+2,hand[1]+1,3,2);
  poly(ink, [[12,16],[14,10],[20,7],[23,3],[34,3],[45,9],[50,17],[48,31],[44,35],[42,40],[19,41],[13,37],[9,27]]);
  poly(hair, [[12,17],[15,12],[22,8],[24,5],[34,5],[44,10],[48,17],[46,30],[40,37],[19,39],[14,35],[11,27]]);
  box('#8a668d', 23,7,10,2); box('#a47e9f',36,9,5,2);
  poly(skin, [[18,23],[23,18],[28,23],[36,17],[44,22],[45,30],[41,36],[36,39],[24,38],[17,33]]);
  poly('#d47c85', [[16,36],[24,38],[36,39],[42,36],[44,40],[39,43],[23,42],[18,40]]);
  box(ink,14,16,34,6); box('#608bb0',17,16,12,4); box('#6fa7bb',32,16,12,4); box('#c3eef0',19,16,5,1); box('#c3eef0',34,16,6,1); box(gold,29,16,3,3);
  box(ink,25,27,3,blink?1:4); box(ink,38,26,3,blink?1:4);
  if (!blink) { box(white,25,27,1,1); box(white,38,26,1,1); }
  box('#f591a1',21,32,4,2); box('#f591a1',40,31,3,2); box('#a65a71',32,33,4,1); box('#b45c6f',34,34,3,1);
}

function eyes({ box, oval }, x, y, blink, tint = cream) {
  for (const side of [-1,1]) {
    if (blink) box(ink,x+side*8-3,y,6,2);
    else { oval(ink,x+side*8,y,4,5); box(tint,x+side*8-2,y-2,2,2); }
  }
}

function sentinel(art, { blink, stance, time }) {
  const { box, poly, oval } = art;
  const scarlet = '#c3667b', purple = '#74547f', rose = '#ed9f9c', steel = '#523f60';
  for (const side of [-1,1]) {
    const x = 36+side*24;
    oval(ink,x,34,9,13); oval(purple,x,33,7,11); box(scarlet,x-4,26,8,10);
    for (let i=0;i<3;i+=1) box('#ffc39c',x-4+i*3,42,2,4);
    oval(ink,36+side*12,55,8,6); oval(steel,36+side*12,54,6,4);
  }
  poly(ink, [[11,24],[12,12],[10,3],[19,6],[26,14],[45,14],[52,6],[61,3],[59,13],[62,24],[58,48],[48,55],[24,55],[14,48]]);
  poly(purple, [[13,24],[15,14],[13,6],[19,9],[25,16],[46,16],[53,9],[58,6],[56,14],[60,24],[56,46],[47,53],[25,53],[16,46]]);
  poly(rose, [[14,8],[21,13],[23,19],[17,16]]); poly(rose, [[56,8],[51,11],[48,19],[54,16]]);
  poly(scarlet, [[16,24],[22,18],[31,17],[35,20],[41,17],[52,19],[57,24],[56,32],[48,36],[24,36],[17,31]]);
  box('#f6c3ac',25,19,6,2); box('#f6c3ac',42,20,8,2);
  eyes(art,36,27,blink); box('#ffe1ba', 34,32,4,2);
  oval(ink,36,44,12,10);
  const hot = stance==='heavy', open = stance==='vent';
  const main = hot ? '#ff665d' : open ? '#ffd784' : '#e2799c';
  oval(hot?'#9b435d':'#8b5d83',36,43,9,8);
  poly(main, [[36,35],[43,43],[36,51],[29,43]]); box('#fff2aa',35,40,3,7);
  if (hot) {
    for (const [x,y] of [[24,36],[48,38],[29,32],[42,51]]) box(time%1<.5?'#ff9a74':'#ffe3a4',x,y,2,3);
  }
  for (const side of [-1,1]) {
    const x = 36+side*(open?20:14);
    poly(steel, [[x-4,37],[x+5,35],[x+6,45],[x+3,49],[x-5,48]]); box(rose,x-4,38,7,2);
  }
}

function weaver(art, { blink, time }) {
  const { box, poly, oval } = art;
  const flap = Math.round(Math.sin(time * 5) * 5);
  const sea = '#58b1cc', navy='#426696', foam='#b8eddf';
  for (const side of [-1,1]) {
    const wing = (color, points) => poly(color, points.map(([x,y]) => [36+side*x,y]));
    wing(ink, [[4,26],[18,11],[33,6+flap],[35,15+flap],[31,29],[22,38],[7,38]]);
    wing(navy, [[6,27],[18,13],[33,8+flap],[33,16+flap],[29,28],[21,36],[7,36]]);
    wing(sea, [[8,28],[20,14],[31,10+flap],[28,19],[21,28],[13,31]]);
    wing(foam, [[13,25],[20,17],[28,13+flap],[24,20]]);
    wing(ink, [[7,37],[14,36],[16,44],[22,49],[25,52],[23,57],[15,54],[9,46]]);
    wing(sea, [[9,39],[13,39],[16,46],[23,52],[22,55],[16,52],[11,46]]);
    box(foam,36+side*22-2,52,4,3);
  }
  oval(ink,36,30,18,15); oval(sea,36,29,16,13); oval(foam,36,29,12,9);
  box('#d9fbff',32,18,8,2); eyes(art,36,28,blink); box(navy,35,34,4,2);
  box('#ffb9be',25,32,4,2); box('#ffb9be',44,32,4,2);
}

function executioner(art, { blink, time, attack }) {
  const { box, poly, oval } = art;
  const lilac='#a992de', violet='#7957ae', plum='#51417d', shine='#f4d4fa';
  for (const side of [-1,1]) {
    const lift=Math.round(Math.sin(time*3.7+side)*2-attack*5);
    const blade=(color, points)=>poly(color, points.map(([x,y])=>[36+side*x,y+lift]));
    blade(ink,[[12,19],[20,12],[30,2],[34,6],[35,40],[22,58],[18,53],[15,41]]);
    blade(violet,[[14,20],[22,13],[31,4],[33,8],[33,39],[23,55],[20,51],[17,40]]);
    blade(lilac,[[18,23],[31,7],[30,33],[22,52],[21,34]]);
    blade(shine,[[32,7],[33,39],[25,51],[28,38]]);
  }
  poly(ink,[[18,28],[25,20],[36,7],[48,20],[55,29],[50,45],[36,57],[21,46]]);
  poly(plum,[[20,28],[27,21],[36,10],[47,21],[53,29],[48,44],[36,54],[23,45]]);
  poly(lilac,[[24,31],[36,12],[48,31],[42,41],[30,41]]);
  poly(shine,[[33,21],[36,13],[40,22],[36,27]]);
  oval('#dfb5e5',36,33,10,7);
  if (blink) box(ink,31,33,10,2); else { oval(ink,36,33,4,5);box(white,35,31,2,2); }
  box('#ff9ac0',27,35,3,2); box('#ff9ac0',43,35,3,2);
  box(shine,34,47,4,4);
}

function mainframe(art, { blink, time, attack }) {
  const { box, poly, oval } = art;
  const berry='#9e557c', petal='#ef9ebb', brass='#f5c280';
  for (const side of [-1,1]) {
    for (let i=0;i<3;i+=1) {
      const x=38+side*(8+i*8), tip=x+side*5, wave=Math.round(Math.sin(time*5+i)*2-attack*4);
      poly(ink,[[x-4,40],[x+4,40],[tip+3,53+wave],[tip,60+wave],[tip-4,56+wave]]);
      poly(berry,[[x-2,41],[x+2,41],[tip+2,53+wave],[tip,57+wave],[tip-2,54+wave]]);
      box(petal,tip-1,54+wave,3,2);
    }
  }
  oval(ink,38,30,25,22); oval(berry,38,30,23,20); oval('#663a72',38,35,20,14);
  poly(ink,[[16,18],[9,6],[13,4],[24,12],[28,6],[33,13],[39,2],[44,12],[50,7],[53,12],[63,4],[67,7],[60,23],[53,22],[23,22]]);
  poly(brass,[[13,7],[24,15],[28,9],[33,16],[39,5],[44,15],[50,10],[53,15],[64,7],[58,19],[20,19]]);
  box('#fff0ae',37,9,4,7); box('#f7a2c2',35,15,8,4);
  oval(ink,38,30,17,12); oval(petal,38,30,15,10); oval(cream,38,30,13,8);
  if (blink) box(ink,31,30,14,2);
  else { const x=38+Math.round(Math.sin(time*2)*3);oval(berry,x,30,6,8);oval(ink,x,30,4,6);box(white,x-2,26,3,3); }
  box(petal,25,39,4,2); box(petal,47,39,4,2); box(cream,36,43,5,2);
}

export function paintSprite(ctx, id, pose) {
  const paint = { fox, trainer, sentinel, weaver, executioner, mainframe }[id];
  paint(drawPixelArt(ctx), pose);
}
