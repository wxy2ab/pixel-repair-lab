// Blue player orders for a combined-arms siege. Upgrade the core before calling
// the airdrop, so the ordinary first purse pays for a ram, infantry and archers.
// A single wolf stable reinforces the same road as the second ram.
// Sites and lanes use the same zero-based indices as the battle engine.
const column = [
  [2, 'rams'], [0, 'talons'], [1, 'galers'],
  [3, 'rams'], [4, 'wolves'], [5, 'galers'],
]
const combined = [
  [2, 'rams'], [0, 'talons'], [1, 'galers'],
  [3, 'talons'], [4, 'galers'], [5, 'galers'],
]
// Respond to drake commanders announced in the briefing. Their batteries
// attack the back line before the next wave can cross the river.
const counter = [...combined.slice(0, 5), [5, 'storms']]
const escort = [...combined.slice(0, 4), [4, 'wolves'], [5, 'galers']]
const settle = [[2, 'talons'], [0, 'galers'], [1, 'talons'], [3, 'galers'], [4, 'galers']]
// Put the vanguard on the road before revealing a siege yard. Against a
// garrison send the ram next. Against a trader bring a second volley first.
const vanguard = general => {
  if (general === 'red-fort') return [...settle.slice(0,3), [3, 'rams'], [4, 'galers'], [5, 'galers']]
  if (general === 'red-trade') return [...settle.slice(0,4), [4, 'rams'], [5, 'galers']]
  return settle
}

export class BlueColumn {
  next = 0
  lanes = []
  handoff = null

  constructor(battle, side, aide, strategy = 'column', general) {
    if (side !== 0) throw Error('Blue army required')
    // The briefing identifies trading commanders before deployment. Press
    // their economy with a single yard. Otherwise invest in the core early.
    const plans = {
      column, escort, settle, combined, flank: combined,
      line: general === 'red-trade' ? combined : settle,
      adaptive: general === 'red-trade' || general === 'red-fort' ? combined : settle,
      vanguard: vanguard(general),
      battery: general === 'red-sky' ? counter : combined,
    }
    this.plan = plans[strategy]
    if (!this.plan) throw Error('Unknown blue opening: ' + strategy)
    this.flank = strategy === 'flank' && general === 'red-sky'
    this.battle = battle
    this.aide = aide
  }

  update() {
    const { battle: b, aide } = this
    if (this.handoff !== null) return aide.update()
    if (b.time < this.next) return
    const { core } = b.sides[0]
    if (!this.next) {
      if (b.upgrade(core)) throw Error('Opening core upgrade refused')
      for (const id of ['airdrop', 'famine', 'statues', 'blockade']) {
        if (b.summon(0, id) !== null) throw Error('Opening order refused: ' + id)
      }
    }
    this.next = b.time + 2
    if (b.time < 135) {
      const road = this.flank ? 0 : Math.floor(b.field.lanes.length / 2)
      for (const [index, id] of this.plan) {
        const site = b.slots[0][index]
        if (site.struct) continue
        if (b.build(0, index, id)) return
        if (site.struct.kind === 'camp') {
          site.struct.lane = road
          this.lanes.push([b.ticks, index, road])
        }
      }
      // With the opening in place, invest in income and home defence.
      while (core.level < 4) {
        if (b.upgrade(core)) return
      }
    }
    this.handoff = b.ticks
    aide.update()
  }
}
