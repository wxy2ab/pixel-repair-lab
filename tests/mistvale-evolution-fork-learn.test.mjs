import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {open,play} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {home} from '../scripts/mistvale-evolution-fork-panel.mjs'
import {examples,attributes,fit,predict,branches,distribution} from '../scripts/mistvale-evolution-fork-learn.mjs'
import {initial,panel} from '../scripts/mistvale-evolution-fork-optimize.mjs'
import {choose,bestIndex,pathKey} from '../scripts/mistvale-evolution-fork-order.mjs'
import {rank,assess} from '../scripts/mistvale-evolution-fork-benchmark.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' != '+b)
const outcome=(hash,win=false,patch={})=>({hash,win,timeout:false,rounds:8,losses:2,actions:100,...patch})
const control=outcome('base')
function point(arms=['hero','formation'],offset=20){
  const purchase=arms.includes('hero')||arms.includes('formation')
  return {kind:purchase?'purchase':'advance',round:5,offset,
    context:{sides:2,mode:'war',fog:true,contact:'clear',heroes:0,troops:7},
    options:Object.fromEntries(arms.map(arm=>[arm,[{kind:arm}]])),
    features:{hero:{guard:true,reserve:4,originalCost:{gold:15},screens:0},
      formation:{to:'front',from:'magic',reason:'vacancy',triosBefore:0,triosAfter:1},
      orders:[{screen:true},{},{healer:false}],features:{visible:0,near:12}}}
}
function observation(original,arms,p=point(Object.keys(arms))){
  return {point:p,results:{original,...arms}}
}
function row(i,seat,original,cases){
  return {i,seat,players:2,original,cases}
}
const gain=outcome('gain',true)
const timeout=outcome('late',false,{timeout:true})

test('Optimization holds out the entire map and pools seats and retries once per feature',()=>{
  const rows=[
    row(1,0,control,[observation(control,{hero:gain})]),
    row(1,1,control,[observation(control,{hero:control})]),
    row(2,0,control,[observation(control,{hero:timeout})]),
    row(2,1,gain,[observation(gain,{hero:control})])
  ]
  const {items,samples}=initial('search-0',rows)
  const a='search-0-1',b='search-0-2'
  assert.deepEqual(items.map(t=>t.id),[a,a,b,b])
  assert.equal(items[0].history[0].input,null)
  assert.equal(items[0].history[1].chain[0].arm,'hero')
  assert.equal(items[0].history[1].fromPanel,true)
  assert.equal(digest(items[0].task),digest({i:1,players:2,seat:0}))
  samples.push(...examples(a,point(['hero']),{original:control,hero:gain}))
  const table=fit(samples)
  const pooled=table['hero/0']
  assert.equal(pooled.maps,2)
  close(pooled.value,2/3-.06)
  close(pooled.wins,2/3)
  close(pooled.changed,2/3+1)
  assert.equal(pooled.timeouts,1)
  for(const feature of attributes(point(),'hero'))
    assert.deepEqual(table['hero/0/'+feature],pooled)
  assert.deepEqual(table['hero/1'],{maps:1,value:-1,wins:0,changed:1,timeouts:0})
  assert.deepEqual(fit([...samples,...samples.filter(t=>t.id===a)]),table)
  for(const id of [a,b]){
    const held=fit(samples,id)
    assert.deepEqual(held,fit(samples.filter(t=>t.id!==id)))
    assert.equal(predict(held,false,point(),'hero').count,1)
    const changed=samples.map(t=>t.id===id?{...t,value:900,features:['private']} : t)
    assert.deepEqual(fit(changed,id),held)
  }
  assert.deepEqual(predict(fit(samples,b),true,point(),'hero'),{count:0,expected:0,priority:.055})
  const invalid=structuredClone(rows)
  invalid[0].cases[0].results.original=timeout
  assert.throws(()=>initial('search-0',invalid))
})

test('A victory is permanent unless a faster, less costly victory is available',()=>{
  const faster=outcome('faster',true,{rounds:7,losses:12,actions:300})
  const safer=outcome('safer',true,{rounds:7,losses:1,actions:400})
  const cheaper=outcome('cheaper',true,{rounds:7,losses:1,actions:90})
  const history=[timeout,control,gain,faster,safer,cheaper,{...cheaper,hash:'tied'},
    outcome('long loss',false,{rounds:100}),gain].map(result=>({result}))
  assert.deepEqual(history.map((_,k)=>bestIndex(history.slice(0,k+1))),[0,1,2,3,4,5,5,5,5])
  const reward=(original,hero)=>examples('map',point(['hero']),{original,hero})[0].value
  assert.equal(reward(control,gain),1)
  assert.equal(reward(gain,timeout),-1)
  assert.equal(reward(faster,safer),.18)
  assert.equal(reward(safer,faster),-.18)
  assert.equal(reward(cheaper,history[6].result),0)
  assert.equal(reward(timeout,control),.06)
  assert.equal(reward(control,timeout),-.06)
})

test('Every contrast uses its own paired denominator and keeps interruptions and identical commands',()=>{
  const purchase=point(),advance=point(['duo','trio'])
  const rows=[
    observation(control,{hero:gain,formation:timeout},purchase),
    observation(gain,{hero:control},purchase),
    observation(control,{formation:control},purchase),
    observation(control,{duo:gain,trio:{...gain,complete:false}},advance),
    observation(gain,{duo:gain,trio:timeout},advance),
    observation(timeout,{duo:control},advance)
  ]
  assert.deepEqual(branches(purchase,rows[1].results),[['hero','original']])
  assert.equal(examples('map',advance,rows.at(-1).results).length,1)
  const stats=distribution(rows)
  const ns=Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,v.all.n]))
  assert.deepEqual(ns,{'hero-original':2,'formation-original':2,'hero-formation':1,
    'duo-original':3,'trio-original':2,'trio-duo':2})
  const hero=stats['hero-original'].all
  assert.deepEqual([hero.gained,hero.lost,hero.net],[1,1,0])
  const purchasePair=stats['hero-formation'].all
  assert.deepEqual([purchasePair.originalTimeouts,purchasePair.gained,purchasePair.net],[1,1,1])
  const march=stats['trio-duo']
  assert.deepEqual(march.all,{n:2,original:2,wins:1,gained:0,lost:1,net:-1,
    originalTimeouts:0,timeouts:1,changed:1,incomplete:1})
  for(const k of ['players/2','war','clear'])assert.deepEqual(march[k],march.all)
  assert.equal(stats['formation-original'].all.changed,1)
})

test('Ranking requires only the original win flag and public proposal features, never trial answers',()=>{
  const p=point(),advance=point(['duo','trio'],p.offset)
  const table=fit(examples('training',p,{original:control,hero:gain,formation:timeout}))
  const privateValue=()=>{throw Error('Read a future answer')}
  const secret={original:{win:false,get hash(){return privateValue()}},
    cases:[p,advance].map(point=>({point,get results(){return privateValue()}}))}
  const ordered=rank(table,secret)
  assert.equal(ordered.length,4)
  assert.equal(ordered[0].arm,'hero')
  assert.deepEqual(rank(table,secret),ordered)
  assert.deepEqual(rank({},secret).map(c=>c.arm),['hero','formation','duo','trio'])
  const rows=[
    row(0,0,control,[observation(control,{hero:timeout,formation:gain},p),
      observation(control,{duo:gain,trio:control},advance)]),
    row(1,0,gain,[observation(gain,{hero:timeout,formation:control},p)]),
    row(2,0,gain,[])
  ]
  const scored=assess(table,rows)
  assert.deepEqual(scored.outcomes[0].choices,ordered)
  assert.equal(scored.outcomes[0].firstHash,timeout.hash)
  assert.equal(scored.outcomes[1].first,false,'A single choice may lose the original win')
  assert.equal(scored.outcomes[2].firstHash,gain.hash)
  assert.deepEqual(scored.overall,{n:3,eligible:2,original:2,learned:1,uniformExpected:1.5,
    formationFirst:2,oracleWithOriginal:3})
  assert.deepEqual([scored.failed.n,scored.won.n],[1,2])
  rows[0].cases[0].results={original:control,hero:gain,formation:control}
  const flipped=assess(table,rows)
  assert.deepEqual(flipped.outcomes[0].choices,ordered)
  assert.equal(flipped.outcomes[0].first,true)
})

test('Branch identity uses ordered command offsets and contents, not point metadata or arm names',()=>{
  const p=point(['hero']),entry={point:p,arm:'hero'}
  const same={point:{...p,context:{},features:{},options:{other:p.options.hero}},arm:'other'}
  const later={point:{...p,offset:p.offset+1},arm:'hero'}
  assert.equal(pathKey([entry]),pathKey([same]))
  assert.notEqual(pathKey([entry]),pathKey([later]))
  assert.notEqual(pathKey([entry]),pathKey([{point:point(['formation']),arm:'formation'}]))
  assert.notEqual(pathKey([entry,later]),pathKey([later,entry]))
})

// The engine only replays a four-round stream of end commands. A fixed
// public observation lets us exercise proposal ordering without running AI.
function fixture(){
  const engine=runtime(),config={seed:3,races:[0,1],sides:2,limit:4,size:2}
  const game=open(config),trace=[]
  try{
    const combat=game.s.rng>>>0,terrain=digest(engine.mapOf(game.view()).tiles)
    const players=config.races.map(()=>()=>({next:()=>({kind:'end'})}))
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    const base={combat,terrain,result,trace,hash:traceHash(trace),win:false}
    const units=['leader','line','bow','mage'].map((type,id)=>({id,type,side:0,x:0,y:id,hp:10,mp:4}))
    const M={
      v4Visible:()=>({units,fog:false,gold:[20,0]}),mapOf:()=>({rules:{city:false}}),
      v7Context:()=>({chief:units[0],ranked:[{goal:{x:10,y:1},near:12,guarded:0}],threats:[],foes:[]}),
      stats:u=>({mp:u.mp,reach:2,attacks:[{range:u.type==='line'?'melee':'ranged',
        reach:2,magic:u.type==='mage',damage:3,strikes:2}]}),
      moves:(_,id)=>[{x:3,y:id}],distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
      formation:u=>u.type,terrainInfo:()=>({defense:0})
    }
    return {M,record:{proof:{row:{seat:0,config,terrain}},base}}
  }finally{game.dispose()}
}

test('Scored and exploratory queues are reproducible and do not offer the same path twice',()=>{
  const {M,record}=fixture()
  const table=fit(examples('another board',point(['duo','trio']),{original:control,duo:timeout,trio:gain}))
  const history=[{chain:[],result:timeout}]
  const run=step=>choose(M,history,()=>record,table,step)
  for(const step of [1,4]){
    const a=run(step),b=run(step)
    assert.deepEqual(a.queue,b.queue)
    assert.equal(pathKey(a.chain),a.queue[0].key)
    assert.equal(a.parent,0)
    assert.equal(a.explore,step===4)
    assert.equal(a.queue.length,6)
    assert.equal(new Set(a.queue.map(t=>t.key)).size,6)
    const draw=t=>parseInt(digest([step,t.key]).slice(0,8),16)/2**32
    const scores=a.queue.map(t=>step===4?draw(t):t.priority)
    assert.deepEqual(scores,scores.toSorted((x,y)=>y-x))
    if(step===1)assert.equal(a.arm,'trio')
  }
  const selected=run(1)
  history.push({chain:selected.chain,result:timeout})
  const retry=run(1)
  assert.equal(retry.parent,0)
  assert.ok(!retry.queue.some(t=>t.key===pathKey(selected.chain)))
})

test('First River block alone reproduces each leave-one-map-out ranking',t=>{
  if(!existsSync(join(home,'7/block-0.json')))return t.skip('No initial training block')
  const {book}=panel('7',0)
  const {samples,items}=initial('7',book.rows)
  assert.equal(items.length,32)
  assert.equal(new Set(items.map(t=>t.id)).size,32)
  for(const [i,r] of book.rows.entries()){
    const {id}=items[i]
    const table=fit(samples,id)
    const without=initial('7',book.rows.filter(row=>row.i!==r.i))
    assert.deepEqual(table,fit(without.samples))
    const expected=rank(table,r)
    const blinded={original:{win:r.original.win},cases:r.cases.map(({point})=>({point}))}
    assert.deepEqual(rank(table,blinded),expected)
    assert.equal(expected.length,items[i].history.length-1)
    assert.ok(expected.every(c=>c.count<32&&Number.isFinite(c.priority)))
  }
})
