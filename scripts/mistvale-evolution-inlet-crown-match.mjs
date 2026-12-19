// Precommitted DEV subset from Shoal. No outcomes or traces enter model
// selection. The supplementary test uses the same independent terrains.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,save,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {decide,predict} from './mistvale-evolution-inlet-shoal-value.mjs'
import {common} from './mistvale-evolution-inlet-shoal-study.mjs'
import {setup as parent,root as net} from './mistvale-evolution-inlet-shoal-net-match.mjs'
import {root as forecast} from './mistvale-evolution-inlet-crown-forecast.mjs'
import {frozen} from './mistvale-evolution-inlet-crown-guard.mjs'
import {observe,combined} from './mistvale-evolution-inlet-crown-combined.mjs'

const revision=version([...sources('mistvale-evolution-inlet-crown-match.mjs')])
export const root=join(home,'crown-match',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function setup(){
  const prev=parent(),p=prev.previous
  eq(prev.key,digest(get(net,'plan')))
  const ids=p.config.maps.flatMap((m,j)=>m.config.victory==='leaders'?[j]:[])
  const maps=ids.map(j=>p.config.maps[j])
  validate(maps,'dev')
  eq([maps.length,maps.flatMap(t=>t.seats).length],[180,540])
  for(const n of [2,3,4])eq(maps.filter(t=>t.players===n).length,60)
  const spec={revision,split:'dev',source:prev.key,fit:digest(get(forecast,'plan')),ids,
    names:['base','rush','context','map','team','adapt'],
    primary:'Adapt vs map on all 180 leader maps of the previously frozen panel. V13.12 opponents and no seat exclusion.',
    other:'Team vs map, context vs base, rush vs base. Veto uses frozen per-player context weights trained on SEARCH 184-204 only.'}
  return {prev,p,spec}
}
// Scan the proposal at the same offset it was made, never the next action.
export function trigger(M,mask,m,seat,ref,model){
  const g=open(m.config),data=ref.one.data
  try{
    eq([data.combat,data.terrain,data.repairs,ref.receipt.hash],[g.s.rng>>>0,m.terrain,[],data.hash])
    let round=0
    for(const [offset,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      if(k===seat&&round!==r){
        round=r
        const v=g.view()
        v.config.seed=0
        const q=mask.wrap(s=>({next:()=>observe(M,s,a,model)}))(v).next(v)
        if(q)return {...q,offset,round}
      }
      assert.ok(g.act(a))
    }
    eq(g.result(),data.result)
    return null
  }finally{g.dispose()}
}
function execute(M,mask,setup,model,key,j,verify){
  const {prev,p}=setup,m=p.config.maps[j],g=domain(m.config),weights=model[m.players]
  const baseline=verified(p.dir,p.key,m,null,'base'),views=first(M,mask,m,baseline.one.data)
  const choices=get(net,'choice-'+j)
  eq([choices.j,choices.key],[j,prev.key])
  const rows=[]
  for(const seat of m.seats){
    const view=views.get(seat),c=scene(m.config,seat)
    const o=decide(predict(prev.nets.map.model,c,view?.x),common)
    const pick=choices.selection[seat]
    eq([pick.seat,pick.arms.map,pick.board],[seat,o,digest(view?.x??null)])
    const reused=Object.values(p.config.routes[j][seat]).includes(o)
    const economy=o==='base'?baseline:verified(reused?p.dir:net,reused?p.key:prev.key,m,seat,o)
    const results={},links={},decisions={},memo=new Map()
    for(const [opening,ref,names] of [['base',baseline,['base','rush','context']],[o,economy,['map','team','adapt']]]){
      let pair=memo.get(opening)
      if(!pair){
        const q=trigger(M,mask,m,seat,ref,weights)
        let alt=ref
        if(q){
          const start=actor(g,opening,{player:p.config.weights.player,model:p.config.weights.selector})
          alt=runOne(M,mask,m,seat,names[1],root,key,combined(start),verify,false)
          const spot=alt.one.observations.find(t=>t.value.stage==='crown')
          eq([spot?.offset,spot?.value.mark,spot?.value.round],[q.offset,q.mark,q.round])
          eq(alt.one.data.trace.slice(0,q.offset),ref.one.data.trace.slice(0,q.offset))
          eq(alt.one.data.trace[q.offset],[seat,q.round,q.mark.action])
          for(const e of alt.one.orders[seat])eq(alt.one.data.trace[e.offset],[seat,e.round,e.action])
        }
        pair={q,alt}
        memo.set(opening,pair)
      }
      const {q,alt}=pair
      decisions[names[0]]={opening,q}
      for(const [i,item] of [ref,alt,q?.rule.allow?alt:ref].entries()){
        const {one,link,receipt}=item
        eq([one.data.combat,one.data.terrain,one.data.repairs,receipt.hash,receipt.repairs],
          [baseline.one.data.combat,m.terrain,[],one.data.hash,0])
        results[names[i]]=terminal(one.data,seat)
        links[names[i]]=link
      }
    }
    rows.push({i:m.i,seat,players:m.players,decisions,results,links})
  }
  save(root,'done-'+j,{key,j,hash:digest(rows)},verify)
  return rows
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='follow'||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const inputs=setup(),{spec,p}=inputs
    save(root,'protocol',spec,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const pending=async(d,k)=>{
      while(!has(d,k)){
        if(stop()||mode==='run')return false
        assert.ok(!verify&&alive(d===net?net:forecast),'Check upstream controller')
        await wait(20000)
      }
      return true
    }
    const heads={}
    for(const n of [2,3,4]){
      if(!await pending(join(forecast,String(n)),'ticket-205'))return
      const {model,seen}=frozen(n)
      assert.ok(spec.ids.every(j=>!seen.has(p.config.maps[j].terrain)))
      heads[n]=model.context
    }
    const plan={protocol:digest(spec),models:digest(heads)},key=digest(plan)
    save(root,'weights',heads,verify)
    save(root,'plan',plan,verify)
    const M=native(),rows=[]
    undo=installKnownForts(M);mask=protectedView(M)
    for(const j of spec.ids){
      if(stop()||!await pending(net,'done-'+j))return
      rows.push(...execute(M,mask,inputs,heads,key,j,verify||has(root,'done-'+j)))
      console.log(JSON.stringify({completed:rows.length,limit:540}))
    }
    eq(rows.length,540)
    save(root,'rows',rows,verify)
    save(root,'summary',{key,rows:digest(rows),...report(rows,spec.names)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,'')??'run')
