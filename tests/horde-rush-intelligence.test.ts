import assert from 'node:assert/strict'
import test from 'node:test'
import { endless, storyDef, upcomingOrders } from '../games/horde-rush/campaign'
import { field, forecast, totals } from '../games/horde-rush/intelligence'
import { improves, readReport, recordReport } from '../games/horde-rush/reports'
import { Battle } from '../src/web/minigames/horde-rush/engine'

test('Orders and gate totals use the actual waves, including vehicles and formations under cover', () => {
  const defs = [storyDef(1), storyDef(6), storyDef(30), endless({seed:4321,gates:2,difficulty:'normal'})]
  let vehicles = 0, shields = 0, air = 0
  for (const def of defs) {
    const b = new Battle(def)
    for (let i = 0; i < (def.loop ? 64 : def.waves.length); i++) {
      const rows = forecast(def, i), total = totals(rows)
      assert.deepEqual(total.kinds, Object.fromEntries(b.coming(i).map(k => [k.kind,k.count])))
      assert.equal(total.count, Object.values(total.gates).reduce((a,n) => a + n, 0))
      for (const [j,g] of rows.entries()) {
        assert.ok(g.gate >= 0 && g.gate < b.map.gates.length)
        assert.ok(j === 0 || rows[j-1].at! <= g.at!)
        if (g.cover === 'vehicle') vehicles++
        if (g.cover === 'shields') shields++
      }
      air += total.air
      if (def.loop && i >= 20) assert.ok(upcomingOrders(def, i).length)
    }
  }
  assert.ok(vehicles && shields && air)
})

test('The live tab separates active and queued forces while waves overlap', () => {
  const b = new Battle(endless({seed:4321,difficulty:'hard',gates:2}))
  b.start()
  b.wave = 18
  b.nextIn = 0
  b.step()
  b.nextIn = 0
  for (let n=0; n<200 && !b.bosses.length; n++) b.step()
  const {active, waiting} = field(b)
  assert.ok(active.some(g=>g.chief && g.wave === 19))
  assert.ok(waiting.some(g=>g.wave === 18) && waiting.some(g=>g.wave === 19))
  assert.equal(totals(active).count,b.crowd.count[0] + b.crowd.count[2])
  assert.equal(totals(waiting).count,b.queue.filter(g=>!g.raid || g.seen).reduce((n,g)=>n + g.count + Number(!!g.vehicle),0), 'all but the raid that nobody has seen yet')
  assert.ok(waiting.every(g=>g.at! >= 0))
})

test('Nobody reads about a raid, or the way it takes, before the scouts have seen it', () => {
  const b = new Battle(storyDef(12)), raiders = () => field(b).waiting.filter(g => b.queue.some(q => q.raid && q.wave === g.wave && q.kind === g.kind && q.count === g.count))
  b.start()
  let hidden = 0, shown = 0
  for (let n = 0; n < 30 * 400 && !(hidden && shown); n++) {
    b.step(); b.fx.length = 0; b.core.hp = b.core.max
    if (b.queue.some(g => g.raid) && !b.queue.some(g => g.raid && g.seen)) { hidden++; assert.deepEqual(raiders(), []) }
    if (b.raids.length) { shown++; assert.ok(raiders().length && raiders().every(g => g.gate === b.raids[0].gate)) }
  }
  assert.ok(hidden && shown, `${hidden} steps before the scouts came, ${shown} after`)
})

test('A campaign best is a single eligible victory. Hidden gold and losses cannot replace it', t => {
  const entries = new Map<string,string>()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {configurable:true,value:{
    getItem:(key:string)=>entries.get(key),setItem:(key:string,value:string)=>entries.set(key,value),
  }})
  t.after(() => { if(previous) Object.defineProperty(globalThis,'localStorage',previous); else Reflect.deleteProperty(globalThis,'localStorage') })
  const b = new Battle(storyDef(1)), flags = {autoUsed:false,goldUsed:false}
  b.phase = 'won'
  b.tally.slain = 480
  b.clock = 182
  b.core.hp = b.core.max * .92
  const first = recordReport(b,flags)
  assert.equal(first.improved,true)
  assert.equal(readReport(1)?.slain,480)
  assert.equal(improves({...first.current,seconds:100,autoUsed:true},first.current),false)
  assert.equal(improves({...first.current,seconds:110},first.current),true)
  b.tally.slain = 510
  b.core.hp = b.core.max
  assert.equal(recordReport(b,{...flags,goldUsed:true}).improved,false)
  assert.deepEqual(readReport(1),first.current)
  const result = recordReport(b,flags)
  assert.deepEqual(result.previous,first.current)
  assert.equal(result.improved,true)
  b.phase = 'lost'
  assert.equal(recordReport(b,flags).improved,false)
  assert.deepEqual(readReport(1),result.current)
  assert.equal(readReport(2),undefined)
})
