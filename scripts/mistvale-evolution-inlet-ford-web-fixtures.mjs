// Read exactly 300 contiguous SEARCH seals, regardless of later progress.
// Stratify before observing outcomes or the deployed model's choices.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {get,digest,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {root} from './mistvale-evolution-inlet-contact-series.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {observer} from './mistvale-evolution-inlet-contact-policy.mjs'
import {encode} from './mistvale-evolution-inlet-ford-view.mjs'
import {pick} from './mistvale-evolution-inlet-ford-policy.mjs'
const eq=assert.deepEqual
const planKey='9253f06e1ac8252c34bbc3772c373fb75214b9ac15375b30e903d2e5cbd1eb5b'
export const seal='8ca3f683a1a6dda100f33dee8960b9cd92dbcaba23e79196f1b4b2446a84eb87'
export function panel(){
  const p=get(root,'plan')
  eq([p.split,digest(p)],['search',planKey])
  let chain=planKey
  const all=[]
  for(let n=1;n<=300;n++){
    const stamp=get(root,'map-'+n),job=p.jobs[n-1],{map}=job
    const dir=join(root,String(map.i)),key=digest({chain,job,split:'search'})
    eq([stamp.chain,stamp.i,stamp.key],[chain,map.i,key])
    eq(digest(get(dir,'plan')),key)
    const rows=get(dir,'rows')
    eq([digest(rows),rows.map(t=>[t.i,t.seat])],[stamp.hash,map.seats.map(s=>[map.i,s])])
    for(const row of rows)all.push({n,job,dir,key,row})
    eq(stamp.count,all.length)
    chain=digest(stamp)
  }
  eq([chain,all.length],[seal,900])
  return all
}
export function stratify(all){
  const strata=Map.groupBy(all.filter(t=>t.row.contact),t=>{
    const {players,fog,flags}=t.row.contact.x
    return [players,fog,flags].join('/')
  })
  const chosen=[...strata.values()].map(ts=>ts.sort((a,b)=>a.row.contact.offset-b.row.contact.offset)[0])
  eq(chosen.length,18)
  const idle=all.find(t=>!t.row.contact)
  assert.ok(idle)
  return [...chosen.sort((a,b)=>a.row.contact.offset-b.row.contact.offset),idle]
}
export function baseline(job,seat){
  const {map,source}=job,stamp=get(grid,'batch-'+map.index)
  const dir=join(grid,String(map.index),source),plan=get(dir,'plan'),rows=get(dir,'rows')
  eq([plan.config.split,digest(plan),stamp.grid,digest(rows)],['search',source,source,stamp.hash])
  const j=rows.findIndex(t=>t.i===map.i&&t.seat===seat)
  assert.ok(j>=0)
  eq(plan.maps.find(t=>t.i===map.i),map)
  const found=artifact({dir,plan,grid:source},j,'base')
  eq(found.link,rows[j].links.base)
  return found
}
function preaction(M,mask,map,data,row){
  const {seat,contact}=row
  if(!contact)return null
  const g=open(map.config)
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    for(const [j,[side,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[side,r])
      if(j===contact.offset){
        eq([side,r],[seat,contact.round])
        const v=g.view()
        v.config.seed=0
        const see=observer(M)
        return mask.wrap(s=>({next:()=>{
          const q=see(s)
          eq(q?.x,contact.x)
          const proposals=Object.fromEntries(Object.entries(row.first).filter(([,f])=>f.offset===j).map(([k,f])=>[k,f.action]))
          eq(JSON.parse(JSON.stringify(q.proposals)),proposals)
          return {stage:'ford',x:q.x,z:encode(M,s,q),round:r}
        }}))(v).next(v)
      }
      assert.ok(g.act(a))
    }
    assert.fail('Missing first contact')
  }finally{g.dispose()}
}
export function fixture(M,mask,weights,t){
  const {job,dir,key,row,n}=t,{seat,i}=row,{map}=job
  const original=baseline(job,seat),d=original.one.data
  eq([original.link,terminal(d,seat)],[row.links.base,row.results.base])
  const event=preaction(M,mask,map,d,row)
  const arm=event?pick(weights,event.x,event.z):'base'
  if(event)event.arm=arm
  const from=row.alias[arm]??arm
  const played=from==='base'?original:verified(dir,key,map,seat,from)
  const data=played.one.data
  eq([played.link,terminal(data,seat),data.combat,data.repairs],[row.links[arm],row.results[arm],d.combat,[]])
  const at=row.contact?.offset??null,hit=row.first[arm]?.offset??null
  if(arm!=='base'&&hit!==null){
    eq(data.trace.slice(0,hit),d.trace.slice(0,hit))
    eq(data.trace[hit][2],row.first[arm].action)
    eq(played.one.orders[seat][0].offset,hit)
  }
  return {map,i,seat,n,at,hit,event,arm,from,data,link:played.link}
}
// An explicitly unsupported open match must follow plain V13.12.
export function outside(){
  const index=205,source=get(grid,'batch-'+index).grid
  const p=get(join(grid,String(index),source),'plan')
  eq([digest(p),p.config.split],[source,'search'])
  const map=p.maps.find(t=>t.config.victory==='leaders'&&!t.config.townLimits?.actions)
  const {one,link}=baseline({map,source},0)
  return {map,i:map.i,seat:0,n:0,at:null,hit:null,event:null,arm:'base',from:'base',data:one.data,link}
}
