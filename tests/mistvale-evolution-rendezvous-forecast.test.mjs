import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {sighting} from '../scripts/mistvale-evolution-rendezvous-sight.mjs'
import {gap,zones,value,predict} from '../scripts/mistvale-evolution-rendezvous-zones.mjs'
import {corridor,laneDesign,lanePredict,orderOf} from '../scripts/mistvale-evolution-rendezvous-lanes.mjs'
import {nextClash} from '../scripts/mistvale-evolution-rendezvous-labels.mjs'
import {first} from '../scripts/mistvale-evolution-rendezvous-outcomes.mjs'
import {fit,samples,errors,frozen,dir} from '../scripts/mistvale-evolution-rendezvous-learn.mjs'
import {estimates,accuracy,stats} from '../scripts/mistvale-evolution-rendezvous-forecast.mjs'
import {trained as lanes,dir as laneDir} from '../scripts/mistvale-evolution-rendezvous-lane-fit.mjs'

// All boards and outcome labels in this suite are synthetic. The only
// optional archive read is the sealed training model, with no frame data.
const xy=(x,y)=>({x,y})
const unit=(side,x,y,type='leader')=>({side,x,y,id:100*side+(type==='leader'?1:2),type,
  reach:side+1,mp:4+side,hp:38+side,maxHp:48,fly:0})
function scene(players=4,round=1){
  const units=[unit(0,0,0),unit(1,16,8),unit(2,16,0),unit(3,0,8)].slice(0,players)
  const homes=units.map(({side,x,y})=>({side,x,y}))
  units.push(unit(0,2,1,'archer'),unit(1,14,7,'guard'))
  return {round,w:17,h:9,players,tiles:Array(9).fill('.'.repeat(17)),homes,units,
    gold:24,wind:0,dew:0,limited:0,leaders:1,city:0,fog:0}
}
const leaf=(...m)=>({mean:m,trees:[m]})
const model={clock:leaf(.25),when:leaf(3.6,.75),locations:leaf(.8,.4)}
const deny=()=>{throw Error('Read unpublished data')}

test('public frames mask unseen tiles before accessing terrain, units, inventory or random state',()=>{
  const raw=scene(2)
  const s={...raw,fog:['mask'],gold:[17],bag:{tailwind:3,elixir:1},units:[
    raw.units[0],{...unit(1,6,3),get type(){return deny()}},
    {...unit(1,2,1),guard:true},{...unit(0,2,2),hp:0},{...unit(1,2,5),z:1}
  ]}
  Object.defineProperty(s.gold,'1',{get:deny})
  const tiles=raw.tiles.map(row=>new Proxy([...row],{
    get(a,k){if(Number(k)>2)deny();return a[k]}
  }))
  const board={w:s.w,h:s.h,tiles,spawns:raw.homes.map(p=>({...p,type:'leader'})),
    rules:{city:true,victory:'leaders'}}
  const live={get seed(){return deny()},get units(){return deny()},get rng(){return deny()}}
  const api={
    v4Visible(v){assert.equal(v,live);return s},mapOf:v=>{assert.equal(v,s);return board},
    explored:(_,p)=>p.x<=2,stats:u=>{assert.equal(u.side,0);return {reach:1,hp:48,mp:6}},
    townLimits:()=>({}),formation:()=> 'lord',abilities:()=>['near','far','heal'],
    skills:{near:{kind:'attack',spCost:1,reach:3},far:{kind:'attack',spCost:9,reach:7},
      heal:{kind:'heal',spCost:1,reach:10}},skillPoints:()=>2
  }
  const f=sighting(api,live)
  assert.equal(f.gold,17)
  assert.equal(f.players,2)
  assert.equal(f.units.length,1)
  assert.equal(f.units[0].reach,3)
  assert.deepEqual(f.tiles,Array(f.h).fill('...'+ '?'.repeat(f.w-3)))
  assert.deepEqual(f.homes,raw.homes)
  assert.ok(!('seed' in f||'rng' in f||'seat' in f))
  const d=laneDesign([f],orderOf(0,2))
  assert.ok(d.plans.some(p=>f.tiles[p.foe.y][p.foe.x]==='?'))
  assert.ok(d.context.every(Number.isFinite))
})

test('corridors and region hypotheses use engine hex distances, remain in bounds and cannot cross cliffs',()=>{
  const s=scene()
  const valid=p=>Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<s.w&&p.y<s.h
  s.tiles=s.tiles.map((row,y)=>row.slice(0,7)+(y===2?'?':'m')+row.slice(8))
  for(const a of s.homes)for(const b of s.homes){
    const route=corridor(s,a,b)
    assert.deepEqual(route[0],xy(a.x,a.y))
    assert.deepEqual(route.at(-1),xy(b.x,b.y))
    assert.equal(gap(a,b),M.distance(a,b))
    assert.ok(route.every(p=>valid(p)&&s.tiles[p.y][p.x]!=='m'))
    for(const [j,p] of route.entries())if(j)assert.equal(M.distance(route[j-1],p),1)
    if(a.x!==b.x)assert.ok(route.some(p=>p.x===7&&p.y===2))
  }
  const blocked={...s,tiles:s.tiles.map(t=>t.replace('?','m'))}
  assert.deepEqual(corridor(blocked,s.homes[0],s.homes[1]),[])
  for(const board of [s,blocked,{...s,units:[]}])for(const d of [zones([board]),laneDesign([board],orderOf(2,4))]){
    assert.ok(d.context.every(Number.isFinite))
    assert.ok(d.plans.every(p=>p.x.every(Number.isFinite)&&p.side>0&&p.side<board.players))
    for(const p of [d.baseline,...d.plans])assert.ok(valid(p.own)&&valid(p.foe))
  }
  assert.equal(zones([]),null)
  assert.equal(zones([{...s,homes:s.homes.slice(1)}]),null)
  assert.equal(predict(model,null),null)
})

test('physical spawn order does not permute relative opponent armies after a seat rotation',()=>{
  for(const n of [2,3,4])for(let seat=0;seat<n;seat++){
    const s=scene(n),order=orderOf(seat,n)
    const physical=({side})=>(seat+side)%n
    const rotated={...s,homes:s.homes.toSorted((a,b)=>physical(a)-physical(b))}
    const d=laneDesign([s],order),other=laneDesign([rotated],order)
    assert.deepEqual(other,d)
    assert.equal(order[0],false)
    assert.equal(order.filter(Boolean).length,n-seat-1)
    for(let side=1;side<n;side++){
      const index=physical({side}),early=index>seat
      assert.equal(order[side],early)
      const sample=d.plans.find(p=>p.side===side)
      assert.ok(sample)
      const flags=sample.x.slice(-46,-24)
      assert.equal(flags[0],gap(s.homes[0],s.homes[side]))
      assert.equal(flags[1],+early)
      assert.equal(flags[2],n-seat-1)
      const reply={actor:index,defender:seat,round:early?8:9,offset:70,kind:'attack',
        from:sample.foe,to:sample.own}
      const a=nextClash([reply],seat,60,8)
      assert.equal(a.step,1)
      assert.equal(a.initiated,false)
      assert.equal(errors(sample,a,seat,n).hit,true)
    }
  }
})

const frame=(round,offset=10*round)=>({offset,observation:scene(3,round)})
const row=frames=>({frames,seat:2,i:14,id:'14/2',terrain:'public grouping key'})
test('every forecast is prefix-causal, independent of commands, labels, map identity and stale history',()=>{
  const frames=[1,2,3,4].map(k=>frame(k))
  Object.assign(frames[0].observation.units[1],{x:6,y:1})
  for(const t of frames)t.observation.units=t.observation.units.filter(u=>!u.side||t.observation.round===1)
  const r=row(frames)
  for(const item of [r,...frames,...frames.map(t=>t.observation)])
    for(const name of ['actual','future','trace','winner','seed','rng','result'])
      Object.defineProperty(item,name,{get:deny})
  const all=estimates([r],model)
  assert.equal(all.length,frames.length)
  assert.notDeepEqual(all[2].prediction.baseline,all[3].prediction.baseline)
  for(let end=1;end<=frames.length;end++){
    assert.deepEqual(estimates([row(frames.slice(0,end))],model),all.slice(0,end))
    const prefix=frames.slice(Math.max(0,end-3),end).map(t=>t.observation)
    assert.deepEqual(all[end-1].prediction,predict(model,zones(prefix)))
  }
  const alternative={...r,id:'other',i:999,seat:0,terrain:'different'}
  assert.deepEqual(estimates([alternative],model).map(r=>r.prediction),all.map(r=>r.prediction))
  assert.deepEqual(estimates([r,alternative],model).slice(0,frames.length),all)
  assert.throws(()=>estimates([r],{...model,clock:leaf(1.01)}))
})

test('only the clock learns from noncontacts, time and paired-area probabilities are conditional',()=>{
  const frames=[1,2,3,4,5,6,7].map(k=>frame(k))
  const r=row(frames),data={rows:[r]},p=zones([frames[1].observation]).plans[0]
  const event={offset:60,round:6,actor:2,defender:0,from:p.own,to:p.foe,kind:'attack'}
  const targets=first([r],[[{...event,actor:0,defender:1,round:1,offset:11},event]])
  const {clock,contacts,locations}=samples(data,{set:targets})
  assert.deepEqual(clock.map(t=>t.y),[[0],[1],[1],[1],[1],[1]])
  assert.deepEqual(contacts.map(t=>t.y),[[5,1],[4,1],[3,1],[2,1],[1,1]])
  assert.equal(locations.length,5*2*8)
  assert.deepEqual(locations[0].y,[1,1])
  assert.deepEqual(locations.slice(8,16).map(t=>t.y),Array(8).fill([0,0]))
  assert.ok([...clock,...contacts,...locations].every(t=>t.key===r.terrain&&t.x.every(Number.isFinite)))
  assert.equal(estimates([r],model).length,7)
  const other=structuredClone(targets)
  other[0].decisions[0].round++
  assert.throws(()=>samples(data,{set:other}))
})

test('three spatial regions may overlap, remain conditional, and rank by score plus utility',()=>{
  const plans=[[1,0,0],[1,1,1],[2,0,2],[1,7,3],[1,14,4]].map(([side,x,f])=>
    ({own:xy(x,1),foe:xy(x,3),side,x:[f]}))
  const design={context:[0],plans,baseline:{...plans[0],step:2}}
  const custom={clock:leaf(.25),when:leaf(7,.75),
    locations:{mean:[0,0],trees:[[0,1.5,[0,.5,[.8,.9],[.81,.8]],
      [0,2.5,[.9,.1],[0,3.5,[.88,.1],[.85,.1]]]]]}}
  for(const run of [predict,lanePredict]){
    const p=run(custom,design)
    assert.equal(p.chance,.25)
    assert.deepEqual(p.zones.map(t=>[t.side,t.own.x,t.score]),[[1,0,.8],[2,0,.9],[1,7,.88]])
    assert.ok(p.zones.every(t=>t.step===5&&t.init===.75&&!('x' in t)))
    assert.equal(run({...model,when:leaf(.1,.2)},design).zones[0].step,1)
    assert.equal(run(model,design).zones[0].step,4)
  }
})

test('a hit needs the correct physical opponent and both endpoints within radius three',()=>{
  const p={own:xy(2,3),foe:xy(6,3),side:2}
  const a={own:xy(2,6),foe:xy(6,1),other:1}
  assert.deepEqual(errors(p,a,3,4),{correct:true,max:3,own:3,foe:2,hit:true})
  assert.equal(errors(p,{...a,foe:xy(6,7)},3,4).hit,false)
  assert.equal(errors(p,{...a,own:xy(2,7)},3,4).hit,false)
  assert.deepEqual(errors(p,{...p,other:2},3,4),{correct:false,max:0,own:0,foe:0,hit:false})
})

test('stats keep false alerts, horizon misses and repeated pre-contact frames in the right denominators',()=>{
  const base={own:xy(2,3),foe:xy(6,3),side:2,step:2,init:.5,score:.6}
  const actual={own:base.own,foe:base.foe,other:1,step:5,initiated:true}
  const sample=(id,chance,top,a,fog)=>({id,i:1,seat:3,players:4,fog,actual:a,
    prediction:{chance,zones:[top,base],baseline:base}})
  const rows=[sample('a',.75,base,actual,1),
    sample('a',.5,{...base,own:xy(2,7),step:4},{...actual,step:4,initiated:false},1),
    sample('b',.25,{...base,side:1,score:.59,init:.2},{...actual,step:3,initiated:false},0),
    sample('c',.75,base,null,0)]
  const s=stats(rows)
  assert.deepEqual([s.maps,s.seats,s.frames,s.contacts,s.called,s.detected],[1,3,4,3,3,2])
  assert.equal(s.brier,(.25**2+.5**2+.75**2+.75**2)/4)
  assert.deepEqual(s.operational,{alerts:3,areaHits:1,lead3to5:2})
  assert.deepEqual([s.early.count,s.unique.count,s.fog.count,s.clear.count],[3,2,2,1])
  assert.deepEqual([s.overall.top.hits,s.overall.any,s.overall.baseline.hits],[1,3,3])
  assert.deepEqual([s.overall.top.exact,s.overall.top.near,s.overall.top.p90],[1,1,4])
  assert.equal(s.overall.top.opponent,2/3)
  assert.equal(s.overall.init,2/3)
  assert.equal(s.overall.etaMAE,4/3)
  assert.equal(s.overall.baseMAE,2)
  assert.deepEqual([s.overall.confident,s.overall.confidentHits],[2,1])
  assert.equal(s.perLead[5].count,1)
  assert.equal(s.perLead[1].count,0)
  assert.equal(s.perLead[1].top.rate,null)
  assert.equal(accuracy([]).top.p90,null)
  assert.equal(stats([]).brier,null)
})

test('training samples whole maps, reproduces seeded trees and keeps both leaf outputs aligned',()=>{
  const items=['a','b','c'].flatMap((key,i)=>[0,1].map(b=>({key,x:[b,i],y:[b,1-b]})))
  const options={trees:12,depth:3,leaf:1,draws:32,seed:505}
  const flat=fit(items,{...options,depth:0})
  assert.ok(flat.trees.every(t=>t[0]===.5&&t[1]===.5))
  const forest=fit(items,options)
  assert.deepEqual(forest,fit(structuredClone(items),options))
  assert.deepEqual(value(forest,[1,0]),[1,0])
  assert.deepEqual(value(JSON.parse(JSON.stringify(forest)),[0,2]),[0,1])
  assert.throws(()=>fit([{key:1,x:[NaN],y:[0]}]))
  assert.throws(()=>fit([{key:1,x:[1],y:[1]},{key:2,x:[1,2],y:[0]}]))
})

test('live predictors execute offline as standalone source, without mutation or host randomness',()=>{
  const functions=[gap,zones,predict,value,corridor,laneDesign,lanePredict,orderOf]
  const embed=Function('Math',functions.map(f=>f.toString()).join('\n')+
    '\nreturn {zones,predict,laneDesign,lanePredict,orderOf}')(
    Object.create(Math,{random:{value:deny}}))
  const history=[scene(4,1),scene(4,2)]
  history[1].units[1].x-=3
  const copy=structuredClone(history),saved=structuredClone(model),order=orderOf(2,4)
  assert.deepEqual(embed.predict(model,embed.zones(history)),predict(model,zones(history)))
  assert.deepEqual(embed.lanePredict(model,embed.laneDesign(history,embed.orderOf(2,4))),
    lanePredict(model,laneDesign(history,order)))
  assert.deepEqual(history,copy)
  assert.deepEqual(saved,model)
})
test('sealed training model dimensions match every public feature family',
  {skip:!existsSync(join(dir,'seal.json'))},()=>{
    const {model:trained,plan}=frozen()
    assert.equal(new Set(plan.terrains).size,108)
    const saved=JSON.parse(JSON.stringify(trained))
    for(const n of [2,3,4]){
      const d=zones([scene(n)])
      assert.equal(d.context.length,trained.clock.n)
      assert.equal(d.context.length,trained.when.n)
      assert.ok(d.plans.every(t=>t.x.length===trained.locations.n))
      const result=predict(trained,d)
      assert.deepEqual(result,predict(saved,d))
      assert.ok(result.zones.length>=1&&result.zones.length<=3)
      for(const v of [result.chance,...result.zones.flatMap(t=>[t.score,t.init,t.utility])])
        assert.ok(Number.isFinite(v)&&v>=0&&v<=1)
    }
  })

test('the separately sealed lane model matches its parent and portable feature layout',
  {skip:!existsSync(join(laneDir,'seal.json'))},()=>{
    const {model:trained,plan}=lanes()
    assert.deepEqual(plan.base,frozen().seal)
    const embedded=Function([gap,zones,value,orderOf,corridor,laneDesign,lanePredict]
      .map(f=>f.toString()).join('\n')+'\nreturn (m,f,o)=>lanePredict(m,laneDesign(f,o))')()
    for(const n of [2,3,4]){
      const history=[scene(n)],order=orderOf(n-1,n),d=laneDesign(history,order)
      assert.equal(d.context.length,trained.clock.n)
      assert.equal(d.context.length,trained.when.n)
      assert.ok(d.plans.every(p=>p.x.length===trained.locations.n))
      const expected=lanePredict(trained,d)
      assert.deepEqual(embedded(trained,history,order),expected)
      assert.ok(expected.zones.every(p=>p.step>=1&&p.step<=5&&p.score>=0&&p.score<=1))
    }
  })
