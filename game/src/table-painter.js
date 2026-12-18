// Emberfall Duel table painter: the lantern-lit table, suit lanes, readable
// cards with cost gems and ATK/HP badges, big life totals, the Keeper intent
// banner, the duel log and the title / victory / defeat screens. Canvas 2D,
// everything procedural, no image files.

import { SUITS, LANES } from './card-catalogue.js';
import { creatureAtk, lanePower, MAX_LIFE } from './duel-engine.js';

export const W = 1280, H = 720;
export const LANE_X = [345, 640, 935];
export const LANE_W = 282;
export const KEEPER_ROW_Y = 240;
export const YOUR_ROW_Y = 415;
export const HAND_Y = 622;
export const BELL = { x: 1112, y: 596, w: 152, h: 64 };

const INK = '#1d1430';
const PAPER = '#fff6e8';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSuitGlyph(ctx, suit, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  const s = size;
  ctx.beginPath();
  if (suit === 'ember') { // flame
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.62, s * 0.45, 0, s * 0.85);
    ctx.bezierCurveTo(-s * 0.62, s * 0.45, -s * 0.75, -s * 0.25, 0, -s);
  } else if (suit === 'tide') { // drop
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.72, -s * 0.05, s * 0.66, s * 0.55, 0, s * 0.82);
    ctx.bezierCurveTo(-s * 0.66, s * 0.55, -s * 0.72, -s * 0.05, 0, -s);
  } else if (suit === 'leaf') { // leaf
    ctx.moveTo(-s * 0.7, s * 0.75);
    ctx.bezierCurveTo(-s * 0.75, -s * 0.55, s * 0.1, -s * 0.95, s * 0.8, -s * 0.8);
    ctx.bezierCurveTo(s * 0.75, s * 0.35, s * 0.05, s * 0.8, -s * 0.7, s * 0.75);
  } else { // star, four points
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? s : s * 0.34;
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function drawCritter(ctx, card, x, y, w, h) {
  const suit = SUITS[card.def.suit];
  const cx = x + w / 2, cy = y + h * 0.52, r = w * 0.30;
  ctx.save();
  // ears / horns / fins by shape
  ctx.fillStyle = suit.dark;
  const ear = (dx, dy, rot) => {
    ctx.save(); ctx.translate(cx + dx, cy + dy); ctx.rotate(rot);
    ctx.beginPath(); ctx.moveTo(-r * 0.32, 0); ctx.lineTo(0, -r * 0.85); ctx.lineTo(r * 0.32, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  if (['fox', 'cat', 'wolf', 'pup', 'bear'].includes(card.def.shape)) { ear(-r * 0.62, -r * 0.72, -0.25); ear(r * 0.62, -r * 0.72, 0.25); }
  if (['dragon', 'serpent', 'knight'].includes(card.def.shape)) { ear(-r * 0.7, -r * 0.55, -0.7); ear(r * 0.7, -r * 0.55, 0.7); }
  if (card.def.shape === 'bird' || card.def.shape === 'moth') {
    ctx.fillStyle = suit.color;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + sgn * r * 1.05, cy - r * 0.1, r * 0.62, r * 0.34, sgn * -0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (card.def.shape === 'turtle' || card.def.shape === 'whale' || card.def.shape === 'golem' || card.def.shape === 'treant') {
    ctx.fillStyle = suit.dark;
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.25, r * 1.25, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  }
  // body
  const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  grad.addColorStop(0, suit.color); grad.addColorStop(1, suit.dark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = Math.max(2, w * 0.022); ctx.strokeStyle = INK; ctx.stroke();
  // belly
  ctx.fillStyle = suit.pale;
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.42, r * 0.52, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  // sprout / crest
  drawSuitGlyph(ctx, card.def.suit, cx, cy - r * 1.02, r * 0.34, suit.color);
  // eyes
  ctx.fillStyle = '#fff';
  for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + sgn * r * 0.36, cy - r * 0.18, r * 0.21, r * 0.26, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = INK;
  for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + sgn * r * 0.36, cy - r * 0.14, r * 0.1, r * 0.14, 0, 0, Math.PI * 2); ctx.fill(); }
  // cheeks + mouth
  ctx.fillStyle = 'rgba(255,120,140,0.55)';
  for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + sgn * r * 0.62, cy + r * 0.16, r * 0.16, r * 0.1, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, w * 0.018);
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.14, r * 0.2, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.restore();
}

// opts: { faceDown, selected, dim, atk, hp, kindled, affordable }
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const suit = SUITS[card.def.suit];
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = opts.selected ? 22 : 10;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, x, y, w, h, w * 0.09);
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  if (opts.faceDown) { bg.addColorStop(0, '#3b2a63'); bg.addColorStop(1, '#241743'); }
  else { bg.addColorStop(0, PAPER); bg.addColorStop(1, suit.pale); }
  ctx.fillStyle = bg; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.selected ? 5 : 3;
  ctx.strokeStyle = opts.selected ? '#ffd84d' : (opts.kindled ? '#ffb02e' : INK);
  ctx.stroke();
  if (opts.faceDown) {
    roundRect(ctx, x + 7, y + 7, w - 14, h - 14, w * 0.07);
    ctx.strokeStyle = 'rgba(255,216,77,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    drawSuitGlyph(ctx, 'star', x + w / 2, y + h / 2, w * 0.26, '#ffd84d');
    ctx.fillStyle = '#ffd84d';
    ctx.font = `700 ${Math.round(w * 0.13)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('EMBERFALL', x + w / 2, y + h - 14);
    ctx.restore();
    return;
  }
  // suit band
  ctx.save();
  roundRect(ctx, x, y, w, h, w * 0.09); ctx.clip();
  ctx.fillStyle = suit.color;
  ctx.fillRect(x, y, w, h * 0.30);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + w * (0.18 + i * 0.24), y + h * 0.15, w * 0.09, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  drawCritter(ctx, card, x, y + h * 0.06, w, h * 0.62);
  // name
  ctx.fillStyle = INK;
  ctx.font = `800 ${Math.round(w * 0.125)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(card.def.name, x + w / 2, y + h * 0.755);
  // ability text
  ctx.fillStyle = suit.dark;
  if (w < 100) {
    ctx.font = `900 ${Math.round(w * 0.105)}px Verdana, sans-serif`;
    ctx.fillText(card.def.ability ? card.def.ability.toUpperCase() : suit.name.toUpperCase(), x + w / 2, y + h * 0.845);
  } else {
  ctx.font = `600 ${Math.round(w * 0.078)}px Verdana, sans-serif`;
  const words = card.def.text.split(' ');
  const lines = [''];
  for (const word of words) {
    if ((lines[lines.length - 1] + ' ' + word).trim().length > 15) lines.push(word);
    else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + word).trim();
  }
  lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, x + w / 2, y + h * (0.825 + i * 0.075)));
  }
  // cost gem (candles)
  const gemR = w * 0.155;
  ctx.beginPath(); ctx.arc(x + gemR * 0.95, y + gemR * 0.95, gemR, 0, Math.PI * 2);
  ctx.fillStyle = opts.affordable === false ? '#8d8496' : '#ffb02e'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `900 ${Math.round(w * 0.17)}px Verdana, sans-serif`;
  ctx.fillText(String(card.def.cost), x + gemR * 0.95, y + gemR * 0.95 + w * 0.062);
  drawSuitGlyph(ctx, card.def.suit, x + w - gemR * 0.9, y + gemR * 0.95, gemR * 0.62, '#ffffff');
  // ATK / HP badges
  const atk = opts.atk ?? card.def.atk;
  const hp = opts.hp ?? card.def.hp;
  const badge = (bx, value, color, label) => {
    ctx.beginPath(); ctx.arc(bx, y + h - gemR * 0.8, gemR * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.round(w * 0.17)}px Verdana, sans-serif`;
    ctx.fillText(String(value), bx, y + h - gemR * 0.8 + w * 0.062);
    ctx.font = `800 ${Math.round(w * 0.062)}px Verdana, sans-serif`;
    ctx.fillText(label, bx, y + h - gemR * 0.8 + w * 0.145);
  };
  badge(x + gemR * 0.95, atk, '#e33f4e', 'ATK');
  badge(x + w - gemR * 0.95, hp, hp < card.def.hp ? '#e33f4e' : '#2e9e4f', 'HP');
  if (opts.kindled && w >= 100) {
    ctx.fillStyle = '#ffb02e';
    roundRect(ctx, x + w * 0.22, y - 11, w * 0.56, 22, 11); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `900 ${Math.round(w * 0.095)}px Verdana, sans-serif`;
    ctx.fillText('KINDLED +2', x + w / 2, y + 5);
  } else if (opts.kindled) {
    drawSuitGlyph(ctx, 'ember', x + w / 2, y + 2, w * 0.11, '#ffb02e');
  }
  if (opts.dim) {
    roundRect(ctx, x, y, w, h, w * 0.09);
    ctx.fillStyle = 'rgba(20,12,40,0.45)'; ctx.fill();
  }
  ctx.restore();
}

export function drawTable(ctx, time) {
  const bg = ctx.createRadialGradient(W / 2, H * 0.42, 120, W / 2, H * 0.5, 900);
  bg.addColorStop(0, '#4a2c5a'); bg.addColorStop(0.55, '#2c1b47'); bg.addColorStop(1, '#170f2e');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // wooden table
  ctx.save();
  ctx.beginPath(); ctx.ellipse(W / 2, 345, 565, 258, 0, 0, Math.PI * 2);
  const wood = ctx.createRadialGradient(W / 2, 320, 80, W / 2, 345, 600);
  wood.addColorStop(0, '#7a4a2b'); wood.addColorStop(0.7, '#5d3620'); wood.addColorStop(1, '#3f2413');
  ctx.fillStyle = wood; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = '#2a1709'; ctx.stroke();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 3;
  for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 95, 70); ctx.lineTo(W / 2 + i * 95, 620); ctx.stroke(); }
  // felt centre
  ctx.beginPath(); ctx.ellipse(W / 2, 335, 475, 205, 0, 0, Math.PI * 2);
  const felt = ctx.createRadialGradient(W / 2, 320, 60, W / 2, 335, 520);
  felt.addColorStop(0, '#1e6b52'); felt.addColorStop(1, '#12402f');
  ctx.fillStyle = felt; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,216,77,0.5)'; ctx.stroke();
  ctx.restore();
  // lanterns
  for (const lx of [70, W - 70]) {
    const glow = ctx.createRadialGradient(lx, 90, 6, lx, 90, 150);
    glow.addColorStop(0, 'rgba(255,190,80,0.55)'); glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, 90, 150, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb02e';
    roundRect(ctx, lx - 17, 58, 34, 52, 9); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    drawSuitGlyph(ctx, 'ember', lx, 84, 13, '#fff3d6');
  }
  // drifting embers
  ctx.fillStyle = 'rgba(255,176,46,0.8)';
  for (let i = 0; i < 26; i++) {
    const px = ((i * 173 + time * (9 + i % 5) * 7) % W);
    const py = H - ((i * 97 + time * (14 + i % 7) * 5) % H);
    ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(time * 1.6 + i));
    ctx.beginPath(); ctx.arc(px, py, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function lifeBadge(ctx, x, y, life, label, color) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '900 34px Verdana, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, life)), x, y + 12);
  ctx.font = '800 11px Verdana, sans-serif';
  ctx.fillText(label, x, y + 52);
  // life bar
  roundRect(ctx, x - 46, y + 60, 92, 10, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  roundRect(ctx, x - 46, y + 60, 92 * Math.max(0, life) / MAX_LIFE, 10, 5);
  ctx.fillStyle = life > 8 ? '#43c95e' : '#e33f4e'; ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, state, ui) {
  ctx.save();
  // Keeper header
  ctx.fillStyle = 'rgba(15,8,32,0.72)';
  roundRect(ctx, 14, 12, 330, 78, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,77,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  lifeBadge(ctx, 68, 48, state.keeper.life, 'KEEPER LIFE', '#7a2e8f');
  ctx.fillStyle = PAPER; ctx.textAlign = 'left';
  ctx.font = '800 24px Georgia, serif';
  ctx.fillText('The Lantern Keeper', 112, 44);
  ctx.font = '600 15px Verdana, sans-serif'; ctx.fillStyle = '#d9c8ff';
  ctx.fillText(`Deck ${state.keeper.deck.length}   Hand ${state.keeper.hand.length}   Candles ${state.keeper.candles}`, 112, 70);
  // round badge
  ctx.fillStyle = 'rgba(15,8,32,0.72)';
  roundRect(ctx, W - 196, 12, 182, 58, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,77,0.55)'; ctx.stroke();
  ctx.fillStyle = '#ffd84d'; ctx.textAlign = 'center';
  ctx.font = '900 26px Verdana, sans-serif';
  ctx.fillText(`ROUND ${state.round}`, W - 105, 50);
  // intent banner
  if (state.intent && (state.phase === 'play')) {
    const lane = LANES[state.intent.lane];
    const suit = SUITS[lane.suit];
    ctx.fillStyle = 'rgba(15,8,32,0.85)';
    roundRect(ctx, 392, 12, 496, 58, 16); ctx.fill();
    ctx.strokeStyle = suit.color; ctx.lineWidth = 3; ctx.stroke();
    drawSuitGlyph(ctx, lane.suit, 428, 41, 17, suit.color);
    ctx.fillStyle = PAPER; ctx.textAlign = 'center';
    ctx.font = '800 21px Verdana, sans-serif';
    ctx.fillText(`Keeper intent: a ${state.intent.cost}-candle card to ${lane.name}!`, 656, 49);
  } else if (state.phase === 'play') {
    ctx.fillStyle = 'rgba(15,8,32,0.7)';
    roundRect(ctx, 442, 12, 396, 58, 16); ctx.fill();
    ctx.fillStyle = PAPER; ctx.textAlign = 'center';
    ctx.font = '800 21px Verdana, sans-serif';
    ctx.fillText('Your move: play cards, then ring the bell', 640, 49);
  }
  // your panel
  ctx.fillStyle = 'rgba(15,8,32,0.72)';
  roundRect(ctx, 14, 500, 196, 206, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,77,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  lifeBadge(ctx, 68, 556, state.you.life, 'YOUR LIFE', '#c73e54');
  ctx.fillStyle = PAPER; ctx.textAlign = 'left';
  ctx.font = '800 19px Georgia, serif';
  ctx.fillText('You, the Kindler', 112, 540);
  ctx.font = '600 14px Verdana, sans-serif'; ctx.fillStyle = '#d9c8ff';
  ctx.fillText(`Deck ${state.you.deck.length}`, 112, 564);
  ctx.fillText(`Kindled x${state.stats.kindled}`, 112, 586);
  // candles
  ctx.fillStyle = PAPER; ctx.font = '800 14px Verdana, sans-serif';
  ctx.fillText(`CANDLES ${state.you.candles}/${state.you.maxCandles}`, 28, 640);
  for (let i = 0; i < state.you.maxCandles; i++) {
    const cx = 38 + i * 21, cy = 664;
    ctx.fillStyle = i < state.you.candles ? '#fff3d6' : 'rgba(255,255,255,0.22)';
    roundRect(ctx, cx - 6, cy - 8, 12, 24, 3); ctx.fill();
    if (i < state.you.candles) drawSuitGlyph(ctx, 'ember', cx, cy - 17, 8, '#ffb02e');
  }
  ctx.fillStyle = '#d9c8ff'; ctx.font = '600 12.5px Verdana, sans-serif';
  ctx.fillText('Burn a card: +1 candle (S)', 28, 700);
  // log panel
  ctx.fillStyle = 'rgba(15,8,32,0.78)';
  roundRect(ctx, 1096, 92, 170, 472, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,77,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd84d'; ctx.textAlign = 'left';
  ctx.font = '900 16px Verdana, sans-serif';
  ctx.fillText('DUEL LOG', 1112, 120);
  ctx.font = '600 12.5px Verdana, sans-serif';
  const toneColor = { info: '#e8ddff', kindle: '#ffb02e', hurt: '#ff8a94', good: '#8be89a', heal: '#8be89a' };
  state.log.slice(-9).forEach((entry, i) => {
    ctx.fillStyle = toneColor[entry.tone] || '#e8ddff';
    wrapText(ctx, entry.text, 1112, 148 + i * 54, 140, 15, 3);
  });
  // bell button
  const active = state.phase === 'play';
  ctx.save();
  if (active) { ctx.shadowColor = 'rgba(255,176,46,0.8)'; ctx.shadowBlur = 18 + Math.sin(ui.time * 4) * 6; }
  roundRect(ctx, BELL.x, BELL.y, BELL.w, BELL.h, 18);
  const bellGrad = ctx.createLinearGradient(BELL.x, BELL.y, BELL.x, BELL.y + BELL.h);
  bellGrad.addColorStop(0, active ? '#ffd84d' : '#6d6280');
  bellGrad.addColorStop(1, active ? '#ff8a2f' : '#4a4258');
  ctx.fillStyle = bellGrad; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = 'center';
  ctx.font = '900 21px Verdana, sans-serif';
  ctx.fillText('RING BELL', BELL.x + BELL.w / 2, BELL.y + 30);
  ctx.font = '700 13px Verdana, sans-serif';
  ctx.fillText('clash!  (Space)', BELL.x + BELL.w / 2, BELL.y + 51);
  ctx.restore();
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++; line = word;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

export function drawLanes(ctx, state, ui) {
  LANES.forEach((lane, l) => {
    const suit = SUITS[lane.suit];
    const x = LANE_X[l] - LANE_W / 2;
    ctx.save();
    const highlighted = ui.selected !== null && state.phase === 'play';
    const intentHere = state.intent && state.intent.lane === l && state.phase === 'play';
    roundRect(ctx, x, 162, LANE_W, 338, 20);
    ctx.fillStyle = intentHere ? 'rgba(255,90,60,0.16)' : 'rgba(10,6,26,0.30)';
    ctx.fill();
    ctx.lineWidth = intentHere ? 4 : 2;
    ctx.strokeStyle = intentHere ? '#ff5a3c' : (highlighted ? suit.color : 'rgba(255,255,255,0.22)');
    ctx.stroke();
    // lane label
    drawSuitGlyph(ctx, lane.suit, LANE_X[l] - 86, 318, 15, suit.color);
    ctx.fillStyle = PAPER; ctx.textAlign = 'center';
    ctx.font = '900 19px Verdana, sans-serif';
    ctx.fillText(lane.name.toUpperCase(), LANE_X[l] + 8, 325);
    ctx.font = '700 13px Verdana, sans-serif'; ctx.fillStyle = suit.pale;
    ctx.fillText(`${suit.name} cards KINDLED here: +2 ATK`, LANE_X[l], 345);
    // lane powers
    powerChip(ctx, LANE_X[l] - 118, 184, lanePower(state, 'keeper', l), '#7a2e8f');
    powerChip(ctx, LANE_X[l] - 118, 478, lanePower(state, 'you', l), '#c73e54');
    if (intentHere) {
      ctx.fillStyle = '#ff5a3c';
      ctx.font = '900 15px Verdana, sans-serif';
      ctx.fillText('KEEPER STRIKES HERE', LANE_X[l] + 14, 180);
    }
    ctx.restore();
  });
}

function powerChip(ctx, x, y, power, color) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, 19, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.font = '900 19px Verdana, sans-serif';
  ctx.fillText(String(power), x, y + 7);
  ctx.restore();
}

export function laneCardPos(laneIndex, who, index, count) {
  const w = 86, h = 116;
  const spacing = count > 1 ? Math.min(90, (LANE_W - 24) / count) : 0;
  const totalW = w + spacing * (count - 1);
  const x = LANE_X[laneIndex] - totalW / 2 + index * spacing;
  const y = (who === 'keeper' ? KEEPER_ROW_Y : YOUR_ROW_Y) - h / 2;
  return { x, y, w, h };
}

export function handCardPos(index, count) {
  const w = 126, h = 172;
  const spacing = count > 1 ? Math.min(132, 760 / count) : 0;
  const totalW = w + spacing * (count - 1);
  const x = 640 - totalW / 2 + index * spacing;
  const tilt = count > 1 ? (index - (count - 1) / 2) * 0.045 : 0;
  return { x, y: HAND_Y - h / 2, w, h, tilt };
}

export function keeperHandPos(index, count) {
  const w = 58, h = 80;
  const spacing = count > 1 ? Math.min(66, 420 / count) : 0;
  const totalW = w + spacing * (count - 1);
  return { x: 640 - totalW / 2 + index * spacing, y: 78, w, h, tilt: count > 1 ? (index - (count - 1) / 2) * 0.06 : 0 };
}

export function drawBoardCards(ctx, state, ui) {
  // keeper hand (backs)
  state.keeper.hand.forEach((card, i) => {
    const p = keeperHandPos(i, state.keeper.hand.length);
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h / 2); ctx.rotate(p.tilt); ctx.translate(-p.w / 2, -p.h / 2);
    drawCard(ctx, card, 0, 0, p.w, p.h, { faceDown: true });
    ctx.restore();
  });
  // lane creatures
  for (let l = 0; l < 3; l++) {
    for (const who of ['keeper', 'you']) {
      const row = state.lanes[l][who];
      row.forEach((creature, i) => {
        const p = laneCardPos(l, who, i, row.length);
        const anim = ui.anims.get(creature.uid);
        let dx = 0, dy = 0, scale = 1;
        if (anim) { dx = anim.dx || 0; dy = anim.dy || 0; scale = anim.scale || 1; }
        ctx.save();
        ctx.translate(p.x + p.w / 2 + dx, p.y + p.h / 2 + dy);
        ctx.scale(scale, scale);
        drawCard(ctx, creature, -p.w / 2, -p.h / 2, p.w, p.h, {
          atk: creatureAtk(state, who, l, creature),
          hp: creature.hp,
          kindled: creature.kindled,
        });
        ctx.restore();
      });
    }
  }
  // your hand
  state.you.hand.forEach((card, i) => {
    const p = handCardPos(i, state.you.hand.length);
    const selected = ui.selected === i;
    const lift = selected ? -34 : (ui.hover === i ? -16 : 0);
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h / 2 + lift);
    ctx.rotate(selected ? 0 : p.tilt);
    drawCard(ctx, card, -p.w / 2, -p.h / 2, p.w, p.h, {
      selected,
      affordable: card.def.cost <= state.you.candles,
      dim: state.phase === 'play' && card.def.cost > state.you.candles && !selected,
    });
    // key hint
    ctx.fillStyle = 'rgba(15,8,32,0.85)';
    ctx.beginPath(); ctx.arc(-p.w / 2 + 13, p.h / 2 - 13, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd84d'; ctx.textAlign = 'center';
    ctx.font = '900 14px Verdana, sans-serif';
    ctx.fillText(String(i + 1), -p.w / 2 + 13, p.h / 2 - 8);
    ctx.restore();
  });
  // floating combat numbers
  for (const f of ui.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.15);
    ctx.font = `900 ${f.size || 34}px Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = INK;
    const fy = f.y - f.age * 56;
    ctx.strokeText(f.text, f.x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, fy);
    ctx.restore();
  }
  // particles
  for (const p of ui.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x + p.vx * p.age, p.y + p.vy * p.age + 160 * p.age * p.age, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function drawTitle(ctx, state, time) {
  drawTable(ctx, time);
  ctx.save();
  ctx.fillStyle = 'rgba(12,6,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  drawSuitGlyph(ctx, 'ember', 640, 108, 40, '#ff7a2f');
  ctx.fillStyle = '#ffd84d';
  ctx.font = '900 92px Georgia, serif';
  ctx.lineWidth = 10; ctx.strokeStyle = INK;
  ctx.strokeText('EMBERFALL DUEL', 640, 218);
  ctx.fillText('EMBERFALL DUEL', 640, 218);
  ctx.fillStyle = PAPER;
  ctx.font = '700 25px Georgia, serif';
  ctx.fillText('Kindle the lanes. Read the Keeper. Ring the bell.', 640, 262);
  // sample cards
  const samples = [state.you.deck[3], state.you.deck[10], state.you.deck[16], state.you.deck[21]].filter(Boolean);
  samples.forEach((card, i) => {
    ctx.save();
    ctx.translate(452 + i * 126, 392);
    ctx.rotate((i - 1.5) * 0.09);
    drawCard(ctx, card, -63, -86, 126, 172, { kindled: i === 1 });
    ctx.restore();
  });
  // how to play
  ctx.fillStyle = 'rgba(15,8,32,0.88)';
  roundRect(ctx, 300, 500, 680, 128, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,77,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PAPER;
  ctx.font = '700 19px Verdana, sans-serif';
  ctx.fillText('Play creatures into 3 suit lanes. Match the suit: KINDLED +2 ATK.', 640, 536);
  ctx.fillText('The Keeper shows its intent - block it, race it, or burn cards for candles.', 640, 566);
  ctx.fillText('Ring the bell: lanes clash, spare damage spills onto the 20 life.', 640, 596);
  // start button
  const pulse = 1 + Math.sin(time * 3.4) * 0.03;
  ctx.translate(640, 672); ctx.scale(pulse, pulse);
  roundRect(ctx, -170, -30, 340, 60, 18);
  const g = ctx.createLinearGradient(0, -30, 0, 30);
  g.addColorStop(0, '#ffd84d'); g.addColorStop(1, '#ff8a2f');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '900 27px Verdana, sans-serif';
  ctx.fillText('START DUEL  (Enter)', 0, 10);
  ctx.restore();
}

export function drawEndScreen(ctx, state, time) {
  const won = state.phase === 'win';
  ctx.save();
  ctx.fillStyle = won ? 'rgba(30,18,4,0.62)' : 'rgba(10,6,26,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  drawSuitGlyph(ctx, won ? 'star' : 'tide', 640, 150, 46, won ? '#ffd84d' : '#2fa8ff');
  ctx.font = '900 96px Georgia, serif';
  ctx.lineWidth = 11; ctx.strokeStyle = INK;
  const title = won ? 'VICTORY!' : 'DEFEAT';
  ctx.strokeText(title, 640, 268);
  ctx.fillStyle = won ? '#ffd84d' : '#9fc6ff';
  ctx.fillText(title, 640, 268);
  ctx.fillStyle = PAPER;
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText(won
    ? 'The Lantern Keeper bows. Every lane still smoulders in your colours.'
    : 'The lanterns gutter out. The Keeper keeps the table... this time.', 640, 318);
  // stats card
  ctx.fillStyle = 'rgba(15,8,32,0.9)';
  roundRect(ctx, 440, 352, 400, 196, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,77,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = '700 21px Verdana, sans-serif';
  const rows = [
    ['Rounds', state.round],
    ['Your life / Keeper life', `${Math.max(0, state.you.life)} / ${Math.max(0, state.keeper.life)}`],
    ['Cards played', state.stats.played],
    ['Kindled plays', state.stats.kindled],
    ['Damage dealt', state.stats.damageDealt],
  ];
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = '#d9c8ff'; ctx.textAlign = 'left';
    ctx.fillText(label, 478, 396 + i * 36);
    ctx.fillStyle = PAPER; ctx.textAlign = 'right';
    ctx.fillText(String(value), 802, 396 + i * 36);
  });
  ctx.textAlign = 'center';
  const pulse = 1 + Math.sin(time * 3.4) * 0.03;
  ctx.translate(640, 620); ctx.scale(pulse, pulse);
  roundRect(ctx, -190, -30, 380, 60, 18);
  const g = ctx.createLinearGradient(0, -30, 0, 30);
  g.addColorStop(0, '#ffd84d'); g.addColorStop(1, '#ff8a2f');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '900 26px Verdana, sans-serif';
  ctx.fillText('PLAY AGAIN  (Enter)', 0, 10);
  ctx.restore();
}
