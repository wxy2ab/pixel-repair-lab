// Post hoc annotation only. No function in the decision code imports
// this module. Private outcomes only measure which sides actually met.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
const add=(o,k,n=1)=>{o[k]=(o[k]??0)+n}
export function observe(M,job,data){
  const {seat,config}=job.proof.row,g=open(config)
  const seen=new Set(),remain=new Map(),n=config.races.length
  const rows=[],leaders=[],deaths=[]
  let round,rec
  try{
    for(const [index,[k,r,a]]of data.trace.entries()){
      assert.deepEqual([k,r],[g.side,g.s.round])
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remain.get(k)!==r){
        g.remnantTurns[k]++
        remain.set(k,r)
      }
      if(round!==r){
        round=r
        rec={r,attacks:{},damage:{},dead:{},alive:Array(n).fill(0),hp:Array(n).fill(0),lord:Array(n).fill(0)}
        rows.push(rec)
        for(const u of g.s.units){
          if(u.hp<=0||u.guard||u.side>=n)continue
          const s=(u.side+k)%n
          rec.alive[s]++
          rec.hp[s]+=u.hp
          if(u.type==='leader')rec.lord[s]=u.hp
        }
      }
      const combat=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
      const get=id=>g.s.units.find(t=>t.id===id)
      const target=combat&&get(a.target),actor=combat&&get(a.id)
      const event=target&&actor&&target.side>0&&target.side<n&&!target.guard&&!actor.guard&&
        {index,r,k,to:(k+target.side)%n,id:a.id,target:a.target,kind:a.kind,hp:target.hp,own:actor.hp,
          unit:target.type,type:actor.type}
      assert.ok(g.act(a))
      if(!event)continue
      const {to,id,unit,type}=event
      const after=get(a.target)?.hp??0,left=get(id)?.hp??0
      const pair=k+'>'+to,reverse=to+'>'+k
      add(rec.attacks,pair)
      add(rec.damage,pair,event.hp-after)
      add(rec.damage,reverse,event.own-left)
      if(!after)add(rec.dead,pair)
      if(!left)add(rec.dead,reverse)
      const hit={...event,after,left}
      if(!after||!left)deaths.push(hit)
      if(unit==='leader'||type==='leader'&&!left)leaders.push(hit)
    }
    assert.deepEqual(g.result(),data.result)
    return {seat,config:{players:n,fog:!!config.fog},rows,leaders,deaths,hash:data.hash,result:data.result}
  }finally{g.dispose()}
}
export function aggregate(rows,start,end){
  const out={attacks:{},damage:{},dead:{}}
  for(const t of rows)if(t.r>=start&&t.r<=end){
    for(const k of Object.keys(out))for(const [name,n]of Object.entries(t[k]))add(out[k],name,n)
  }
  return out
}
