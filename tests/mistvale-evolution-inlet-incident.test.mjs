import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {native,check} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {observer} from '../scripts/mistvale-evolution-cairn-public.mjs'
import {checked} from '../scripts/mistvale-evolution-beacon-orders.mjs'
import {controller} from '../scripts/mistvale-evolution-inlet-roster.mjs'
import {game} from '../scripts/mistvale-evolution-estuary-series.mjs'
import {open,play} from '../scripts/mistvale-v138-ffa.mjs'
import {publicField} from '../scripts/mistvale-evolution-detach-lanes.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const series='78611ab25ebbd76315ed9bcd601fb146d34ec643e8fb0d30f6c25dd3121dcc19'
const key='a91959db4ede4496f48df42a58d5a82eb2c5e106f509213f73bde7566488f1be'
const folder='../training/mistvale/evolution/inlet/loop/'+series+'/184/'+key
const plan=JSON.parse(readFileSync(new URL(folder+'/plan.json',import.meta.url),'utf8'))
assert.equal(digest(plan),key)
const task=plan.tasks[2],map=plan.maps.find(t=>t.i===task.i)
assert.deepEqual([plan.config.split,task.group,map.i,map.index,map.config.fog],['search','eliminate/limited/3',6625,184,'all'])
const seat=2,driver=()=>controller(task.group,'caravan',plan.config)
// The archive hashes [physical seat, round, action] for every command.
const prefix='14ce88b45757412256f516d3ff1a9ccd65d2b5125560e23b01cba2c209f70c72'
const expected='acaa9093f74b44b9b53fb13f450a627576533f8595e04286cb10852823bc6269'

// The historical game never saved a complete trajectory. Recompute the
// decisions up to the rejected command and keep the arena open for both
// observation probes. No replayed command is fed to any controller.
function reproduce(M,g,mask){
  const view=g.view,trace=[]
  g.s.rng=g.s.rng>>>0
  assert.equal(digest(M.mapOf(view()).tiles),map.terrain)
  g.view=()=>{const v=view();v.config.seed=0;return v}
  let last,requested
  const players=map.seats.map(k=>{
    const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
    if(k!==seat)return mask.wrap(base)
    const ctx={fallback:base,notify:()=>{}}
    return mask.wrap(checked(M,ctx,driver()(M,ctx,base,()=>{}),()=>assert.fail('Unexpected order repair')))
  })
  const stop=new Error('At the original attack')
  assert.throws(()=>play(g,players,undefined,(v,k,a)=>{
    if(trace.length===1200){
      assert.deepEqual([v.round,k],[24,seat])
      last=v
      requested=a
      throw stop
    }
    trace.push([k,v.round,a])
  }),e=>e===stop)
  assert.equal(traceHash(trace),prefix)
  assert.deepEqual(trace.at(-1),[seat,24,{kind:'move',id:71,x:17,y:10,z:0}])
  assert.deepEqual(requested,{kind:'attack',id:71,target:98,attack:0})
  assert.equal(g.remnantTurns[seat],0)
  assert.ok(last.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))
  return {last,requested}
}

function probe(M,mask,v){
  return mask.wrap(()=>({next(s){
    const find=id=>s.units.find(t=>t.id===id)
    const u=find(71),enemy=find(98)
    assert.ok(u&&!u.side&&!u.acted&&enemy?.side)
    assert.deepEqual([u.x,u.y,enemy.x,enemy.y],[17,10,14,13])
    const reach=M.stats(u).attacks[0].reach
    assert.deepEqual([reach,M.distance(u,enemy),M.explored(s,enemy)],[4,4,true])
    // The two rays share (16,11) and (15,12), differing at the edge
    // between (16,12) and (15,11). Only one middle cell is open.
    const field=publicField(M,s)
    const point=x=>({x,y:12,z:0})
    assert.ok(field.safe(point(16)))
    assert.equal(field.tiles[12][16],'m')
    assert.equal(M.explored(s,point(15)),false)
    assert.equal(M.mapOf(s).tiles[12][15],'.')
    assert.equal(M.sight(s,u,enemy,field.tiles),false)
    // Keep the shared unknown closed when opening the known mountain.
    // Opening only the shared cell instead lets the alternate ray pass.
    for(const x of [15,16]){
      const rows=field.tiles.slice()
      rows[12]=rows[12].slice(0,x)+'.'+rows[12].slice(x+1)
      assert.equal(M.sight(s,u,enemy,rows),x===15)
      if(x===15){
        rows[11]=rows[11].slice(0,15)+'m'+rows[11].slice(16)
        assert.equal(M.sight(s,u,enemy,rows),false)
        rows[12]=rows[12].slice(0,16)+'.'+rows[12].slice(17)
        assert.equal(M.sight(s,u,enemy,rows),true)
      }
    }
    return [M.inReach(s,u,enemy,reach),M.preview(s,71,98,0)!==null,M.targets(s,71).includes(98)]
  }}))(v).next(v)
}

test('6625/2 caravan, command 1201 is rejected at the same 1200-command prefix',()=>{
  const M=native(),restore=installKnownForts(M),g=open(map.config)
  const before=[M.inReach,M.preview,M.targets]
  const events=[]
  try{
    let snapshot
    const old=observer(M)
    try{
      snapshot=reproduce(M,g,old)
      assert.deepEqual(probe(M,old,snapshot.last),[true,true,true])
    }finally{old.close()}
    const fixed=protectedView(M,event=>events.push(event))
    try{
      assert.deepEqual(probe(M,fixed,snapshot.last),[false,false,false])
      assert.deepEqual(events.filter(t=>t.unit===71&&t.target===98).map(t=>t.source),['inReach','preview','targets'])
      assert.ok(events.every(t=>t.round===24&&t.seat===seat))
    }finally{fixed.close()}
    assert.deepEqual([M.inReach,M.preview,M.targets],before)
    assert.equal(M.preview(g.s,71,98,0),null)
    assert.throws(()=>g.act(snapshot.requested),/Illegal FFA command at 24\/2/)
  }finally{g.dispose();restore()}
})

test('6625/2 caravan, protected controllers play from turn one and pass full native replay',()=>{
  const M=native(),restore=installKnownForts(M)
  try{
    const mask=protectedView(M)
    let one
    try{one=game(M,mask,map,seat,driver())}finally{mask.close()}
    assert.deepEqual(one.data.repairs,[])
    assert.equal(one.data.trace.length,1767)
    assert.equal(traceHash(one.data.trace),expected)
    const receipt=check(M,map,one,seat)
    assert.deepEqual([receipt.n,receipt.hash],[1767,expected])
  }finally{restore()}
})
