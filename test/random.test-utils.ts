/**
 * A seeded Lehmer generator (multiplier 48271, modulus 2^31 - 1) that yields numbers in
 * `[0, 1)`; the same seed always gives the same sequence, so generated inputs are reproducible.
 */
export const generator = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 48_271) % 2_147_483_647;

    return state / 2_147_483_647;
  };
};

/**
 * The linear congruential generator of the history sweeps (multiplier 1103515245, increment
 * 12345, modulus 2^31), kept so that their generated bodies stay the same.
 */
export const sweepGenerator = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;

    return state / 2_147_483_648;
  };
};

/** One item of a list, chosen by a generator. */
export const pick = <Item>(draw: () => number, items: readonly Item[]) =>
  items[Math.floor(draw() * items.length)];
