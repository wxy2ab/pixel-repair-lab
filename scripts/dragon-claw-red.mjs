// A player opening for the Red City. Only issues orders offered by the battle UI.
// Start with a supply raid, then hold the crossing with a mixed column and a drake.
// Each pair is a zero-based site number and the building to commission there.
const column = [
  [2, 'bombers'], [0, 'bombers'], [1, 'wardens'],
  [3, 'gunners'], [4, 'wardens'], [5, 'drakes'],
]

export class RedColumn {
  next = 0
  lanes = []
  handoff = null

  constructor(battle, side, aide) {
    if (side !== 1) throw Error('Red City army required')
    this.battle = battle
    this.aide = aide
  }

  update() {
    const { battle: b, aide } = this
    if (this.handoff !== null) return aide.update()
    if (b.time < this.next) return
    if (!this.next) {
      for (const id of ['treasury', 'raid', 'giants', 'sabotage']) {
        if (b.summon(1, id) !== null) throw Error('Opening order refused: ' + id)
      }
    }
    this.next = b.time + 2
    if (b.time < 135) {
      const road = Math.floor(b.field.lanes.length / 2)
      for (const [index, id] of column) {
        const site = b.slots[1][index]
        if (site.struct) continue
        if (b.build(1, index, id)) return
        if (site.struct.kind === 'camp') {
          site.struct.lane = road
          this.lanes.push([b.ticks, index, road])
        }
      }
      const { core } = b.sides[1]
      if (core.level < 4) b.upgrade(core)
      if (core.level < 4) return
    }
    // Once the citadel has its first battery, or after a difficult opening,
    // turn on the exact same pilot that is available to the player.
    this.handoff = b.ticks
    aide.update()
  }
}
