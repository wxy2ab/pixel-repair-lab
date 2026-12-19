// Only SEARCH receipts. Observation and outcome passes are separate.
// The live evaluator receives neither the replay nor the labels.
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {load,readTrial,outcome,output} from './mistvale-evolution-inlet-ford-strike-audit.mjs'
import {root,arms} from './mistvale-evolution-inlet-ford-strike.mjs'
import {createRisk} from './mistvale-evolution-inlet-crown-fog.mjs'
const eq=assert.deepEqual
const revision=digest([import.meta.url,'./mistvale-evolution-inlet-crown-fog.mjs'].map(n=>digest(readFileSync(new URL(n,import.meta.url),'utf8'))))
export const folder=join(home,'../inlet-crown-fog',revision)
function forecast(M,mask,map,seat,one){
  const game=open(map.config),risk=createRisk(M)
  const {offset,value:{choice:p}}=one.observations[0]
  let round=-1
  try{
    eq([game.s.rng>>>0,digest(M.mapOf(game.view()).tiles)],[one.data.combat,map.terrain])
    for(const [j,[k,r,a]] of one.data.trace.entries()){
      eq([game.side,game.s.round],[k,r])
      if(k===seat&&r!==round){
        round=r
        const live=game.view();live.config.seed=0
        const result=mask.wrap(v=>({next(){
          risk.observe(v)
          if(j!==offset)return
          const s=M.v4Visible(v),u=s.units.find(t=>!t.side&&t.id===p.id)
          const to={x:p.x,y:p.y,z:0,id:u.id}
          const before=risk.risk(v,u),after=risk.risk(v,to)
          const visible=s.units.filter(t=>(!s.fog||M.explored(s,t))&&t.side&&t.hp>0&&!t.z&&!t.guard&&!t.transport)
          eq(after.visible,visible.length)
          const gaps=visible.map(t=>{
            const stats=M.stats(t),distance=M.distance(t,to)
            return {id:t.id,distance,normal:stats.mp+stats.reach,excess:distance-stats.mp-stats.reach}
          })
          return {round,offset,to,before,after,gaps}
        }}))(live).next(live)
        if(result)return result
      }
      assert.ok(j<offset&&game.act(a))
    }
    assert.fail('No activation')
  }finally{game.dispose()}
}
function labels(M,map,seat,one,view,actual){
  const {data}=one,game=open(map.config)
  const {offset,to,gaps}=view
  const paths=new Map(),hits=[]
  const path=id=>{if(!paths.has(id))paths.set(id,[]);return paths.get(id)}
  try{
    let replied=false
    for(const [j,[k,r,a]] of data.trace.entries()){
      eq([game.side,game.s.round],[k,r])
      if(k===seat&&replied)break
      // Labels only, after forecast() has returned. The true order area
      // matters because a March recipient need not be the order issuer.
      if(j>offset+1&&k!==seat){
        replied=true
        if(a.kind==='move')path(a.id).push({j,type:'move',x:a.x,y:a.y})
        if(a.kind==='order'&&a.order==='march'){
          for(const u of M.recipients(game.s,a.id,a.order))path(u.id).push({j,type:'march',issuer:a.id})
        }
        if(a.kind==='attack'&&a.target===to.id){
          const visible=gaps.find(t=>t.id===a.id)
          const commands=[...path(a.id),{j,type:'attack'}]
          const march=commands.some((q,l)=>q.type==='march'&&commands.slice(0,l).some(t=>t.type==='move')&&
            commands.slice(l+1).some(t=>t.type==='move'))
          hits.push({j,id:a.id,kind:!visible?'hidden':visible.excess<=0?'direct':visible.excess<=3?'march':'further',
            visible:visible??null,march,commands})
        }
      }
      const events=game.act(a)
      assert.ok(events)
      if(j>=offset+1&&events.some(t=>t.kind==='death'&&t.id===to.id))break
    }
    eq(hits.map(t=>t.id),actual.attacks)
    return hits
  }finally{game.dispose()}
}
const count=(rows,f)=>rows.filter(f).length
export function report(rows){
  const hits=rows.flatMap(t=>t.hits),n=rows.length
  const mark=(q,y)=>{
    const tp=count(rows,t=>q(t)&&y(t)),flag=count(rows,q),positive=count(rows,y)
    return {flag,positive,tp,fp:flag-tp,miss:positive-tp,tn:n-flag-positive+tp}
  }
  return {n,hit:count(rows,t=>t.hits.length>0),died:count(rows,t=>t.died),
    attacked:hits.length,from:Object.fromEntries(['direct','march','hidden','further'].map(k=>[k,count(hits,h=>h.kind===k)])),
    stride:count(hits,h=>h.march),march:mark(t=>t.after.march>0,t=>t.hits.some(h=>h.kind==='march')),
    fog:mark(t=>t.after.exposure>=.5,t=>t.hits.some(h=>h.kind==='hidden')),
    extra:mark(t=>t.after.extra>=1,t=>t.hits.some(h=>h.kind!=='direct')),
    pile:mark(t=>t.after.total>=4,t=>t.hits.length>=2),simple:mark(t=>t.after.direct>=4,t=>t.hits.length>=2),
    lethal:mark(t=>t.after.total>=4,t=>t.died),near:mark(t=>t.after.edge<=4,t=>t.hits.some(h=>h.kind==='hidden'))}
}
export function audit(verify=false){
  const {plan,key,rows,jobs}=load()
  eq([plan.split,jobs.length,rows.length],['search',24,48])
  const seal=get(root,'summary'),old=get(output,'summary'),archive=get(output,'all')
  eq([seal.key,old.key,old.all],[key,key,digest(archive)])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const records=[],unique=new Map()
  try{
    for(const {map,group,j} of jobs){
      const ref=artifact(group,j,'base')
      for(const seat of map.seats){
        const row=rows.find(t=>t.i===map.i&&t.seat===seat)
        eq([row.source,row.base],[ref.link,terminal(ref.one.data,seat)])
        for(const arm of arms){
          const q=row[arm],one=readTrial(map,key,seat,arm,q,ref.one.data)
          if(!q.orders)continue
          eq(q.orders,2)
          const k=[row.i,seat,one.data.hash,one.observations[0].offset].join('/')
          const recorded=archive.find(t=>t.i===map.i&&t.seat===seat&&t.arm===arm)
          eq([recorded.link,recorded.hash],[q.link,one.data.hash])
          if(!unique.has(k)){
            const view=forecast(M,mask,map,seat,one)
            const actual=outcome(map,seat,one)
            eq(actual,recorded.result)
            const hits=labels(M,map,seat,one,view,actual)
            const {round,offset,to,before,after}=view
            unique.set(k,{id:k,i:map.i,seat,fog:map.config.fog,round,offset,to,before,after,
              hits,incoming:actual.incoming,died:actual.died,rout:actual.eliminated,arms:[]})
          }
          const r=unique.get(k)
          r.arms.push({arm,link:q.link,category:recorded.category})
          records.push({...r,arm})
        }
      }
    }
  }finally{mask.close();undo()}
  const items=[...unique.values()]
  const byArm=Object.fromEntries(arms.map(k=>[k,report(records.filter(t=>t.arm===k))]))
  const summary={revision,key,seal:digest(seal),audit:digest(old),split:'search',maps:24,seats:48,trials:144,
    active:records.length,hash:digest(items),byArm,unique:report(items),unseen:items.filter(t=>t.hits.some(h=>h.kind==='hidden')).map(t=>t.id)}
  save(folder,'records',items,verify)
  save(folder,'summary',summary,verify)
  console.log(folder,JSON.stringify(summary.unique),JSON.stringify(summary.byArm.brace))
  return {summary,items}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  audit(process.argv.includes('--verify'))
}
