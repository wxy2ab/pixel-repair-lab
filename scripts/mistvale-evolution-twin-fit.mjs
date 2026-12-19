// Shadow-only protocol. No run(), worker, panel or archive update upstream.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {samples,dir as source} from './mistvale-evolution-entry-data.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'

export const revision=version([import.meta.url,'mistvale-evolution-entry-data.mjs','mistvale-evolution-rendezvous-learn.mjs'])
export const dir=join(root,'training/mistvale/evolution/twin',revision)
export const incoming=join(source,'search-4','summary.json')
export function live(x,gate){
  if(!x||!gate)return 0
  let choice=0,best=gate.margin
  for(let k=0;k<2;k++){
    const {trees}=gate.models[k]
    let total=0,harm=0
    for(let t of trees){
      while(t.length===4)t=x[t[0]]<=t[1]?t[2]:t[3]
      total+=t[0]
      harm+=t[2]
    }
    const v=2*(total/trees.length)-1-gate.caution*(harm/trees.length)
    if(v>best){best=v;choice=k+1}
  }
  return choice
}
export function search(x,ranker){
  if(!x)return 0
  if(!ranker)return 1
  const [a,b]=ranker.models.map(({trees})=>{
    let sum=0
    for(let t of trees){
      while(t.length===4)t=x[t[0]]<=t[1]?t[2]:t[3]
      sum+=t[0]
    }
    return sum/trees.length
  })
  return b>a?2:1
}
export function label(r,arm,kind){
  const y=kind==='live'?[0,0,0]:[0]
  for(const g of r.games){
    const diff=Number(g[arm].win)-Number(g[0].win)
    if(kind==='search')y[0]+=Number(diff>0)/r.games.length
    else{
      const delta=.97*diff-.03*(Number(g[arm].timeout)-Number(g[0].timeout))
      y[0]+=(.5+.5*delta)/r.games.length
      y[1]+=Number(diff>0)/r.games.length
      y[2]+=Number(diff<0)/r.games.length
    }
  }
  return {key:r.key,x:r.input,y}
}
function fitArm(rows,i,kind,stale){
  const k=stale%3,leaf=[16,28,9][k]
  const models=[1,2].map(arm=>fit(rows.filter(t=>t.input).map(t=>label(t,arm,kind)),
    {leaf,depth:7,trees:40,draws:32,seed:577*i+arm+1000*Number(kind==='live')}))
  return kind==='live'?{models,caution:[.1,.5,0][k],margin:[0,.025,0][k]}:{models}
}
export function assess(rows,old,candidate){
  function score(model){
    let wins=0,timeouts=0,extra=0
    const picks=rows.map(({input,games:[g]})=>{
      const a=live(input,model.live),b=search(input,model.search)
      wins+=+g[a].win
      timeouts+=+g[a].timeout
      extra+=+(!g[0].win&&g[b].win)
      return [a,b]
    })
    return {wins,timeouts,extra,picks}
  }
  const left=score(old),right=score(candidate)
  const accept={live:right.wins>left.wins&&right.timeouts<=left.timeouts,search:right.extra>left.extra}
  const selected={live:accept.live?candidate.live:old.live,search:accept.search?candidate.search:old.search}
  return {left,right,accept,selected}
}

export function freeze(verify=false){
  const sealed=existsSync(join(dir,'seal.json')),locked=verify||sealed
  const rows=[],sources=[],maps=new Set()
  let old={live:null,search:null}
  const stale={live:0,search:0},history=[]
  for(let i=0;i<=4;i++){
    const candidate=i?{live:fitArm(rows,i,'live',stale.live),search:fitArm(rows,i,'search',stale.search)}:null
    if(i===4){
      const plan={revision,stage:i,sources,maps:[...maps],history:digest(history),stale,
        incumbent:digest(old),candidate:digest(candidate),scope:'Shadow. Rehearsal on 1-3. Original stream of 4 alone determines separate promotions.'}
      write(dir,'history',history,locked)
      write(dir,'plan',plan,locked)
      write(dir,'candidate',candidate,locked)
      write(dir,'incumbent',old,locked)
      const file=join(dir,'seal.json')
      const stamp=locked?read(file).stamp:{at:new Date().toISOString(),incomingExists:existsSync(incoming)}
      const seal={plan:digest(plan),stamp}
      write(dir,'seal',seal,locked)
      return {dir,plan,seal,old,candidate,history}
    }
    const panel=samples(i)
    sources.push(panel.summary)
    const keys=new Set(panel.rows.map(t=>t.key))
    assert.equal(keys.size,36)
    for(const k of keys){assert.ok(!maps.has(k));maps.add(k)}
    if(i){
      const {selected,...report}=assess(panel.rows,old,candidate)
      history.push({i,stale:{...stale},candidate,...report,selected:digest(selected)})
      old=selected
      for(const k of ['live','search'])stale[k]=report.accept[k]?0:stale[k]+1
    }
    rows.push(...panel.rows)
  }
}
if(import.meta.main){
  const {dir,seal,history}=freeze(process.argv.includes('--verify'))
  console.log(JSON.stringify({dir,seal,history:history.map(r=>r.accept)}))
}
