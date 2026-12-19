// Precommit to the five real interventions on every seat. The scorer
// joins their outcomes only after both the player and the two-try search
// have been frozen. Only complete blocks enter subsequent training.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version,environment,archived} from './mistvale-evolution-jobs.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {load as bank} from './mistvale-evolution-inlet-corridor-bank.mjs'
import {load as frozen} from './mistvale-evolution-inlet-corridor-inspect.mjs'
import {trial} from './mistvale-evolution-inlet-corridor-pilot.mjs'
import {arms,actor} from './mistvale-evolution-inlet-corridor-guard.mjs'
import {context,learn,pick,plan,evaluate} from './mistvale-evolution-inlet-corridor-policy.mjs'
import {replayEnds} from './mistvale-evolution-inlet-corridor-round.mjs'
import {observe,risk} from './mistvale-evolution-inlet-corridor-view.mjs'

// The first writer is already running. Only the exact audited reader
// revision may resume that archive. Any change to the writer or a
// dependency starts a distinct experiment.
const file='mistvale-evolution-inlet-corridor-fresh'
const reader=version([...sources(file+'.mjs')])
const compatible=get(join(home,'..','v1'),file)
const revision=reader===compatible.reader?version([...sources(archived(file))]):reader
if(reader===compatible.reader)assert.equal(revision,compatible.writer)
export const root=join(home,'corridor-fresh',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const eq=assert.deepEqual
export function schedule(model,m){
  return m.seats.map(seat=>{
    const x=context(m.config,seat,m.config.races[seat])
    return {i:m.i,seat,x,live:pick(model,x),rescue:plan(model,x,false),polish:plan(model,x,true)}
  })
}
function battle(M,mask,m,d,key,ticket,heads,verify){
  const ref=runOne(M,mask,m,null,'base',d,key,null,verify,verify)
  const data=ref.one.data
  const points=replayEnds(M,mask,m,data,(P,v)=>{
    const x=observe(P,v)
    if(!x)return
    const scores={}
    for(const k of ['watch','route']){
      const h=heads[k],killed=risk(h.killed,x),hurt=risk(h.hurt,x)
      scores[k]={killed,hurt,alert:killed>=h.threshold||hurt>=h.damage}
    }
    return scores
  },7,14)
  const rows=[]
  for(const s of ticket){
    const {i,seat,x,live}=s,base=terminal(data,seat),picks={live,search:base.win?s.polish:s.rescue}
    const dir=join(d,'seat-'+seat),row={i,seat,x,base,picks}
    for(const a of arms){
      // In the two pure response arms the frozen alarm is a necessary
      // condition for the first departure. Reuse is disallowed for joint.
      const screened=['watch','route'].includes(a)&&!points.some(p=>p.seat===seat&&p.x[a].alert)
      if(screened){
        row[a]={arm:a,link:ref.link,y:base,diff:null,orders:0,steps:[],reused:true}
      }else{
        row[a]=trial(M,mask,m,seat,a,dir,key,actor(heads,a),ref,verify)
      }
    }
    rows.push(row)
  }
  return {key,base:ref.link,points,rows}
}
function hazard(points){
  return Object.fromEntries(['watch','route'].map(k=>{
    const marked=points.filter(p=>p.x[k].alert)
    const count=xs=>({n:xs.length,hurt:xs.filter(p=>p.damage>0).length,killed:xs.filter(p=>p.killed).length})
    return [k,{all:count(points),alerts:count(marked)}]
  }))
}
export function requireClosed(dir,n){
  if(!exists(dir,'map-'+n))throw Error('Unsealed SEARCH map '+n)
}
function review(d,key,m,data,ticket){
  const check=(folder,seat,a,link)=>{
    const {one,receipt,link:actual}=verified(folder,key,m,seat,a)
    const t=one.data
    verifyTrace(t)
    eq([actual,t.combat,receipt.n,receipt.hash,receipt.repairs],[link,m.config.seed,t.trace.length,t.hash,0])
    return t
  }
  const base=check(d,null,'base',data.base)
  for(const [j,t] of data.rows.entries()){
    const {seat,x,live,rescue,polish}=ticket[j]
    eq([t.base,t.x,t.picks],[terminal(base,seat),x,{live,search:t.base.win?polish:rescue}])
    for(const a of arms){
      const r=t[a]
      const screened=['watch','route'].includes(a)&&!data.points.some(p=>p.seat===seat&&p.x[a].alert)
      eq([r.arm,!!r.reused],[a,screened])
      if(screened)eq([r.link,r.y,r.diff,r.orders,r.steps],[data.base,t.base,null,0,[]])
      else eq(terminal(check(join(d,'seat-'+seat),seat,a,r.link),seat),r.y)
    }
  }
}
export function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=96&&['--run','--verify','--again'].includes(mode))
  const verify=mode!=='--run',again=mode==='--again',release=verify?()=>{}:lock(root)
  let M,mask,undo
  try{
    if(verify)requireClosed(root,limit)
    const {blocks,key}=bank(),heads=frozen()
    const spec={revision,split:'search',source:key,opponent,engine:environment(),arms,heads:digest(heads),
      comparison:'all seats, single intervention policy vs V13.12, no outcome selection',seats:264}
    console.log(root)
    save(root,'heads',heads,verify);save(root,'plan',spec,verify)
    const history=[],reports=[],all=[]
    let chain=digest(spec),n=0
    for(const [j,maps] of blocks.entries()){
      const b=j+1,dir=join(root,'block-'+b),model=learn(history,reports)
      const jobs=maps.map(m=>schedule(model,m)),known=exists(dir,'plan')
      save(dir,'model',model,known||verify)
      const ticket={b,chain,model:digest(model),n:history.length,jobs}
      save(dir,'plan',ticket,known||verify)
      const prefix=digest(ticket),batch=[]
      if(!known)console.log(JSON.stringify({b,prefix,pause:model.pause,reset:model.reset}))
      for(const [slot,m] of maps.entries()){
        if(n>=limit)return
        const name='map-'+(++n),done=exists(root,name),d=join(dir,String(m.i))
        if(verify)requireClosed(root,n)
        if(!verify&&!done&&existsSync(join(root,'STOP')))return
        const task={prefix,slot,chain,i:m.i,terrain:m.terrain},key=digest(task)
        save(d,'plan',task,verify||done)
        if((!done||again)&&!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        const data=done&&!again?get(d,'results'):battle(M,mask,m,d,key,jobs[slot],heads,again)
        eq([data.key,data.rows.map(t=>[t.i,t.seat])],[key,m.seats.map(k=>[m.i,k])])
        if(verify)review(d,key,m,data,jobs[slot])
        save(d,'results',data,verify||done)
        const page={key,chain,b,i:m.i,results:digest(data),stats:evaluate(data.rows)}
        save(root,name,page,verify||done)
        chain=digest(page);batch.push(...data.rows);all.push(...data.points)
        if(!done||n===limit)console.log(JSON.stringify({n,i:m.i,base:page.stats.base,live:page.stats.player,hits:page.stats.search}))
      }
      history.push(...batch);reports.push(evaluate(batch))
      const end={chain,b,key:prefix,report:reports.at(-1),totals:evaluate(history),hazard:hazard(all),
        byPlayers:[2,3,4].map(n=>evaluate(history.filter(t=>t.x.n===n)))}
      save(root,'closed-'+b,end,verify)
      chain=digest(end)
      console.log(JSON.stringify({b,chain,report:end.report}))
    }
    const model=learn(history,reports)
    save(root,'model',model,verify)
    save(root,'summary',{chain,totals:evaluate(history),hazard:hazard(all),model:digest(model)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??96),process.argv[3]??'--run')
