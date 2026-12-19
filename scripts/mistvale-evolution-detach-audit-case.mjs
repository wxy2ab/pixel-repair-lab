// One matched-prefix reconstruction for the documented detector difference.
// Run this seat only, from a fresh brain. Stop immediately if its next
// action differs. Actions of all other seats are solely replay inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,setup,sealed,load} from './mistvale-evolution-detach-eval-control.mjs'
import {home} from './mistvale-evolution-detach-eval-maps.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {begin,landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {detector} from './mistvale-evolution-detach-audit.mjs'

function routes(M,v,{from,to,side}){
  const s=M.v4Visible(v),b=begin(M,s,side,v.round),actor=b.units.find(t=>t.id===from)
  const target=b.units.find(t=>t.id===to),{tiles}=publicField(M,s)
  const board=Object.create(b,{config:{value:Object.defineProperties({},Object.getOwnPropertyDescriptors(b.config))}})
  const before=M.moves(board,from,false)
  const options=landings(masked(M),b,from).filter(p=>!p.special&&!p.z&&M.distance(p,target)<=M.stats(actor).reach&&M.sight(s,p,target,tiles))
  return {mp:actor.mp,options:options.map(route=>{
    const raw=before.find(p=>p.x===route.x&&p.y===route.y&&p.z===route.z)
    return {route,rawCost:raw?.cost??null,unknown:raw?raw.path.filter(p=>!M.explored(s,p)):[]}
  })}
}
export function reproduce({verify=false}={}){
  const i=1830,seat=0,db=setup(),control=sealed(db),map=db.maps.find(m=>m.i===i)
  const {game,link}=load(db,map)
  assert.deepEqual(control.records.find(t=>t.i===i),{i,link})
  const source=version([import.meta.url,'mistvale-evolution-detach-audit.mjs','mistvale-evolution-detach-lanes.mjs','mistvale-evolution-relief-mask.mjs'])
  const key=digest([source,link,seat]),dir=join(home,'..','detach-audit',key)
  const M=native(),undo=installKnownForts(M),g=open(map.config)
  const test=detector(M),firstTouches=[],signals=[]
  let comparison=null,observed=0,start=true,orphan=false
  const controls=[M,masked(M)].map(P=>{
    const brain={memory:{},weights:empty()},decide=selectPolicy({gate:true},shared(db.policy))
    const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,brain,decide),notify:()=>{}}
    const logs=[]
    const run=checked(M,ctx,staged(P,ctx,db.model.intent,'both',logs))
    return {run,logs}
  })
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,game.data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),map.terrain)
    for(const [offset,[k,round,action]] of game.data.trace.entries()){
      assert.ok(g.s.phase==='playing'&&k===g.side&&round===g.s.round)
      const absent=!g.s.units.some(u=>!u.side&&u.type==='leader')
      if(absent&&!orphan){g.remnantTurns[k]++;orphan=true}
      if(k===seat&&!orphan){
        const view=()=>{const v=g.view();v.config.seed=0;return v}
        if(start){
          const v=view(),hit=test(v)
          if(hit?.kind==='boolean')signals.push({offset,round,...hit,paths:routes(M,v,hit.projected)})
        }
        const [old,projected]=controls.map(c=>{
          const v=view()
          if(start)c.driver=c.run(v)
          return c.driver.next(v)
        })
        assert.deepEqual(old,action)
        observed++
        if(!isDeepStrictEqual(old,projected)){
          comparison={offset,round,old,projected}
          break
        }
      }
      assert.ok(g.act(action))
      start=k!==g.side||action.kind==='end'
      if(start)orphan=false
    }
    for(const c of controls)firstTouches.push(c.logs.find(t=>t.contact)?.round??null)
    assert.equal(signals.length,1)
    assert.equal(signals[0].offset,202)
    const proof={source,link,i,seat,observed,signals,firstTouches,comparison}
    write(dir,'case',proof,verify)
    return {dir,firstTouches,comparison,observed}
  }finally{g.dispose();undo()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(reproduce(values)))
}
