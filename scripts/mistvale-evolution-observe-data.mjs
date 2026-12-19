// A decision is observed immediately BEFORE the first action that can
// change. Replaying past orders is sufficient; no branch is spliced.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {training} from './mistvale-evolution-routing-data.mjs'
import {home as routing,load,readPanel} from './mistvale-evolution-routing-games.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {selector} from './mistvale-evolution-routing-policy.mjs'
import {budget} from './mistvale-evolution-observe-budget.mjs'
import {space} from './mistvale-evolution-observe-space.mjs'
import {decide} from './mistvale-evolution-observe-policy.mjs'

export const home=join(root,'training/mistvale/evolution/observe')
export const code=version([import.meta.url,...['observe-budget','observe-space','observe-policy',
  'routing-policy','routing-games','routing-data','known-forts','fork-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function reference(){
  const folder=join(routing,'models/through-1'),model=read(join(folder,'model.json'))
  const summary=read(join(folder,'summary.json'))
  assert.equal(summary.model,digest(model))
  assert.equal(summary.through,1)
  return model
}
export function atPoints(M,{proof:{row},base},points,fn){
  if(!points.length)return []
  const ordered=[...points].sort((a,b)=>a.offset-b.offset)
  const game=open(row.config)
  try{
    game.s.rng=game.s.rng>>>0
    assert.equal(base.combat,game.s.rng)
    assert.equal(base.hash,traceHash(base.trace))
    assert.equal(base.terrain,row.terrain)
    assert.equal(base.terrain,digest(M.mapOf(game.view()).tiles))
    let cursor=0
    return ordered.map(p=>{
      assert.ok(Number.isSafeInteger(p.offset)&&p.offset>=cursor&&p.offset<base.trace.length)
      while(cursor<p.offset){
        const [k,r,a]=base.trace[cursor++]
        assert.equal(game.side,k)
        assert.equal(game.s.round,r)
        game.act(a)
      }
      assert.equal(game.s.phase,'playing')
      assert.equal(game.side,row.seat)
      assert.equal(base.trace[cursor][0],row.seat)
      assert.equal(game.s.round,p.round)
      const v=game.view()
      v.config.seed=0
      return fn(v,p)
    })
  }finally{game.dispose()}
}
export function observeVote(M,live,menu,model){
  let result
  const policy=decide(M,model,shared(model.shared),()=>live,space,budget,selector,t=>{result=t})
  const chosen=policy(menu.kind,menu.plans,0)
  assert.ok(result)
  assert.equal(chosen,result.use?menu.choice:0)
  return result
}
function record(M,item,control,model){
  const {base,proof}=control
  const {menu,i,id,seat,players,group}=item
  assert.equal(proof.row.seat,seat)
  assert.equal(base.hash,item.base.hash)
  const vote=shared(model.shared)
  const m=base.menus.find(t=>vote(t.kind,t.plans))
  assert.equal(!!m,!!menu)
  const pair={id,i,seat,players,group,terrain:base.terrain,base:item.base,shared:item.shared}
  if(!m){
    assert.deepEqual(item.base,item.shared)
    return {...pair,menu:null,x:null}
  }
  assert.deepEqual({kind:m.kind,plans:m.plans,choice:vote(m.kind,m.plans)},menu)
  const [observation]=atPoints(M,control,[m],live=>observeVote(M,live,menu,model))
  return {...pair,menu,round:m.round,offset:m.offset,x:observation.x}
}
export function extract(split,index){
  assert.ok(['river','search','dev'].includes(split))
  const M=runtime(),restore=installKnownForts(M)
  try{
    const {shared:prior}=reference()
    const model={shared:prior,gate:{version:2,terms:{},margin:0}}
    if(split==='river'){
      assert.equal(index,7)
      const items=training(),db=source('7',{worker:true})
      const rows=db.tasks.map((task,j)=>record(M,items[j],db.load(task),model))
      return {split,index,code,origin:digest([db.key,items]),rows}
    }
    const {env,book}=readPanel(split,index)
    assert.equal(digest(env.config.policy),digest(prior))
    const rows=env.input.tasks.map((task,j)=>{
      const {row,data}=load(env,task)
      assert.deepEqual(row,book.rows[j])
      return record(M,row,{proof:env.input.load(task),base:data.base},model)
    })
    return {split,index,code,origin:digest([book.key,book.hash]),rows}
  }finally{restore()}
}

export function disjoint(rows,additional=[]){
  const terrain=new Map(),boards=new Map(),seats=new Set()
  for(const r of [...rows,...additional]){
    const {id,seat,players}=r
    assert.ok(typeof id==='string'&&typeof r.terrain==='string'&&r.terrain.length===64)
    assert.ok([2,3,4].includes(players)&&Number.isInteger(seat)&&seat>=0&&seat<players)
    if(terrain.has(r.terrain))assert.equal(terrain.get(r.terrain),id,'Terrain appeared on two different maps')
    if(boards.has(id))assert.equal(boards.get(id),r.terrain,'Changed terrain for one map')
    assert.ok(!seats.has(id+'/'+seat),'Duplicate physical seat')
    terrain.set(r.terrain,id)
    boards.set(id,r.terrain)
    seats.add(id+'/'+seat)
  }
  return terrain.size
}
export function archive(split,index,verify=false){
  const batch=extract(split,index)
  const n=disjoint(batch.rows)
  assert.equal(n,split==='river'?128:36)
  const book={...batch,hash:digest(batch.rows)}
  write(join(home,'input',code),split+'-'+index,book,verify)
  console.log(JSON.stringify({split,index,maps:n,seats:batch.rows.length,decisions:batch.rows.filter(r=>r.x).length}))
  return book
}
