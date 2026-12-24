// Blue player orders for a combined-arms siege. Upgrade the core before calling
// the airdrop, so the ordinary first purse pays for a ram, infantry and archers.
// A single wolf stable reinforces the same road as the second ram.
// Sites and lanes use the same zero-based indices as the battle engine.
const column = [
  [2, 'rams'], [0, 'talons'], [1, 'galers'],
  [3, 'rams'], [4, 'wolves'], [5, 'galers'],
]

export class BlueColumn {
  next = 0
  lanes = []
  handoff = null

  constructor(battle, side, aide) {
    if (side !== 0) throw Error('Blue army required')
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
      const road = Math.floor(b.field.lanes.length / 2)
      for (const [index, id] of column) {
        const site = b.slots[0][index]
        if (site.struct) continue
        if (b.build(0, index, id)) return
        site.struct.lane = road
        this.lanes.push([b.ticks, index, road])
      }
      // With the six camps in place, invest in income and home defence.
      while (core.level < 4) {
        if (b.upgrade(core)) return
      }
    }
    this.handoff = b.ticks
    aide.update()
  }
}
