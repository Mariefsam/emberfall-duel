// Emberfall Duel main: input (mouse and keyboard), the animation queue that
// turns engine events into sliding cards, lunging clashes and floating damage
// numbers, procedural WebAudio, and the deterministic screenshot staging.

import { CARD_BY_ID, LANES } from './card-catalogue.js';
import {
  newDuel, playCard, sacrificeCard, keeperTurn, resolveClash, startRound,
  canPlay, logLine, planKeeperIntent,
} from './duel-engine.js';
import {
  W, H, BELL, LANE_X, LANE_W, drawTable, drawHud, drawLanes, drawBoardCards,
  drawTitle, drawEndScreen, handCardPos, laneCardPos,
} from './table-painter.js';

const canvas = document.getElementById('duel');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261218);
const shot = params.get('shot');

let state = newDuel(seed);
const ui = { selected: null, hover: null, time: 0, anims: new Map(), floaters: [], particles: [] };
let queue = [];
let queueTimer = 0;
let audio = null;

function beep(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + dur);
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}

const sounds = {
  play: () => { beep(220, 0.12, 'triangle', 0.16, 140); },
  kindle: () => { beep(660, 0.18, 'sine', 0.14, 990); beep(990, 0.22, 'sine', 0.08); },
  strike: () => beep(140, 0.14, 'square', 0.09, 70),
  spill: () => beep(320, 0.25, 'sawtooth', 0.1, 110),
  bell: () => { beep(880, 0.7, 'sine', 0.16); beep(1320, 0.5, 'sine', 0.07); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.4, 'triangle', 0.14), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.45, 'triangle', 0.12), i * 170)),
};

function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 190;
    ui.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, r: 2 + Math.random() * 3.4, color, age: 0, life: 0.65 + Math.random() * 0.4 });
  }
}

function floater(x, y, text, color, size = 34) {
  ui.floaters.push({ x, y, text, color, size, age: 0 });
}

function creaturePos(uid) {
  for (let l = 0; l < 3; l++) {
    for (const who of ['keeper', 'you']) {
      const row = state.lanes[l][who];
      const i = row.findIndex((c) => c.uid === uid);
      if (i >= 0) {
        const p = laneCardPos(l, who, i, row.length);
        return { x: p.x + p.w / 2, y: p.y + p.h / 2, who, lane: l };
      }
    }
  }
  return null;
}

// Each engine event becomes one beat: a lunge, a number, a burst.
function enqueueEvents(events, done) {
  for (const ev of events) queue.push({ ev, dur: ev.type === 'strike' || ev.type === 'spill' ? 0.42 : 0.3 });
  if (done) queue.push({ done, dur: 0.01 });
}

function playEvent(ev) {
  if (ev.type === 'play') {
    const pos = creaturePos(ev.uid);
    if (pos) {
      ui.anims.set(ev.uid, { dx: 0, dy: ev.who === 'you' ? 46 : -46, scale: 1.22, t: 0 });
      burst(pos.x, pos.y, ev.kindled ? '#ffb02e' : '#d9c8ff', ev.kindled ? 26 : 12);
      if (ev.kindled) floater(pos.x, pos.y - 74, 'KINDLED +2', '#ffb02e', 26);
    }
    if (ev.kindled) sounds.kindle(); else sounds.play();
  } else if (ev.type === 'strike') {
    const from = creaturePos(ev.from);
    const to = creaturePos(ev.to);
    if (from) ui.anims.set(ev.from, { dx: 0, dy: from.who === 'you' ? -42 : 42, scale: 1.14, t: 0 });
    const tx = to ? to.x : LANE_X[ev.lane];
    const ty = to ? to.y : (from && from.who === 'you' ? 252 : 402);
    floater(tx, ty - 40, `-${ev.amount}`, '#ff5a6a', 38);
    if (ev.killed) floater(tx, ty + 6, 'KO!', '#ffd84d', 30);
    burst(tx, ty, '#ff8a5a', 14);
    sounds.strike();
  } else if (ev.type === 'spill') {
    const from = creaturePos(ev.from);
    if (from) ui.anims.set(ev.from, { dx: 0, dy: from.who === 'you' ? -52 : 52, scale: 1.18, t: 0 });
    const target = ev.to === 'keeper' ? { x: 62, y: 48 } : { x: 66, y: 556 };
    floater(target.x + 40, target.y - 16, `-${ev.amount} LIFE`, '#ff5a6a', 40);
    burst(target.x, target.y, '#ff5a6a', 24);
    sounds.spill();
  } else if (ev.type === 'spark') {
    const target = ev.who === 'keeper' ? { x: 62, y: 48 } : { x: 66, y: 556 };
    floater(target.x + 40, target.y - 16, '-1 LIFE', '#ffb02e', 30);
    burst(target.x, target.y, '#ffb02e', 16);
  } else if (ev.type === 'bloom') {
    const target = ev.who === 'keeper' ? { x: 62, y: 48 } : { x: 66, y: 556 };
    floater(target.x + 40, target.y - 16, '+2 LIFE', '#8be89a', 30);
    burst(target.x, target.y, '#43c95e', 16);
  } else if (ev.type === 'sacrifice') {
    floater(112, 640, '+1 CANDLE', '#ffb02e', 28);
    burst(112, 656, '#ffb02e', 18);
    sounds.kindle();
  }
}

function afterQueue() {
  if (state.phase === 'win') sounds.win();
  if (state.phase === 'lose') sounds.lose();
}

function ringBell() {
  if (state.phase !== 'play' || queue.length > 0) return;
  ui.selected = null;
  state.phase = 'keeper';
  sounds.bell();
  floater(640, 330, 'THE BELL CLASHES!', '#ffd84d', 44);
  const keeperEvents = keeperTurn(state);
  enqueueEvents(keeperEvents, () => {
    if (state.phase === 'win' || state.phase === 'lose') { afterQueue(); return; }
    const clashEvents = resolveClash(state);
    enqueueEvents(clashEvents, () => {
      if (state.phase === 'win' || state.phase === 'lose') { afterQueue(); return; }
      startRound(state);
    });
  });
}

function tryPlay(handIndex, laneIndex) {
  if (!canPlay(state, handIndex, laneIndex) || queue.length > 0) {
    if (state.you.hand[handIndex] && state.you.hand[handIndex].def.cost > state.you.candles) {
      floater(640, 500, 'Not enough candles - burn a card (S)', '#ff8a94', 24);
    }
    return;
  }
  const events = playCard(state, 'you', handIndex, laneIndex);
  ui.selected = null;
  enqueueEvents(events, afterQueue);
}

function startDuel() {
  state = newDuel(seed + Math.floor(Math.random() * 100000));
  state.phase = 'play';
  ui.selected = null;
  queue = [];
  logLine(state, 'The Keeper lights the lanterns. Round 1!', 'kindle');
  logLine(state, 'Match a suit to its lane: KINDLED +2 ATK', 'info');
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  const { x, y } = canvasPos(event);
  ui.hover = null;
  state.you.hand.forEach((card, i) => {
    const p = handCardPos(i, state.you.hand.length);
    if (x >= p.x && x <= p.x + p.w && y >= p.y - 20 && y <= p.y + p.h) ui.hover = i;
  });
  canvas.style.cursor = ui.hover !== null || (x >= BELL.x && x <= BELL.x + BELL.w && y >= BELL.y && y <= BELL.y + BELL.h) ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = canvasPos(event);
  if (state.phase === 'title' || state.phase === 'win' || state.phase === 'lose') { startDuel(); return; }
  if (state.phase !== 'play' || queue.length > 0) return;
  if (x >= BELL.x && x <= BELL.x + BELL.w && y >= BELL.y && y <= BELL.y + BELL.h) { ringBell(); return; }
  // lane click plays the selected card
  for (let l = 0; l < 3; l++) {
    if (Math.abs(x - LANE_X[l]) <= LANE_W / 2 && y >= 162 && y <= 500) {
      if (ui.selected !== null) { tryPlay(ui.selected, l); return; }
    }
  }
  // hand click selects (right-click burns)
  for (let i = 0; i < state.you.hand.length; i++) {
    const p = handCardPos(i, state.you.hand.length);
    if (x >= p.x && x <= p.x + p.w && y >= p.y - 34 && y <= p.y + p.h) {
      if (event.button === 2) {
        const ev = sacrificeCard(state, i);
        if (ev) enqueueEvents([ev]);
        ui.selected = null;
      } else {
        ui.selected = ui.selected === i ? null : i;
        beep(520, 0.07, 'triangle', 0.08);
      }
      return;
    }
  }
  ui.selected = null;
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (state.phase === 'title' || state.phase === 'win' || state.phase === 'lose') {
    if (key === 'enter' || key === ' ') startDuel();
    return;
  }
  if (state.phase !== 'play' || queue.length > 0) return;
  if (key >= '1' && key <= '7') {
    const i = Number(key) - 1;
    if (i < state.you.hand.length) ui.selected = ui.selected === i ? null : i;
  } else if ((key === 'q' || key === 'w' || key === 'e') && ui.selected !== null) {
    tryPlay(ui.selected, { q: 0, w: 1, e: 2 }[key]);
  } else if (key === 'arrowleft' || key === 'arrowright') {
    const n = state.you.hand.length;
    if (n > 0) ui.selected = ((ui.selected ?? 0) + (key === 'arrowright' ? 1 : -1) + n) % n;
  } else if (key === 'enter' && ui.selected !== null) {
    const card = state.you.hand[ui.selected];
    const home = LANES.findIndex((lane) => lane.suit === card.def.suit);
    tryPlay(ui.selected, home >= 0 ? home : 1);
  } else if (key === 's' && ui.selected !== null) {
    const ev = sacrificeCard(state, ui.selected);
    if (ev) enqueueEvents([ev]);
    ui.selected = null;
  } else if (key === ' ') {
    event.preventDefault();
    ringBell();
  } else if (key === 'r') {
    startDuel();
  }
});

// ---- deterministic screenshot staging -------------------------------------
function stagePlace(who, cardId, laneIndex, hpLoss = 0) {
  const def = CARD_BY_ID[cardId];
  const creature = {
    uid: `stage-${who}-${cardId}-${laneIndex}-${state.lanes[laneIndex][who].length}`,
    def, hp: def.hp - hpLoss, kindled: def.suit === LANES[laneIndex].suit, lane: laneIndex, born: 1,
  };
  state.lanes[laneIndex][who].push(creature);
  return creature;
}

function stageHand(who, cardIds) {
  state[who].hand = cardIds.map((id, i) => ({ uid: `stage-hand-${who}-${i}-${id}`, def: CARD_BY_ID[id] }));
}

function stageMidgame() {
  state.phase = 'play';
  state.round = 4;
  state.you.life = 14; state.keeper.life = 11;
  state.you.candles = 4; state.you.maxCandles = 6;
  state.keeper.candles = 5; state.keeper.maxCandles = 6;
  stagePlace('keeper', 'magma-turtle', 0, 2);
  stagePlace('keeper', 'ash-wolf', 0);
  stagePlace('you', 'cinder-fox', 0);
  stagePlace('you', 'thorn-bear', 0, 1);
  stagePlace('keeper', 'tide-serpent', 1);
  stagePlace('you', 'reef-knight', 1, 1);
  stagePlace('you', 'mist-heron', 1);
  stagePlace('keeper', 'fern-dryad', 2);
  stagePlace('keeper', 'sprout-cat', 2);
  stagePlace('you', 'elder-treant', 2);
  stageHand('you', ['pyre-phoenix', 'comet-lynx', 'puddle-pup', 'lantern-moth', 'sprout-cat']);
  stageHand('keeper', ['coal-sprite', 'abyss-whale', 'thorn-bear', 'mist-heron', 'void-dragon']);
  state.you.deck = state.you.deck.slice(0, 11);
  state.keeper.deck = state.keeper.deck.slice(0, 10);
  state.stats = { played: 9, damageDealt: 17, kindled: 5, sacrificed: 2 };
  state.log = [];
  logLine(state, 'Round 4: 6 candles lit', 'info');
  logLine(state, 'You play Elder Treant -> Leaf Lane KINDLED +2', 'kindle');
  logLine(state, 'Cinder Fox spills 2 into Keeper life', 'good');
  logLine(state, 'Ash Wolf falls in Ember Lane', 'info');
  logLine(state, 'Bloom restores you +2 life', 'heal');
  logLine(state, 'Keeper intent: block the Tide Lane!', 'hurt');
  planKeeperIntent(state);
  state.intent = { lane: 1, cost: 4, uid: state.keeper.hand[0].uid };
  ui.selected = 1;
}

if (shot === 'cover') {
  stageMidgame();
  ui.floaters.push({ x: 716, y: 262, text: '-3', color: '#ff5a6a', size: 44, age: 0.05 });
  burst(640, 240, '#ff8a5a', 10);
  ui.particles.forEach((p) => { p.age = 0.22; });
} else if (shot === 'title') {
  state.phase = 'title';
} else if (shot === 'victory' || shot === 'defeat') {
  stageMidgame();
  state.phase = shot === 'victory' ? 'win' : 'lose';
  state.you.life = shot === 'victory' ? 9 : 0;
  state.keeper.life = shot === 'victory' ? 0 : 7;
  state.round = 7;
  state.stats = { played: 16, damageDealt: 31, kindled: 8, sacrificed: 3 };
  ui.selected = null;
}

// ---- frame loop ------------------------------------------------------------
let last = performance.now();
let frames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ui.time += dt;
  // animation queue
  if (queue.length > 0) {
    queueTimer -= dt;
    if (queueTimer <= 0) {
      const item = queue.shift();
      if (item.ev) playEvent(item.ev);
      if (item.done) item.done();
      queueTimer = item.dur;
    }
  }
  for (const [uid, anim] of ui.anims) {
    anim.t += dt * 3.2;
    const k = Math.max(0, 1 - anim.t);
    anim.dx = (anim.dx || 0) * k;
    anim.dy = (anim.dy || 0) * k;
    anim.scale = 1 + ((anim.scale || 1) - 1) * k;
    if (anim.t >= 1) ui.anims.delete(uid);
  }
  ui.floaters = ui.floaters.filter((f) => (f.age += dt) < 1.15);
  ui.particles = ui.particles.filter((p) => (p.age += dt) < p.life);

  if (state.phase === 'title') {
    drawTitle(ctx, state, ui.time);
  } else {
    drawTable(ctx, ui.time);
    drawLanes(ctx, state, ui);
    drawBoardCards(ctx, state, ui);
    drawHud(ctx, state, ui);
    if (state.phase === 'win' || state.phase === 'lose') drawEndScreen(ctx, state, ui.time);
  }
  frames += 1;
  if (shot && frames === 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
