import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {M} from '../scripts/mistvale-v4-runtime.mjs'

const key=M.villageKey
const sizes=[[17,13],[21,16],[25,19],[33,25],[41,31]]
const restored=s=>JSON.parse(JSON.stringify(s))

test('expedition and chapter options accept both extended sizes and reject out-of-range sizes',()=>{
  assert.deepEqual(M.scenarioOptions.size,[0,1,2,3,4])
  for(const size of [-1,2.5,5,'4']){
    assert.throws(()=>M.scenario({size}))
    assert.throws(()=>M.scenario({length:1,stages:[{size}]}))
  }
  const cfg=M.scenario({seed:9123,mode:'war',size:3,length:3,stages:[null,{size:4},{size:1}]})
  for(const [i,size] of [3,4,1].entries()){
    const s=M.createExpedition(cfg,i),m=M.mapOf(s)
    assert.deepEqual([m.w,m.h],sizes[size])
    assert.ok(M.valid(restored(s)))
  }
})

test('pre-expansion terrain, troops, loot, economy and clocks regenerate exactly',()=>{
  // Recorded before adding the extra sizes, with all three realms active.
  const hashes=[
    'eea7d8dac9166b87af77c5684565d9e1962998b7490fcb24650db44f24e42d12',
    'a208db4e8333b9cf8e07d06603c59a6c17c08c7dd9bbf1e2e87d72199d4a74f4',
    '3bdb6c26e054dbbadb627cec2077aefdb96e2dd176b4faa25c71d026d604172f'
  ]
  for(const [size,expected] of hashes.entries()){
    const s=M.createExpedition({size,seed:91230+size,mode:'mixed',sides:3,richness:2,puzzles:3,frontier:'all'})
    const {layers,spawns,portals,loot,treasure,waves,economy,gold,limit}=M.mapOf(s)
    const fields={layers,spawns,portals,loot,treasure,waves,economy,gold,limit}
    assert.equal(createHash('sha256').update(JSON.stringify(fields)).digest('hex'),expected)
    assert.ok(M.valid(restored(s)))
  }
})

// Check dry travel independently of unit mobility, ignoring temporary blockers.
function walk(m){
  const links=new Map(m.portals.flatMap(({a,b})=>[[key(a),b],[key(b),a]]))
  const queue=[m.spawns.find(u=>!u.side&&u.type==='leader')],seen=new Set()
  for(const p of queue){
    const t=m.layers[p.z].tiles[p.y]?.[p.x]
    if(!t||'mw'.includes(t)||seen.has(key(p)))continue
    seen.add(key(p))
    queue.push(...M.neighbors(p.x,p.y,p.z))
    if(links.has(key(p)))queue.push(links.get(key(p)))
  }
  return seen
}

test('wide expeditions have two crossings, reachable objectives and distinct resource sites',()=>{
  for(let i=0;i<24;i++){
    const size=3+i%2,seed=912300+i,sides=2+i%3,mode=['war','city','mixed','puzzle'][Math.floor(i/2)%4]
    const s=M.createExpedition({size,seed,sides,mode,frontier:'all',difficulty:i%3,
      puzzles:1+i%3,guarding:'varied',fog:i%3===0?'off':'partial'})
    assert.ok(M.valid(restored(s)),String(seed))
    const m=M.mapOf(s),reached=walk(m)
    assert.deepEqual([m.w,m.h],sizes[size])
    assert.equal(reached.size,m.layers.flatMap(l=>l.tiles).join('').replace(/[mw]/g,'').length)
    const north=(m.h-1)>>2
    assert.ok(m.tiles[north].includes('b')&&m.tiles[m.h-1-north].includes('b'))
    const spots=[...m.spawns,...m.veterans,...m.loot,m.treasure,...m.portals.flatMap(g=>[g.a,g.b]),
      ...(m.puzzles??[]),...(m.waves??[]).flatMap(w=>w.spawns),...m.docks,...m.sanctums,
      ...(m.economy?.plots??[]),...(m.economy?.sources??[]),...(s.eco?.caches??[])]
    assert.equal(new Set(spots.map(key)).size,spots.length,String(seed))
    assert.ok(spots.every(p=>reached.has(key(p))),String(seed))
    if(mode==='puzzle'){
      assert.ok(!s.eco&&!m.waves&&!m.spawns.some(u=>u.side))
      continue
    }
    const e=m.economy,extra=e.sources.slice(-(size-1)*2)
    assert.equal(e.sources.length,2*sides+3*(m.rules.city?sides:1)+extra.length)
    const mines=new Set(extra.map(key))
    for(const y of [north,m.h-1-north]){
      assert.ok(extra.filter(p=>!p.z&&Math.abs(p.y-y)<=5).length>=2)
    }
    assert.ok(![...e.clearings,...e.originalClearings].some(p=>mines.has(key(p))))
    assert.ok(e.villages.length>=sides+2+2*(size-2))
    assert.ok(m.enemyLimit>=4+m.rules.difficulty+size-2)
    assert.deepEqual(m.waves.at(-1).spawns.map(p=>p.side),Array.from({length:sides-1},(_,n)=>n+1))
  }
})

test('announced flank reinforcements enter on their marked hexes after a save and reload',()=>{
  for(const size of [3,4]){
    let s=M.createExpedition({seed:912340+size,size,mode:'war',sides:4,difficulty:2,victory:'eliminate'})
    const wave=M.mapOf(s).waves.at(-1)
    assert.ok(wave.round>1&&wave.round<M.mapOf(s).limit)
    while(s.round<wave.round){
      s=restored(s)
      assert.ok(M.act(s,{kind:'end'}))
      assert.ok(M.valid(s))
    }
    for(const p of wave.spawns)assert.ok(s.units.some(u=>u.side===p.side&&u.type===p.type&&key(u)===key(p)))
  }
})

test('wide static movement fields reproduce engine routing on every tile, including water and wild guards',()=>{
  for(const size of [3,4]){
    const s=M.createExpedition({seed:912350+size,size,mode:'war',sides:3,guarding:'varied'})
    const m=M.mapOf(s),guards=M.wildUnits(s)
    assert.ok(!s.domains&&!s.shifts&&!m.portals.length&&guards.length)
    const y=m.tiles.findIndex(row=>row.includes('w'))
    assert.ok(y>=0)
    const water={x:m.tiles[y].indexOf('w'),y,z:0}
    const groups=[m.spawns.filter(u=>u.side&&u.type==='leader'),[water,guards[0]],m.economy.villages]
    for(const type of ['ironwall','rider','archer','groveblade','tidelance','gryphon']){
      const u={type,branch:0,side:0,z:0}
      for(const goals of groups){
        const routes=M.routes(s,u,goals),cost=M.distanceTo(s,u,goals)
        const cached=M.distanceTo(s,u,goals.map(p=>({...p})))
        for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
          const p={x,y,z:0},expected=routes.get(key(p))?.cost??10000
          assert.equal(cost(p),expected,[size,type,key(p)].join(' '))
          assert.equal(cached(p),expected)
        }
      }
    }
  }
})
