// Portable comparison records use actual first unequal orders. The
// schedule, the proposed role and the final action need not agree.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {book as shop} from './mistvale-evolution-ledger-games.mjs'
import {burst} from './mistvale-evolution-ledger-burst.mjs'
import {book as guard} from './mistvale-evolution-truce-games.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {get,design,baseline} from './mistvale-evolution-pivot-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {id,home} from './mistvale-evolution-toll-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const revision=version([import.meta.url,...['ledger-games','ledger-burst','truce-games','truce-frames',
  'fork-play','pivot-source','toll-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function diff(base,other,seat){
  const j=other.findIndex((a,k)=>!isDeepStrictEqual(a,base[k]))
  if(j===-1){assert.equal(base.length,other.length);return null}
  const [u,r,before]=base[j],[v,h,after]=other[j]
  assert.deepEqual([u,v,r],[seat,seat,h])
  return {offset:j,round:r,before,after}
}
export function card(old,data,seat,score,name,planned){
  assert.deepEqual([data.terrain,data.combat],[old.terrain,old.combat])
  assert.deepEqual(terminal(data,seat),score)
  const first=diff(old.trace,data.trace,seat)
  const group={}
  let moves=0,hits=0
  for(const [k,r,a] of data.trace){
    if(k!==seat)continue
    if(a.kind==='move'){moves++;continue}
    if(a.kind==='attack'){hits++;continue}
    if(!['hireHero','recruit','economy','use','order'].includes(a.kind))continue
    const label=a.kind==='economy'?a.op:a.kind
    const row=group[label]??={}
    const key=a.hero??a.type??a.item??a.order??a.resource??'_'
    row[key]=(row[key]??0)+1
  }
  return {name,planned,first,...score,moves,hits,group}
}
export function summary(rows){
  const out={}
  for(const [name,subset] of Map.groupBy(rows,t=>t.town?'limited':'open')){
    const opening=subset.filter(t=>t.six),contact=subset.filter(t=>t.meeting)
    const counts=ts=>[ts.filter(t=>t.original.win).length,ts.length]
    const cut=(ts,fn)=>[counts(ts.filter(t=>fn(t))),counts(ts.filter(t=>!fn(t)))]
    const metrics=ts=>({pairs:cut(ts,t=>t.six.change.partners>=2),covered:cut(ts,t=>t.six.cover>0),
      gold:cut(ts,t=>t.six.gold>=25),multiple:cut(ts,t=>t.six.fronts>=2)})
    out[name]={all:counts(subset),six:counts(opening),meet:counts(contact),...metrics(opening),
      byPlayers:[2,3,4].map(n=>metrics(opening.filter(t=>t.players===n))),
      near:cut(contact,t=>t.meeting.direct>0||t.meeting.urgent),
      numbers:cut(contact,t=>t.meeting.army>=t.meeting.enemies),
      medic:cut(contact,t=>t.meeting.heal>0)}
  }
  return out
}
export function run(verify=false){
  const f=frames(),fetch=input(),sources=[f.key]
  const entries=new Map(f.rows.map(s=>[id(s),{frames:s.frames,plans:[]}]))
  function consume(g,start){
    sources.push([g.key,g.summary.hash])
    for(const t of g.rows)for(const [arm,x] of Object.entries(t.trials)){
      const file=join(g.dir,arm,t.i+'-'+t.seat+'.json.gz')
      entries.get(id(t)).plans.push({file,link:x.link,name:arm+(start??''),score:t.results[arm],
        planned:start??t.point.round})
    }
  }
  for(let n=33;n<=42;n++){consume(shop(n));consume(guard(n))}
  for(const n of [6,7])consume(burst(n),n)
  const plan={revision,sources},key=digest(plan),dir=join(home,'compare',key)
  write(dir,'plan',plan,verify)
  const rows=[]
  for(let index=33;index<=42;index++)for(const t of design(index).tasks){
    const {i,seat,players}=t,{frames:positions,plans}=entries.get(id(t))
    const old=baseline(t,fetch(t)).data
    const original=card(old,old,seat,t.source,'base',null)
    const cards=plans.map(({file,name,planned,score,link})=>{
      const v=packed(file)
      assert.equal(v.link,link)
      assert.equal(digest([v.request,v.game]),link)
      return card(old,v.game.data,seat,score,name,planned)
    })
    const six=positions.find(t=>t.p.round===6)?.p??null
    const meeting=positions.find(t=>t.p.urgent||t.p.firing)?.p??null
    const {fog,town}=positions[0].p
    rows.push({index,i,seat,players,town,fog,original,cards,six,meeting})
  }
  const all=rows.flatMap(t=>t.cards)
  const stats={key,hash:digest(rows),count:all.length,actual:all.filter(c=>c.first).length,
    later:all.filter(c=>c.first&&c.planned<c.first.round).length,situations:summary(rows)}
  for(const [k,v] of Object.entries({rows,summary:stats}))write(dir,k,v,verify)
  console.log(key,stats.count,stats.actual,stats.later)
  return {dir,stats,rows}
}
export function compare(key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(home,'compare',key),plan=get(dir,'plan')
  assert.equal(plan.revision,revision)
  assert.equal(digest(plan),key)
  const stats=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(stats.key,key)
  assert.equal(stats.hash,digest(rows))
  return {dir,stats,rows}
}
if(import.meta.main)run(process.argv.includes('--verify'))
