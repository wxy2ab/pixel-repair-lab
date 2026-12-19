import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {parameters} from '../scripts/mistvale-evolution-pivot-arena.mjs'
import {pick} from '../scripts/mistvale-evolution-pivot-learn.mjs'
import {source} from '../scripts/mistvale-evolution-pivot-source.mjs'
import {home,kernel,selector,validate} from '../scripts/mistvale-evolution-pivot-port.mjs'
import {fixtures,fit} from '../scripts/mistvale-evolution-pivot-port-fixtures.mjs'

const {player,intent,shared}=parameters()
const play=runInNewContext(selector()+'\nfirstPlay',{})
const panel=source(35,'staged')
test('多人首局只携带两组首选参数，拦截重试权重、训练状态与错长向量',()=>{
  validate(player)
  assert.throws(()=>validate({...player,'win/stay/flank':{w:Array(22).fill(1)}}))
  assert.throws(()=>validate({...player,'play/drive':{w:Array(22).fill(1),P:[]}}))
  assert.throws(()=>validate({...player,'play/drive':{w:Array(21).fill(1)}}))
  assert.throws(()=>validate({...player,'play/drive':{w:Array(22).fill(NaN)}}))
  const code=kernel()
  assert.doesNotMatch(code,/function (?:observe|fit|retry)\(|rotate\(|afterStay|\.seed\b|\.rng\b|workerData|checkpoint|trainingRows/)
  assert.match(code,/checked\(M,ctx,pivot\(/)
  assert.match(code,/staged\(masked\(M\),ctx,intent,'both'\)/)
})
test('训练第 35 批全部席位和空观察下，离线选项及两项原始估分与原生一致',()=>{
  assert.equal(panel.rows.length,54)
  assert.equal(panel.rows.filter(t=>t.point).length,21)
  const nonfog=[]
  for(const t of panel.rows){
    const state=t.point?.state
    const {primary,gain}=pick(player,state)
    const actual=play(player,state)
    assert.deepEqual(JSON.parse(JSON.stringify(actual)),gain?{primary,gain}:{primary})
    if(state&&!state.fog)nonfog.push(primary)
  }
  assert.equal(nonfog.length,12)
  assert.equal(nonfog.filter(a=>a==='reinforce').length,11)
  assert.equal(nonfog.filter(a=>a==='stay').length,1)
})
test('模拟边界值，刚好 0.04 不接管，同分保持增援，强行军评分更大则改选',()=>{
  const state=panel.rows.find(t=>t.point).point.state
  const h=n=>({w:[n,...Array(21).fill(0)]})
  const decide=(r,d)=>play({'play/reinforce':h(r),'play/drive':h(d)},state).primary
  assert.equal(decide(.04,.04),'stay')
  assert.equal(decide(.05,.05),'reinforce')
  assert.equal(decide(.05,.06),'drive')
})
test('断网记录可回溯至两例训练原局与实际响应分支，逐条指令摘要覆盖转向前后',()=>{
  const folder=join(home,'d706fb83de1dc8d69acdd62a78367486d569318619ee75dd06e5a3eb3f06a85a')
  const receipt=read(join(folder,'portable.json'))
  assert.equal(receipt.hash,digest({shared,gate:true,pivot:{intent,player}}))
  assert.equal(receipt.kernel,digest(kernel()))
  const b=read(join(folder,'browser-7454f5d9cc66179012534e99d1ddaed0c687a42c5efe34f593abf3a7181f69d8.json'))
  assert.deepEqual(b.receipt,receipt)
  assert.equal(b.fit,fit)
  const cases=fixtures({player,intent,shared})
  assert.deepEqual(b.rows.map(r=>[r.players,r.i,r.seat,r.orders,r.stages.length]),[[3,1267,0,126,5],[4,1292,1,280,11]])
  for(const [i,{t,data,arm,until,book,events,link,log}] of cases.entries()){
    const row=b.rows[i]
    assert.equal(row.repairs,0)
    assert.equal(row.first,t.point.offset)
    assert.equal(row.until,until)
    assert.equal(row.link,link)
    assert.equal(row.book,book)
    assert.deepEqual(row.signals,log.decision)
    // The page appends the trace offset after reporting an event. The
    // archived representation prepends it. Hash their shared wire order.
    assert.equal(row.commands,digest(events.map(({offset,...e})=>({...e,offset}))))
    assert.deepEqual(row.stages,events.filter(e=>e.stage==='pivot-'+arm))
    const orders=data.trace.flatMap(([seat,round,a],j)=>seat===t.seat&&round<=until?[[j,a]]:[])
    assert.equal(orders.length,row.orders)
    assert.equal(row.hash,digest(orders))
  }
})
