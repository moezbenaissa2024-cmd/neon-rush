// The signs of the driving blocks, shared by all of them. Painted at a fixed size and scaled to the sheet.
import { JP, TUBE as NEON } from './signs.js';
const glo = (c, col, b) => { c.shadowColor = col; c.shadowBlur = b; };
const TALL = [
  ['DINER', '#39ff6a', 0], ['PIZZA', '#ffd21f', 1], ['BAR', '#ff2d55', 0], ['MUSIC', '#ff4fd8', 0], ['PARKING', '#5aa8ff', 0], ['BAGELS', '#35d6e0', 1, '#e0103c'],
  ['THEATER', '#ff1f3d', 1, '#fff2f2'], ['BOOKS', '#3a6bff', 0], ['GRILL', '#ff5a2a', 0], ['LOFTS', '#b46bff', 0], ['GAMES', '#ffe23d', 0], ['CINEMA', '#ff1f3d', 1, '#fff2f2'],
  ['HOTEL', '#ff3cac', 0], ['ARCADE', '#37e6ff', 0], ['OPEN24', '#ffe23d', 1], ['DELI', '#39ff6a', 0]];
const WIDE = [
  ['JOE\'S PIZZA', '#ffcf33', '#1a0610'], ['CLUB 88', '#ff4fd8', '#12041f'], ['CORNER DELI 24H', '#46ff86', '#03140a'], ['PIXEL ARCADE', '#48e5ff', '#04101f'],
  ['HOTEL NOVA', '#ff5a7a', '#1a0410'], ['HUDSON BOOKS', '#120414', '#ff9ad5'], ['ELECTRONICS', '#06131c', '#5ff0ff'], ['LUNA PHARMACY', '#04140a', '#7dffb0'],
  ['DRIFT GARAGE', '#ff7a2f', '#140604'], ['BROOKLYN COFFEE', '#1b0d02', '#ffd76a'], ['STARLINE', '#ffffff', '#6a18ff'], ['VINYL & SOUND', '#c9a0ff', '#0d0420']];
export const CITY = {}; const reg = (id, W, H, f) => { CITY[id] = { w: W, h: H, draw: (c, w, h) => { c.save(); c.scale(w / W, h / H); f(c, W, H); c.restore(); } }; };
{
  ['GRAND CITY MALL', 'HUDSON MALL', 'EMPIRE MALL'].forEach((t, i) => reg('m' + i, 1536, 256, (c, w, h) => { c.fillStyle = '#0b0c10'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffc05a'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#fff1d6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 158px ${NEON}`; glo(c, '#ffb050', 22); c.fillText(t, w / 2, h / 2 + 6, w - 90); }));
  // tall hanging signs
  TALL.forEach(([t, col, panel, ink], i) => reg('t' + i, 128, 576, (c, w, h) => {
    if (panel) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, col); g.addColorStop(.5, ink ? '#ffffff' : '#fff6d0'); g.addColorStop(1, col); c.fillStyle = col; c.fillRect(0, 0, w, h); c.globalAlpha = ink ? .12 : .35; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1; }
    else { c.fillStyle = '#07040f'; c.fillRect(0, 0, w, h); glo(c, col, 14); c.strokeStyle = col; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16); }
    const ch = [...t], top = panel ? 20 : 96, sz = Math.min(100, (h - top - 26) / ch.length);
    c.font = `${sz * .94}px ${JP}`; c.fillStyle = panel ? (ink || '#1a0510') : col; if (panel) c.shadowBlur = 0;
    ch.forEach((q, k) => { const y = top + sz * (k + .5) + (h - top - 26 - sz * ch.length) / 2; if (q === 'ー') { c.save(); c.translate(w / 2, y); c.rotate(Math.PI / 2); c.fillText(q, 0, 0); c.restore(); } else c.fillText(q, w / 2, y); });
    if (!panel) { c.strokeStyle = '#ff2b45'; glo(c, '#ff2b45', 16); c.lineWidth = 7; c.beginPath(); c.arc(w / 2, 56, 32, 0, 7); c.stroke(); c.fillStyle = '#ff5a6e'; c.font = `38px ${JP}`; c.fillText([...'NYBKSOHO'][i % 8], w / 2, 58); }
  }));
  // shop fronts
  WIDE.forEach(([t, fg, bg], i) => reg('w' + i, 512, 128, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h); const light = /^#[f567]/.test(bg);
    let sz = 84; const f = /[^\x00-\x7f]/.test(t) || light ? JP : NEON; c.font = `${sz}px ${f}`;
    while (c.measureText(t).width > w - 54) c.font = `${--sz}px ${f}`;
    c.fillStyle = fg; if (!light) { glo(c, fg, 18); c.fillText(t, w / 2, h / 2 + 4); c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,.55)'; c.font = c.font; c.globalAlpha = .5; }
    c.fillText(t, w / 2, h / 2 + 4); c.globalAlpha = 1; c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(7, 7, w - 14, h - 14);
  }));
  const gr = (c, w, h, ...s) => { const g = c.createLinearGradient(0, 0, 0, h); s.forEach((q, i) => g.addColorStop(i / (s.length - 1), q)); c.fillStyle = g; c.fillRect(0, 0, w, h); };
  const boards = [
    (c, w, h) => { gr(c, w, h, '#1a0550', '#a11bd0', '#ff5aa0'); c.fillStyle = '#ffd45e'; c.beginPath(); c.arc(w / 2, 150, 92, 0, 7); c.fill(); for (let i = 0; i < 7; i++) { c.fillStyle = '#c22bb8'; c.fillRect(0, 150 + i * 14, w, 2 + i * 1.5); } c.fillStyle = '#12033a'; c.fillRect(0, 226, w, 70); c.strokeStyle = '#37e6ff'; c.lineWidth = 2; for (let i = -14; i <= 14; i++) { c.beginPath(); c.moveTo(w / 2 + i * 14, 226); c.lineTo(w / 2 + i * 70, h); c.stroke(); } for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 226 + i * i * 2.6); c.lineTo(w, 226 + i * i * 2.6); c.stroke(); } c.fillStyle = '#fff'; c.font = `58px ${JP}`; glo(c, '#ff2bd6', 20); c.fillText('NEON RUSH', w / 2, 62); },
    (c, w, h) => { gr(c, w, h, '#ff3b30', '#ff8a00'); c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(w * .3, 150, 104, 0, Math.PI); c.fill(); c.fillStyle = '#ffd23d'; c.beginPath(); c.ellipse(w * .3, 150, 104, 26, 0, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 5; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(w * .3 - 50 + i * 20, 148, 18, 9, 0, 0, 7); c.stroke(); } c.strokeStyle = '#5b1200'; c.lineWidth = 8; c.beginPath(); c.moveTo(w * .28, 140); c.lineTo(w * .52, 24); c.moveTo(w * .33, 142); c.lineTo(w * .57, 34); c.stroke(); c.fillStyle = '#fff'; c.font = `66px ${JP}`; c.fillText('ラーメン', w * .73, 120); c.font = `40px ${JP}`; c.fillText('本日営業中', w * .73, 200); },
    (c, w, h) => { gr(c, w, h, '#00e0ff', '#6a1bff'); c.fillStyle = '#12032e'; c.beginPath(); c.moveTo(150, 60); c.lineTo(186, 110); c.lineTo(286, 110); c.lineTo(322, 60); c.lineTo(334, 190); c.quadraticCurveTo(236, 300, 138, 190); c.fill(); c.fillStyle = '#ffe23d'; for (const x of [192, 280]) { c.beginPath(); c.ellipse(x, 172, 24, 28, 0, 0, 7); c.fill(); c.fillStyle = '#12032e'; c.fillRect(x - 5, 148, 10, 48); c.fillStyle = '#ffe23d'; } c.fillStyle = '#ff5aa0'; c.fillRect(228, 208, 16, 10); c.fillStyle = '#fff'; c.font = `110px ${JP}`; c.fillText('猫', w - 90, 110); c.font = `34px ${JP}`; c.fillText('カフェ', w - 90, 200); },
    (c, w, h) => { gr(c, w, h, '#050017', '#2b0a6b'); for (let i = 0; i < 28; i++) { const b = 30 + Math.abs(Math.sin(i * .7) * Math.cos(i * .33)) * 150; c.fillStyle = `hsl(${285 + i * 4},100%,62%)`; c.fillRect(18 + i * 17, 210 - b, 11, b); } c.fillStyle = '#fff'; c.font = `44px ${JP}`; c.fillText('音楽 24H RADIO', w / 2, 250); },
    (c, w, h) => { gr(c, w, h, '#ff2d87', '#7a0bd6'); c.strokeStyle = '#fff'; c.lineWidth = 7; glo(c, '#ffe0ff', 16); c.beginPath(); c.moveTo(70, 50); c.lineTo(230, 50); c.lineTo(150, 150); c.closePath(); c.moveTo(150, 150); c.lineTo(150, 236); c.moveTo(108, 240); c.lineTo(192, 240); c.stroke(); c.fillStyle = '#7dffef'; c.beginPath(); c.moveTo(98, 84); c.lineTo(202, 84); c.lineTo(150, 146); c.fill(); c.fillStyle = '#fff'; c.font = `76px ${NEON}`; c.fillText('CLUB', w * .72, 100); c.fillText('LUNA', w * .72, 186); },
    (c, w, h) => { gr(c, w, h, '#e9f6ff', '#7fd6ff'); c.fillStyle = '#0b1140'; c.font = `92px ${JP}`; c.fillText('FASTER', w / 2, 104); c.fillStyle = '#ff2d87'; c.font = `92px ${JP}`; c.fillText('疾走', w / 2, 208); },
    (c, w, h) => { gr(c, w, h, '#02121c', '#00424f'); c.strokeStyle = '#3df0ff'; c.lineWidth = 4; glo(c, '#3df0ff', 12); for (let r = 0; r < 6; r++) { c.beginPath(); c.arc(140, 144, 20 + r * 20, r, r + 4.6); c.stroke(); } c.fillStyle = '#d8fdff'; c.font = `58px ${JP}`; c.fillText('未来都市', w * .7, 110); c.font = `40px ${NEON}`; c.fillText('FUTURE CITY', w * .7, 186); },
    (c, w, h) => { gr(c, w, h, '#ffe23d', '#ffb300'); c.fillStyle = '#d3003c'; c.beginPath(); c.moveTo(0, h); c.lineTo(180, 0); c.lineTo(290, 0); c.lineTo(110, h); c.fill(); c.fillStyle = '#17020a'; c.font = `70px ${JP}`; c.fillText('DRIFT', w * .68, 104); c.fillText('GARAGE', w * .66, 190); }];
  boards.forEach((d, i) => reg('b' + i, 512, 288, d));
  const posters = [
    (c, w, h) => { gr(c, w, h, '#ff2d87', '#2b0a6b'); c.fillStyle = '#fff'; c.font = `150px ${JP}`; c.fillText('夢', w / 2, 140); c.fillText('夜', w / 2, 310); },
    (c, w, h) => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b0b02'; for (let i = 0; i < 9; i++) { c.fillStyle = '#fff4c4'; c.fillRect(12, 12 + i * 48, w - 24, 40); c.fillStyle = '#1b0b02'; c.font = `26px ${JP}`; c.fillText(`${9 - i}階 ` + ['居酒屋', '寿司', '薬局', 'カラオケ', '焼肉', 'ホテル', '喫茶', 'ゲーム', '案内'][i], w / 2, 33 + i * 48); } },
    (c, w, h) => { gr(c, w, h, '#021a2b', '#00a0b8'); c.strokeStyle = '#eaffff'; c.lineWidth = 6; glo(c, '#3df0ff', 18); for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(w / 2, 180, 24 + i * 20, 60 + i * 24, .5, 0, 7); c.stroke(); } c.fillStyle = '#fff'; c.font = `56px ${NEON}`; c.fillText('PULSE', w / 2, 390); },
    (c, w, h) => { gr(c, w, h, '#0a0220', '#5a0bb0', '#ff5aa0'); c.fillStyle = '#090114'; for (let i = 0; i < 9; i++) { const b = 90 + (i * 53 % 130); c.fillRect(i * 30, h - 90 - b, 27, b + 90); c.fillStyle = '#ffe28a'; for (let k = 0; k < 10; k++) if ((i * 7 + k * 5) % 3) c.fillRect(i * 30 + 6 + (k % 2) * 10, h - 80 - b + k * 18, 6, 8); c.fillStyle = '#090114'; } c.fillStyle = '#fff'; c.font = `62px ${JP}`; c.fillText('東京', w / 2, 74); },
    (c, w, h) => { gr(c, w, h, '#00ff9d', '#00656b'); c.fillStyle = '#01241c'; c.font = `120px ${JP}`; c.fillText('龍', w / 2, 120); c.font = `56px ${JP}`; c.fillText('ゲーム', w / 2, 260); c.font = `46px ${NEON}`; c.fillText('PLAY', w / 2, 360); },
    (c, w, h) => { gr(c, w, h, '#ff7a2f', '#ff1f5a'); c.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { c.save(); c.translate(w / 2, 170); c.rotate(i * Math.PI / 6); c.beginPath(); c.ellipse(0, -66, 16, 46, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#ffe23d'; c.beginPath(); c.arc(w / 2, 170, 26, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = `70px ${JP}`; c.fillText('花火', w / 2, 374); },
    (c, w, h) => { c.fillStyle = '#0c0322'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { c.strokeStyle = ['#ff2bd6', '#b46bff', '#5ad1ff', '#39ff9d', '#ffe23d'][i]; glo(c, c.strokeStyle, 14); c.lineWidth = 9; c.beginPath(); c.moveTo(30, 90 + i * 60); c.lineTo(w / 2, 40 + i * 60); c.lineTo(w - 30, 90 + i * 60); c.stroke(); } },
    (c, w, h) => { gr(c, w, h, '#f4ecff', '#c79bff'); c.fillStyle = '#2a0560'; c.font = `64px ${JP}`; c.fillText('NOVA', w / 2, 100); c.beginPath(); c.arc(w / 2, 250, 78, 0, 7); c.fill(); c.fillStyle = '#e6d2ff'; c.beginPath(); c.arc(w / 2 + 28, 232, 66, 0, 7); c.fill(); }];
  posters.forEach((d, i) => reg('p' + i, 256, 432, d));
}
