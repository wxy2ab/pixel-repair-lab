import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Battle, FLING, STEP } from '../src/web/minigames/flying-dragon-legion/engine'
import { BattlefieldFx } from '../src/web/minigames/flying-dragon-legion/vfx'
import { Shape, FxPool } from '../src/web/minigames/flying-dragon-legion/vfxPool'

function fixture(t: TestContext) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const camera = new FreeCamera('action', new Vector3(55, 9, 33), scene)
  t.after(() => { scene.dispose(); assert.equal(engine.scenes.length, 0); engine.dispose() })
  const army = { slots: 5, gold: 500, points: 5, eco: 1 }
  const battle = new Battle({ map: 'bridges', sides: [army, army] }, 7)
  const fx = new BattlefieldFx({ scene, battle, camera, quality: 1, scale: 2, ground: () => 0, shadow: null, cast() {} })
  return { scene, battle, fx, solid: fx['solid'], sparks: fx['sparks'] }
}

function instances(pool: FxPool, shape: Shape) {
  const rows: Float32Array[] = [], data = pool['data']
  for (let i = 0; i < pool['count'] * 16; i += 16) {
    if (data[i + 12] === shape) rows.push(data.slice(i, i + 16))
  }
  return rows
}

test('dragon plume follows the mouth, reaches its mark and only then raises ground pressure', t => {
  const { scene, battle, fx, solid } = fixture(t)
  const mouth = new Vector3(42, 11, 30), target = new Vector3(56, .4, 36)
  const before = battle.checkpoint()
  fx.begin(1, STEP)
  fx.charge(mouth, 'drake', .72, STEP)
  fx.breath(mouth, target, 'drake', 1, STEP, .23)
  fx.finish()
  const jet = instances(solid, Shape.Jet)[0]
  assert.deepEqual([...jet.slice(0, 3)], mouth.asArray())
  assert.ok(Math.abs(jet[4] - 7) < .001)
  assert.equal(instances(solid, Shape.Gust).length, 0)
  assert.equal(instances(solid, Shape.Cinders).length, 0)
  assert.equal(instances(solid, Shape.FireFront).length, 0)
  battle.fx.push({ k: 'impact', x: 28, y: 18, side: 1, a: 2, b: 0, n: 1, id: 'drake' })
  fx.begin(1.23, STEP)
  fx.breath(mouth, target, 'drake', 1, STEP, 0)
  fx.finish()
  assert.equal(instances(solid, Shape.Jet)[1][4], 14)
  const gust = instances(solid, Shape.Gust)[0]
  assert.equal(gust[0], 56)
  assert.equal(gust[2], 36)
  const mark = instances(solid, Shape.Cinders)[0]
  assert.equal(mark[0], 56)
  assert.equal(mark[2], 36)
  assert.ok(Math.abs(mark[3] - 1.23) < .001)
  assert.deepEqual([...mark.slice(4, 7)], [0, 0, 0])
  const lip = instances(solid, Shape.FireFront)
  assert.ok(lip.length >= 7)
  assert.ok(lip.every(row => row[0] === 56 && row[2] === 36 && row[3] >= 1.23))
  const farthest = lip.sort((a,b)=>Math.hypot(b[4],b[6])-Math.hypot(a[4],a[6]))[0]
  assert.ok(farthest[4] > 0 && Math.abs(farthest[6]/farthest[4] - 6/14) < .001)
  const embers = instances(fx['sparks'], Shape.Ember)
  assert.equal(embers.length, lip.length)
  assert.ok(embers.every(row => row[3] > 1.36 && row[5] > 0))
  battle.fx.length = 0
  const pause = solid['data'].slice()
  fx.begin(1.23, 0); fx.finish()
  assert.deepEqual(solid['data'], pause)
  assert.deepEqual(battle.checkpoint(), before)
  fx.begin(8, STEP); fx.finish()
  assert.equal(scene.meshes.length, 2)
  assert.ok(scene.meshes.every(m => !m.isVisible))
})

test('the last gas leaves the mouth and the reflected fan points down the incoming flight path', t => {
  const {battle,fx,solid} = fixture(t)
  const target = new Vector3(56,.4,36)
  const source = new Vector3(56,9,21)
  fx.begin(.9,STEP)
  fx.breath(new Vector3(34,9,36),target,'drake',.9,STEP,.15)
  fx.finish()
  fx.begin(1,STEP)
  fx.breath(source,target,'drake',1,STEP,.05)
  fx.finish()
  assert.equal(instances(solid,Shape.Backwash).length,0)
  battle.fx.push({k:'impact',x:28,y:18,side:1,a:2,b:0,n:1,id:'drake'})
  fx.begin(1.05,.05)
  fx.breath(source,target,'drake',.46,.05,-.1)
  fx.finish()
  const tail=instances(solid,Shape.Jet).at(-1)!
  assert.ok(tail[2] > source.z && tail[2] < target.z)
  assert.ok(Math.abs(tail[2]+tail[6]-target.z)<.001)
  assert.ok(Math.abs(tail[1]+tail[5]-target.y)<.001)
  const fan=instances(solid,Shape.Backwash)
  assert.equal(fan.length,3)
  assert.ok(fan.every(row=>row[6]>0))
  assert.ok(Math.abs(fan[1][4])<.001)
})

test('fire sweeps follow uphill and downhill surfaces and cap concurrent impacts', t => {
  const {battle,fx,solid,sparks} = fixture(t)
  fx['ctx'].ground = (x:number) => (x-28)*.4
  for (let i=0;i<3000;i++) {
    battle.fx.push({k:'impact',x:28,y:18,side:1,a:2,b:0,n:1,id:'drake'})
  }
  fx.begin(1, STEP); fx.finish()
  const lip = instances(solid, Shape.FireFront)
  assert.equal(lip.length, 3*9)
  assert.ok(lip.some(row => row[5] > 0) && lip.some(row => row[5] < 0))
  assert.ok(lip.every(row => Math.abs(row[5]-row[4]*.2) < .001))
  assert.equal(instances(solid, Shape.Scoria).length, lip.length)
  const crust=instances(solid,Shape.Cinders)
  assert.equal(crust.length,6)
  assert.ok(crust.every(row=>Math.sign(row[5])===row[14]))
  assert.ok(solid['count'] < 260 && sparks['count'] < 260)
})

test('lightning branches land in sequence and leave the troops visible', t => {
  const { battle, fx, solid, sparks } = fixture(t)
  battle.fx.push({ k: 'impact', x: 28, y: 18, side: 1, a: 2, b: 0, n: 1, id: 'wyvern' })
  fx.begin(1, STEP); fx.finish()
  const bolts = instances(sparks, Shape.Beam)
  assert.ok(new Set(bolts.map(row => row[3])).size >= 3)
  assert.ok(bolts.every(row => row[3] >= 1 && row[3] < 1.3))
  assert.equal(instances(solid, Shape.Cinders).length, 1)
  assert.equal(instances(solid, Shape.Flame).length, 0)
  assert.equal(instances(solid, Shape.FireFront).length, 0)
})

test('the second warden strike switches from a sword arc to a shield ring at contact', t => {
  const { battle, fx, sparks } = fixture(t)
  const i = battle.spawn('warden', 1, 27, 14)
  battle.fighting[i] = 1
  fx.begin(.3, .02); fx.finish()
  assert.equal(instances(sparks, Shape.Cut).length, 0)
  fx.begin(.35, .05); fx.finish()
  assert.equal(instances(sparks, Shape.Cut).length, 1)
  assert.equal(instances(sparks, Shape.Bash).length, 0)
  fx.begin(1.02, .05); fx.finish()
  assert.equal(instances(sparks, Shape.Cut).length, 1)
  assert.equal(instances(sparks, Shape.Bash).length, 1)
  const contacts = instances(sparks, Shape.Clash)
  assert.equal(contacts.length, 2)
  assert.ok(contacts.every(row => row[4]<0) && contacts[0][5] > contacts[1][5])
  assert.ok(instances(sparks, Shape.Spark).length > 0)
  assert.ok(instances(sparks, Shape.Spark).some(row => row[3] > 1.02 && row[4] > 0))
})

test('turning the camera does not flip the sword plane, while the next strike changes its tilt', t=>{
  const run=(eyeZ:number)=>{
    const {battle,fx,sparks}=fixture(t)
    const i=battle.spawn('talon',0,27,14)
    battle.fighting[i]=1
    fx['ctx'].camera.position.z=eyeZ
    fx.begin(.35,.05);fx.finish()
    fx.begin(1.02,.05);fx.finish()
    return instances(sparks,Shape.Cut)
  }
  const front=run(34), back=run(22)
  assert.deepEqual(front,back)
  assert.equal(front.length,2)
  assert.ok(Math.abs(front[0][5])>Math.abs(front[1][5]))
})

test('a ram drives forward while gate masonry breaks outward and lands on a delayed second arc', t => {
  const { battle, fx, solid, sparks } = fixture(t)
  const gate = battle.structs.find(s => s.kind === 'gate')!
  fx['ctx'].camera.position.set(gate.x*2 - 10, 8, gate.y*2+6)
  const i = battle.spawn('ram', 0, gate.x - 2.5, gate.y)
  battle.fighting[i] = 1
  gate.hp -= 15
  gate.hurtAt = .35
  fx.begin(.35, .05); fx.finish()
  const blows = instances(sparks, Shape.Shock)
  assert.ok(blows.some(row => row[4] > .99 && row[1] < 1.1))
  const chips = instances(solid, Shape.Spall)
  const bounce = chips.find(row => row[3] > .7)!
  assert.ok(bounce)
  assert.ok(chips.some(row => Math.abs(row[3]+row[7]-bounce[3]) < .001 &&
    Math.abs(row[0]+row[4]-bounce[0]) < .001 && Math.abs(row[2]+row[6]-bounce[2]) < .001))
  fx.begin(.39, .04); fx.finish()
  assert.equal(instances(solid, Shape.Spall).length, chips.length)
})

test('GPU updates cover newly emitted instances, including wraparound, saturation and pool reuse', t => {
  const {scene} = fixture(t)
  const pool = new FxPool(scene, 5, false), mesh = pool['mesh']
  const uploads: number[][] = []
  mesh.thinInstancePartialBufferUpdate = (_kind, length, offset) => uploads.push([offset, Number(length)])
  mesh.thinInstanceBufferUpdated = () => uploads.push([0, 5])
  const emit = (time:number, count:number) => {
    for(let i=0;i<count;i++) pool.put(time, Shape.Spall, 0,1,0,0,-1,0,.5,0xaaaaaa,.1,.9)
    pool.render(time)
  }
  emit(1, 4)
  emit(1.1, 0)
  emit(1.2, 3)
  emit(1.3, 7)
  emit(2, 0)
  assert.equal(mesh.isVisible, false)
  emit(2.1, 1)
  assert.equal(mesh.thinInstanceCount, 1)
  assert.deepEqual(uploads, [[0,4],[4,1],[0,2],[0,5],[0,1]])
})

test('moving riders kick up short-lived dust and repeated slams share a patch of ground', t => {
  const { battle, fx, solid, sparks } = fixture(t)
  const i = battle.spawn('wolf', 0, 27, 14)
  battle.rushing[i] = 1
  battle.px[i] = battle.x[i] - STEP * 6
  for (let step = 1; step <= 8; step++) {
    fx.begin(step * STEP, STEP); fx.finish()
  }
  assert.ok(instances(solid, Shape.Shard).length > 0)
  assert.ok(instances(solid, Shape.Skid).some(row => Math.abs(row[4] + Math.cos(battle.heading[i])) < .0001))
  for (let n = 0; n < 3000; n++) {
    battle.fx.push({ k: 'slam', x: 29, y: 14, side: 0, a: 1.5, b: 1, n: 2, id: '' })
  }
  fx.begin(.7, STEP); fx.finish()
  assert.equal(instances(solid, Shape.Gust).length, 1)
  assert.equal(instances(sparks, Shape.Wave).length, 1)
  assert.ok(solid['count'] < 100 && sparks['count'] < 100)
})

test('reduced motion retains hit location while suppressing the billowing dust and glare', t => {
  const { battle, fx, solid, sparks } = fixture(t)
  Object.defineProperty(fx, 'reduced', { value: { matches: true } })
  battle.fx.push({ k: 'slam', x: 29, y: 14, side: 1, a: 1.8, b: 1, n: 2, id: '0' })
  fx.begin(.4, STEP); fx.finish()
  assert.equal(instances(solid, Shape.Gust).length, 0)
  assert.equal(instances(sparks, Shape.Focus).length, 0)
  assert.equal(instances(sparks, Shape.Wave).length, 1)
  assert.equal(instances(solid, Shape.Skid).length, 0)
  assert.equal(instances(sparks, Shape.BowWave).length, 0)
  assert.equal(instances(solid, Shape.EarthFront).length, 0)
  battle.fx.length = 0
  battle.fx.push({ k: 'impact', x: 28, y: 18, side: 1, a: 2, b: 0, n: 1, id: 'drake' })
  fx.begin(.5, STEP); fx.finish()
  assert.equal(instances(solid, Shape.Cinders).length, 0)
  assert.equal(instances(solid, Shape.FireFront).length, 0)
  assert.equal(instances(sparks, Shape.Ember).length, 0)
  assert.equal(instances(solid, Shape.Backwash).length, 0)
})

test('bridge impacts eject material from the actual deck without duplicating the launch trail', t => {
  const {battle,fx,solid,sparks}=fixture(t)
  for (const {at:[x,y]} of battle.field.bridges)
    battle.fx.push({k:'slam',x,y,side:0,a:1.5,b:1,n:2,id:'0'})
  const i=battle.spawn('warden',1,30,14)
  battle.px[i]=battle.x[i]-.45
  battle.flung[i]=1+FLING
  fx.begin(1.01,STEP);fx.finish()
  assert.ok(instances(solid,Shape.Spall).length > 0)
  assert.ok(instances(solid,Shape.Splinter).length > 0)
  assert.equal(instances(sparks,Shape.Slipstream).length,2)
  battle.fx.length=0
  fx.begin(1.04,.03);fx.finish()
  assert.equal(instances(sparks,Shape.Slipstream).length,2)
  assert.ok(instances(sparks,Shape.Slipstream).every(row=>row[4]>0 && row[5]>0))
})

test('wingtip condensation follows each continuous dive independently', t => {
  const { fx, sparks } = fixture(t)
  const left = new Vector3(10, 31, 27), right = new Vector3(23, 31, 27)
  for (const [time, y] of [[1, 31], [1.04, 29], [1.06, 29.03], [2, 12], [2.04, 25]]) {
    fx.begin(time, .04)
    left.y = right.y = y
    fx.wing(left, 'drake', .88, .04)
    fx.wing(right, 'drake', .88, .04)
    if (time === 1.04) {
      const tracks = instances(sparks, Shape.Beam)
      assert.equal(tracks.length, 2)
      assert.deepEqual(tracks.map(a => a[0]), [10, 23])
      assert.ok(tracks.every(a => a[5] === -2))
    }
    if (time === 1.06) assert.equal(instances(sparks, Shape.Beam).length, 2)
    fx.finish()
  }
  assert.equal(instances(sparks, Shape.Beam).length, 0)
})

test('a galloping rider pushes the impact forward and thrown troops kick up dust once on landing', t => {
  const { battle, fx, solid, sparks } = fixture(t)
  const i = battle.spawn('warden', 1, 30, 14)
  battle.flung[i] = .9
  const angle = Math.PI * .61
  battle.fx.push({ k: 'slam', x: 29, y: 14, side: 0, a: 1.5, b: 1, n: 2, id: String(angle) })
  fx.begin(.7, STEP); fx.finish()
  battle.fx.length = 0
  const wave = instances(sparks, Shape.BowWave)
  assert.equal(wave.length, 1)
  assert.ok(Math.abs(wave[0][4] - Math.cos(angle)) < .00001)
  assert.ok(Math.abs(wave[0][6] - Math.sin(angle)) < .00001)
  const wash = instances(solid, Shape.BowWave)[0]
  const roll = instances(solid, Shape.EarthFront)
  assert.equal(roll.length, 3)
  assert.ok(roll.every(row => row[4]*Math.cos(angle)+row[6]*Math.sin(angle)>0))
  assert.ok(roll[0][14] > roll[1][14] && roll[2][14] > roll[1][14])
  const skid = instances(solid, Shape.Skid)[0]
  assert.deepEqual(wash.slice(4, 7), wave[0].slice(4, 7))
  assert.deepEqual(skid.slice(4, 7), wave[0].slice(4, 7))
  assert.ok(wash[3] > wave[0][3] && wash[11] > wave[0][11])
  assert.equal(instances(sparks, Shape.Wave).length, 0)
  assert.equal(instances(solid, Shape.Gust).length, 0)
  battle.px[i] = battle.x[i]-.3
  fx.begin(.91, STEP); fx.finish()
  fx.begin(.94, .03); fx.finish()
  assert.equal(instances(solid, Shape.Gust).length, 1)
  const landing = instances(solid, Shape.Skid).find(row => row[3] > .9)
  assert.equal(landing?.[4], 1)
})
