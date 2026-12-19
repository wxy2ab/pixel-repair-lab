import test from 'node:test'
import assert from 'node:assert/strict'
import {start,limit,input,baseline,rowsFor,has,sequence,run} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
const eq=assert.deepEqual

function board(j=start){
  const players=2+j%3,seats=Array.from({length:players},(_,k)=>k)
  return {i:468000+j,index:13000+Math.floor(j/36),players,seats,terrain:digest([j]),
    config:{seed:j+1,race:0,races:[...seats],sides:players}}
}
test('only the sealed Ladder board and parent hash cross the boundary',()=>{
  for(const j of [0,36,37,38,359]){
    const chain=digest([j-1]),source=digest([j,'source']),m=board(j)
    const t={j,chain,source,m,model:{labels:'internal'}},s={j,chain,source,ticket:digest(t)}
    eq(input(j,chain,s,t),{m,parent:digest(s)})
    assert.throws(()=>input(j,chain,{...s,chain:'stale'},t))
    assert.throws(()=>input(j,chain,{...s,source:'wrong'},t))
    assert.throws(()=>input(j,chain,s,{...t,model:{}}))
    for(const q of [{...m,i:m.i+1},{...m,seats:[...m.seats].reverse()},
      {...m,config:{...m.config,seed:0x80000000}}]){
      const bad={...t,m:q}
      assert.throws(()=>input(j,chain,{...s,ticket:digest(bad)},bad))
    }
  }
})
test('one trace yields every seat, with no Rung trial or continuation labels',()=>{
  const m=board(),trace=m.seats.map(k=>[k,1,{kind:'end'}]),hash=traceHash(trace)
  const result={winner:1,rounds:1,reason:'leaders',commands:[1,1,1],losses:[1,0,2]}
  const data={trace,hash,result,repairs:[],terrain:m.terrain}
  const item={one:{data,orders:[[],[],[]],openings:['base','base','base']},
    link:digest([hash]),receipt:{hash,n:3,repairs:0}}
  const rows=rowsFor(m,item)
  eq(rows.map(r=>[r.seat,r.b.win,r.b.losses,r.control]),[[0,false,1,item.link],[1,true,0,item.link],[2,false,2,item.link]])
  const src={m,key:'a',stamp:'b',file:'virtual',rows}
  const privateRows=rows.map(r=>({...r,end:{win:true},first:'late',steps:[{}]}))
  eq(baseline({...src,rows:privateRows,labels:[{}]}),src)
  assert.throws(()=>baseline({...src,rows:privateRows.reverse()}))
  assert.throws(()=>rowsFor(m,{...item,receipt:{...item.receipt,repairs:1}}))
  assert.throws(()=>rowsFor({...m,terrain:'wrong'},item))
  trace[0][2].kind='changed'
  assert.throws(()=>rowsFor(m,item))
})
test('commits begin at 37 and a resume cannot jump a hole or trust a premature summary',()=>{
  eq([start,limit],[37,360])
  const files=['closed-38.json','plan.json','closed-37.json','trainer.pid']
  sequence(files)
  sequence(Array.from({length:323},(_,i)=>'closed-'+(37+i)+'.json').concat('summary.json'))
  for(const file of ['closed-36.json','closed-40.json','closed-360.json','summary.json'])
    assert.throws(()=>sequence([...files,file]))
})
test('invalid board bounds and commands are rejected before opening an archive',async()=>{
  for(const n of [-1,0.5,360,NaN])eq(has(n),false)
  for(const n of [0,start,37.5,361,NaN])await assert.rejects(run('verify',n))
  await assert.rejects(run('unknown',38))
})
