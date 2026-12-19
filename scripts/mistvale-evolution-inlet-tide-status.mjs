import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as strike} from './mistvale-evolution-inlet-tide-strike.mjs'
import {root as reach} from './mistvale-evolution-inlet-tide-reach.mjs'
import {root as scout} from './mistvale-evolution-inlet-tide-scout.mjs'
import {root as cross} from './mistvale-evolution-inlet-tide-crossing-flank.mjs'
import {root as feed} from './mistvale-evolution-inlet-tide-feed.mjs'
import {root as flow} from './mistvale-evolution-inlet-tide-flow.mjs'
import {root as lead} from './mistvale-evolution-inlet-tide-lead.mjs'
import {root as guard} from './mistvale-evolution-inlet-tide-guard.mjs'
import {root as report} from './mistvale-evolution-inlet-tide-report.mjs'
import {root as volley} from './mistvale-evolution-inlet-tide-volley.mjs'
import {root as salvo} from './mistvale-evolution-inlet-tide-salvo.mjs'
import {root as breach} from './mistvale-evolution-inlet-tide-breach.mjs'
import {root as chief} from './mistvale-evolution-inlet-tide-chief.mjs'
import {root as trade} from './mistvale-evolution-inlet-tide-trade.mjs'
import {root as stock} from './mistvale-evolution-inlet-tide-stock.mjs'
import {root as hold} from './mistvale-evolution-inlet-tide-hold.mjs'
import {root as coast} from './mistvale-evolution-inlet-tide-coast.mjs'
import {root as sequence} from './mistvale-evolution-inlet-tide-sequence.mjs'
import {root as mobilize} from './mistvale-evolution-inlet-tide-mobilize.mjs'
const eq=assert.deepEqual
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export const root=join(home,'tide-status')
export const prior='83cf0ed194910a1a04c9b4995239fe11772fcaadaedca082522bb0983d487a7d'
export const reviewed='07a6f5a2138b132218a114273cc58f88b0809b3de3a4162e84fab04e8235dedf'
const rel=d=>relative(home,d).replaceAll('\\','/')
export function coverage(){
  const db=readLedger(),old=get(join(home,'hex-status'),prior),wins={},search={}
  eq([digest(old),digest(get(report,reviewed)),old.n,old.split],[prior,reviewed,96,'search'])
  const pool=new Set(old.remaining.map(t=>t.join('/')))
  const seen=new Set(),combat=new Map()
  function validate(dir,i,seat,record){
    const r=db.seat(i,seat),plan=get(dir,'plan'),id=i+'/'+seat
    assert.ok(pool.has(id))
    const {arm,link,y}=record,key=digest(plan)
    const z=verified(dir,key,r.map,seat,arm)
    const {data}=z.one
    const check=terminal(data,seat)
    if(!combat.has(id))combat.set(id,db.trace(i,seat,r.traces[0].hash).data.combat)
    eq([z.link,z.receipt.n,z.receipt.hash,z.receipt.repairs,data.repairs,check,data.combat],
      [link,y.actions,y.hash,0,[],y,combat.get(id)])
    if(y.win){
      eq(y.winner,seat)
      const list=wins[id]??=[]
      assert.ok(!list.some(t=>t.link===link))
      list.push({dir:rel(dir),key,arm,link,y})
    }
    const physical=digest(data.trace.filter(([, ,a])=>a.kind!=='order'))
    const fresh=!seen.has(physical)
    seen.add(physical)
    return {fresh,changes:z.one.orders[seat].filter(t=>t.stage==='command/volley').map(t=>[t.round,t.step])}
  }
  for(const [d,arm] of [[strike,'depart'],[reach,'joint'],[cross,'south'],[cross,'shore']]){
    const p=get(d,'plan'),r=get(d,arm),s=get(d,'summary')
    eq([p.split,s.key,r.arm,r.y.win],['search',digest(p),arm,true])
    eq(db.seat(p.map.i,p.seat).map,p.map)
    validate(d,p.map.i,p.seat,r)
  }
  const labels=get(scout,'summary')
  for(const [i,seat,arm,link] of labels.gains){
    let found=0
    for(let j=1;j<=labels.pass;j++){
      const d=join(scout,'pass-'+j,i+'-'+seat)
      if(!exists(d,'done'))continue
      const r=get(d,'done')
      if(r.y.win){
        eq([r.arm,r.link,r.pass],[arm,link,j])
        validate(d,i,seat,r);found++
      }
    }
    eq(found,1)
  }
  for(const [name,d] of Object.entries({volley,salvo,breach,chief,trade,stock,coast,hold,sequence,mobilize})){
    if(!exists(d,'summary'))continue
    const p=get(d,'plan'),s=get(d,'summary'),{i,seat}=p
    eq([p.split,i,seat],['search',433011,1])
    let chain=digest(p),distinct=0,orders=0
    for(let j=1;j<=s.j;j++){
      const dir=join(d,'pass-'+j),r=get(dir,'done'),spec=p.variants[j-1]
      eq(get(dir,'plan'),{chain,j,spec,i,seat})
      eq([r.spec,r.chain,r.j],[spec,chain,j])
      const actual=validate(dir,i,seat,r)
      distinct+=+actual.fresh;orders+=actual.changes.length
      chain=digest(r)
      if(j===s.j)eq(s,{i,seat,j,chain,link:r.link,y:r.y})
      else eq(r.y.win,false)
    }
    assert.ok(s.y.win||s.j===p.variants.length)
    search[name]={n:s.j,distinct,orders,won:s.y.win,seal:digest(s)}
  }
  const remaining=old.remaining.filter(t=>!wins[t.join('/')])
  const missing=Map.groupBy(remaining,t=>t[0]),solved=old.solved+Object.keys(wins).length
  eq(solved+remaining.length,old.n)
  return {split:'search',prior,reviewed,maps:old.maps,n:old.n,solved,both:old.maps-missing.size,
    neither:[...missing.values()].filter(t=>t.length===2).length,remaining,wins,search}
}
export function progress(d,first){
  let locked=first-1,b=first-1
  while(exists(join(d,'block-'+(locked+1)),'plan'))locked++
  const samples={}
  while(exists(d,'closed-'+(b+1))){
    const page=get(d,'closed-'+(++b)),k=join(d,'block-'+b)
    const v=get(k,'plan')
    eq([v.b,v.tag,d===flow?page.key:page.ticket],[b,page.tag,digest(v)])
    if(d===flow)eq(page.result,digest(get(k,'result')))
    else eq(page.rows,digest(get(k,'rows')))
    const t=page.totals
    samples[page.tag]={n:t.n,wins:Object.fromEntries(Object.entries(t.live).map(([k,r])=>[k,r.wins])),
      improved:Object.fromEntries(Object.entries(t.search).map(([k,r])=>[k,r.hit]))}
  }
  return {active:alive(d),locked:locked<first?null:locked,closed:b-first+1,samples}
}
if(import.meta.main){
  const s=coverage(),key=digest(s)
  if(process.argv.includes('--snapshot')||process.argv.includes('--verify'))save(root,key,s,process.argv.includes('--verify'))
  console.log(JSON.stringify({...s,key,wins:Object.keys(s.wins),search:Object.entries(s.search).map(([k,r])=>[k,r.n,r.distinct,r.won]),
    feed:alive(feed),flow:progress(flow,1),lead:progress(lead,10),guard:progress(guard,10)}))
}
