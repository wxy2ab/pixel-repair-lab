import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {scan} from '../scripts/mistvale-evolution-inlet-crown-threat.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {grid,get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
const eq=assert.deepEqual
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)

const weapon=(o={})=>({damage:5,chance:100,reach:2,strikes:1,...o})
const soldier=(id,x,w=weapon())=>({id,x,y:0,z:0,side:0,hp:10,mp:0,acted:false,weapons:[w]})
const enemy=(id,x,hp=10)=>({...soldier(id,x),hp,side:id,type:'leader'})
function fixture(...units){
  const lord={...soldier(100,100),type:'leader',acted:true}
  const v={phase:'playing',side:0,fog:true,config:{},units:[lord,...units],bag:{}}
  const M={v4Visible:s=>s,explored:(s,u)=>!u.hidden,distance:(u,t)=>Math.abs(u.x-t.x),
    stats:u=>({hp:10,reach:u.weapons[0].reach,attacks:u.weapons}),
    followup:x=>Math.min(x+20,100),moves:(s,id)=>s.units.find(u=>u.id===id).paths??[],
    usable:(s,u,k)=>u.acted&&s.bag[k]>0,
    preview:(s,id,t,j)=>{
      const a=s.units.find(u=>u.id===id),b=s.units.find(u=>u.id===t)
      if(a.acted||b.hidden||M.distance(a,b)>a.weapons[j].reach)return null
      return {attacker:a.weapons[j],defender:b.counter,first:b.first}
    },
    exchangeOdds:(a,b,f)=>({dealt:f.attacker.damage,taken:0,kill:0,loss:0})}
  return {v,M,run:()=>scan(M,v)}
}
test('Two shooters share a target, not a landing site or an attacker',()=>{
  const a=soldier(1,0),b=soldier(2,1),e=enemy(9,5)
  const at=x=>({x,y:0,z:0,cost:1,path:[{x,y:0,z:0}]})
  a.mp=b.mp=4;a.paths=b.paths=[at(3)]
  const {run}=fixture(a,b,e)
  eq(run()[0].shots.length,1)
  b.paths=[at(3),at(4)]
  const [q]=run()
  eq([q.target,q.prob,q.damage],[9,1,10])
  eq(q.shots.map(t=>[t.id,t.x,t.move]),[[1,3,true],[2,4,true]])
  b.paths[1].path[0].hidden=true
  eq(run()[0].prob,0)
})
test('Miss streak, criticals, precision, defender initiative and interruption',()=>{
  const a=soldier(1,0,weapon({strikes:2,chance:50})),e=enemy(2,1,5)
  const {run}=fixture(a,e)
  near(run()[0].prob,.85)
  a.weapons=[weapon({damage:2,crit:20,precision:30,critDamage:7,precisionDamage:6})]
  near(run()[0].prob,.5)
  e.counter=weapon({damage:11,chance:50});e.first=true
  near(run()[0].prob,.25)
  e.first=false;e.hp=10;a.weapons=[weapon({strikes:2})]
  near(run()[0].prob,.5)
})
test('A refresh requires current inventory and cannot resurrect the attacker or double spend',()=>{
  const a=soldier(1,0),b=soldier(2,1),e=enemy(3,2,20)
  const {run,v}=fixture(a,b,e)
  eq(run()[0].damage,10)
  v.bag.skyhorn=1
  const q=run()[0]
  eq(q.damage,15)
  eq(q.shots.filter(t=>t.refresh==='skyhorn').length,1)
  e.counter=weapon({damage:10})
  eq(run()[0].damage,10)
  a.acted=b.acted=true
  eq(run()[0].damage,5)
  delete v.bag.skyhorn
  eq(run(),[])
  v.bag.hourglass=1
  eq(run()[0].shots[0].refresh,'hourglass')
})
test('An unspent plume ends the exchange and requires another attacker',()=>{
  const a=soldier(1,0,weapon({damage:40,strikes:3})),e=enemy(3,2,7)
  e.gear='phoenix'
  const {run,v}=fixture(a,e)
  eq([run()[0].damage,run()[0].prob],[7,0])
  v.units.push(soldier(2,1))
  eq([run()[0].damage,run()[0].prob],[12,1])
})
test('Visible, living ground lords only. The observer needs a lord. No RNG reads',()=>{
  const a=soldier(1,1),b=enemy(2,0),c=enemy(3,2,4)
  const {run,v}=fixture(a,b,c)
  for(const k of ['rng','seed'])Object.defineProperty(v,k,{get(){throw Error('private')}})
  eq(run().map(t=>t.target),[3,2])
  b.hidden=true
  for(const invalid of [{guard:true},{transport:true},{z:1},{hp:0},{hidden:true}]){
    const original={...c}
    Object.assign(c,invalid)
    eq(run(),[])
    for(const k of Object.keys(invalid))delete c[k]
    Object.assign(c,original)
  }
  v.units.shift()
  eq(run(),[])
})
test('SEARCH 7332/0 actual fog, supply purchase and native exchange agreement before the command',()=>{
  const key=get(grid,'batch-203').grid,dir=join(grid,'203',key),plan=get(dir,'plan')
  eq([digest(plan),plan.config.split],[key,'search'])
  const m=plan.maps.find(t=>t.i===7332),j=plan.tasks.findIndex(t=>t.i===m.i)
  const {one,link}=artifact({plan,dir,grid:key},j,'base')
  eq(link,'58af1ccb38cdc9afdcb7adc378d58c3c5392d3c458b637de8f65b8d39cd3758a')
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),g=open(m.config)
  const marks=new Map(),watch=new Set([205,209,210,217,218,222,223,224,225,239,252])
  try{
    const actor=mask.wrap(v=>({next:()=>{
      const before=digest(v),results=scan(M,v)
      eq(digest(v),before)
      const q=results[0]
      if(q&&q.shots.length===1&&!q.shots[0].refresh&&!q.shots[0].move){
        const {id,attack,target}=q.shots[0],f=M.preview(v,id,target,attack)
        const o=M.exchangeOdds(v.units.find(t=>t.id===id),v.units.find(t=>t.id===target),f)
        near(q.prob,o.kill);near(q.damage,o.dealt)
      }
      return q??null
    }}))
    for(const [i,[seat,r,a]] of one.data.trace.entries()){
      eq([g.side,g.s.round],[seat,r])
      if(watch.has(i)){
        const v=g.view()
        v.config.seed=0
        marks.set(i,actor(v).next(v))
      }
      if(i===252)break
      assert.ok(g.act(a))
    }
    eq(marks.size,watch.size)
    for(const i of [205,209,218,222,225])eq(marks.get(i),null)
    eq(marks.get(210).shots[0].id,6)
    near(marks.get(217).prob,.0023137929974258098)
    eq(marks.get(223).shots[0].refresh,'skyhorn')
    eq(marks.get(224).shots[0].refresh,null)
    near(marks.get(223).prob,marks.get(224).prob)
    eq(marks.get(239).shots[0].id,3)
    assert.ok(marks.get(239).prob<marks.get(252).prob)
    near(marks.get(252).prob,.9425397678028044)
  }finally{g.dispose();mask.close();undo()}
})
