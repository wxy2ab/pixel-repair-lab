// A generation trains on all groups only after each accepted improvement
// from the preceding generation was independently replayed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {study,home} from './mistvale-evolution-relay-games.mjs'
import {train} from './mistvale-evolution-relay-focus.mjs'
import {best,better} from './mistvale-evolution-relay-learn.mjs'
import {replay} from './mistvale-evolution-relay-replay.mjs'
import {dir,isolated} from './mistvale-evolution-rank-games.mjs'
import {arms} from './mistvale-evolution-rank-results.mjs'
import {compact} from './mistvale-evolution-rank-panel.mjs'
import {branch} from './mistvale-evolution-branch-select.mjs'

const root=join(home,'../branch')
const groups=['45','6','7','8','123']
const frozen={
  '45':'b14ede3c4acbd1533b402c3090c6afa826678687373afb99ab5ce01aadd6d060',
  '6':'58d94a78daa452784b511f97ecc4871775b270ed3dc17a01ade244663a28e8aa',
  '7':'6819988a513ff26416211d99e76346c7cd31e0a7237c3ddea5b3b57198a60aab',
  '8':'0b0e8b3f09d2d3237466965a37e284cfafcaacd579ac8660c73befcabb7c2825',
  '123':'f92ac18254fa92bef408049b7fb00615a7b954d43901fbaf7eeb6dd9ea1cfdb6'
}
function append(row,t,hash){
  assert.equal(t.stream,0)
  if(row.length)assert.equal(t.combat,row[0].combat)
  const duplicate=t.hash===hash||row.some(g=>g.hash===t.hash)
  row.push({...t,duplicate})
  return duplicate
}
export function record(task,row,t,hash){
  assert.equal(label(t),label(task))
  const old=row[best(row)]
  const duplicate=append(row,t,hash)
  const accepted=t.win&&better(t,old)
  return {...compact(t),id:label(task),origin:task.origin,duplicate,accepted,
    prior:old.link,improvement:accepted&&old.win}
}
async function bootstrap(group,rank,source,opts){
  const db=isolated(await study(group,{verify:true}),opts)
  const profile=read(join(home,'focus',group,'round-5.json'))
  assert.equal(digest(profile),frozen[group])
  const excluded=profile.previous
  const rows=db.tasks.map((task,i)=>{
    const history=profile.games[i],id=label(task),saved=rank.get(id)
    assert.equal(history.id,id)
    if(excluded.includes(id)){
      assert.ok(!saved)
      return []
    }
    const row=[]
    const load=t=>{
      const game=db.load(db.job(i,t.program))
      for(const [k,v] of Object.entries(compact(game)))assert.deepEqual(t[k],v)
      if(!row.some(g=>g.link===game.link))append(row,game,db.proofs[i].hash)
    }
    for(const t of history.history)load(t)
    if(saved){
      assert.equal(saved.origin,task.origin)
      assert.equal(saved.index,i)
      for(const k of arms)load(saved[k][0])
      rank.delete(id)
    }
    assert.ok(row.length)
    return row
  })
  const folder=join(root,group)
  const cfg={group,source,engine:db.identity,input:db.key,tasks:db.tasks,excluded,
    initial:rows.map(r=>r.map(t=>t.link))}
  write(folder,'config',cfg,opts.verify)
  return {db,group,rows,folder,parent:digest(cfg)}
}
async function certify(db,results,{verify,threads}){
  const selected=results.flatMap((r,i)=>r?.accepted?[{i,program:r.program,link:r.link}]:[])
  const target=join(root,'confirmed')
  const todo=selected.filter(t=>!existsSync(join(target,t.link+'.json')))
  if(todo.length){
    assert.ok(!verify,'Missing branch proof')
    const checks=await replay(db,todo,threads)
    assert.equal(checks.length,todo.length)
    for(const t of checks)write(target,t.link,t)
  }
  for(const {i,link} of selected){
    const {stage,i:map,hash,rounds,losses,actions}=results[i]
    write(target,link,{i,stage,map,hash,link,rounds,losses,actions},true)
  }
}
async function advance(pack,step,model,opts){
  const {db,group,rows,folder,parent}=pack
  const moves=rows.map((r,i)=>{
    if(!r.length)return null
    // Every unresolved map gets a turn. Revisit wins on alternate rounds.
    if(step%2&&r.some(t=>t.win))return null
    return branch(r,model,db.proofs[i].row.config,step,i,db.tasks[i].origin)
  })
  const plan={step,parent,model:digest(model),moves}
  write(folder,'plan-'+step,plan,opts.verify)
  const active=moves.flatMap((m,i)=>m?[i]:[])
  const locked=existsSync(join(folder,'round-'+step+'.json'))
  const games=await db.run(active.map(i=>({job:db.job(i,moves[i].program),
    cost:rows[i][best(rows[i])].actions})),locked)
  const results=moves.map(()=>null)
  for(const [k,i] of active.entries()){
    assert.deepEqual(games[k].program,moves[i].program)
    results[i]=record(db.tasks[i],rows[i],games[k],db.proofs[i].hash)
  }
  await certify(db,results,{...opts,verify:opts.verify||locked})
  const unresolved=db.tasks.flatMap((t,i)=>rows[i].length&&!rows[i].some(g=>g.win)?[label(t)]:[])
  const summary={group,step,attempts:active.length,remaining:unresolved.length,
    newWins:results.filter(t=>t?.accepted&&!t.improvement).map(t=>t.id),
    improved:results.filter(t=>t?.improvement).map(t=>t.id),
    duplicates:results.filter(t=>t?.duplicate).length,
    actions:games.reduce((n,g)=>n+g.actions,0)}
  const book={...summary,parent,plan:digest(plan),unresolved,results}
  write(folder,'round-'+step,book,opts.verify)
  pack.parent=digest(book)
  console.log(JSON.stringify(summary))
}
export async function run({until=4,threads=4,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>0)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const opts={verify,threads}
  const unlock=verify?()=>{}:lock(root)
  try{
    const scores=read(join(dir,'summary.json'))
    const proof=read(join(dir,'confirmed','summary.json'))
    assert.equal(proof.source,digest(scores))
    const rank=new Map(scores.rows.map(t=>[t.id,t]))
    assert.equal(rank.size,scores.rows.length)
    const source={frozen,rank:proof.source,confirmed:digest(proof),files:version([import.meta.url,
      'mistvale-evolution-branch-select.mjs','mistvale-evolution-rank-candidates.mjs',
      'mistvale-evolution-rank-games.mjs','mistvale-evolution-relay-focus.mjs',
      'mistvale-evolution-relay-learn.mjs','mistvale-evolution-relay-replay.mjs'])}
    const packs=[]
    for(const group of groups)packs.push(await bootstrap(group,rank,source,opts))
    assert.equal(rank.size,0)
    for(let step=1;step<=until;step++){
      const samples=packs.flatMap(({rows,db})=>rows.flatMap((row,i)=>
        row.length?[{row,config:db.proofs[i].row.config}]:[]))
      const model=train(samples)
      const parents=packs.map(p=>p.parent)
      write(root,'model-'+step,{parents,model},verify)
      for(const pack of packs)await advance(pack,step,model,opts)
    }
  }finally{unlock()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k])v[k]=Number(v[k])
  await run(v)
}
