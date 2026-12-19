// Start several siblings from one superseded victory. Allow the newly
// selected winner to become the next parent only after independent replay.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {anchor,parents,recover} from './mistvale-evolution-inlet-polish-parents.mjs'
import {options,revised} from './mistvale-evolution-inlet-polish-play.mjs'
import {suggest,update} from './mistvale-evolution-inlet-polish-rank.mjs'
import {improves,amend} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {branch} from './mistvale-evolution-inlet-fastprefix.mjs'

const revision=version([...sources('mistvale-evolution-inlet-polish-branches.mjs')])
export const root=join(home,'polish-branches',revision)
const identity=(p,action)=>digest([p.offset,action])
export function menu(model,group,before,points,edits,rows,width=3){
  const tried=new Set(rows.map(r=>digest(r.edits)))
  const actions=new Set(rows.filter(t=>t.before.hash===before.hash).map(t=>identity(t.point,t.action)))
  const choices=[]
  while(choices.length<width){
    const pool=points.map(p=>({...p,choices:p.choices.filter(c=>!actions.has(identity(p,c.action))
      &&!tried.has(digest(amend(edits,{round:p.round,method:c.method}))))}))
    const a=suggest(model,group,before,pool,rows)
    if(!a)break
    const next=amend(edits,{round:a.point.round,method:a.method})
    choices.push({...a,edits:next})
    tried.add(digest(next));actions.add(identity(a.point,a.action))
  }
  return choices
}
export function promote(best,rows){
  const ok=rows.filter(t=>!t.duplicate&&t.confirmed&&improves(best,t.after))
  return ok.sort((a,b)=>a.after.rounds-b.after.rounds||a.after.losses-b.after.losses||
    a.after.actions-b.after.actions)[0]??null
}
export function prefix(parent,one,seat,p){
  const {offset,round}=p.point
  assert.deepEqual([one.data.combat,one.data.repairs],[parent.data.combat,[]])
  assert.deepEqual(one.data.trace.slice(0,offset),parent.data.trace.slice(0,offset))
  assert.deepEqual(one.data.trace[offset],[seat,round,p.action])
  for(const field of ['orders','observations']){
    const prior=t=>(field==='orders'?t.orders[seat]:t.observations).filter(e=>e.offset<offset)
    assert.deepEqual(prior(one),prior(parent))
  }
}
function trial(M,mask,task,state,p,key,dir,label,audit,verify){
  const {job:{i,seat,group,arm}}=task,{map,config,item,before,seen}=state
  const request=digest([key,i,map.terrain,seat,label]),file=path(dir,map,seat,label)
  if(!existsSync(file)){
    assert.ok(!verify)
    const {one}=branch(M,mask,map,seat,{group,arm,edits:p.edits},item.one.data,p.point.offset)
    prefix(item.one,one,seat,p)
    const receipt=check(M,map,one,seat)
    assert.deepEqual([receipt.hash,receipt.repairs],[one.data.hash,0])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const child=verified(dir,key,map,seat,label),{one,link,receipt}=child
  prefix(item.one,one,seat,p)
  if(verify)assert.deepEqual(check(M,map,one,seat),receipt)
  const after=terminal(one.data,seat),accepted=improves(before,after)
  const duplicate=seen.has(after.hash)
  const confirmed=accepted||audit
  if(confirmed){
    const fresh=game(M,mask,map,seat,revised(actor(group,arm,config),p.edits))
    assert.equal(digest(fresh),digest(one))
    assert.deepEqual(check(M,map,fresh,seat),receipt)
  }
  seen.add(after.hash)
  const row={label,from:item.link,link,...p,before,after,accepted,duplicate,confirmed}
  save(dir,label,row,verify)
  return row
}
export function learn(history,i){
  const model={}
  for(const t of history)if(t.i!==i)update(model,t.group,t.row)
  return model
}
function visit(M,mask,s,task,history,chain,checkOnly){
  const {job:{i,group,seat},id}=task
  const context=recover(s,task),{map,rows}=context,prior=[...rows]
  const seen=new Set([task.job.y.hash,...rows.map(t=>t.after.hash)])
  const model=learn(history,i)
  let {item,edits}=context,best=task.best
  assert.deepEqual(check(M,map,item.one,seat),item.receipt)
  const generations=[]
  for(let step=1;step<=3;step++){
    const dir=join(root,'g'+id,'step-'+step)
    const before=terminal(item.one.data,seat)
    const points=options(M,mask,map,seat,item.one.data,edits)
    const list=menu(model,group,before,points,edits,prior)
    const plan={chain,id,step,i,seat,group,parent:item.link,before,best,model:digest(model),choices:list}
    const key=digest(plan)
    save(dir,'plan',plan,checkOnly)
    const attempts=list.map((p,j)=>trial(M,mask,task,{...context,item,before,seen},p,key,dir,
      'branch-'+(j+1),j===0,checkOnly))
    const winner=promote(best,attempts)
    const result={key,attempts,next:winner?.link??null}
    save(dir,'result',result,checkOnly)
    chain=digest(result);generations.push(result)
    if(!winner)break
    item=verified(dir,key,map,seat,winner.label)
    best=winner.after;edits=winner.edits
    prior.push(...attempts)
  }
  return {id,i,seat,group,generations,best,record:improves(task.best,best)}
}
export function run(limit,verify){
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const s=parents(),history=s.samples.slice()
    const spec={revision,anchor,split:'search',opponent,engine:environment(),jobs:s.queue}
    assert.ok(Number.isSafeInteger(limit)&&limit>0)
    save(root,'plan',spec,verify)
    console.log(root,s.queue.length)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(spec)
    const totals={visited:0,branches:0,unique:0,confirmed:0,wins:0,steps:0,improved:0,losses:0,rounds:0}
    for(const task of s.queue.slice(0,limit)){
      const name='visit-'+(totals.visited+1),closed=existsSync(join(root,name+'.json'))
      if(!closed&&!verify&&existsSync(join(root,'STOP')))break
      const row=closed&&!verify?get(root,name).row:visit(M,mask,s,task,history,chain,verify)
      const {id,i,group,generations,best,record}=row
      assert.deepEqual([task.id,task.job.i,task.job.group,improves(task.best,best)],[id,i,group,record])
      totals.visited++;totals.improved+=+record
      totals.losses+=task.best.losses-best.losses;totals.rounds+=task.best.rounds-best.rounds
      for(const g of generations){
        totals.steps+=Number(!!g.next)
        for(const t of g.attempts){
          totals.branches++;totals.wins+=+t.after.win;totals.confirmed+=+t.confirmed
          if(!t.duplicate){totals.unique++;history.push({i,group,row:t})}
        }
      }
      const page={chain,row,totals}
      save(root,name,page,verify||closed)
      chain=digest(page)
      if(!closed||verify)console.log(JSON.stringify({id,i,record,totals,chain}))
    }
    if(totals.visited===s.queue.length)save(root,'summary',{chain,totals},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??100),process.argv.includes('--verify'))
