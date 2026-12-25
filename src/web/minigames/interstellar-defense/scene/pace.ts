// How much is drawn, judged by how long the pictures take. Soldiers never fall away; sharpness, sparks and debris do.

/** The furthest a picture can be taken back, in steps. */
export const LEAST = 3
/** Seconds a picture takes on average: from here on it is too much, and up to here all is well. */
const TIRED = .027, WELL = .02
/** Whoever needs this long has no graphics card to speak of, and goes to the least at once. */
const LAME = .1
/** Phones that save power show thirty pictures a second, however little there is to draw. */
const HELD = 1 / 30, NEAR = .0012
/** Seconds of pictures that make one verdict, and how many bad verdicts it takes. */
const SPELL = 2.4, PROOF = 2

export class Pace {
  private lag = 0; private frames = 0; private bad = 0; private long = false; private held = false
  /** `down` is how far the picture has been taken back, from 0 to `LEAST`. */
  constructor(public down = 0) {}
  /** Takes in how long the last picture took, in seconds. True when `down` has changed. */
  frame(real: number): boolean {
    // One long picture alone is a hiccup: a tab that was out of sight, a new shader. One after another is a slow machine.
    const long = real > .2, alone = long && !this.long
    this.long = long
    if (alone) return false
    this.lag += real; this.frames++
    if (this.lag < SPELL) return false
    const each = this.lag / this.frames
    this.lag = this.frames = 0
    if (each < WELL) this.bad = 0
    if (each <= (this.held ? HELD * 1.2 : TIRED) || ++this.bad < PROOF) return false
    this.bad = 0
    if (this.down < LEAST) { this.down = each > LAME ? LEAST : this.down + 1; return true }
    // Thirty to the dot although hardly anything is left to draw: the device itself holds back, so the picture may as well be sharp.
    if (this.held || Math.abs(each - HELD) > NEAR) return false
    this.held = true; this.down = 0
    return true
  }
}
