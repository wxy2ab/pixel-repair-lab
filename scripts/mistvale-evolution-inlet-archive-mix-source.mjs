// Join only sealed SEARCH pages. An alias or a control loaded from a
// previous experiment never issues a new receipt. No engine rollout here.
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {join} from 'node:path'
import {get,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {rootOf,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {menu,rank,stats} from './mistvale-evolution-inlet-mix.mjs'
import {references} from './mistvale-evolution-inlet-mix-source.mjs'
import {hybrids} from './mistvale-evolution-inlet-mix-policy.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const eq=assert.deepEqual
const series='0b7267b3144c9e59912e035ec07c5681178552addae088dc40ff5478d7b7eaa3'
const root=join(home,'mix',series)
const key='3f1d40910f75db30b5f940a1f514d7992b9da1f1be0d215486c7a8476074d432'
const breach=join(home,'breach-caravan',key)

export function sealed(files=readdirSync(root)){
  const pages=files.filter(t=>/^map-\d+\.json$/.test(t))
  const names=new Set(pages)
  for(let i=0;i<pages.length;i++)assert.ok(names.has('map-'+i+'.json'),'Incomplete mix page chain')
  return pages.length
}
function audit(item,map,seat,combat,y,link){
  const {one,receipt}=item,{data,orders}=one
  eq([item.link,data.terrain,data.combat,receipt.hash,receipt.n,receipt.repairs,terminal(data,seat)],
    [link,map.terrain,combat,y.hash,data.trace.length,0,y])
  verifyTrace(data)
  let prev=-1
  for(const t of orders[seat]){
    assert.ok(t.offset>prev)
    eq(data.trace[t.offset],[seat,t.round,t.action])
    prev=t.offset
  }
}
function existing(row,link,y,label){
  assert.ok(row.attempts.some(a=>a.link===link&&a.label===label&&a.hash===y.hash),'Unindexed control')
  eq(row.traces.find(t=>t.hash===y.hash),y)
}
export function layout(row,order,controls){
  eq([...order].sort(),menu.slice().sort())
  for(const k of ['results','links','actions'])eq(Object.keys(row[k]).sort(),menu.slice().sort())
  eq(Object.keys(row.cuts).sort(),Object.keys(hybrids).sort())
  const seen=new Set(),aliases={},played=[]
  function visit(a){
    if(seen.has(a))return
    if(hybrids[a]){
      const [control]=hybrids[a]
      visit(control)
      if(row.cuts[a]===null){
        aliases[a]=control
        eq([row.links[a],row.results[a],row.actions[a]],[row.links[control],row.results[control],row.actions[control]])
      }
    }
    if(!controls.includes(a)&&!aliases[a])played.push(a)
    seen.add(a)
  }
  assert.ok(controls.includes('base'))
  visit('base')
  order.forEach(visit)
  eq([row.played,row.aliases],[played,aliases])
  assert.equal(new Set([...controls,...played].map(a=>row.links[a])).size,controls.length+played.length)
  return {played,aliases}
}
const shots=(one,seat)=>one.orders[seat].filter(e=>e.stage==='command/volley')
const commands=(one,seat)=>shots(one,seat).map(e=>[e.round,e.offset,e.why,e.action.id,e.action.target])
export function checkCut(earlier,later,seat,event){
  const {offset,round,before,after}=event
  assert.ok(Number.isSafeInteger(offset)&&offset>0&&round>=14)
  const a=earlier.data.trace,b=later.data.trace
  eq(a.slice(0,offset),b.slice(0,offset))
  const parts=[earlier,later].map(one=>{
    const xs=shots(one,seat)
    const first=xs.find(e=>e.offset===offset-1)
    eq([first.why,first.round,one.data.trace[offset].slice(0,2)],['opening',round,[seat,round]])
    return xs.find(e=>e.offset===offset)?.action??null
  })
  eq(parts,[before,after])
  assert.notDeepEqual(before,after)
  const i=b.findIndex((t,j)=>digest(t)!==digest(a[j]??null))
  if(i<0)eq(a,b)
  else assert.ok(i>=offset)
  return {offset,first:i<0?null:i}
}

function readMix(limit,lookup,add){
  const p=get(root,'plan')
  eq([digest(p),p.revision,p.menu,p.split,p.jobs.length,p.learnMaps],
    ['a03fccf2d92b2e1c3fdddebbef5bd20ce42d6d960a646c8723fbab0480b1d4d3',series,menu,'search',63,31])
  assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=p.jobs.length)
  const totals=[{},{}],history=[],pages=[]
  let chain=digest(p)
  for(const [n,job] of p.jobs.slice(0,limit).entries()){
    const {map}=job,{i}=map,name='map-'+n,d=join(root,''+i)
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
    eq([!!job.pilot,map.i===7611],[n===0,n===0])
    const meta=get(d,'plan'),page=get(root,name),rows=get(d,'rows')
    const model=rank(history,map,p.learnMaps)
    eq(meta,{chain,model,map,n,split:'search'})
    eq([page.key,page.hash,page.chain,page.i,page.n,rows.map(t=>t.seat)],
      [digest(meta),digest(rows),chain,i,n,map.seats])
    const refs=references(job)
    let controls=0,aliases=0,played=0
    for(const row of rows){
      const {seat,links,results:r}=row,items=refs[seat],prior=lookup(map,seat)
      eq(row.i,i)
      eq(row,get(d,'seat-'+seat))
      const names=Object.keys(items),plan=layout(row,model.order,names)
      const combat=items.base.one.data.combat
      for(const a of names){
        existing(prior,links[a],r[a],a)
        audit(items[a],map,seat,combat,r[a],links[a])
        eq(commands(items[a].one,seat),row.actions[a])
      }
      controls+=names.length
      aliases+=Object.keys(plan.aliases).length
      for(const a of plan.played){
        const item=items[a]=verified(d,page.key,map,seat,a)
        audit(item,map,seat,combat,r[a],links[a])
        eq(commands(item.one,seat),row.actions[a])
        const cut=hybrids[a]?checkCut(items[hybrids[a][0]].one,item.one,seat,row.cuts[a]):null
        // Better than the three controls is weaker than beating every archived winner.
        const local=!!hybrids[a]&&['base','relay','screen'].every(k=>improves(r[k],r[a]))
        add(map,seat,{stream:'mix',page:name,label:a,y:r[a],link:links[a]}, {cut,local})
        played++
      }
    }
    const score=stats(rows,model)
    eq([score.played,score.shared,controls+aliases+played],[played,aliases,rows.length*menu.length])
    if(n){
      const bucket=totals[Number(n>p.learnMaps)]
      for(const [k,v] of Object.entries(score))bucket[k]=(bucket[k]??0)+v
      history.push({i,x:model.x,results:rows.map(t=>t.results)})
    }
    eq(page,{chain,n,key:digest(meta),i,hash:digest(rows),score,totals})
    chain=digest(page)
    pages.push({n,i,controls,aliases,played,chain})
  }
  return {series,plan:digest(p),chain,pages}
}

function caravan(map,lookup,add){
  const p=get(breach,'plan'),s=get(breach,'summary'),seat=0
  eq([digest(p),s.key,p.split,p.seat,p.map,map.i,digest(s)],
    [key,key,'search',seat,map,7611,'1dae1d749da5b90cdb9684d9ede9f72ed898f94a7968b6c59a2084756f579752'])
  const dir=join(rootOf('variety'),'7611'),m=get(dir,'plan')
  eq([m.map,m.split,digest(m)],[map,'search',p.root])
  const old=verified(dir,p.root,map,seat,'caravan'),data=old.one.data
  const y=terminal(data,seat)
  audit(old,map,seat,data.combat,y,p.link)
  existing(lookup(map,seat),p.link,y,'caravan')
  eq(s.tests.map(t=>t.edit),p.edits)
  for(const t of s.tests){
    const {edit,link,outcome,first,offset}=t,{method}=edit
    assert.ok(['rush','volley'].includes(method))
    const item=verified(breach,key,map,seat,method)
    audit(item,map,seat,data.combat,outcome,link)
    const {one}=item,b=one.data.trace
    const start=data.trace.findIndex(([k,r])=>k===seat&&r===edit.round)
    assert.ok(start>=0&&offset===start+edit.skip&&first>=offset)
    eq(one.data.result,t.result)
    eq(b.slice(0,first),data.trace.slice(0,first))
    assert.notDeepEqual(b[first],data.trace[first])
    const changes=one.orders[seat].filter(e=>['command/focus','command/assault'].includes(e.stage))
    assert.ok(changes.length&&changes[0].offset>=offset)
    eq(changes.map(e=>[e.offset,e.stage,e.action.kind,e.action.id]),t.changes)
    add(map,seat,{stream:'breach-caravan',page:'summary',label:method,y:outcome,link},
      {cut:{offset,first},local:improves(y,outcome)})
  }
  return {key,from:p.link,summary:digest(s)}
}
export function gather(limit,lookup,add){
  const mix=readMix(limit,lookup,add)
  const compare=caravan(get(root,'plan').jobs[0].map,lookup,add)
  return {mix,caravan:compare}
}
