# Emberfall Duel

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Mariefsam/emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Mariefsam/emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A three-lane suit card duel against the Lantern Keeper. Play creatures into
the Ember, Tide and Leaf lanes; a card played into the lane of its own suit
is **Kindled** for +2 ATK, so every hand asks whether to take the bonus now
or hold the card for the lane that needs it. The Keeper telegraphs its intent
before you play - which lane, how many candles - so you can block it with a
Guard, race the other lanes, or burn a card from hand for +1 candle.

Ring the bell and the lanes clash: front creatures strike first, Guards step
in front, and spare damage spills onto the 20 life total. Eighteen original
creatures with Spark, Bloom, Echo, Guard and Surge abilities, candle mana
that grows each round, a named duel log, procedural WebAudio, full keyboard
play (1-7 select, Q/W/E lanes, S burn, Space bell) and mouse play, plus
title, victory and defeat screens with duel stats.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Static files only, no build step, no network requests, no libraries. All art
is painted procedurally on canvas; suits are told apart by colour and shape
(flame, drop, leaf, star), never by text alone.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Writes `out/dossier.json` with the vendored make.fun library.

## Layout

- `main.ts` entry program (Node 22)
- `game/` the playable static game
- `game/src/card-catalogue.js` suits, eighteen creatures, both decks
- `game/src/duel-engine.js` duel state, Kindling, Keeper intent and AI, bell clash
- `game/src/table-painter.js` lantern table, readable cards, HUD, screens
- `game/src/emberfall-duel.js` input, animation queue, sound, shot staging
- `screenshots/` real renders of the game
- `vendor/makefun-game.ts` kit library, copied unchanged

MIT licensed. Original art, names and sounds.
