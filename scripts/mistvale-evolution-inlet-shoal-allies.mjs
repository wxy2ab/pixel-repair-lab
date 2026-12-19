// SEARCH-only public prefix audit. Each physical base is replayed once,
// through R5 only when the existing window panel covers the map.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {existsSync} from 'node:fs'
import {home,grid,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as starts,read as opening} from './mistvale-evolution-inlet-shoal-board.mjs'
import {root as later,read as fifth} from './mistvale-evolution-inlet-shoal-window.mjs'
import {audit,teams,keys,corrected} from './mistvale-evolution-inlet-shoal-allies-view.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-allies.mjs')])
export const root=join(home,'..','inlet-shoal-allies',revision)
const eq=assert.deepEqual
function source(index){
  assert.ok(Number.isInteger(index)&&index>=184&&index<=210)
  const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid),plan=get(dir,'plan')
  eq([digest(plan),plan.config.split,plan.index],[stamp.grid,'search',index])
  const wanted=new Map(),refs=[]
  for(const [round,base,read] of [[1,starts,opening],[5,later,fifth]]){
    const page=get(base,'page-'+index),seal=get(base,'summary')
    eq(digest(page),seal.pages[index-184].key)
    refs.push(digest(page))
    for(const [j,row] of read(index).entries()){
      const {i,seat,x}=row,p=page.refs[j]
      eq([p.i,p.seat],[i,seat])
      const {offset,prefix}=round===1?p:row
      wanted.set([i,seat,round].join('/'),{offset,prefix,x,link:round===1?p.link:p.links.base})
    }
  }
  return {dir,plan,grid:stamp.grid,wanted,refs}
}
function collect(M,mask,index){
  const s=source(index),rows=[]
  const observe=mask.wrap(v=>({next:()=>teams(M,v)}))
  for(const m of s.plan.maps){
    if(m.players===2)continue
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
    const a=artifact(s,s.plan.tasks.findIndex(t=>t.i===m.i),'base')
    const d=a.one.data,g=open(m.config),live=new Map()
    const key=(seat,r)=>[m.i,seat,r].join('/')
    const rounds=s.wanted.has(key(0,5))?[1,5]:[1]
    try{
      eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),d.repairs,a.receipt.hash],[d.combat,m.terrain,[],d.hash])
      for(const [offset,[k,r,order]] of d.trace.entries()){
        if(r>rounds.at(-1))break
        eq([g.side,g.s.round],[k,r])
        const id=key(k,r)
        if(rounds.includes(r)&&!live.has(id)){
          const v=g.view()
          v.config.seed=0
          live.set(id,{team:observe(v).next(v),offset,prefix:digest(d.trace.slice(0,offset))})
          if(live.size===m.players*rounds.length)break
        }
        assert.ok(g.act(order))
      }
      for(const r of rounds)for(const seat of m.seats){
        const id=key(seat,r),{team=null,offset=null,prefix=null}=live.get(id)??{}
        const ref=s.wanted.get(id),{x}=ref
        eq([offset,prefix,!!team,a.link],[ref.offset,ref.prefix,!!x,ref.link])
        const fixed=corrected(x,team)
        const evidence=team?audit(team):null
        if(team)eq(keys.map(k=>fixed[k]),keys.map(k=>evidence.same[k]))
        rows.push({index,i:m.i,players:m.players,seat,r,fog:m.config.fog,offset,prefix,team,...evidence})
      }
    }finally{g.dispose()}
  }
  eq([rows.filter(t=>t.r===1).length,rows.filter(t=>t.r===5).length],[84,70])
  return {revision,index,grid:s.grid,refs:s.refs,rows}
}
export function summarize(rows){
  const ready=rows.filter(t=>t.team),affected=ready.filter(t=>t.disputed.length)
  return {n:rows.length,active:ready.length,affected:affected.length,maps:new Set(affected.map(t=>t.i)).size,
    fields:Object.fromEntries(keys.map(k=>{
      const subset=affected.filter(t=>t.merged[k]>t.same[k])
      return [k,{rows:subset.length,excess:subset.reduce((n,t)=>n+t.merged[k]-t.same[k],0)}]
    }))}
}
export function read(index,r){
  assert.ok([1,5].includes(r))
  const s=source(index),data=get(root,''+index),seal=get(root,'summary')
  eq([data.revision,data.refs,data.grid,digest(data)],[revision,s.refs,s.grid,seal.pages[index-184].hash])
  const states=new Map(data.rows.filter(t=>t.r===r).map(t=>[[t.i,t.seat].join('/'),t.team]))
  return (r===1?opening:fifth)(index).map(t=>{
    if(t.x?.players===2)return t
    const key=[t.i,t.seat].join('/')
    if(!states.has(key)){assert.ok(!t.x);return t}
    return {...t,x:corrected(t.x,states.get(key))}
  })
}
export function run(verify){
  const plan={revision,split:'search',indices:[184,210],players:[3,4],rounds:[1,5],keys,
    opening:digest(get(starts,'summary')),later:digest(get(later,'summary'))}
  save(root,'plan',plan,verify)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const pages=[],all=[]
  try{
    for(let index=184;index<=210;index++){
      const page=verify||!existsSync(join(root,index+'.json'))?collect(M,mask,index):get(root,''+index)
      eq([page.index,page.revision],[index,revision])
      save(root,''+index,page,verify)
      pages.push({index,hash:digest(page)})
      all.push(...page.rows)
      console.log(index,...[1,5].map(r=>summarize(all.filter(t=>t.r===r)).affected))
    }
    const changed=all.filter(t=>t.disputed?.length)
    const summary={plan:digest(plan),pages,changed:digest(changed),stats:[1,5].map(r=>{
      const rs=all.filter(t=>t.r===r)
      const by=k=>Object.fromEntries([...Map.groupBy(rs,t=>t[k])].map(([g,ts])=>[g,summarize(ts)]))
      return {r,all:summarize(rs),players:by('players'),fog:by('fog')}
    })}
    save(root,'changed',changed,verify)
    save(root,'summary',summary,verify)
    console.log(JSON.stringify({root,key:digest(summary),stats:summary.stats.map(t=>t.all)}))
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
