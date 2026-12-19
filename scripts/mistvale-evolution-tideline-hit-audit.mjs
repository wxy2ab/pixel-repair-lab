// End-of-game diagnostics only. No part of this module is imported by a controller.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {setup} from './mistvale-evolution-tideline-hit.mjs'
import {setup as previous} from './mistvale-evolution-estuary-rescue.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

const count=(rows,f)=>rows.filter(f).length
const by=(rows,f,fn)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,v])=>[k,fn(v)]))
const min=t=>Math.min(1000,...t.own.map(e=>e.left))
export function precursor(t){
  return t.attempts.toSorted((a,b)=>min(a)-min(b)||(a.hit??99)-(b.hit??99)||b.alive-a.alive)[0]
}
export function shots(M,map,seat,one,report){
  const g=open(map.config),out=[],tr=one.data.trace
  try{
    for(const [offset,[k,round,a]] of tr.entries()){
      if(out.length>=report.own.length)break
      assert.equal(g.side,k)
      const e=report.own[out.length]
      if(offset!==e.offset){g.act(a);continue}
      assert.deepEqual([k,round,a.kind,a.id,a.target],[seat,e.round,'attack',e.attacker,e.target])
      const v=g.view(),u=v.units.find(x=>x.id===a.id),target=v.units.find(x=>x.id===a.target)
      assert.equal(target.hp,e.hp)
      const same=out.filter(z=>z.round===round&&z.target===e.target)
      const provision=!!v.bag.skyhorn,craft=!!M.v11Orders.craft(v,'skyhorn',0)
      const funds=M.v11Orders.funds(v),ready=M.economy.has(v,0,'sanctum',1,4)
      const fromHP=u.hp,skill=u.training?.skill??'',gear=u.gear??'',brew=u.tonic?.item??''
      g.act(a)
      const hp=g.s.units.find(x=>x.id===e.attacker)?.hp??0
      assert.equal(g.s.units.find(x=>x.id===e.target)?.hp??0,e.left)
      out.push({...e,fromHP,survive:hp>0,provision,craft,ready,funds,
        same:same.some(z=>z.attacker===e.attacker),pair:same.some(z=>z.attacker!==e.attacker),
        skill,gear,brew})
    }
    assert.equal(out.length,report.own.length)
    return out
  }finally{g.dispose()}
}
export function difference(old,newer,seat){
  const left=old.data.trace,right=newer.data.trace
  for(let offset=0;offset<Math.min(left.length,right.length);offset++){
    if(JSON.stringify(left[offset])===JSON.stringify(right[offset]))continue
    const [actor,round,before]=left[offset],[k,r,after]=right[offset]
    assert.deepEqual([actor,round],[seat,r])
    assert.equal(k,seat)
    return {offset,round,before,after}
  }
  assert.deepEqual(left,right)
  return null
}
function stats(rows){
  const hs=rows.filter(r=>r.events.length),first=hs.map(r=>r.events[0])
  const close=hs.map(r=>r.events.toSorted((a,b)=>a.left-b.left)[0])
  return {n:rows.length,hit:hs.length,kills:count(hs,t=>t.kills),win:count(rows,t=>t.won),
    same:count(hs,t=>t.events.some(e=>e.same)),pair:count(hs,t=>t.events.some(e=>e.pair)),
    firstHorn:count(first,t=>t.provision),firstSurvive:count(first,t=>t.survive),
    closeHorn:count(close,t=>t.provision),closeCanCraft:count(close,t=>t.craft),
    closeShort:count(close,t=>t.funds<50),closeNoSanctum:count(close,t=>!t.ready),
    closeDied:count(close,t=>!t.survive),closeShots:by(close,t=>Math.floor(t.left/10)*10,t=>t.length),
    start:by(first,t=>t.round,t=>t.length)}
}
export function audit(verify=false){
  const {key,dir,plan}=setup(),old=previous(),from=join(dir,'budget-4'),source=get(from,'rows')
  const s=get(from,'summary'),base=join(old.dir,'failures',plan.fault),faults=get(base,'rows')
  assert.deepEqual([s.key,s.hash,get(base,'summary').hash],[key,digest(source),digest(faults)])
  const inputs={key,revision:version([import.meta.url]),summary:digest(s)}
  const id=digest(inputs),out=join(dir,'audit',id),closed=verify||existsSync(join(out,'summary.json'))
  write(out,'plan',inputs,closed)
  const rows=[],M=native()
  const csv=[['map','seat','players','arm','from','round','offset','prior','next','shots','repeated','pair','kills','win','rounds','losses','hash']]
  for(const t of source){
    const {map,seat,combat,seen}=plan.tasks[t.idx],known=new Set(seen)
    const f=faults.find(z=>z.i===t.i&&z.seat===seat)
    const b=precursor(f),prior=verified(old.dir,old.key,map,seat,b.name).one
    assert.deepEqual([prior.data.combat,prior.data.hash],[combat,b.hash])
    const r={i:t.i,index:t.index,seat,players:t.players,fog:f.fog,reason:f.reason}
    rows.push({...r,arm:'prior',from:b.name,hash:b.hash,kills:0,won:false,events:shots(M,map,seat,prior,b)})
    let best=0
    for(const a of t.paid){
      const {arm,report,result}=a,{one,link}=verified(dir,key,map,seat,arm)
      assert.deepEqual([link,one.data.hash,one.data.combat,a.duplicate],[a.link,result.hash,combat,known.has(result.hash)])
      known.add(result.hash)
      if(result.win&&(!best||improves(t.paid[best-1].result,result)))best=a.n
      const diff=difference(prior,one,seat),events=shots(M,map,seat,one,report)
      rows.push({...r,arm,from:b.name,hash:result.hash,diff,kills:report.kills,won:result.win,events})
      const fmt=x=>x?[x.kind,x.op,x.item??x.type??x.id].filter(y=>y!==undefined).join('/'):''
      csv.push([t.i,seat,t.players,arm,b.name,diff?.round??'',diff?.offset??'',fmt(diff?.before),fmt(diff?.after),
        events.length,+events.some(e=>e.same),+events.some(e=>e.pair),report.kills,+result.win,result.rounds,result.losses,result.hash])
    }
    assert.equal(best,t.best)
  }
  const trials=rows.filter(r=>r.arm!=='prior')
  const summary={id,hash:digest(rows),different:count(trials,t=>t.diff),byArm:by(rows,t=>t.arm,stats),
    byPlayers:by(source,t=>t.players,ts=>({n:ts.length,wins:count(ts,t=>t.best),newKill:count(ts,t=>t.paid.some(a=>a.report.kills))})),
    winDouble:stats(trials.filter(t=>t.won)),csv:table(out,'differences',csv,closed)}
  write(out,'rows',rows,closed)
  write(out,'summary',summary,closed)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)audit(process.argv.includes('--verify'))
