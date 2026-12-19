// Regenerate on top of an exact archive-extra cut. Keep references and
// aliases separate from new receipts and count repeated traces only once.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {project as extra} from './mistvale-evolution-inlet-archive-extra.mjs'
import {combine} from './mistvale-evolution-inlet-contact-index.mjs'
import {summarize} from './mistvale-evolution-inlet-coverage.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {gather,sealed} from './mistvale-evolution-inlet-archive-mix-source.mjs'

export const root=join(home,'..','inlet-archive','mix')
const revision=digest([import.meta.url,'./mistvale-evolution-inlet-archive-mix-source.mjs'].map(k=>
  readFileSync(new URL(k,import.meta.url),'utf8').replaceAll('\r\n','\n')))
const id=(i,seat)=>i+'/'+seat
const eq=assert.deepEqual
const sum=(rows,f)=>rows.reduce((n,r)=>n+Number(f(r)),0)
function counts(ts){
  return {attempts:ts.length,unique:sum(ts,t=>t.weight),wins:sum(ts,t=>t.weight&&t.y.win),
    timeout:sum(ts,t=>t.y.timeout),local:sum(ts,t=>t.local),
    newBest:sum(ts,t=>t.kept),strict:sum(ts,t=>t.beats.length>0)}
}
const certify=r=>r.frontier.map(hash=>{
  const {stream,label}=r.attempts.find(a=>a.hash===hash),{rounds,losses}=r.traces.find(t=>t.hash===hash)
  return {stream,label,rounds,losses,hash}
})
export function compare(before,after){
  eq([before.i,before.seat],[after.i,after.seat])
  const old=certify(before),next=certify(after)
  const dropped=old.filter(y=>!after.frontier.includes(y.hash))
  const added=next.filter(y=>!before.frontier.includes(y.hash))
  const rescued=!old.length&&!!next.length
  const strict=dropped.length>0
  const tradeoff=added.some(y=>!old.some(b=>b.losses===y.losses&&b.rounds===y.rounds))
  const effect=rescued?'rescued':strict?'improved':tradeoff?'tradeoff':added.length?'tie':'unchanged'
  return {i:before.i,seat:before.seat,effect,old,next}
}
export function extend(data,load){
  const maps=new Map(data.maps.map(m=>[m.i,m]))
  const previous=new Map(data.records.map(r=>[id(r.i,r.seat),r])),table=new Map(previous)
  const lookup=(m,seat)=>{
    const row=previous.get(id(m.i,seat)),map=maps.get(m.i)
    eq([map.terrain,map.players],[m.terrain,m.players])
    assert.ok(row&&m.seats.includes(seat))
    return row
  }
  const all=[],touched=new Set()
  function add(map,seat,entry,extra){
    const k=id(map.i,seat),old=lookup(map,seat),row=table.get(k)
    assert.ok(!row.attempts.some(a=>a.link===entry.link),'Repeated receipt')
    const next=combine(row,[entry]),a=next.attempts.at(-1)
    const beats=old.traces.filter(y=>old.frontier.includes(y.hash)&&improves(y,entry.y)).map(y=>y.hash)
    all.push({i:map.i,seat,...a,y:entry.y,...extra,beats})
    table.set(k,next)
    touched.add(k)
  }
  const evidence=load(lookup,add)
  for(const a of all){
    const r=table.get(id(a.i,a.seat))
    a.kept=!!a.weight&&r.frontier.includes(a.hash)
    if(!a.kept)a.beats=[]
  }
  const records=[...table.values()],pending=records.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  const changes=[...touched].map(k=>compare(previous.get(k),table.get(k)))
  const before=data.summary.stats,stats=summarize(records)
  const effects=Object.fromEntries([...Map.groupBy(changes,t=>t.effect)].map(([k,v])=>[k,v.length]))
  const byStream=Object.fromEntries([...Map.groupBy(all,t=>t.stream)].map(([k,v])=>[k,counts(v)]))
  eq([stats.maps,stats.seats,stats.attempts-before.attempts,stats.unique-before.unique,stats.wins-before.wins,
    before.pending-stats.pending],[before.maps,before.seats,all.length,sum(all,t=>t.weight),
    sum(all,t=>t.weight&&t.y.win),effects.rescued??0])
  return {records,pending,changes,additions:all,evidence,before,stats,effects,byStream}
}
export function project({base,cut,pages=sealed()}={}){
  const data=extra({base,cut})
  const result=extend(data,(lookup,add)=>gather(pages,lookup,add))
  const {records,pending,changes,additions,evidence,before,stats,effects,byStream}=result
  const plan={revision,split:'search',usage:'offline-only',base:data.summary.base,cut:data.summary.cut,
    parent:data.summary.key,original:digest(data.records),pages,evidence,
    additions:digest(additions),changes:digest(changes)}
  eq(plan.original,data.summary.records)
  const summary={key:digest(plan),parent:plan.parent,pages,controls:sum(evidence.mix.pages,t=>t.controls),
    aliases:sum(evidence.mix.pages,t=>t.aliases),before,stats,effects,byStream,
    records:digest(records),pending:digest(pending)}
  return {...data,records,changes,pending,additions,summary,plan}
}
export function snapshot(key){
  if(key!==undefined)assert.match(key,/^[0-9a-f]{64}$/)
  const args=key?get(join(root,key),'plan'):{}
  const data=project(args),dir=join(root,data.summary.key)
  if(key)eq(key,data.summary.key)
  for(const k of ['plan','summary','additions','changes','pending'])save(dir,k,data[k],!!key)
  return data.summary
}
if(import.meta.main){
  const [op,key,...rest]=process.argv.slice(2)
  assert.ok(!rest.length&&(!op||op==='--verify'&&key||op==='--snapshot'&&!key))
  console.log(JSON.stringify(op?snapshot(key):project().summary))
}
