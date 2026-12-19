import test from 'node:test'
import assert from 'node:assert/strict'
import {menu,begin,finish,keys,economics} from '../scripts/mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {create,plans,teach,freeze} from '../scripts/mistvale-evolution-inlet-lance-kestrel-fit.mjs'
import {validateMap,allocate,init,reader,learn,quote} from '../scripts/mistvale-evolution-inlet-lance-kestrel-schedule.mjs'
import {pool,modes,stats} from '../scripts/mistvale-evolution-inlet-lance-kestrel-pool.mjs'
import {schedule,step} from '../scripts/mistvale-evolution-inlet-lance-kestrel-relay.mjs'
import {opening,close,agreed} from '../scripts/mistvale-evolution-inlet-lance-kestrel-choice.mjs'
import {choices} from '../scripts/mistvale-evolution-inlet-lance-starling-pairs.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
const eq=assert.deepEqual
const c={n:3,goal:'leaders',slots:1,trade:1,build:1,first:1,city:0,rich:1,fog:'all',race:2}
const x=new Proxy({shop_gold:40,shop_cheap:12},{get:(t,k)=>t[k]??1})
const v={c,x,incumbent:'foundry',now:x}
const outcome=(seat,winner,actions,arm)=>({winner,win:winner===seat,timeout:winner===null,rounds:10,
  losses:seat,actions,hash:digest([winner,actions,arm])})
function scenario(id,n=3,seconds=22,b='base'){
  const labels=Array.from({length:n},(_,k)=>Object.fromEntries(menu.map((arm,i)=>
    [arm,outcome(k,i===0?0:k,arm===b?10:seconds,arm)])))
  const offers=labels.map((row,k)=>({seat:k,c:{...c,n},incumbent:b,b:row[b],
    quotes:menu.filter(a=>a!==b).map((arm,j)=>({arm,priority:10-j,cost:seconds}))}))
  return {id,offers,labels,read:reader(labels)}
}
test('R1 uses current economy and never a hypothetical R5 after a production decision',()=>{
  const table=freeze(create()),model={table}
  const z={c,x,incumbent:'caravan',get now(){throw Error('late access')}}
  const ctx={net:'foundry',routed:'caravan',incumbent:'caravan'}
  eq(begin(table,z,'hold'),'caravan')
  eq(opening(model,z,ctx,'together'),'caravan')
  eq(close(model,z,'caravan','together'),'caravan')
  eq(finish(table,z,'caravan','field'),'caravan')
  eq(opening(model,z,ctx,'neural'),'foundry')
  assert.throws(()=>economics(c,{}))
})
test('a paid early reroute can choose the common line, then reconsider recruitment',()=>{
  const s=create()
  const ys={base:{win:true},guild:{win:false},line:{win:false},foundry:{win:false}}
  for(const y of Object.values(ys))y.timeout=false
  for(let i=0;i<30;i++)teach(s,v,plans(freeze(s),v),ys,true)
  const p=freeze(s)
  eq(begin(p,v,'field'),'base')
  eq(finish(p,v,'base','field'),'base')
  eq(finish(p,{...v,now:null},'guild','field'),'guild')
  assert.ok(!s.early['*'][1])
})
test('an unobserved common continuation supplies no preference against production',()=>{
  const s=create(),q=plans(freeze(s),v)
  teach(s,v,q,{foundry:{win:false,timeout:true},line:{win:true,timeout:false}},true)
  eq([Object.keys(s.early),Object.keys(s.late)],[[],[]])
  const p=freeze(s)
  for(const a of Object.keys(q.choices).filter(t=>t!=='auto')){
    const b=begin(p,v,a)
    eq(finish(p,v,b,a),q.choices[a])
  }
  eq(new Set(keys(c,x)).size,keys(c,x).length)
})
test('public agreement matches the earlier multiplayer formula and supports duel inputs',()=>{
  const p={keys:[],mean:[],scale:[],w:{'base/guild':[-.2],'base/line':[.1],'guild/line':[.14]}}
  const a={...v,c:{...c,size:3,train:1},incumbent:'base'}
  eq(agreed(p,a),choices(p,a).agree)
  eq(agreed(p,{...a,c:{...a.c,n:2}}),'guild')
  assert.throws(()=>agreed({...p,w:{...p.w,'base/guild':[NaN]}},a))
})
test('labels and duplicated original baselines are validated before use',()=>{
  const t=scenario(0)
  validateMap(t.labels)
  for(const change of [y=>y.timeout=true,y=>y.win=true,y=>y.hash=digest(9),y=>y.losses=-1]){
    const q=structuredClone(t.labels)
    change(q[1].base)
    assert.throws(()=>validateMap(q))
  }
  t.offers[1].b={...t.offers[1].b,hash:digest(2)}
  assert.throws(()=>allocate(init(),t.offers,t.read))
  assert.throws(()=>pool([t],'even'))
})
test('all-production boards share only a fully purchased base and preserve the original seat losses',()=>{
  const t=scenario(0,4,20,'caravan')
  const q=pool([t],'round').boards[0]
  eq(q.shared,3)
  eq(q.rows.map(r=>r.results.base.losses),[0,1,2,3])
  eq(q.calls.filter(x=>x.paid>0&&x.a==='base').length,1)
  const u=scenario(2,4,81,'caravan')
  const partial=allocate(init(),u.offers,u.read)
  eq([partial.spent,partial.shared,partial.calls[0].cut],[80,0,true])
  assert.ok(partial.rows.every(r=>!Object.keys(r.results).length))
})
test('sharing an identical trace can never substitute a changed winner or a different terrain',()=>{
  const t=scenario(1,3,19,'caravan')
  t.read.base=k=>outcome(k,2,19,'base')
  assert.throws(()=>pool([t],'round'))
  assert.throws(()=>pool([scenario(1),scenario(1)],'round'))
  assert.throws(()=>pool([scenario(1),scenario(2,4)],'round'))
  const b=scenario(2)
  b.offers[0].c.goal='eliminate'
  assert.throws(()=>pool([scenario(1),b],'refine'))
})
test('pooling preserves total budget, pays incomplete trials, and never exposes unfinished labels',()=>{
  for(const mode of modes){
    const items=[0,1,2,3].map(i=>scenario(i))
    const r=pool(items,mode)
    eq(r.spent,r.cap)
    eq(r.timeline.reduce((s,t)=>s+t[3],0),240)
    eq(new Set(r.timeline.slice(0,4).map(t=>t[0])).size,4)
    let cuts=0
    for(const b of r.boards){
      const s=stats(b)
      cuts+=s.cuts
      for(const t of b.calls)if(t.cut)assert.ok(!b.rows[t.k].results[t.a])
    }
    eq(cuts,mode==='local'?4:1)
  }
})
test('undercharging is rejected, and every receipt learns only once',()=>{
  const t=scenario(1,2,10)
  assert.throws(()=>pool([{...t,read:{pay:()=>({cost:1,y:t.labels[0].line})}}],'local'))
  const s=init(),run=allocate(s,t.offers,t.read)
  learn(s,t.offers,run)
  eq(s.boards,1)
  eq(s.bins['all/0'].n+s.bins['all/1'].n,run.calls.filter(t=>!t.cut).length)
  const q=quote(s,t.offers[0],{arm:'line',value:.4,cost:10},undefined,'line')
  assert.ok(q.support&&q.priority>0)
})
test('rolling threshold requires a history, changes with performance and reverts after a dry group',()=>{
  const observed=n=>[{rows:Array.from({length:10},(_,i)=>({b:{win:false},hits:+(i<n)}))}]
  let state
  for(const n of [1,2,2,4]){
    eq(schedule(3,state),'rescue')
    state=step(state,observed(n))
  }
  eq(schedule(3,state),'refine')
  eq(schedule(2,state),'round')
  state=step(state,observed(0))
  eq(schedule(3,state),'rescue')
  for(let i=0;i<20;i++)state=step(state,observed(1))
  eq(state.rates.length,16)
})
