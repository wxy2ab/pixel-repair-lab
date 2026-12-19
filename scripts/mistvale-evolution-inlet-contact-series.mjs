// Complete training panels. Freeze terrain order before any new games.
// Including every seat prevents a prior defeat from picking the sample.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {home,get,grid,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {arms,observer,controller} from './mistvale-evolution-inlet-contact-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-contact-series.mjs')])
export const root=join(home,'contact-series',revision)
export function deck(){
  const groups={2:[],3:[],4:[]}
  for(let index=184;index<=210;index++){
    const b=get(grid,'batch-'+index),plan=get(join(grid,String(index),b.grid),'plan')
    assert.deepEqual([digest(plan),plan.index,plan.config.split],[b.grid,index,'search'])
    for(const m of plan.maps){
      if(m.i===6661||m.config.victory!=='leaders'||!m.config.townLimits?.actions)continue
      groups[m.players].push({map:m,source:b.grid,rank:digest(['whole-contact',m.terrain])})
    }
  }
  const jobs=[]
  for(const group of Object.values(groups))group.sort((a,b)=>a.rank.localeCompare(b.rank))
  for(const [j] of groups[2].entries())for(const group of Object.values(groups))if(group[j])jobs.push(group[j])
  assert.deepEqual([groups[2].length,groups[3].length,groups[4].length,jobs.length],[108,107,108,323])
  validate(jobs.map(t=>t.map),'search')
  return {revision,split:'search',exclude:[6661],arms,jobs}
}
export function scan(M,mask,map,data){
  const g=open(map.config),seats=map.seats.map(()=>({first:{},contact:null}))
  const look=seats.map(()=>observer(M))
  try{
    assert.deepEqual([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    let previous
    for(const [j,[k,r,a]] of data.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      const t=seats[k]
      if((!previous||previous.k!==k||previous.r!==r||previous.end)&&Object.keys(t.first).length<arms.length){
        const live=g.view()
        live.config.seed=0
        const proposal=mask.wrap(v=>({next:()=>look[k](v)}))(live).next(live)
        if(proposal){
          t.contact??={offset:j,round:r,x:proposal.x}
          for(const [arm,action] of Object.entries(proposal.proposals))t.first[arm]??={offset:j,action}
        }
      }
      previous={k,r,end:a.kind==='end'}
      assert.ok(g.act(a))
    }
    assert.deepEqual(g.result(),data.result)
    return seats
  }finally{g.dispose()}
}
export function reuse(arm,first){
  if(!first[arm])return 'base'
  // Early and focus differ only if the initial intervention was an
  // additional battery. When focus acts first, the exception has ended.
  if(arm==='early'&&first.focus?.offset===first.early.offset){
    assert.deepEqual(first.focus.action,first.early.action)
    return 'focus'
  }
}
function collect(M,mask,job,dir,key,verify){
  const {map,source}=job,[stage]=stages(map.index,map.index),{i}=map
  assert.deepEqual([stage.grid,stage.plan.maps.find(t=>t.i===i)],[source,map])
  const j=stage.rows.findIndex(t=>t.i===i)
  const ref=artifact(stage,j,'base'),original=ref.one.data
  assert.deepEqual(check(M,map,ref.one,null),ref.receipt)
  const triggers=scan(M,mask,map,original),rows=[]
  for(const seat of map.seats){
    const {first,contact}=triggers[seat],old=stage.rows[j+seat]
    const results={base:terminal(original,seat)},links={base:ref.link},alias={}
    assert.deepEqual([old.i,old.seat,old.links.base,old.results.base],[i,seat,ref.link,results.base])
    for(const arm of arms){
      const from=reuse(arm,first)
      if(from){
        alias[arm]=from
        results[arm]=results[from]
        links[arm]=links[from]
        continue
      }
      const hit=first[arm]
      const {one,link}=runOne(M,mask,map,seat,arm,dir,key,controller(arm),verify,verify)
      assert.deepEqual([one.data.combat,one.orders[seat][0].offset,one.orders[seat][0].action],
        [original.combat,hit.offset,hit.action])
      assert.deepEqual(one.data.trace.slice(0,hit.offset),original.trace.slice(0,hit.offset))
      for(const e of one.orders[seat])assert.deepEqual(one.data.trace[e.offset],[seat,e.round,e.action])
      results[arm]=terminal(one.data,seat)
      links[arm]=link
    }
    rows.push({i,seat,first,contact,alias,links,results})
    console.log(JSON.stringify({i,seat,round:contact?.round,alias,wins:Object.keys(results).filter(k=>results[k].win)}))
  }
  return rows
}
export function run(limit,verify){
  const plan=deck()
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=plan.jobs.length)
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',plan,verify)
    let chain=digest(plan),count=0,played=0
    console.log(JSON.stringify({revision,limit,chain}))
    for(const [j,job] of plan.jobs.slice(0,limit).entries()){
      const {map}=job,name='map-'+(j+1),closed=existsSync(join(root,name+'.json'))
      const dir=join(root,String(map.i)),meta={chain,job,split:'search'},key=digest(meta)
      save(dir,'plan',meta,closed||verify)
      const rows=closed&&!verify?get(dir,'rows'):collect(M,mask,job,dir,key,verify)
      assert.deepEqual(rows.map(r=>[r.i,r.seat]),map.seats.map(k=>[map.i,k]))
      save(dir,'rows',rows,closed||verify)
      count+=rows.length
      played+=rows.reduce((n,t)=>n+arms.length-Object.keys(t.alias).length,0)
      const stamp={chain,key,hash:digest(rows),i:map.i,count,played}
      save(root,name,stamp,closed||verify)
      chain=digest(stamp)
      console.log(JSON.stringify({name,i:map.i,count,played}))
    }
    if(limit===plan.jobs.length)save(root,'summary',{chain,count,played},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??323),process.argv[3]==='--verify')
