import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {look} from '../scripts/mistvale-evolution-inlet-grid-view.mjs'
import {inspect} from '../scripts/mistvale-evolution-inlet-pivot-view.mjs'
import {audit} from '../scripts/mistvale-evolution-inlet-pivot-data.mjs'
import {opening,draft,values,select,launch} from '../scripts/mistvale-evolution-inlet-pivot-policy.mjs'
import {validate,ridge,models,searchModel,decision,retry,pick,test as evaluate} from '../scripts/mistvale-evolution-inlet-pivot-train.mjs'

const rank={mp:5,hp:32,reach:2,cost:12,attacks:[{damage:8,strikes:3,reach:2}]}
const lord={id:1,side:0,x:0,y:0,type:'leader',hp:32}
const map={w:2,h:1,tiles:['kc'],rules:{richness:2},spawns:[lord]}
const stock={wood:5,stone:4,metal:3,gem:2,crystal:1}
const M={
  v4Visible:v=>v,v7Context:()=>({ranked:[],map}),mapOf:()=>map,moves:()=>[],routes:()=>[],
  distance:(u,t)=>Math.abs(u.x-t.x),formation:()=> 'line',skillEffects:()=>({guard:0,evade:0}),
  explored:(s,u)=>!u.hidden,evasion:()=>0,townLimits:()=>({actions:2}),townBlocked:()=>true,
  stats:u=>{assert.ok(!u.hidden);return rank},baseRank:()=>rank,twilightUnit:(s,u)=>u,
  income:()=>8,capitalLevel:()=>1,ecoStock:()=>stock,recruitCells:()=>[{x:1,y:0}],recruitTypes:()=>['archer'],
  v11Orders:{funds:()=>42,pay:(s,a)=>a},economy:{has:()=>true,production:()=>stock,prices:()=>({buy:2})},
  heroOffers:()=>[{id:'smith',type:'smith',cell:true,cost:{gold:14,metal:1}}]
}
function view(round){
  return {round,phase:'playing',seat:0,side:0,fog:true,units:[lord],config:{race:0,victory:'leaders'},
    gold:[30,0],commands:[{points:2}],get rng(){throw Error('private stream')}}
}
const invest=look(M,view(1),'invest'),enlist=inspect(M,view(5))
const openVector=opening('leaders',0,invest),lateVector=draft('leaders',0,invest,enlist)
const constant=(v,x)=>v.map((_,i)=>i?0:x)
const player={margin:.025,open:null,draft:{arms:{guild:{delta:constant(lateVector,1)}}}}
const family=(index,i)=>[0,1].map(seat=>{
  const y=(winner,key)=>({hash:digest([i,key]),winner,win:winner===seat,timeout:false,rounds:25,losses:3,actions:70})
  return {index,i,seat,terrain:'terrain'+i,rule:'leaders',race:seat,invest,enlist,
    results:{base:y(0,'base'),guild:y(1,'guild'),line:y(0,'line'),caravan:y(1,'caravan'),foundry:y(0,'foundry')}}
})

test('public offers use visible prices, army and stock without consulting hidden foes',()=>{
  const v=view(5)
  assert.deepEqual([enlist.preview.guild.kind,enlist.preview.line.kind],['hireHero','recruit'])
  assert.deepEqual([enlist.stats.guild_cost,enlist.stats.guild_cashAfter,enlist.stats.line_cashAfter],[16,16,18])
  v.units.push({...lord,id:70,side:1,x:1,hidden:true})
  v.config.seed=908
  v.gold[1]=9999
  assert.deepEqual(inspect(M,v),enlist)
  assert.throws(()=>inspect(M,view(4)))
  assert.throws(()=>opening('leaders',6,invest))
  assert.throws(()=>opening('leaders',0,{...invest,cash:NaN}))
  assert.throws(()=>draft('leaders',0,invest,{...enlist,x:{...enlist.x,players:3}}))
})

test('live choices never read labels, and offline retry only asks for the baseline verdict',()=>{
  const model={miss:[0,1,2,3],keep:[3,2,1,0]}
  for(const k of Object.keys(model))model[k]=model[k].map(n=>constant(lateVector,n))
  const blocked=()=>assert.fail('forbidden information')
  const t={rule:'leaders',race:0,invest,enlist:{x:enlist.x,stats:enlist.stats,get preview(){return blocked()}},
    get results(){return blocked()},get grid(){return blocked()},get terrain(){return blocked()}}
  assert.equal(decision(player,t),'guild')
  const original={win:true}
  Object.defineProperty(t,'results',{value:new Proxy({base:original},{get:(o,k)=>k==='base'?o.base:blocked()})})
  assert.equal(retry(model,t),'guild')
  original.win=false
  assert.equal(retry(model,t),'foundry')
  t.enlist=null
  assert.equal(retry(model,t),'caravan')
  assert.equal(decision(player,t),'base')
  t.enlist=undefined
  Object.defineProperty(t,'enlist',{get:blocked})
  const open={arms:{foundry:{delta:constant(openVector,.6)}}}
  assert.equal(decision({...player,open},t),'foundry')
})

test('the fifth-turn handoff occurs once per fresh player, with no late catch-up',()=>{
  const logs=[],built=[]
  const spawn=()=>launch(M,{},()=> 'base',v=>logs.push(v.window),a=>{
    built.push(a)
    return ()=>()=>a
  },player)
  const a=spawn()
  assert.deepEqual([1,2,4,5,5,6].map(r=>a(view(r))),['base','base','base','guild','guild','guild'])
  const b=spawn()
  assert.deepEqual([1,4,6].map(r=>b(view(r))),['base','base','base'])
  assert.deepEqual(built,['guild'])
  assert.deepEqual(logs,['invest','enlist','invest'])
})

test('archive audit binds both branch previews to the same past and the fifth turn',()=>{
  const start=[1,4,{kind:'end'}],snap={enlist:{offset:1,prefix:digest([start]),preview:enlist.preview}}
  const row={seat:0,results:{},links:{}},items={}
  for(const arm of ['guild','line']){
    const trace=[start,[0,5,enlist.preview[arm]]]
    const data={trace,hash:traceHash(trace),repairs:[],result:{commands:[1,1],winner:0,rounds:5,losses:[0,0]}}
    row.results[arm]=terminal(data,0)
    row.links[arm]=digest(data)
    items[arm]={link:row.links[arm],one:{data}}
  }
  const check=delta=>audit(row,{enlist:{...snap.enlist,...delta}},k=>items[k])
  check({})
  assert.throws(()=>check({prefix:digest([])}))
  assert.throws(()=>check({preview:{...enlist.preview,line:enlist.preview.guild}}))
  items.line.one.data.repairs.push('unexpected')
  assert.throws(()=>check({}))
})

test('validation rejects a split terrain, duplicated seats and unsupported outcomes',()=>{
  const fresh=()=>structuredClone(family(184,30))
  assert.equal(validate(fresh()).length,2)
  assert.throws(()=>validate(fresh().slice(1)))
  for(const patch of [t=>t.seat=0,t=>t.index=205,t=>t.terrain='other',t=>t.results.base.hash=digest('other'),
    t=>t.results.guild.win=false,t=>t.enlist=null,t=>t.results.line.actions=0]){
    const rows=fresh()
    patch(rows[1])
    assert.throws(()=>validate(rows))
  }
  const other=family(205,31).map(t=>({...t,terrain:'terrain30'}))
  assert.throws(()=>validate([...fresh(),...other]))
})

test('weighted ridge shares the solve and selection penalizes variation between maps',()=>{
  const rows=[{v:[1,1],w:1},{v:[1,-1],w:1}]
  assert.deepEqual(ridge(rows,2,t=>[3,2*t.v[1]]),[[2,0],[0,1]])
  assert.deepEqual(ridge(rows.flatMap(t=>[t,t]).map(t=>({...t,w:.5})),2,t=>[3,2*t.v[1]]),[[2,0],[0,1]])
  const v=values({chance:[.25],arms:{guild:{delta:[0],keep:[-1],miss:[1]}}},[1])
  assert.equal(v.guild,.325)
  assert.equal(select(v,.325),'base')
  assert.throws(()=>values({arms:{line:{delta:[0,1]}}},[1]))
  const weak={net:0,noise:0}
  assert.equal(pick({live:{paired:{net:4,noise:8},conditional:{net:3,noise:1},
    pairedLate:weak,conditionalLate:weak}}),'conditional')
})

test('incremental training is deterministic and a swapped winner has zero net map gain',()=>{
  const rows=Array.from({length:8},(_,j)=>family(184,j)).flat()
  const fitted=models(rows),search=searchModel(rows)
  assert.deepEqual(fitted,models(rows))
  assert.deepEqual(Object.keys(fitted).sort(),['conditional','conditionalLate','paired','pairedLate'])
  const stats=evaluate(family(201,50),fitted,search)
  assert.deepEqual([stats.live.guild.gain,stats.live.guild.lost,stats.live.guild.net,stats.live.guild.noise],[1,1,0,0])
  assert.deepEqual([stats.offline.guild.gain,stats.offline.guild.lost,stats.offline.guild.commands],[1,0,280])
})

// Isolate the archive reader in this module instance. No real dataset or
// filesystem writes are needed to test the 27 page seal and split checks.
test('fit reader checks every page and rejects a re-sealed terrain crossing the split',async()=>{
  const dataURL='data:text/javascript,'+encodeURIComponent(
    'export const pages={},home="memory",get=(_,key)=>pages[key],save=()=>{throw Error("write")};'+
    'export {digest} from '+JSON.stringify(new URL('../scripts/mistvale-evolution-inlet-purse-data.mjs',import.meta.url).href))
  const {pages}=await import(dataURL)
  const url=new URL('../scripts/mistvale-evolution-inlet-pivot-fit.mjs?fixture',import.meta.url).href
  const hook=registerHooks({resolve(id,ctx,next){
    if(ctx.parentURL===url&&id==='./mistvale-evolution-inlet-purse-data.mjs')return {url:dataURL,shortCircuit:true}
    return next(id,ctx)
  }})
  let read
  try{({read}=await import(url))}finally{hook.deregister()}
  pages.plan={revision:'r',split:'search',trainEnd:200,selectEnd:204}
  pages.summary={plan:digest(pages.plan),pages:[]}
  const update=(index,rows)=>{
    const page={revision:'r',index,rows,hash:digest(rows)}
    pages['batch-'+index]=page
    pages.summary.pages[index-184]=digest(page)
  }
  for(let j=184;j<=210;j++)update(j,Array.from({length:36},(_,i)=>family(j,j*100+i)).flat())
  assert.equal(read().rows.length,1944)
  const hold=pages['batch-205'].rows
  hold[0].terrain=hold[1].terrain=pages['batch-184'].rows[0].terrain
  assert.throws(read)
  update(205,hold)
  assert.throws(read)
})
