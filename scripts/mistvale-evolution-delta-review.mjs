// Training archive only. Do not let targeted retries affect the balanced comparison.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {groups} from './mistvale-evolution-delta-rank-policy.mjs'

const key='4b5164f31d346989c05d600a134b2ac77a5d0d5089784ac170531b0b35efa33c'
const base=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const dir=join(base,'delta','outcomes',key)
const hash=s=>createHash('sha256').update(s).digest('hex')
export const names=['base',...groups.raid,...groups.guard]
const fixed=Object.values(groups).flat()
const count=(xs,test)=>xs.filter(test).length
const byId=t=>t.map+'/'+t.seat
const csv=s=>s.trimEnd().split(/\r?\n/).map(r=>r.split(','))
function parse(s){
  const [fields,...rows]=csv(s)
  assert.equal(fields.join(','),'batch,map,seat,players,stage,name,win,timeout,rounds,losses,hash,link')
  return rows.map(r=>{
    assert.equal(r.length,fields.length)
    const t=Object.fromEntries(fields.map((k,i)=>[k,[0,1,2,3,6,7,8,9].includes(i)?Number(r[i]):r[i]]))
    assert.ok(/^[a-z0-9-]+$/.test(t.name)&&/^[a-z0-9-]+$/.test(t.stage))
    assert.ok([0,1].includes(t.win)&&[0,1].includes(t.timeout)&&!(t.win&&t.timeout))
    return t
  })
}
export function seat(rows){
  const {batch,map,seat,players}=rows[0]
  const traces=new Map(),panel={}
  for(const t of rows){
    assert.deepEqual([t.batch,t.map,t.seat,t.players],[batch,map,seat,players])
    const old=traces.get(t.hash)
    if(old)for(const k of ['win','timeout','rounds','losses'])assert.equal(t[k],old[k])
    else traces.set(t.hash,t)
    if(t.stage==='panel'||t.stage==='delta'){
      assert.ok(!Object.hasOwn(panel,t.name),'Duplicate panel arm')
      panel[t.name]=t
    }
  }
  assert.deepEqual(Object.keys(panel).sort(),['base',...fixed].sort())
  const wins=[...traces.values()].filter(t=>t.win)
  const o=panel.base
  const improve=wins.some(t=>t.rounds<=o.rounds&&t.losses<=o.losses&&(t.rounds<o.rounds||t.losses<o.losses))
  const both=wins.some(t=>t.rounds<o.rounds&&t.losses<o.losses)
  const solved=fixed.filter(k=>panel[k].win)
  return {batch,map,seat,players,attempts:rows.length,different:traces.size,wins:wins.length,
    original:o.win,improved:!!o.win&&improve,both:!!o.win&&both,solved}
}
const covers=(s,arms)=>arms.some(k=>s.solved.includes(k))
export function compare(seats){
  const missed=seats.filter(s=>!s.original)
  const arms=names.slice(1),rescue=g=>count(missed,s=>covers(s,g))
  const perArm=arms.map((key,i)=>{
    const family=i<3?groups.raid:groups.guard
    const winning=missed.filter(s=>s.solved.includes(key))
    const only=g=>winning.filter(s=>!s.solved.some(k=>k!==key&&g.includes(k))).map(byId)
    return {key,rescued:winning.length,lost:count(seats,s=>s.original&&!s.solved.includes(key)),
      family:only(family),six:only(arms),eighteen:only(fixed)}
  })
  const pairs=groups.raid.flatMap(a=>groups.guard.map(b=>({arms:[a,b],rescued:rescue([a,b])})))
  return {n:seats.length,failed:missed.length,first:pairs[0].rescued,all:rescue(arms),pairs,perArm}
}
// Both methods pay for one attack and one guard per seat. Select only on earlier
// blocks, keeping declaration order for ties. A tied method cannot see the test fold.
export function forward(seats){
  const blocks=Object.values(Object.groupBy(seats,s=>Math.floor((s.batch-43)/3)))
  return blocks.map((block,i)=>{
    const train=blocks.slice(0,i).flat()
    const trial=compare(block)
    const out={batch:Math.min(...block.map(t=>t.batch)),failed:trial.failed,first:trial.first,all:trial.all}
    if(!train.length)return out
    assert.ok(train.every(t=>t.batch<out.batch))
    const fit=compare(train)
    const byArm=Object.fromEntries(fit.perArm.map(t=>[t.key,t.rescued]))
    const choose=score=>{
      const sorted=fit.pairs.map(t=>({...t,score:score(t)})).sort((a,b)=>b.score-a.score)
      const arms=sorted[0].arms
      return {arms,rescued:count(block,s=>!s.original&&covers(s,arms)),
        lost:count(block,s=>s.original&&!covers(s,arms))}
    }
    return {...out,single:choose(t=>byArm[t.arms[0]]+byArm[t.arms[1]]),joint:choose(t=>t.rescued)}
  })
}
export function report(){
  const read=f=>readFileSync(join(dir,f),'utf8')
  const summary=JSON.parse(read('summary.json')),plan=JSON.parse(read('plan.json'))
  assert.equal(summary.key,key)
  assert.equal(hash(JSON.stringify(plan)),key)
  assert.equal(plan.split,'search')
  const data=read('all.csv')
  assert.equal(hash(data),summary.records)
  const rows=parse(data),seats=Object.values(Object.groupBy(rows,byId)).map(seat)
  const maps=Object.values(Object.groupBy(seats,s=>s.map))
  for(const map of maps)assert.deepEqual(map.map(t=>t.seat).sort(),Array.from({length:map[0].players},(_,i)=>i))
  const sum=k=>seats.reduce((n,t)=>n+Number(t[k]),0)
  const actual={maps:maps.length,solved:count(seats,t=>t.wins>0),attempts:sum('attempts'),distinct:sum('different'),wins:sum('wins')}
  for(const [k,n] of Object.entries(actual))assert.equal(n,summary[k])
  const results={key,...actual,improved:sum('improved'),both:sum('both'),main:compare(seats),blocks:forward(seats),
    byPlayers:[2,3,4].map(players=>({players,...compare(seats.filter(t=>t.players===players))}))}
  return {results,rows,seats}
}
if(import.meta.main){
  const {results,rows}=report()
  const labels=[...new Set(rows.map(t=>t.name))]
  const stages=[...new Set(rows.map(t=>t.stage))]
  const packed=Object.values(Object.groupBy(rows,byId)).map(list=>{
    const {batch,map,seat,players}=list[0],traces=new Map()
    return [batch,map,seat,players,list.map(t=>{
      if(!traces.has(t.hash))traces.set(t.hash,traces.size+1)
      return [stages.indexOf(t.stage),labels.indexOf(t.name),t.win-t.timeout,t.rounds,t.losses,traces.get(t.hash)]
    })]
  })
  const template=readFileSync(new URL('./mistvale-evolution-delta-review.html',import.meta.url),'utf8').replaceAll('\r\n','\n')
  const html=template.replace('/*DATA*/null',()=>JSON.stringify({labels,stages,packed,results}).replaceAll('<','\\u003c'))
  assert.notEqual(html,template)
  const verify=process.argv.includes('--verify')
  for(const [file,text] of [['Delta-review.html',html],['Delta-review.json',JSON.stringify(results,null,2)+'\n']]){
    const path=join(base,file)
    if(verify)assert.equal(hash(readFileSync(path)),hash(text),file)
    else writeFileSync(path,text)
  }
  console.log(results.blocks)
}
