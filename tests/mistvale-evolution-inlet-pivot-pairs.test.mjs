import test from 'node:test'
import assert from 'node:assert/strict'
import {corridor} from '../scripts/mistvale-evolution-inlet-pivot-bank.mjs'
import {crossover} from '../scripts/mistvale-evolution-inlet-pivot-pairs.mjs'
import {purchases,summarize} from '../scripts/mistvale-evolution-inlet-pivot-audit.mjs'
import {merge} from '../scripts/mistvale-evolution-inlet-pivot-ledger.mjs'

test('Corridor counts only the middle and excludes barriers from the denominator',()=>{
  const a={x:0,y:0},b={x:0,y:8}
  const actual=corridor(['f','h','w','f','p','h','m','h','f'],a,b)
  assert.deepEqual(actual,{gap:8,total:5,cover:2,blocked:2,density:2/3})
  assert.throws(()=>corridor(['p','p','m','w','w','w','m','p','p'],a,b))
})
test('Tied and reversed transfer are reported separately from old wins',()=>{
  const r=(guild,line)=>({guild:{win:guild},line:{win:line}})
  const both=r(true,true),neither=r(false,false),g=r(true,false),l=r(false,true)
  assert.deepEqual(crossover(g,both,neither),{arm:'guild',sparse:'both',dense:'neither'})
  assert.deepEqual(crossover(l,l,g),{arm:'line',sparse:'same',dense:'reversed'})
  assert.throws(()=>crossover(neither,l,g))
})
test('All purchases count, only checked controller orders count as interventions',()=>{
  const hero={kind:'hireHero',hero:'A'},unit={kind:'recruit',type:'infantry'}
  const trace=[[0,4,hero],[1,5,unit],[0,5,unit],[0,6,hero],[0,12,unit],[0,13,hero]]
  const order={round:5,action:unit,stage:'command/conversion',offset:2}
  const one={data:{trace},orders:[[order]]},a=purchases(one,0)
  assert.deepEqual(a,{heroes:[[6,'A']],units:[[5,'infantry'],[12,'infantry']],directHero:0,directUnit:1,town:[]})
  const b={...a,heroes:[],units:[]},results={base:{win:false},guild:{win:false},line:{win:true}}
  const s=summarize([{results,base:b,guild:a,line:a}])
  assert.equal(s.guild.issued.n,0)
  assert.equal(s.guild.more.n,1)
  assert.equal(s.line.issued.regained,1)
  order.offset=1
  assert.throws(()=>purchases(one,0))
})
test('Rebasing search additions preserves originals, verifies seats and drops duplicate weights',()=>{
  const trial=(hash,win,stream='pivot-forks',label='line')=>({stream,label,y:{hash,win,winner:win?0:1,rounds:10,losses:2}})
  const row=(...more)=>({i:42,seat:0,more})
  const before=merge([],[row(trial('x',false,'pivot-pairs','base'))])
  const a=trial('y',true),b=trial('y',true,'pivot-forks','guild')
  const [after]=merge(before,[row(a),row(b)])
  assert.deepEqual(before[0].frontier,[])
  assert.deepEqual(after.frontier,['y'])
  assert.equal(after.rescued,true)
  assert.deepEqual(after.attempts.map(t=>t.weight),[1,1,0])
  assert.throws(()=>merge([],[row(a)]))
  assert.throws(()=>merge(before,[{...row(a),seat:1}]))
  assert.throws(()=>merge(before,[row(trial('x',true))]))
  assert.throws(()=>merge(before,[row(trial('x',false,'pivot-pairs','base'))]))
})
