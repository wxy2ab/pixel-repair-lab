// Replay the 21 missed objectives and any new declines. Only the observer
// reads post-game details. Both players submit the usual displayed orders.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Worker,parentPort,isMainThread} from 'node:worker_threads'
import {newGame,order,advance,proceed} from './engine.js'
import {monthlyPlan,visitDecision} from './advisor-plan.js'
import {closestRival,electionOutlook} from './advisor-reelection.js'
import {support} from './politics-shared.js'
import {rulers} from './realm.js'

const design=new URL('design/',import.meta.url)
const load=id=>{
  const [heading,...records]=readFileSync(new URL('novice-v'+id+'.csv',design),'utf8').trim().split(/\r?\n/)
  const fields=heading.split(',')
  return records.map(row=>Object.fromEntries(row.split(',').map((value,i)=>[fields[i],value])))
}
function replay(r,v){
  const {scenario,player}=r
  const s=newGame({scenario,player,manual:false,seed:Number(r.seed)})
  s.target='politics'
  const history=[],rows=[]
  let issued=0,first=0
  while(s.phase==='plan'){
    assert(!s.auto&&!s.testing&&s.month<=120)
    const m=s.month,f=s.factions[player],steps=[]
    const due=closestRival(s),ballot=m+(9-m%12+12)%12
    const {through,current}=electionOutlook(s,ballot)
    function follow(plan){
      for(const step of plan.steps){
        assert.ok(step.label)
        assert.equal(order(s,structuredClone(step.o)),undefined)
        issued++
        steps.push(step)
      }
    }
    follow(monthlyPlan(s,{legacyV11:v===11}))
    if(s.adventure.trip?.choice===null)follow(visitDecision(s))
    const details=steps.map(x=>JSON.stringify(x.o))
    const friends=rulers.filter(id=>id!==player&&support(s,id)===player)
    const measures=steps.flatMap(({o,label})=>{
      if(o.type==='politics.buy'&&o.item==='horse')return ['购马'+o.n]
      if(o.type==='politics.sell'&&label.includes('留作军备'))return ['储备'+o.item]
      if(o.type==='politics.sell'&&label.includes('已有五城'))return ['提前停销']
      if(o.type==='economy.policy'&&label.includes('客源'))return ['织造争客']
      if(o.kind==='alliance'||o.kind==='endorse')return [(o.kind==='alliance'?'盟':'拥')+o.other]
      return []
    })
    const trade=id=>s.tradeHistory.filter(x=>x.seller===id||x.buyer===id)
    const value=(arr,id)=>arr.filter(x=>!id||x.item==='goods'&&x.seller===id).reduce((n,x)=>n+x.value,0)
    const market=[value(trade(player),player),value(trade('F5'),'F5'),value(trade('F5'))]
    advance(s)
    while(s.phase==='asylum')proceed(s,false)
    assert.equal(s.cities.C01.owner,player)
    if(!first&&f.streak.politics)first=m
    const votes=f.stats.votes
    const row={seed:r.seed,version:v,month:m,trial:current,through,partners:friends.join('+'),warning:due?.id||'',route:due?.goal.id||'',earliest:due?.due||'',
      actions:[...new Set(measures)].join('+'),ourGoods:market[0],theirGoods:market[1],theirTrade:market[2],votes,ballot:m%12===9?votes:'',streak:f.streak.politics||0,breach:Number(f.breach===m)}
    rows.push(row)
    history.push({details,labels:steps.map(t=>t.label)})
  }
  assert.deepEqual([s.result.winner,s.result.paths.join('+')||'score',s.result.month,issued,first],[r.winner,r.paths,+r.month,+r.orders,+r.firstBallot])
  return {history,rows}
}
function review({old,now}){
  const l=replay(old,11),r=replay(now,12)
  const ix=l.history.findIndex((h,i)=>r.history[i]&&h.details.join('|')!==r.history[i].details.join('|'))
  const diff=(a,b)=>{
    if(ix<0)return ''
    const orders=a.history[ix]
    return orders.labels.filter((_,i)=>!b.history[ix].details.includes(orders.details[i]))[0]||'—'
  }
  return {rows:[...l.rows,...r.rows],seed:old.seed,month:ix+1,left:diff(l,r),right:diff(r,l)}
}
if(!isMainThread){
  parentPort.on('message',item=>parentPort.postMessage(review(item)))
}else{
  const jobs=Number(process.argv.find(s=>s.startsWith('--jobs='))?.split('=')[1]||3)
  assert.ok(Number.isInteger(jobs)&&jobs>=1)
  const base=load('11-lin-plan'),plans=load('12-old-lin-plan')
  assert.equal(base.length,160)
  const batch=base.map(old=>({old,now:plans.find(r=>r.seed===old.seed)})).filter(({old,now})=>old.success==='0'||now.success==='0')
  const items=[]
  let index=0
  await Promise.all(Array.from({length:Math.min(batch.length,jobs)},()=>new Promise((done,fail)=>{
    const w=new Worker(new URL(import.meta.url))
    let id
    function next(){
      id=index++
      if(id>=batch.length)w.terminate().then(done,fail)
      else w.postMessage(batch[id])
    }
    w.on('message',result=>{items[id]=result;next()})
    w.on('error',fail)
    next()
  })))
  const rows=items.flatMap(v=>v.rows)
  writeFileSync(new URL('reelection-linchuan-v12.csv',design),[Object.keys(rows[0]).join(','),...rows.map(v=>Object.values(v).join(','))].join('\n')+'\n')
  const fmt=r=>r.winner+' / '+r.paths+' / '+r.month
  const summary=['# 江汉初起 · 临川连任逐局核对','[逐月记录](reelection-linchuan-v12.csv)中，trial 是月初试票，through 是按现有城票与条约静推至当届九月的郡数。partners 只列诸侯，warning 与 earliest 根据公开预警估算。三列成交额为月初已结算且月末仍在统计期内的交易，分别为临川商品出口、临海商品出口、临海总成交额，仅供事后核对。ballot 为九月正式结果，streak 为连续当选届数。第一处分歧用于定位，不能将胜负单独归因于这一条政令。',
  '胜方、胜法、结局月按顺序列出。F1 至 F6 分别是临川、安陵、朔原、江陵、临海、巴山。politics 为政治，economy 为商贸，military 为军事，welfare 为民生。月份自开局起算。',
  ['| 种子 | 第十一版 | 第十二版 | 首处分歧月 | 旧令举例 | 新令举例 |','| --- | --- | --- | --- | --- | --- |',...items.map((v,i)=>'| '+[v.seed,fmt(batch[i].old),fmt(batch[i].now),v.month||'无',v.left,v.right].join(' | ')+' |')].join('\n')]
  writeFileSync(new URL('reelection-linchuan-v12.md',design),summary.join('\n\n')+'\n')
  console.log(batch.length+' pairs, '+rows.length+' monthly settlements')
}
