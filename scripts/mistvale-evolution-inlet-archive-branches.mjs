// Frozen SEARCH ledger plus complete sibling generations. No new engine
// games, controller decisions or single-seat ground trials enter this join.
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {project as previous,root as wave,cut} from './mistvale-evolution-inlet-archive-wave.mjs'
import {extend} from './mistvale-evolution-inlet-archive-mix.mjs'
import {count,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {anchor,parents,recover} from './mistvale-evolution-inlet-polish-parents.mjs'
import {learn,promote,prefix} from './mistvale-evolution-inlet-polish-branches.mjs'
import {improves,amend} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

export const parent='82ec5afa81bd08c9013625a6879f1d2558a4827522b33b99740a23ea9ebded7d'
const source='d3add34df305f1bbc4173ed046db09981f861ef02915b325f2ca6924c1587506'
const input=join(home,'polish-branches',source)
export const root=join(home,'../inlet-archive/branches')
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
const eq=assert.deepEqual

function base(){
  const dir=join(wave,parent),plan=get(dir,'plan')
  eq([digest(plan),plan.split,plan.usage],[parent,'search','offline-only'])
  const data=previous(plan)
  for(const name of ['plan','summary','changes','additions','pending'])eq(data[name],get(dir,name))
  eq([digest(data.records),data.summary.key],[data.summary.records,parent])
  return data
}
function known(r,link,y){
  assert.ok(r.attempts.some(a=>a.link===link&&a.hash===y.hash),'Parent not in the frozen archive')
  eq(r.traces.find(t=>t.hash===y.hash),y)
}
export function checkPrefix(previous,one,seat,p){
  const {round,offset,was}=p.point
  cut(previous,one,seat,p)
  eq(previous.data.trace[offset],[seat,round,was])
  prefix(previous,one,seat,p)
  for(const t of one.orders[seat])eq(one.data.trace[t.offset],[seat,t.round,t.action])
  const notes=one.observations.filter(t=>t.offset<offset)
  const orders=one.orders[seat].filter(t=>t.offset<offset)
  return {offset,round,trace:digest(one.data.trace.slice(0,offset)),orders:digest(orders),
    observations:digest(notes),commands:orders.length,events:notes.length}
}
export function checkStatus(t,index,seen){
  const accepted=improves(t.before,t.after)
  eq([t.accepted,t.duplicate,t.confirmed],[accepted,seen.has(t.after.hash),accepted||index===0])
  seen.add(t.after.hash)
}
function checkFile(item,map,seat){
  const {one:{data},receipt}=item
  verifyTrace(data)
  eq([data.terrain,receipt.repairs,receipt.hash,receipt.n],[map.terrain,0,data.hash,data.trace.length])
  return terminal(data,seat)
}
function visit(s,task,history,chain,name,lookup,add){
  const {job:{i,seat,group},id}=task
  const c=recover(s,task),{map,rows}=c,prior=lookup(map,seat)
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
  known(prior,task.link,checkFile(c.item,map,seat))
  known(prior,task.bestLink,task.best)
  const seen=new Set([task.job.y.hash,...rows.map(t=>t.after.hash)])
  const tried=new Set(rows.map(t=>digest(t.edits)))
  const actions=new Set(rows.map(t=>digest([t.before.hash,t.point.offset,t.action])))
  const generations=[],model=digest(learn(history,i))
  let {item,edits}=c,best=task.best
  for(let step=1;step<=3;step++){
    const dir=join(input,'g'+id,'step-'+step)
    const plan=get(dir,'plan'),key=digest(plan),before=checkFile(item,map,seat)
    const {choices}=plan
    eq(plan,{chain,id,step,i,seat,group,parent:item.link,before,best,model,choices})
    assert.ok(Array.isArray(choices)&&choices.length<=3)
    const children=new Map()
    const attempts=choices.map((p,j)=>{
      const label='branch-'+(j+1),row=get(dir,label),child=verified(dir,key,map,seat,label)
      const {link,one}=child,after=checkFile(child,map,seat)
      const {round,offset}=p.point,move=digest([before.hash,offset,p.action])
      eq(p.edits,amend(edits,{round,method:p.method}))
      assert.ok(!tried.has(digest(p.edits))&&!actions.has(move),'Repeated sibling edit or move')
      tried.add(digest(p.edits));actions.add(move)
      const proof=checkPrefix(item.one,one,seat,p)
      const {accepted,duplicate,confirmed}=row
      eq(row,{label,from:item.link,link,...p,before,after,accepted,duplicate,confirmed})
      checkStatus(row,j,seen)
      children.set(link,child)
      add(map,seat,{stream:'polish-branches',page:name,label,y:after,link},
        {id,step,original:item.link,method:p.method,accepted,duplicate,confirmed,proof,local:improves(best,after)})
      return row
    })
    const winner=promote(best,attempts),result={key,attempts,next:winner?.link??null}
    eq(result,get(dir,'result'))
    generations.push(result)
    chain=digest(result)
    if(!winner)break
    item=children.get(winner.link)
    edits=winner.edits
    best=winner.after
  }
  return {id,i,seat,group,generations,best,record:improves(task.best,best)}
}
function gather(visits,lookup,add){
  const spec=get(input,'plan'),s=parents(),history=s.samples.slice()
  let chain=digest(spec)
  eq([chain,spec.revision,spec.anchor,spec.split,spec.jobs],
    ['2f996280715768067217a76a16fff74ea453c0a4b0f92a1e4781842fd765cdcf',source,anchor,'search',s.queue])
  assert.ok(Number.isSafeInteger(visits)&&visits>0&&visits<=s.queue.length)
  const totals={visited:0,branches:0,unique:0,confirmed:0,wins:0,steps:0,improved:0,losses:0,rounds:0}
  const pages=[]
  for(const task of s.queue.slice(0,visits)){
    const name='visit-'+(totals.visited+1),row=visit(s,task,history,chain,name,lookup,add)
    const {i,group,best,record}=row
    totals.visited++
    totals.improved+=Number(record)
    totals.losses+=task.best.losses-best.losses
    totals.rounds+=task.best.rounds-best.rounds
    for(const g of row.generations){
      totals.steps+=Number(!!g.next)
      for(const t of g.attempts){
        totals.branches++
        totals.wins+=Number(t.after.win)
        totals.confirmed+=Number(t.confirmed)
        if(!t.duplicate){totals.unique++;history.push({i,group,row:t})}
      }
    }
    const page=get(input,name)
    eq(page,{chain,row,totals})
    chain=digest(page)
    pages.push(chain)
  }
  return {source,plan:digest(spec),anchor,pages,chain,totals}
}
export function project({visits=count(readdirSync(input),'visit-')}={}){
  const d=base()
  const r=extend(d,(lookup,add)=>gather(visits,lookup,add))
  const {changes,records,additions,pending,before,stats,byStream,effects,evidence}=r
  const plan={revision,parent,split:'search',usage:'offline-only',visits,original:d.summary.records,
    evidence,changes:digest(changes),additions:digest(additions)}
  const summary={key:digest(plan),parent,visits,before,stats,byStream,effects,
    accepted:additions.filter(t=>t.accepted).length,confirmed:evidence.totals.confirmed,
    records:digest(records),pending:digest(pending)}
  eq([stats.maps,stats.seats,summary.pending],[before.maps,before.seats,d.summary.pending])
  return {...d,records,pending,changes,additions,summary,plan}
}
export function snapshot(key){
  if(key!==undefined)assert.match(key,/^[a-f0-9]{64}$/)
  const d=project(key?get(join(root,key),'plan'):{}),dir=join(root,d.summary.key)
  if(key)eq(key,d.summary.key)
  for(const name of ['plan','summary','changes','additions','pending'])save(dir,name,d[name],!!key)
  return d.summary
}
if(import.meta.main){
  const [op,key,...rest]=process.argv.slice(2)
  assert.ok(!rest.length&&(!op||op==='--verify'&&key||op==='--snapshot'&&!key))
  console.log(JSON.stringify(op?snapshot(key):project().summary))
}
