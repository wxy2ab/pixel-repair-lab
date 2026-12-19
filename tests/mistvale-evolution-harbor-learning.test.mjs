import test from 'node:test'
import assert from 'node:assert/strict'
import {lethal,quote,dispatch} from '../scripts/mistvale-evolution-harbor-window.mjs'
import {describe} from '../scripts/mistvale-evolution-harbor-contact.mjs'
import {fit,opening,experts,rank,search} from '../scripts/mistvale-evolution-harbor-learn.mjs'
import {corrected} from '../scripts/mistvale-evolution-harbor-archive.mjs'
import {anchor,propose} from '../scripts/mistvale-evolution-harbor-optimize.mjs'

test('An inventory unit used by one purchase is not available for another',()=>{
  const s={bag:{elixir:1}},stock={crystal:3}
  const M={ecoStock:()=>stock,economy:{recipes:{elixir:{need:'shop',cost:{crystal:2}},
    horn:{need:'shop',cost:{gold:21,crystal:3}}},courses:{extra:{need:'academy',cost:{crystal:1}}},
    prices:()=>({buy:5,sell:2}),has:(_,__,need)=>need==='shop'}}
  assert.equal(quote(M,s,['elixir','elixir','horn']),21+3*2+2*5)
  assert.equal(quote(M,s,['elixir']),0)
  assert.equal(quote(M,s,['extra']),Infinity)
  assert.equal(stock.crystal,3)
  assert.equal(s.bag.elixir,1)
})
test('Strike mass uses miss compensation within an exchange, resets at a horn and prices critical hits',()=>{
  const M={followup:chance=>Math.min(100,chance+20)},w={strikes:1,damage:4,chance:50}
  assert.equal(lethal(M,4,[w,w]),.75)
  assert.equal(lethal(M,8,[w,w]),.25)
  assert.equal(lethal(M,4,[{...w,strikes:2}]),.85)
  assert.equal(lethal(M,4,[{...w,chance:100,strikes:4}]),1)
  assert.equal(lethal(M,7,[{...w,crit:20,critDamage:8,precision:10,precisionDamage:10}]).toFixed(3),'0.150')
  assert.equal(lethal(M,99,[w,w]),0)
})
test('An unresolved third front changes the decision on the same apparent kill',()=>{
  const q={others:1,exposed:0,probability:.56,seen:true}
  assert.equal(dispatch(q),'attack')
  assert.equal(dispatch({...q,exposed:1}),'guard')
  assert.equal(dispatch({...q,probability:0,seen:false}),'scout')
})
test('Only the first incoming episode is counted, and a missing opportunity is not a failure to finish',()=>{
  const d=describe([{win:true,first:'out',out:{killed:true}},
    {win:false,first:'in',in:{prior:{direct:0},same:2,horns:1,refills:2,killed:true}},
    {win:false,first:'third'}])
  assert.deepEqual(d.finish,[[1,1],[0,0]])
  assert.deepEqual(d.warning,[[0,0],[0,1]])
  assert.deepEqual(d.repeat,[[0,1],[0,0]])
})
test('A corrected fog loss removes a legacy victory and preserves the source evidence',()=>{
  const t={i:5,seat:1,terrain:'land',results:{base:{win:false},a:{win:true}},wins:[{arm:'a'}],trials:{a:{}}}
  const losing={...t,old:t.results.a,wins:[],results:{base:t.results.base,a:{win:false}}}
  const r=corrected(t,new Map([['5/1/a',losing]]))
  assert.equal(r.wins.length,0)
  assert.equal(t.wins.length,1)
  assert.equal(r.results.a.win,false)
})
test('Deployment rejects a single run, a changed opponent and a future or same-batch label',()=>{
  const arms=Object.fromEntries(experts.map(k=>[k,{net:Number(k==='watch'),time:0,good:k==='watch'}]))
  const t={domain:'same',players:2,index:4,fog:false,won:false,arms}
  const x={players:2,open:true,fog:false,victory:'leaders'}
  assert.equal(opening(fit('same',[t],5),x,'same'),'base')
  const policy=fit('same',[{...t,index:1},t],5)
  assert.equal(opening(policy,x,'same'),'watch')
  assert.equal(opening(policy,{...x,open:false},'same'),'base')
  assert.equal(opening(policy,x,'different'),'base')
  assert.throws(()=>fit('other',[t],5))
  assert.throws(()=>fit('same',[t],4))
  assert.throws(()=>rank([t],'same',t))
  assert.throws(()=>propose([t],t,['draft']))
  assert.throws(()=>anchor({original:{hash:'right'}},{hash:'wrong'}))
})
test('Search asks for a second execution only after observing a failed first attempt',()=>{
  let n=0
  const a=search([],'same',{index:1},()=>++n===2)
  assert.equal(a.success,true)
  assert.equal(new Set(a.tried).size,2)
  const b=search([],'same',{index:1},()=>true)
  assert.equal(b.tried.length,1)
})
