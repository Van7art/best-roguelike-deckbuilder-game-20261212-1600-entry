// rng.js — seeded pseudo-random numbers for Lanterns of the Hollow Deep.
// Every run is fully determined by its seed: map layout, enemy picks, card
// rewards, shop stock and shuffles all draw from one mulberry32 stream, so a
// seed shared between players produces the same descent.
'use strict';

/** Create a mulberry32 generator from a 32-bit seed. */
function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  const rng = {
    seed: seed >>> 0,
    /** Next float in [0, 1). */
    next() {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [min, max] inclusive. */
    int(min, max) {
      return min + Math.floor(rng.next() * (max - min + 1));
    },
    /** True with probability p. */
    chance(p) {
      return rng.next() < p;
    },
    /** Random element of a non-empty array. */
    pick(list) {
      return list[Math.floor(rng.next() * list.length)];
    },
    /** Weighted pick: entries are [value, weight] pairs. */
    weighted(pairs) {
      let total = 0;
      for (const pair of pairs) total += pair[1];
      let roll = rng.next() * total;
      for (const pair of pairs) {
        roll -= pair[1];
        if (roll <= 0) return pair[0];
      }
      return pairs[pairs.length - 1][0];
    },
    /** In-place Fisher–Yates shuffle; returns the same array. */
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    },
    /** A shuffled copy of the first n distinct elements. */
    sample(list, n) {
      return rng.shuffle(list.slice()).slice(0, n);
    },
  };
  return rng;
}

/** Parse ?seed= from the URL; returns null when absent or invalid. */
function seedFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('seed');
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? (Math.floor(Math.abs(value)) >>> 0) : null;
  } catch (err) {
    return null;
  }
}

/** A fresh random seed for a new run (displayed on the title/HUD). */
function randomSeed() {
  return Math.floor(Math.random() * 900000000) + 100000;
}
