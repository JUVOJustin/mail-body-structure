import { threadCpuUsage } from "node:process";

/** CPU time of the current thread that `run` takes, in milliseconds. */
export const cpuMilliseconds = (run: () => void) => {
  const start = threadCpuUsage();

  run();

  const { system, user } = threadCpuUsage(start);

  return (system + user) / 1000;
};

/**
 * The smallest ratio of the CPU time of `large` to that of `small` over `rounds` pairs that
 * run alternately, so that a load spike on a shared machine hits both sides of a pair.
 * Linear work on four times the input gives about 4, quadratic work about 16.
 */
export const growthRatio = (
  small: () => void,
  large: () => void,
  rounds = 5
) => {
  let best = Number.POSITIVE_INFINITY;

  for (let round = 0; round < rounds; round += 1) {
    const base = Math.max(cpuMilliseconds(small), 0.5);

    best = Math.min(best, cpuMilliseconds(large) / base);
  }

  return best;
};

/** The growth ratio below which four times the input counts as linear (quadratic gives 16). */
export const linear = 10;

/** The share of the input that the small side of a growth check reads. */
export const quarter = 0.25;

/**
 * The smallest growth ratio of up to `rounds` interleaved pairs; it stops early once a pair
 * shows linear growth, since the minimum can only fall.
 */
export const ratioOf = (small: () => void, large: () => void, rounds = 5) => {
  let best = growthRatio(small, large, 1);

  for (let round = 1; round < rounds && best >= linear; round += 1) {
    best = Math.min(best, growthRatio(small, large, 1));
  }

  return best;
};

/** The growth ratio of `run` from a quarter of the input to all of it. */
export const grows = (run: (scale: number) => void, rounds?: number) =>
  ratioOf(
    () => run(quarter),
    () => run(1),
    rounds
  );
