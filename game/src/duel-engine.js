// Emberfall Duel engine: the whole duel state and rules. Three suit lanes,
// candle mana, Kindled suit-matching, a readable Keeper whose intent is shown
// before you play, and a bell-clash where front creatures strike first and
// spare damage spills onto the life total. Pure logic, no drawing.

import { LANES, buildDeck } from './card-catalogue.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffled(deck, rng) {
  const a = [...deck];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const MAX_LIFE = 20;
export const LANE_CAP = 3;

export function newDuel(seed) {
  const rng = makeRng(seed);
  const state = {
    seed, rng,
    phase: 'title', // title | play | keeper | clash | win | lose
    round: 1,
    you: { life: MAX_LIFE, deck: shuffled(buildDeck('you'), rng), hand: [], candles: 3, maxCandles: 3 },
    keeper: { life: MAX_LIFE, deck: shuffled(buildDeck('keeper'), rng), hand: [], candles: 3, maxCandles: 3 },
    lanes: LANES.map(() => ({ you: [], keeper: [] })),
    intent: null, // { lane, cost } what the Keeper means to do, shown to you
    log: [],
    stats: { played: 0, damageDealt: 0, kindled: 0, sacrificed: 0 },
    fatigue: { you: 0, keeper: 0 },
  };
  drawCards(state, 'you', 5);
  drawCards(state, 'keeper', 5);
  planKeeperIntent(state);
  return state;
}

export function logLine(state, text, tone = 'info') {
  state.log.push({ text, tone });
  if (state.log.length > 6) state.log.shift();
}

export function drawCards(state, who, n) {
  const side = state[who];
  for (let i = 0; i < n; i++) {
    if (side.deck.length === 0) {
      state.fatigue[who] += 1;
      side.life -= state.fatigue[who];
      logLine(state, `${who === 'you' ? 'You' : 'Keeper'}: empty deck, fatigue ${state.fatigue[who]}`, 'hurt');
    } else if (side.hand.length < 7) {
      side.hand.push(side.deck.pop());
    }
  }
}

export function isKindled(card, laneIndex) {
  return card.def.suit === LANES[laneIndex].suit;
}

export function creatureAtk(state, who, laneIndex, creature) {
  let atk = creature.def.atk + (creature.kindled ? 2 : 0);
  if (creature.def.ability === 'surge') {
    atk += state.lanes[laneIndex][who].length - 1;
  }
  return atk;
}

export function lanePower(state, who, laneIndex) {
  return state.lanes[laneIndex][who].reduce((sum, c) => sum + creatureAtk(state, who, laneIndex, c), 0);
}

export function canPlay(state, handIndex, laneIndex) {
  const card = state.you.hand[handIndex];
  if (!card || state.phase !== 'play') return false;
  if (card.def.cost > state.you.candles) return false;
  if (state.lanes[laneIndex].you.length >= LANE_CAP) return false;
  return true;
}

// Plays a card from a hand into a lane; returns animation events.
export function playCard(state, who, handIndex, laneIndex) {
  const side = state[who];
  const [card] = side.hand.splice(handIndex, 1);
  side.candles -= card.def.cost;
  const creature = { ...card, hp: card.def.hp, kindled: isKindled(card, laneIndex), lane: laneIndex, born: state.round };
  state.lanes[laneIndex][who].push(creature);
  const events = [{ type: 'play', who, uid: creature.uid, lane: laneIndex, kindled: creature.kindled }];
  const foe = who === 'you' ? 'keeper' : 'you';
  if (creature.kindled && who === 'you') state.stats.kindled += 1;
  if (who === 'you') state.stats.played += 1;
  logLine(state, `${who === 'you' ? 'You play' : 'Keeper plays'} ${card.def.name} -> ${LANES[laneIndex].name}${creature.kindled ? ' KINDLED +2' : ''}`, creature.kindled ? 'kindle' : 'info');
  if (card.def.ability === 'spark') {
    state[foe].life -= 1;
    if (who === 'you') state.stats.damageDealt += 1;
    events.push({ type: 'spark', who: foe, amount: 1 });
    logLine(state, `Spark burns ${foe === 'you' ? 'you' : 'the Keeper'} for 1`, 'hurt');
  } else if (card.def.ability === 'bloom') {
    side.life = Math.min(MAX_LIFE, side.life + 2);
    events.push({ type: 'bloom', who, amount: 2 });
    logLine(state, `Bloom restores ${who === 'you' ? 'you' : 'the Keeper'} +2 life`, 'heal');
  } else if (card.def.ability === 'echo') {
    drawCards(state, who, 1);
    events.push({ type: 'echo', who });
  }
  checkEnd(state);
  return events;
}

export function sacrificeCard(state, handIndex) {
  if (state.phase !== 'play') return null;
  const [card] = state.you.hand.splice(handIndex, 1);
  if (!card) return null;
  state.you.candles += 1;
  state.stats.sacrificed += 1;
  logLine(state, `You burn ${card.def.name} for +1 candle`, 'kindle');
  return { type: 'sacrifice', uid: card.uid };
}

// The Keeper telegraphs: weakest lane for it, or the lane where you threaten
// most. The intent banner shows lane and the cost of its planned card, so a
// player can reinforce, block with a Guard, or race the other lanes.
export function planKeeperIntent(state) {
  const affordable = state.keeper.hand.filter((c) => c.def.cost <= state.keeper.candles + 2);
  if (affordable.length === 0) { state.intent = null; return; }
  let bestLane = 0, bestScore = -Infinity;
  for (let l = 0; l < 3; l++) {
    const threat = lanePower(state, 'you', l) - lanePower(state, 'keeper', l);
    const room = LANE_CAP - state.lanes[l].keeper.length;
    const score = threat * 2 + (room > 0 ? 3 : -99) + state.rng() * 2;
    if (score > bestScore) { bestScore = score; bestLane = l; }
  }
  const planned = [...affordable].sort((a, b) => b.def.cost - a.def.cost)[0];
  state.intent = { lane: bestLane, cost: planned.def.cost, uid: planned.uid };
}

// Keeper turn: plays its telegraphed card first, then any other affordable
// cards into lanes where it is behind. Returns events for animation.
export function keeperTurn(state) {
  const events = [];
  let guard = 0;
  while (guard++ < 4) {
    const hand = state.keeper.hand;
    let pick = -1, lane = -1;
    if (state.intent) {
      const i = hand.findIndex((c) => c.uid === state.intent.uid);
      if (i >= 0 && hand[i].def.cost <= state.keeper.candles && state.lanes[state.intent.lane].keeper.length < LANE_CAP) {
        pick = i; lane = state.intent.lane;
      }
      state.intent = null;
    }
    if (pick < 0) {
      let bestValue = 0;
      hand.forEach((card, i) => {
        if (card.def.cost > state.keeper.candles) return;
        for (let l = 0; l < 3; l++) {
          if (state.lanes[l].keeper.length >= LANE_CAP) continue;
          const behind = lanePower(state, 'you', l) - lanePower(state, 'keeper', l);
          const value = card.def.atk + card.def.hp + (isKindled(card, l) ? 4 : 0) + Math.max(0, behind);
          if (value > bestValue) { bestValue = value; pick = i; lane = l; }
        }
      });
      if (pick < 0 || bestValue < 5) break;
    }
    events.push(...playCard(state, 'keeper', pick, lane));
    if (state.phase === 'win' || state.phase === 'lose') break;
  }
  return events;
}

// The bell clash: lane by lane, each creature strikes the enemy front
// (Guards step in front), spare damage spills to the life total. Both sides
// strike from the board as it stood, so a dying creature still hits back.
export function resolveClash(state) {
  const events = [];
  for (let l = 0; l < 3; l++) {
    for (const who of ['you', 'keeper']) {
      const foe = who === 'you' ? 'keeper' : 'you';
      const attackers = [...state.lanes[l][who]];
      for (const atk of attackers) {
        let damage = creatureAtk(state, who, l, atk);
        const defenders = state.lanes[l][foe].filter((c) => c.hp > 0);
        const ordered = [...defenders.filter((c) => c.def.ability === 'guard'), ...defenders.filter((c) => c.def.ability !== 'guard')];
        for (const def of ordered) {
          if (damage <= 0) break;
          const dealt = Math.min(damage, def.hp);
          def.hp -= dealt;
          damage -= dealt;
          events.push({ type: 'strike', lane: l, from: atk.uid, to: def.uid, amount: dealt, killed: def.hp <= 0 });
          if (who === 'you') state.stats.damageDealt += dealt;
        }
        if (damage > 0) {
          state[foe].life -= damage;
          events.push({ type: 'spill', lane: l, from: atk.uid, to: foe, amount: damage });
          if (who === 'you') state.stats.damageDealt += damage;
          logLine(state, `${atk.def.name} spills ${damage} into ${foe === 'you' ? 'your' : "Keeper's"} life`, foe === 'you' ? 'hurt' : 'good');
        }
      }
    }
    for (const who of ['you', 'keeper']) {
      const dead = state.lanes[l][who].filter((c) => c.hp <= 0);
      dead.forEach((c) => logLine(state, `${c.def.name} falls in ${LANES[l].name}`, 'info'));
      state.lanes[l][who] = state.lanes[l][who].filter((c) => c.hp > 0);
    }
  }
  checkEnd(state);
  return events;
}

export function checkEnd(state) {
  if (state.keeper.life <= 0 && state.you.life > 0) state.phase = 'win';
  else if (state.you.life <= 0 && state.keeper.life > 0) state.phase = 'lose';
  else if (state.you.life <= 0 && state.keeper.life <= 0) state.phase = state.you.life >= state.keeper.life ? 'win' : 'lose';
}

export function startRound(state) {
  state.round += 1;
  for (const who of ['you', 'keeper']) {
    state[who].maxCandles = Math.min(8, 2 + state.round);
    state[who].candles = state[who].maxCandles;
    drawCards(state, who, 2);
  }
  state.phase = 'play';
  planKeeperIntent(state);
  logLine(state, `Round ${state.round}: ${state.you.maxCandles} candles lit`, 'info');
}
