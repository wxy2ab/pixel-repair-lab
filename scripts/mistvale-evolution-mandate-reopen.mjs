// Offline training only. Recover a map that all five continuations missed.
// Reopen an earlier army or construction decision. A better win becomes
// the new parent. The selector sees the new menus only after that replay.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {panel,dir as home} from './mistvale-evolution-mandate-data.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'

const revision=version([import.meta.url,...['mandate-data','routing-games','adaptive-driver','reactive-play',
  'known-forts','rank-cache','joint-compare','fork-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function unresolved(rows){
  return [...Map.groupBy(rows,t=>t.key).values()].filter(group=>{
    const n=group[0].players
    assert.equal(group.length,n)
    assert.deepEqual(group.map(t=>t.seat).sort(),Array.from({length:n},(_,k)=>k))
    return !group.some(r=>r.games.some(t=>t.win))
  })
}
export function mutations(menus){
  const classes=['edit-army','edit-axis','edit-capital','edit-bond','edit-build','edit-upgrade','edit-hireHero']
  const seen=new Set(),out=[]
  for(const [j,m] of menus.entries()){
    if(m.round>12)break
    if(!classes.includes(m.kind))continue
    for(const [k,p] of m.plans.entries()){
      if(!k||k===m.choice)continue
      const type=m.kind+'-'+p.name,repeat=seen.has(type)
      seen.add(type)
      const priority=classes.indexOf(m.kind)*10+(repeat?35:0)+m.round+
        (p.name==='guard'||p.name==='force'?0:2)
      out.push({j,k,priority})
    }
  }
  return out.sort((a,b)=>a.priority-b.priority||a.j-b.j||a.k-b.k)
}
export function branch(parent,tried){
  for(const t of mutations(parent.menus)){
    const orders=parent.menus.map(m=>m.choice)
    orders[t.j]=t.k
    const edits=orders.flatMap((k,j)=>k?[[j,k]]:[])
    const code=digest(edits)
    if(tried.has(code))continue
    return {...t,code,edits}
  }
}
function play(proof,parent,edit){
  let j=0
  const decisions=new Map(edit.edits)
  const data=playRules(proof,0,(kind,plans)=>{
    const t=parent.menus[j]
    if(j<=edit.j)assert.equal(digest([kind,plans]),digest([t.kind,t.plans]))
    // Edits after an earlier divergence are revalidated by kind and
    // proposal name. Never treat a shifted index as the old order.
    const k=decisions.get(j++)
    if(!k||!t||t.kind!==kind||plans[k]?.name!==t.plans[k].name)return 0
    return k
  })
  assert.ok(j>edit.j)
  return data
}
function solve(folder,id,proof,base,cap,verify,repeat){
  const {seat}=proof.row,rows=[],tried=new Set()
  let best=base,result=terminal(base,seat)
  for(let step=0;step<cap;step++){
    const edit=branch(best,tried)
    if(!edit)break
    tried.add(edit.code)
    const m=best.menus[edit.j]
    const path=join(folder,'games',id+'-'+step+'.json.gz')
    const key=digest([id,step,edit,result,proof])
    if(!existsSync(path)&&!verify&&!repeat){
      const data=play(proof,best,edit)
      compress(path,{data,link:digest([key,data])})
    }
    const {data,link}=packed(path)
    assert.equal(digest([key,data]),link)
    assert.equal(data.terrain,base.terrain)
    assert.equal(data.combat,base.combat)
    assert.equal(traceHash(data.trace),data.hash)
    assert.equal(digest(data.trace.slice(0,m.offset)),digest(best.trace.slice(0,m.offset)))
    const updated=data.menus[edit.j]
    assert.deepEqual([updated.offset,updated.choice],[m.offset,edit.k])
    const next=terminal(data,seat)
    if(repeat&&next.win)assert.equal(digest([key,play(proof,best,edit)]),link)
    const accept=preferred(result,next)===next
    const row={id,step,link,code:edit.code,parent:result.hash,round:m.round,offset:m.offset,
      kind:m.kind,proposal:m.plans[edit.k].name,before:best.trace[m.offset][2],
      after:data.trace[m.offset][2],result:next,accept}
    rows.push(row)
    if(accept){best=data;result=next}
    console.log(JSON.stringify([id,step,row.kind,row.proposal,next.win,next.rounds,next.losses,accept]))
  }
  return {id,rows,result}
}
export function reopen({through=4,cap=12,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=0&&through<16384)
  assert.ok(Number.isSafeInteger(cap)&&cap>=1&&cap<=100)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const blocks=Array.from({length:through+1},(_,j)=>panel(j))
  const all=blocks.flatMap(b=>b.rows),missing=unresolved(all)
  const plan={revision,through,cap,sources:blocks.map(b=>b.summary.hash),
    tasks:missing.flat().map(({i,j,index,seat,key})=>({i,j,index,seat,key}))}
  const key=digest(plan),folder=join(home,'reopen',key)
  const sealed=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=sealed?()=>{}:lock(folder)
  const restore=installKnownForts(M),unrank=repeat?null:installRankCache(M)
  try{
    write(folder,'plan',plan,sealed)
    const sets=missing.flat().map(r=>{
      const {env}=readPanel('search',r.index),task=env.input.tasks[r.j]
      const {data}=load(env,task),proof=env.input.load(task)
      assert.deepEqual(terminal(data.base,r.seat),r.games[3])
      assert.equal(data.base.terrain,r.key)
      return solve(folder,r.i+'-'+r.seat,proof,data.base,cap,sealed,repeat)
    })
    const solved=sets.filter(t=>t.result.win)
    const remaining=missing.filter(g=>!g.some(t=>solved.some(u=>u.id===t.i+'-'+t.seat)))
    const summary={key,hash:digest(sets),tasks:sets.length,attempts:sets.reduce((n,r)=>n+r.rows.length,0),
      solved:solved.map(t=>t.id),before:missing.length,after:remaining.length,
      total:new Set(all.map(r=>r.key)).size,remaining:remaining.map(g=>g[0].i)}
    write(folder,'rows',sets,sealed)
    write(folder,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {summary,folder,sets}
  }finally{unrank?.uninstall();restore();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},cap:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  reopen({...v,through:Number(v.through??4),cap:Number(v.cap??12)})
}
