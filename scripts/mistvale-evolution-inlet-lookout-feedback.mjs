// Historical 204..210 seeds the correction; each subsequent block uses
// only prior reference outcomes and suffixes paid by the Ford optimizer.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {root as source} from './mistvale-evolution-inlet-lookout-contact.mjs'
import {root as ford} from './mistvale-evolution-inlet-ford-flow.mjs'
import {inputs,check} from './mistvale-evolution-inlet-lookout-veto.mjs'
const revision=version([...sources('mistvale-evolution-inlet-lookout-feedback.mjs')])
export const root=join(home,'lookout-feedback',revision)
const eq=assert.deepEqual
const has=(dir,name)=>existsSync(join(dir,name+'.json'))
function read(key,previous){
  const page=get(source,key),seal=get(source,'closed-'+key)
  eq([page.length,digest(page),seal.previous],[36,seal.rows,previous])
  return {page,chain:digest(seal)}
}
export function receipt(t){
  const paid=new Set()
  let spent=0
  for(const e of t.call.log){
    eq(e.prefix,spent?0:t.offset)
    spent+=e.paid+e.prefix
    if(e.status==='cap')continue
    assert.ok(['hit','miss'].includes(e.status))
    eq(e.paid+t.offset,t.results[e.a].actions)
    paid.add(e.a)
  }
  eq(spent,t.call.spent)
  assert.ok(spent<=2*t.results.base.actions)
  return paid
}
export function lesson(t,margin,paid){
  const q=inputs(t.pred,t.players,t.round-t.observed,margin)
  if(!q)return null
  const {v,k,arm,p}=q
  eq(t.routes.lookout,k)
  const win=+t.results.base.win,done=paid.has(k)
  const flip=done?+t.results[k].win!==win:null
  const err=done?Number(flip)-(win?arm.drop:arm.save):null
  return {v,w:3/t.players,win,base:win-p,err}
}
export function train(memory,margin){
  function fit(rows,target,weight){
    if(!rows.length)return Array(13).fill(0)
    // Reserve prior mass for zero correction to guard rare event classes.
    const prior={v:[1,...Array(12).fill(0)],w:weight,base:0,err:0}
    return ridge(rows.concat(prior),weight,t=>[t[target]])[0]
  }
  const charged=memory.filter(t=>t.err!==null)
  const model={margin,base:fit(memory,'base',8),save:fit(charged.filter(t=>!t.win),'err',10),
    drop:fit(charged.filter(t=>t.win),'err',10)}
  return {triggers:memory.length,complete:charged.length,model}
}
function report(ts){
  const n=f=>ts.filter(f).length
  const by={}
  for(const k of ['base','core','lookout','corrected']){
    const y=t=>t.results[t.routes[k]]
    by[k]={changed:n(t=>t.routes[k]!=='base'),wins:n(t=>y(t).win),time:n(t=>y(t).timeout),
      saved:n(t=>!t.results.base.win&&y(t).win),lost:n(t=>t.results.base.win&&!y(t).win)}
  }
  return {n:ts.length,maps:new Set(ts.map(t=>t.terrain)).size,by}
}
export async function run(mode){
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  try{
    assert.ok(verify||mode==='follow'||mode==='run')
    const p=get(source,'plan'),ticket=get(source,'ticket'),key=digest(ticket)
    eq([p.split,ticket.plan,p.reserved,p.historical],['search',digest(p),[204,210],[1,6]])
    const margin=ticket.tuning.margin
    const plan={revision,key,margin,seed:p.reserved,diagnostic:2,split:'search',
      protocol:'Prior proposal outcomes only. New arm feedback restricted to completed metered suffixes.'}
    save(root,'plan',plan,verify)
    console.log(root)
    const memory=[],seen=new Set(),history=[]
    function register(page){
      const group=Map.groupBy(page,t=>t.terrain)
      eq(group.size,12)
      for(const [h,rs] of group){
        assert.ok(!seen.has(h));seen.add(h)
        eq(rs.length,rs[0].players)
      }
    }
    let prev=key
    for(let j=204;j<=210;j++){
      const {page,chain}=read('reserved-'+j,prev)
      prev=chain
      register(page)
      for(const t of page){
        const item=lesson(t,margin,new Set(Object.keys(t.results)))
        if(item)memory.push(item)
      }
    }
    let chain=digest([plan,prev])
    prev=key
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let b=1;b<=6;b++){
      if(stop())return
      const decision={b,chain,past:digest(memory),...train(memory,margin)}
      save(root,'ticket-'+b,decision,verify)
      const name='historical-'+b
      while(!has(source,'closed-'+name)){
        if(verify||mode==='run'||stop())return
        await wait(20000)
      }
      const r=read(name,prev),d=join(ford,'block-'+b)
      prev=r.chain
      const raw=get(d,'rows')
      eq(digest(raw),get(ford,'closed-'+b).rows)
      register(r.page)
      const rows=r.page.map(t=>{
        const q=check(decision.model,t.pred,t.players,t.round-t.observed)
        return {...t,routes:{...t.routes,corrected:q.k},q}
      })
      const labels=[]
      for(const t of rows){
        const a=raw.find(v=>v.i===t.i&&v.seat===t.seat)
        eq([a.terrain,a.results],[t.terrain,t.results])
        const item=lesson(t,margin,receipt(a))
        if(item)labels.push(item)
      }
      memory.push(...labels)
      history.push(...rows)
      const seal={chain,decision:digest(decision),source:prev,rows:digest(rows),labels:digest(labels),
        now:report(rows),all:report(history),later:report(history.slice(72))}
      save(root,'rows-'+b,rows,verify);save(root,'closed-'+b,seal,verify)
      chain=digest(seal)
      console.log(b,decision.triggers,decision.complete,JSON.stringify(seal.all))
    }
    save(root,'summary',{chain,all:report(history),later:report(history.slice(72))},verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
