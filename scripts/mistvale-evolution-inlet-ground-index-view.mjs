// Raw game data only drives replay. Extract numeric values through the
// same masked, seedless observation boundary as the archived player.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'

export function features(M,v){
  const b=situation(M,v)
  const context={round:v.round,fog:+!!v.fog,open:+!M.townLimits(v).actions,
    cash:v.gold[0],kits:(v.bag?.potion??0)+(v.bag?.elixir??0),absent:+!b}
  if(!b)return context
  const {s,lord,friends,foes,direct}=b,d=M.distance
  const close=friends.filter(t=>d(t,lord)<=4),guard=t=>['line','armor'].includes(M.formation(t))
  const guards=friends.filter(guard),meds=friends.filter(t=>M.stats(t).heal>0)
  const shots=friends.filter(t=>M.stats(t).reach>=2)
  const danger=t=>foes.some(({u,r})=>d(u,t)<=r.reach+r.mp)
  const ready=t=>t.hp*2>M.stats(t).hp
  const near=(line,t)=>line.some(a=>a!==t&&ready(a)&&d(t,a)<=2)
  const engaged=friends.filter(danger),leader=foes.filter(t=>t.u.type==='leader')
  const x={...context,income:M.income(s,0),health:lord.hp,maxHealth:M.stats(lord).hp,
    direct:+direct,threats:foes.filter(({u,r})=>d(u,lord)<=r.reach+r.mp).length,
    foes:foes.length,leaders:leader.length,nearest:Math.min(99,...foes.map(t=>d(t.u,lord))),
    chiefDistance:Math.min(99,...leader.map(t=>d(t.u,lord))),
    friends:friends.length,guards:guards.length,meds:meds.length,shots:shots.length,
    nearby:close.length,nearbyGuards:close.filter(guard).length,
    nearbyMeds:close.filter(t=>M.stats(t).heal>0).length,
    engaged:engaged.length,urgent:engaged.filter(t=>!ready(t)).length,
    exposed:shots.filter(t=>danger(t)&&!near(guards,t)).length,
    unsupported:guards.filter(t=>danger(t)&&!near(meds,t)).length,
    ready:friendlyReady(friends),evasion:M.evasion(s,lord)}
  assert.ok(Object.values(x).every(Number.isFinite))
  return x
}
function friendlyReady(friends){return friends.filter(t=>!t.acted&&t.mp>0).length}

// Reuse the common prefix up to (and excluding) the action at offset.
// Never roll a policy forward or invent a command after the prefix.
function frames(M,mask,map,one,offsets){
  const {combat,trace}=one.data,stop=Math.max(...offsets.keys()),g=open(map.config)
  try{
    g.s.rng=g.s.rng>>>0
    assert.deepEqual([g.s.rng,digest(M.mapOf(g.view()).tiles)],[combat,map.terrain])
    for(let j=0;j<=stop;j++){
      const [k,r,a]=trace[j]
      assert.ok(g.side===k&&g.s.round===r&&g.s.phase==='playing')
      if(offsets.has(j)){
        assert.equal(k,map.seat)
        const v=g.view()
        v.config.seed=0
        const x=mask.wrap(()=>({next:live=>features(M,live)}))(v).next(v)
        const frame=offsets.get(j)
        if(frame.x)assert.deepEqual(frame.x,x)
        frame.x=x
      }
      if(j<stop)g.act(a)
    }
  }finally{g.dispose()}
}

export function signals(sessions,describe){
  const M=native(),undo=installKnownForts(M),result=new Map()
  let mask
  try{
    mask=protectedView(M)
    for(const s of sessions){
      const {map,trials}=s,byLink=new Map(trials.map(t=>[t.link,t])),targets=new Map()
      for(const t of trials){
        const control=byLink.get(t.control)??t
        const ref=control.one.data.trace,trace=t.one.data.trace
        const offsets=targets.get(control)??new Map()
        targets.set(control,offsets)
        function point(offset){
          if(offset<0)return null
          assert.equal(trace[offset][0],map.seat)
          const prefix=digest(trace.slice(0,offset))
          assert.equal(prefix,digest(ref.slice(0,offset)))
          const id=digest([map.terrain,map.seat,offset,prefix])
          if(!result.has(id))result.set(id,{id,prefix,offset,round:trace[offset][1]})
          offsets.set(offset,result.get(id))
          return id
        }
        const {start}=describe(t)
        const entry=trace.findIndex(([k,r])=>k===map.seat&&r>=start)
        if(t.diff)assert.ok(entry>=0&&entry<=t.diff.offset)
        t.frames={
          opening:point(trace.findIndex(([k])=>k===map.seat)),
          entry:point(entry),fork:t.diff?point(t.diff.offset):null
        }
      }
      for(const [t,offsets] of targets)if(offsets.size)frames(M,mask,map,t.one,offsets)
    }
  }finally{mask?.close();undo()}
  return [...result.values()]
}
