export const RUNNER_TICK_MS = 40

/** Carry fractional frame time so a race uses exactly the same ticks on 30, 60 and 120 Hz displays. */
export class RunnerClock {
  private remainder = 0

  advance(elapsedMs: number): number {
    if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0
    this.remainder += elapsedMs
    // Fractional refresh intervals can add up to 39.9999999999999 rather than one tick.
    const ticks = Math.floor((this.remainder + 1e-8) / RUNNER_TICK_MS)
    this.remainder = Math.max(0, this.remainder - ticks * RUNNER_TICK_MS)
    return ticks
  }
}
