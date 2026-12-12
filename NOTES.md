# NOTES — Lanterns of the Hollow Deep (design dossier)

## Concept

A lantern-keeper descends a glowing crystal cave to reclaim every light the
Hollow Warden has stolen. The theme drives the palette (deep indigo cave,
teal crystal light, amber lantern glow, coral danger) and the fiction of
every system: cards are lantern techniques, relics are cave treasures, the
shop is run by a moth merchant, rest sites are warm hollows, and the boss
literally cages stolen lanterns in its chest.

## The core loop

Map choice → combat puzzle (energy + hand vs. telegraphed intents) → card
draft / gold / relic → deeper, harder chambers → boss. A run is 15 chambers;
death is permanent and the seed is shown so runs are comparable.

## Design decisions

- **Intents are exact.** The bubble shows the precise number after Strength
  and Weak, because the fun of the genre is solving the turn: "Attack 11"
  plus "Defend 9" plus "Buff +1 Str" asks whether you block, burst the
  buffer, or eat the hit to set up Vulnerable. Tooltips explain each intent.
- **Cover-shot legibility as a design constraint.** The combat HUD carries a
  mini-map strip, energy orb, draw/discard piles, relic row, HP/Block bars
  and status chips simultaneously, so one screenshot communicates the whole
  game. Cards are large (152×200) with rarity borders, cost orbs, type lines
  and keyboard numbers.
- **Data-driven cards.** 30 cards are plain effect fields (`dmg`, `block`,
  `draw`, `vuln`, `poison`, `pierce`, `bonusVuln`, …) resolved by one
  generic engine in `combat.js`; upgrades are override objects merged at
  read time. Adding a card is one table entry.
- **Statuses with clear math:** Strength +N per hit, Vulnerable ×1.5 taken,
  Weak ×0.75 dealt, Poison ticks through Block at the start of the victim's
  action and decays by 1. Block resets at the start of the owner's turn.
- **Map guarantees.** Weighted node types with fix-up passes so every run has
  ≥2 shops, ≥2 elites, ≥3 rests and ≥3 events, a rest row before the boss,
  no doubled elites in a row, and every chamber reachable (orphan adoption
  in the linker).
- **Balance by simulation.** A greedy bot played full runs headlessly; enemy
  HP/damage, trio frequency and a +3 HP post-victory "lantern rekindle" were
  tuned until the bot reached the boss on ~40% of seeds and died there —
  leaving headroom for a human who actually reads intents.
- **Everything procedural.** No images/fonts/libraries/network: sprites are
  canvas vector drawings per enemy kind, icons are a small glyph library,
  sound is WebAudio oscillators + filtered noise. Classic scripts (not
  modules) so the game runs from `file://`.
- **Deterministic screenshots.** `?shot=cover|map|reward|boss` stages real
  mid-run states (developed deck, relics, visited map path, status effects)
  through the same code paths as play, then renders at 1280×720.

## Content inventory

- Cards: 30 (3 starter, 10 common, 12 uncommon, 5 rare), all upgradeable.
- Enemies: 8 regular (Glow Moth, Crystal Crab, Umbral Bat, Drip Slime,
  Sporecap, Hollow Acolyte, Crystal Serpent, Stone Golem), 2 elites (Gilded
  Golem, Bat Matriarch), 1 boss (The Hollow Warden, enrages at half HP).
- Relics: 8 (Ember Heart, Crystal Lens, Moth Wing, Stone Idol, Deep Bell,
  Spore Cap, Gilded Key, Warden's Eye).
- Events: 4 written multi-choice events. Shop: cards, relic, heal, removal.
- Screens: title/how-to, map, combat, reward, rest, shop, event, deck
  overlay, pause, victory, defeat (both with run statistics).

## Verification performed

- `node --check` on every source file.
- Headless logic harness (DOM stubs): map determinism/reachability, every
  card played once upgraded, greedy-bot full runs on 5 seeds terminating in
  victory/defeat with no exceptions.
- Playwright headless-shell screenshots of cover/map/reward/boss plus title,
  shop, rest, event and deck screens, each visually inspected and iterated
  (text clipping, chip/card overlap, label collisions fixed).
- `MAKEFUN_OUTPUT_DIR=<tmp> node main.ts` produces `dossier.json` cleanly.

## Known limitations

- One character / one act: depth comes from deck-building variance, not
  multiple heroes or ascension levels.
- Enemy intent AI is weighted-random with anti-repeat rules, not a full
  pattern sequencer.
- Touch works through click events but the layout is designed for desktop
  mouse + keyboard, per the bounty brief.
