// Sample by public policy exposure and the known control result. The
// proposal never receives a root outcome. Each complete wave adds at most
// one label in each occupied (player count, control winner) cell per model.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {simulation,extendedBatch} from './mistvale-evolution-workers.mjs'
import {verifyGame} from './mistvale-evolution-compass-river-check.mjs'
import {compare} from './mistvale-evolution-concert-repair-trial.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,revision as scanRevision,panel} from './mistvale-evolution-truce-fit-source.mjs'
export const sourceKey='f411dd9eae7ac5f77500aab9a3678abe603296195e41dadb7faa4e1d3870cb51'
const revision=version([import.meta.url,...['truce-fit-source','compass-river-check','concert-repair-trial',
  'reactive-fit','workers','jobs'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const pool={champion:{schema:1,stage:0,heads:{}}}
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const round=v=>Number(v.toFixed(6))
export function restore(){
  const dir=join(home,'source',sourceKey)
  const plan=get(dir,'plan'),samples=get(dir,'samples'),s=get(dir,'summary')
  assert.equal(digest(plan),sourceKey)
  assert.equal(s.key,sourceKey)
  assert.equal(plan.revision,scanRevision)
  assert.equal(plan.engine,simulation())
  assert.equal(digest(samples),s.hash)
  assert.equal(samples.length,30)
  for(const t of samples)assert.deepEqual(get(join(dir,'scan'),t.id),t)
  return {plan,samples,s}
}
export function cells(samples,id){
  return [2,3,4].flatMap(sides=>[true,false].map(win=>{
    const members=samples.filter(t=>t.sides===sides&&t.base.win===win)
    const active=members.filter(t=>t.candidates[id].trigger)
    // Same randomization for all candidates. No branch outcome, gain,
    // previous sampling flag, duration or ending turn affects order.
    const order=t=>digest(['truce-fit/randomize/v1',t.seed])
    const sorted=active.toSorted((a,b)=>order(a)<order(b)?-1:1)
    return {sides,win,root:members.length,active:active.length,ids:sorted.map(t=>t.id)}
  }))
}
export function shortlist(samples,proposals){
  const ranked=proposals.map((p,index)=>{
    const groups=cells(samples,p.id)
    return {index,id:p.id,groups,occupied:groups.filter(g=>g.active).length,
      depth:sum(groups.map(g=>Math.min(2,g.active))),active:sum(groups.map(g=>g.active))}
  }).sort((a,b)=>b.occupied-a.occupied||b.depth-a.depth||b.active-a.active||a.index-b.index)
  const ids=ranked.filter(t=>t.occupied>=4).slice(0,2).map(t=>t.id)
  assert.equal(ids.length,2,'Insufficient support for two new policies')
  return {ranked,ids}
}
export function requests(plan,samples,k){
  assert.ok(Number.isSafeInteger(k)&&k>=1)
  const jobs=[]
  for(const c of plan.ranked.filter(t=>plan.ids.includes(t.id)))for(const g of c.groups){
    const id=g.ids[k-1]
    if(!id)continue
    const t=samples.find(t=>t.id===id),{trigger,known}=t.candidates[c.id]
    assert.ok(trigger)
    jobs.push({id,candidate:c.id,trigger,known:known??null,sides:g.sides,win:g.win,wave:k})
  }
  return jobs
}
export function estimate(groups,labels){
  let available=0,estimated=0,score=0,gain=0,loss=0,timeout=0
  const byCell=groups.map(g=>{
    const rows=labels.filter(t=>t.sides===g.sides&&t.win===g.win)
    assert.equal(new Set(rows.map(t=>t.id)).size,rows.length)
    assert.deepEqual(rows.map(t=>t.id),g.ids.slice(0,rows.length))
    const n=rows.length
    assert.ok(n||!g.active,'Need an observation in every exposed cell')
    const rescued=rows.filter(t=>!t.base.win&&t.outcome.win).length
    const broken=rows.filter(t=>t.base.win&&!t.outcome.win).length
    const extra=sum(rows.map(t=>Number(t.outcome.timeout)-Number(t.base.timeout)))
    const points=sum(rows.map(t=>t.outcome.score-t.base.score))
    const weight=n?g.active/n:0
    available+=g.root;estimated+=weight*(rescued-broken)
    gain+=weight*rescued;loss+=weight*broken;timeout+=weight*extra;score+=weight*points
    const {ids,...cell}=g
    return {...cell,n,rescued,broken,extra,points:round(points)}
  })
  assert.ok(available>0)
  // Ranking score is deliberately conservative about losing known wins.
  // Within-stratum mean deltas projected onto root exposure, not raw totals.
  const utility=(gain-1.5*loss-.5*Math.max(0,timeout)+.1*score)/available
  return {byCell,n:labels.length,reused:labels.filter(t=>t.known).length,
    changed:labels.filter(t=>t.base.hash!==t.outcome.hash).length,
    raw:{rescued:sum(byCell.map(t=>t.rescued)),broken:sum(byCell.map(t=>t.broken)),extra:sum(byCell.map(t=>t.extra))},
    projected:{roots:available,delta:round(estimated/available),gain:round(gain),loss:round(loss),
      timeout:round(timeout),score:round(score/available)},utility:round(utility)}
}
export function rank(plan,labels){
  return plan.ids.map(id=>({id,...estimate(plan.ranked.find(t=>t.id===id).groups,labels.filter(t=>t.candidate===id))}))
    .sort((a,b)=>b.utility-a.utility||a.projected.loss-b.projected.loss||plan.ids.indexOf(a.id)-plan.ids.indexOf(b.id))
}
export function blueprint(){
  const {plan:src,samples,s}=restore()
  const design={sourceKey,revision,engine:simulation(),inputs:s.hash,...shortlist(samples,src.proposals),
    proposals:src.proposals,trainingOnly:true,promotion:false}
  const key=digest(design),folder=join(home,'active',key)
  return {design,key,folder,samples}
}
export const file=(dir,id,model)=>join(dir,'games',id+'-'+model.slice(0,16)+'.json.gz')
export async function acquire({waves=2,verify=false,threads=2,progress=()=>{}}={}){
  assert.ok(Number.isSafeInteger(waves)&&waves>=1&&waves<=10)
  assert.ok([1,2].includes(threads))
  const {design,key,folder,samples}=blueprint()
  const release=verify?()=>{}:lock(folder)
  try{
    write(folder,'plan',design,verify)
    const data=new Map(panel('fit',design.proposals).map(t=>[t.id,t]))
    for(const t of samples){
      const c=data.get(t.id)
      assert.equal(c.receipt,t.receipt);assert.deepEqual(c.row.root,t.base)
    }
    const labels=[]
    let previous=key,selection
    for(let k=1;k<=waves;k++){
      const jobs=requests(design,samples,k)
      if(!jobs.length)break
      const batch={previous,key,k,jobs},source=digest(batch)
      const name='wave-'+k,done=verify||existsSync(join(folder,name+'.json'))
      write(folder,name+'-requests',batch,done)
      const tasks=jobs.filter(j=>!j.known).map(j=>({type:'play',job:data.get(j.id).job,
        weights:design.proposals.find(p=>p.id===j.candidate).weights,file:file(folder,j.id,j.candidate)}))
      const games=await extendedBatch({tasks,pool,source,threads,verify:done,progress:(i,n)=>progress(k,i,n)})
      let off=0
      const observations=jobs.map(j=>{
        const {row,job}=data.get(j.id),base=row.root
        if(j.known)return {...j,base,outcome:j.known,proof:digest(row),reused:true}
        const game=games[off++],outcome=verifyGame(game,job,row.terrain)
        const first=compare(row.trace,game.trace,j.trigger,job.seat)
        assert.equal(!!first,outcome.hash!==base.hash)
        return {...j,base,outcome,first,proof:digest(game),reused:false}
      })
      assert.equal(off,tasks.length)
      labels.push(...observations)
      const ranked=rank(design,labels),leader=ranked[0].id
      selection={source,previous,k,observations,ranked,leader,model:design.proposals.find(p=>p.id===leader),
        spent:tasks.length,requested:jobs.length,more:requests(design,samples,k+1).length,
        selectionOnly:true,promotion:false}
      write(folder,name,selection,done)
      previous=digest(selection)
      progress(k,tasks.length,tasks.length,selection)
    }
    return {folder,key,previous,selection,labels}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},waves:{type:'string'},threads:{type:'string'}}})
  const a=await acquire({verify:v.verify,threads:Number(v.threads??2),waves:Number(v.waves??2),
    progress:(k,i,n,s)=>console.error('wave',k,i+'/'+n,s?.model.pair??'')})
  console.log(a.key,a.previous,a.selection.model.pair,a.selection.ranked.map(t=>[t.n,t.raw,t.projected]))
}
