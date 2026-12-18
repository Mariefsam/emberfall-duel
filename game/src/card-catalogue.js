// Emberfall Duel card catalogue: four suits told apart by colour and shape,
// eighteen original creatures, and the two decks (yours and the Lantern
// Keeper's). A card played into the lane of its own suit is Kindled: +2 ATK.

export const SUITS = {
  ember: { name: 'Ember', color: '#ff7a2f', dark: '#8a2f0d', pale: '#ffe3cf', glyph: 'flame' },
  tide:  { name: 'Tide',  color: '#2fa8ff', dark: '#0d4a7a', pale: '#d6efff', glyph: 'drop' },
  leaf:  { name: 'Leaf',  color: '#43c95e', dark: '#17652c', pale: '#dcf7e0', glyph: 'leaf' },
  star:  { name: 'Star',  color: '#b678ff', dark: '#4c1d8a', pale: '#eeddff', glyph: 'star' },
};

export const LANES = [
  { suit: 'ember', name: 'Ember Lane' },
  { suit: 'tide',  name: 'Tide Lane' },
  { suit: 'leaf',  name: 'Leaf Lane' },
];

// ability: spark = 1 damage to enemy life on play; bloom = heal your life 2;
// echo = draw a card; guard = enemies must strike this creature first in its
// lane; surge = +1 ATK for every other friendly creature in the lane.
export const CARDS = [
  { id: 'cinder-fox',    name: 'Cinder Fox',    suit: 'ember', cost: 1, atk: 2, hp: 1, ability: 'spark', text: 'Spark: 1 dmg to Keeper', shape: 'fox' },
  { id: 'coal-sprite',   name: 'Coal Sprite',   suit: 'ember', cost: 1, atk: 1, hp: 2, ability: 'echo',  text: 'Echo: draw a card', shape: 'sprite' },
  { id: 'ash-wolf',      name: 'Ash Wolf',      suit: 'ember', cost: 2, atk: 3, hp: 2, ability: null,    text: 'Runs with the pack', shape: 'wolf' },
  { id: 'magma-turtle',  name: 'Magma Turtle',  suit: 'ember', cost: 3, atk: 2, hp: 5, ability: 'guard', text: 'Guard: struck first', shape: 'turtle' },
  { id: 'pyre-phoenix',  name: 'Pyre Phoenix',  suit: 'ember', cost: 5, atk: 5, hp: 4, ability: 'spark', text: 'Spark: 1 dmg to Keeper', shape: 'bird' },
  { id: 'puddle-pup',    name: 'Puddle Pup',    suit: 'tide',  cost: 1, atk: 1, hp: 3, ability: 'bloom', text: 'Bloom: heal 2 life', shape: 'pup' },
  { id: 'mist-heron',    name: 'Mist Heron',    suit: 'tide',  cost: 2, atk: 2, hp: 3, ability: 'echo',  text: 'Echo: draw a card', shape: 'bird' },
  { id: 'reef-knight',   name: 'Reef Knight',   suit: 'tide',  cost: 3, atk: 3, hp: 4, ability: 'guard', text: 'Guard: struck first', shape: 'knight' },
  { id: 'tide-serpent',  name: 'Tide Serpent',  suit: 'tide',  cost: 4, atk: 4, hp: 4, ability: 'surge', text: 'Surge: +1 ATK per ally here', shape: 'serpent' },
  { id: 'abyss-whale',   name: 'Abyss Whale',   suit: 'tide',  cost: 6, atk: 5, hp: 7, ability: 'bloom', text: 'Bloom: heal 2 life', shape: 'whale' },
  { id: 'sprout-cat',    name: 'Sprout Cat',    suit: 'leaf',  cost: 1, atk: 2, hp: 2, ability: null,    text: 'Naps in sunbeams', shape: 'cat' },
  { id: 'fern-dryad',    name: 'Fern Dryad',    suit: 'leaf',  cost: 2, atk: 2, hp: 3, ability: 'bloom', text: 'Bloom: heal 2 life', shape: 'dryad' },
  { id: 'thorn-bear',    name: 'Thorn Bear',    suit: 'leaf',  cost: 3, atk: 4, hp: 3, ability: null,    text: 'Hugs are not advised', shape: 'bear' },
  { id: 'moss-golem',    name: 'Moss Golem',    suit: 'leaf',  cost: 4, atk: 3, hp: 6, ability: 'guard', text: 'Guard: struck first', shape: 'golem' },
  { id: 'elder-treant',  name: 'Elder Treant',  suit: 'leaf',  cost: 6, atk: 6, hp: 6, ability: 'surge', text: 'Surge: +1 ATK per ally here', shape: 'treant' },
  { id: 'lantern-moth',  name: 'Lantern Moth',  suit: 'star',  cost: 2, atk: 2, hp: 2, ability: 'echo',  text: 'Echo: draw a card', shape: 'moth' },
  { id: 'comet-lynx',    name: 'Comet Lynx',    suit: 'star',  cost: 3, atk: 4, hp: 2, ability: 'spark', text: 'Spark: 1 dmg to Keeper', shape: 'cat' },
  { id: 'void-dragon',   name: 'Void Dragon',   suit: 'star',  cost: 7, atk: 7, hp: 6, ability: 'surge', text: 'Surge: +1 ATK per ally here', shape: 'dragon' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

const YOUR_DECK = [
  'cinder-fox', 'cinder-fox', 'coal-sprite', 'ash-wolf', 'ash-wolf', 'magma-turtle',
  'puddle-pup', 'puddle-pup', 'mist-heron', 'reef-knight', 'tide-serpent',
  'sprout-cat', 'sprout-cat', 'fern-dryad', 'thorn-bear', 'moss-golem',
  'lantern-moth', 'comet-lynx', 'pyre-phoenix', 'elder-treant', 'abyss-whale',
  'void-dragon', 'fern-dryad', 'mist-heron',
];

const KEEPER_DECK = [
  'coal-sprite', 'cinder-fox', 'ash-wolf', 'magma-turtle', 'pyre-phoenix',
  'puddle-pup', 'mist-heron', 'mist-heron', 'reef-knight', 'tide-serpent',
  'sprout-cat', 'fern-dryad', 'thorn-bear', 'thorn-bear', 'moss-golem',
  'lantern-moth', 'lantern-moth', 'comet-lynx', 'elder-treant', 'abyss-whale',
  'void-dragon', 'ash-wolf', 'reef-knight', 'fern-dryad',
];

export function buildDeck(owner) {
  const ids = owner === 'you' ? YOUR_DECK : KEEPER_DECK;
  return ids.map((id, i) => ({ uid: `${owner}-${i}-${id}`, def: CARD_BY_ID[id] }));
}
