import {test} from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v136-forks.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {pressure} from '../scripts/mistvale-evolution-inlet-corridor-path.mjs'

// A one-column hex lane fixes the only legal direction of approach.
// Use engine hexes, sight and guard geometry with explicit movement costs.
const unit=(id,side,x,y,props={})=>({id,side,type:id===1?'leader':'infantry',
  x,y,z:0,hp:40,mp:2,full:2,reach:1,damage:10,...props})
const lord=unit(1,0,0,0)
function board(rows,units){
  const layout={w:rows[0].length,h:rows.length,tiles:rows.map(row=>new Proxy([...row],{
    get(target,k){if(target[k]==='?')throw Error('Unexplored terrain read');return target[k]}
  }))}
  const api={distance:M.distance,neighbors:M.neighbors,sight:M.sight,villageKey:M.villageKey,
    explored:(_,p)=>rows[p.y][p.x]!=='?',mapOf:()=>layout,
    canScreen:(u,l,g)=>g.type==='infantry'&&M.distance(g,l)===1&&M.distance(u,g)+1===M.distance(u,l),
    formation:u=>u.type==='infantry'?'line':'bow',
    stats:u=>({mp:u.full,reach:u.reach,attacks:[{damage:u.damage,reach:u.reach,magic:u.magic}]}),
    terrainInfo(s,x,y,u){
      const c=layout.tiles[y][x]
      return c==='w'?{cost:1,transit:true}:{cost:c==='f'&&!u.woods?2:1}
    },
    canStand:(s,p)=>layout.tiles[p.y][p.x]!=='w',
    forecast:(s,a,b,w)=>({attacker:w}),expected:a=>a.damage}
  const v={side:0,units,fog:rows.some(r=>r.includes('?')),villages:{},
    get seed(){throw Error('seed read')},get rng(){throw Error('rng read')}}
  return pressure(api,v)
}
test('terrain cost, full movement refresh and turn boundaries',()=>{
  const u=unit(2,1,0,4,{acted:true,mp:0})
  const slow=board(['.','.','f','.','.'],[lord,u])
  const quick=board(['.','.','f','.','.'],[lord,{...u,woods:true}])
  assert.deepEqual([slow.threat1,slow.threat2,slow.threat3],[0,0,1])
  assert.deepEqual([quick.threat1,quick.threat2,quick.threat3],[0,1,1])
  const stop=board(['.','.','v','.'],[lord,{...u,y:3}])
  assert.deepEqual([stop.threat1,stop.threat2],[0,1])
})
test('a ford needs enough movement for a dry landing in the same turn',()=>{
  const u=unit(2,1,0,4)
  assert.equal(board(['.','.','w','.','.'],[lord,u]).threat2,1)
  assert.equal(board(['.','.','w','w','.'],[lord,u]).threat3,0)
  assert.equal(board(['.','w','.'],[lord,{...u,y:2}]).threat3,0)
})
test('opaque rays, unseen banks and visible occupation cannot become shortcuts',()=>{
  const bow=unit(2,1,0,3,{reach:3})
  for(const middle of ['m','?'])assert.equal(board(['.','.',middle,'.'],[lord,bow]).threat3,0)
  const water=board(['..','w?','..'],[lord,unit(2,1,0,2,{full:1})])
  assert.equal(water.attackers,0)
  const hidden=board(['.','?','.'],[lord,unit(2,1,0,1)])
  assert.deepEqual([hidden.visible,hidden.unknown,hidden.cover],[0,1,0])
  const blocked=board(['.','.','.','.'],[lord,unit(2,1,0,3),unit(3,0,0,1)])
  assert.deepEqual([blocked.threat3,blocked.guards,blocked.cover],[0,1,0])
})
test('two fighters competing for the sole legal landing do not both contribute',()=>{
  const one=unit(2,1,0,2),two=unit(3,1,1,1,{damage:17})
  const x=board(['.m','..','..'],[lord,one,two])
  assert.deepEqual([x.attackers,x.slots,x.focus,x.damage3],[2,1,17,17])
})
test('nearby front can provide a screen, an exhausted or magic-facing guard cannot',()=>{
  const a=unit(2,1,0,3,{reach:3}),g=unit(3,0,1,1)
  const run=(a,g)=>board(['..','..','..','..'],[lord,a,g])
  assert.ok(run(a,g).screen>0)
  assert.equal(run(a,{...g,acted:true}).screen,0)
  assert.equal(run({...a,magic:true},g).screen,0)
})
test('real protected FFA observer accepts projected positions and yields finite numbers',()=>{
  for(const fog of ['off','all']){
    const g=open({seed:32109,sides:2,races:[0,1],fog}),mask=protectedView(M)
    try{
      const v=g.view()
      v.config.seed=0
      if(fog==='off'){
        const lord=v.units.find(t=>!t.side&&t.type==='leader'),p=M.neighbors(lord.x,lord.y)
          .find(q=>M.canStand(v,q,lord)&&!v.units.some(u=>!M.distance(u,q)))
        assert.ok(p)
        Object.assign(v.units.find(t=>t.side),p)
      }
      const run=mask.wrap(s=>({next:()=>pressure(M,s)}))
      const saved=structuredClone(v),x=run(v).next(v)
      assert.ok(Object.values(x).every(Number.isFinite))
      assert.ok(x.damage3>=x.damage2&&x.damage2>=x.focus)
      if(fog==='off')assert.ok(x.attackers>=1&&x.focus>0)
      assert.deepEqual(v,saved)
      assert.ok(Object.values(pressure(M,{...v,units:[]})).every(n=>n===0))
    }finally{mask.close();g.dispose()}
  }
})
