// Re-open an earlier decision when endgame retries stall. Only the
// optimizer sees the completed reference; candidates are played blind.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {treeRule} from './mistvale-evolution-council-fit.mjs'
import {readGames} from './mistvale-evolution-circuit-games.mjs'
import {home,setup,ledger,dependencies} from './mistvale-evolution-compass-games.mjs'
import {score} from './mistvale-evolution-compass-policy.mjs'

const revision=version([import.meta.url,...[...dependencies,'compass-games','council-games','council-fit',
  'rendezvous-learn','circuit-policy','circuit-games'].map(name=>'mistvale-evolution-'+name+'.mjs')])
export const folder=join(home,'repertoire',revision)
export const arms=['safer','march','group']
export const modes=['late','early','fifo','short','learned','adaptive']
export const name=r=>r.i+'/'+r.seat

// All features refer to the original game. Keep the public intent of
// each side distinct. Never collapse an invisible group into a retreat.
export function context(r,log,early,late){
  const base=r.results.staged
  if(base.win||!early&&!late)return null
  const pivot=early?.round??late.offer.round
  const line=log.filter(t=>t.round<=pivot).at(-1)
  const teams=line?.teams??[]
  const x={players:r.players,eliminate:+(r.rule==='eliminate'),duration:base.actions,
    rounds:base.rounds,timeout:+base.timeout,losses:base.losses,
    first:r.round??0,deploy:+(r.stage==='deploy'),pivot,
    seen:teams.filter(t=>t.seen>0).length,near:teams.filter(t=>t.near).length,
    pressure:teams[0]?.press??0,second:teams[1]?.press??0,
    unseen:+(!teams.length||!teams[0].seen),divert:teams[0]?.elsewhere??0,probe:teams[0]?.probe??0,
    age:line?pivot-line.round:-1,local:+!!early,rear:+!!late,
    risk:early?.x.risk??0,benefit:early?.x.score??0,shield:early?.x.line??0,
    reach:early?.x.archer??0,exposed:early?.x.close??0,
    flank:late?.offer.x.flank??0,balance:late?.offer.x.balance??0,
    left:late?.offer.x.left??0,delay:late?.offer.x.delay??0}
  assert.ok(Object.values(x).every(Number.isFinite))
  return {id:name(r),x,options:arms.filter(k=>k==='safer'?early:late)}
}
export function joinRows(r,early,late,log){
  assert.equal(name(r),name(early))
  assert.equal(name(r),name(late))
  assert.equal(early.terrain,r.terrain)
  assert.equal(late.terrain,r.terrain)
  assert.equal(early.prior,r.link)
  assert.deepEqual(r.results.staged,early.results.staged)
  assert.deepEqual(r.results.staged,late.results.keep)
  const key=r.terrain,start=context(r,log,early.decision,late.decision)
  return {key,index:r.index,start,base:r.results.staged,results:{
    safer:early.results.safer,march:late.results.march,group:late.results.group}}
}
export function load(index){
  assert.ok(Number.isInteger(index)&&index>=8)
  const db=setup(index),late=ledger(db),early=readGames(index)
  const rows=db.tasks.map(({t,r},i)=>{
    const {log,link}=packed(t.file)
    assert.equal(link,r.link)
    return joinRows(r,early.rows[i],late.rows[i],log)
  })
  return {index,rows,source:digest([db.key,early.summary,late.summary,rows])}
}
export function opportunity(rows){
  const n=f=>rows.filter(f).length
  const a=r=>!r.base.win&&r.results.safer.win,b=r=>!r.base.win&&(r.results.march.win||r.results.group.win)
  return {n:rows.length,wins:n(t=>t.base.win),eligible:n(t=>t.start),early:n(a),late:n(b),
    both:n(t=>a(t)&&b(t)),rescued:n(t=>a(t)||b(t))}
}
export function entries(starts){
  const unique=new Set()
  return starts.flatMap(({id,x,options})=>{
    assert.ok(!unique.has(id)&&options.length&&new Set(options).size===options.length)
    unique.add(id)
    return options.map(arm=>{
      assert.ok(arms.includes(arm))
      return {id,arm,x:{...x,safer:+(arm==='safer'),group:+(arm==='group')}}
    })
  })
}
export function learn(blocks){
  assert.ok(blocks.length)
  const rows=blocks.flatMap(t=>t.rows)
  const data=rows.flatMap(({start,key,results})=>start?entries([start]).map(({arm,x})=>{
    const b=results[arm]
    return {x,key,w:+b.win,y:b.actions/(b.actions+2000)}
  }):[])
  const fit=(field,seed)=>treeRule(data.map(t=>({...t,y:t[field]})),{min:6,seed})||0
  const history=blocks.map(b=>opportunity(b.rows))
  const stalled=history.length>=2&&history.slice(-2).every(t=>t.late===0&&t.early>0)
  return {success:fit('w',5328),duration:fit('y',4644),n:data.length,stalled}
}
export function priority(model,t,mode){
  const {x}=t
  if(mode==='fifo')return 0
  if(mode==='short'||mode==='early'||mode==='late')return 1/x.duration
  const p=Math.max(0,score(model.success,x)),d=Math.max(0,score(model.duration,x))
  const cost=2000*d/Math.max(.005,1-d)
  const delay=mode==='adaptive'&&model.stalled&&!x.safer ? .25 : 1
  return delay*(p+.015)/Math.max(100,cost)
}
export async function optimize(starts,model,mode,budget,execute){
  assert.ok(modes.includes(mode)&&Number.isSafeInteger(budget)&&budget>0)
  const queue=entries(starts).filter(t=>mode==='early'?t.x.safer:mode==='late'?!t.x.safer:true)
    .map(t=>({...t,value:priority(model,t,mode)})).sort((a,b)=>b.value-a.value)
  const won=new Set(),log=[],tried=new Set()
  let used=0
  for(const {id,arm,value} of queue){
    if(used>=budget)break
    if(won.has(id))continue
    const left=budget-used,{actions,win,finished}=await execute({id,arm},left)
    assert.ok(Number.isSafeInteger(actions)&&actions>0&&actions<=left)
    assert.ok(typeof win==='boolean'&&typeof finished==='boolean')
    assert.ok(finished||actions===left&&!win)
    used+=actions
    if(win)won.add(id)
    log.push({id,arm,value,actions,used,win,finished,retry:tried.has(id)})
    tried.add(id)
  }
  return {mode,budget,used,wins:won.size,completed:log.filter(t=>t.finished).length,
    retries:log.filter(t=>t.retry&&t.finished).length,log}
}
export function replay(rows){
  const map=new Map(rows.filter(t=>t.start).map(t=>[t.start.id,t.results]))
  return ({id,arm},left)=>{
    const {actions,win}=map.get(id)[arm]
    return actions>left?{actions:left,finished:false,win:false}:{actions,win,finished:true}
  }
}
const location=index=>join(folder,String(index))
export function frozen(index){
  const get=k=>read(join(location(index),k+'.json'))
  const summary=get('summary'),model=get('planner'),maps=get('maps')
  assert.equal(summary.index,index)
  assert.equal(summary.revision,revision)
  assert.equal(digest(model),summary.planner)
  assert.equal(digest(maps),summary.maps)
  assert.equal(digest(summary),get('seal').key)
  return {model,maps,key:digest(summary)}
}
export async function run(through=11,verify=false){
  assert.ok(Number.isSafeInteger(through)&&through>=8&&through<=100)
  const blocks=[],maps=new Set()
  for(let index=8;index<=through;index++){
    const dir=location(index),locked=verify||existsSync(join(dir,'seal.json'))
    const prior=index>8?frozen(index-1):null
    const db=load(index),rows=db.rows,seen=new Set(rows.map(t=>t.key))
    assert.ok(seen.size===36&&[...seen].every(k=>!maps.has(k)))
    for(const k of seen)maps.add(k)
    const runs=[],starts=rows.map(t=>t.start).filter(Boolean)
    if(prior)for(const budget of [10000,25000,50000])
      for(const mode of modes)runs.push(await optimize(starts,prior.model,mode,budget,replay(rows)))
    blocks.push(db)
    const model=learn(blocks)
    const summary={revision,index,history:blocks.map(t=>t.source),prior:prior?.key??null,
      maps:digest([...maps]),planner:digest(model),stalled:model.stalled,block:opportunity(rows),
      all:opportunity(blocks.flatMap(t=>t.rows)),runs:digest(runs),scores:runs.map(({log,...a})=>a)}
    write(dir,'planner',model,locked)
    write(dir,'maps',[...maps],locked)
    write(dir,'runs',runs,locked)
    write(dir,'summary',summary,locked)
    write(dir,'seal',{key:digest(summary)},locked)
    console.log(JSON.stringify({dir,index,block:summary.block,all:summary.all,stalled:model.stalled,
      wins:runs.map(t=>t.wins)}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  await run(Number(v.through??11),v.verify)
}
