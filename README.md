# best-roguelike-deckbuilder-game-20261212-1600-entry
[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Van7art/best-roguelike-deckbuilder-game-20261212-1600-entry/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Van7art/best-roguelike-deckbuilder-game-20261212-1600-entry/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

# Lanterns of the Hollow Deep

A complete roguelike deckbuilder in the browser. You are the lantern-keeper,
carrying the last light down into a glowing crystal cave. Descend 15
branching chambers, build your deck card by card, collect relics, and defeat
**the Hollow Warden** — the spirit that has stolen every light that ever
went down — before your lantern goes dark.

![Combat: hand, energy, enemy intents and the mini-map](screenshots/1-cover.jpg)

## How to play

- **Choose your path** on the branching map: battles, elites (relic rewards),
  rest sites, the Moth Merchant's shop, and mystery events. The boss waits
  alone at depth 15.
- **Fight with cards.** Each turn you have **3 Energy** and draw 5 cards.
  Click a card, then click its target (untargeted cards play immediately).
- **Read the intent bubbles.** Every enemy telegraphs exactly what it will
  do — attack for N, defend, buff, or debuff — so every turn is a puzzle:
  block, burst it down, or weaken it first?
- **Statuses matter:** Strength adds damage, Vulnerable takes +50% damage,
  Weak deals −25%, Poison ticks through Block every turn.
- **Grow stronger:** draft 1 of 3 cards after each victory, spend gold in
  shops, heal or upgrade a card at rest sites, and stack 8 different relics.
- **Death ends the run.** Every run is seeded — the same seed is the same
  cave, so share a seed and compare descents.

## Controls

| Input | Action |
| --- | --- |
| Mouse click | Play cards, choose targets, pick map chambers, buy, rest |
| Mouse hover | Lift cards, read relic / intent / chamber tooltips |
| `1`–`9` | Select / play the numbered card in hand (also picks reward cards) |
| `E` or `Space` | End turn |
| `M` | View the map |
| `D` | View your deck |
| `Esc` | Cancel targeting / close overlay / pause |
| `R` | New run (on victory / defeat screens) |
| Sound ON/OFF button | Mute or unmute the synthesized audio |

## Features

- **30 distinct cards** — attacks, skills and powers across starter / common /
  uncommon / rare, every one upgradeable at rest sites, with exhaust,
  multi-hit, AoE, random-target, piercing and lifesteal effects.
- **11 enemy kinds** — 8 cave spirits, 2 elites and the Hollow Warden, each
  with its own code-drawn sprite, move list and telegraphed intents. The
  Warden enrages at half health.
- **8 relics** with real passive hooks (extra energy/draw, starting Block and
  Strength, shop discounts, post-combat healing, and more).
- **A full run structure:** branching 15-row map with guaranteed shops,
  elites, rests and events; card rewards; shop with card removal; 4 written
  events with meaningful choices; victory/defeat screens with run stats.
- **Seeded RNG** (mulberry32): map, encounters, rewards and shuffles are all
  determined by the run seed shown on the title screen and map.
- **All art drawn in code, all sound synthesized** — no images, no fonts, no
  libraries, no network. Card-flight animations, damage numbers, particles,
  screen shake, enemy lunges and a flickering lantern included.
- **Screenshot staging** built in: `?shot=cover|map|reward|boss` renders
  deterministic mid-run states for the storefront pictures.

## Run it

Open `game/index.html` in any desktop browser — it works offline from
`file://`. Or serve it locally:

```sh
node serve.ts          # then open http://localhost:8080
```

Add `?seed=12345` to the URL to replay a specific cave. To produce the
make.fun dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

```
game/index.html        page shell (canvas + classic scripts, file:// safe)
game/src/rng.js        seeded mulberry32 RNG
game/src/cards.js      30 cards + 8 relics as data
game/src/enemies.js    11 enemy kinds, move lists, encounter builder
game/src/mapgen.js     branching 15-row descent map generator
game/src/audio.js      WebAudio synthesized sound effects + mute
game/src/art.js        every sprite/icon/background drawn in code
game/src/combat.js     turn engine: energy, piles, statuses, intents
game/src/render.js     all screens: title, map, combat, reward, shop, …
game/src/main.js       game state, room flow, input, screenshot staging
main.ts / serve.ts     make.fun entry program + tiny static server
vendor/makefun-game.ts vendored make.fun dossier library (unchanged)
screenshots/           1-cover, 2-map, 3-reward, 4-boss (1280×720)
```

Built for the make.fun bounty
[best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?ref=4e96xqxt).
