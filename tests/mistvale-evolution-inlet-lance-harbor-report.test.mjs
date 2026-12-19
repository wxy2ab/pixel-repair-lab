import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {progress,cycleStats,evalStats,independent,warnings,strongStats,opportunities} from '../scripts/mistvale-evolution-inlet-lance-harbor-report.mjs'
import {revision as strongRevision,compare} from '../scripts/mistvale-evolution-inlet-lance-harbor-strong.mjs'
import {plan} from '../scripts/mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {root as cycle,revision,summarize} from '../scripts/mistvale-evolution-inlet-lance-harbor-cycle.mjs'
import {name} from '../scripts/mistvale-evolution-inlet-lance-harbor-shadow.mjs'

const eq=assert.deepEqual
test('separate missing strategies from missed wins and the risk of forced changes',()=>{
  const t=(arm,win)=>({routes:{keep:'base',both:arm},choices:{both:'line'},
    outcomes:{base:{win:win==='base'},guild:{win:win==='guild'},line:{win:win==='line'},
      foundry:{win:win==='build'},caravan:{win:win==='build'}}})
  const rows=[t('base','base'),t('base','line'),t('line','guild'),t('guild','guild'),t('guild',''),t('guild','build'),{choices:{}}]
  eq(opportunities(rows),{seats:7,eligible:6,losses:5,noRescue:2,openingOnly:1,unresolved:1,recovered:1,kept:1,wrong:1,lost:0,forcedRescue:1,forcedLost:1})
  delete rows[0].outcomes.guild
  assert.throws(()=>opportunities(rows))
})
test('strong report follows the source chain, retaining skipped boards and rejecting tampered totals',()=>{
  const lane={name:'contact',d:'source',start:96,end:360}
  const upstream={split:'search'},parent={j:96,chain:digest(upstream)}
  const initial='weights',p={revision:strongRevision,split:'search',upstream:digest(upstream),lane:lane.name,first:96,end:360,initial}
  const row={i:96,j:96,chain:digest(p),stamp:digest(parent),record:null,after:initial,total:compare([])}
  const read=(d,k)=>d==='source'?(k==='plan'?upstream:parent):(k==='plan'?p:row)
  eq(strongStats(lane,1,read),{maps:1,chain:digest(row),...compare([])})
  row.total.added=5
  assert.throws(()=>strongStats(lane,1,read))
  row.total.added=0
  row.after='other'
  assert.throws(()=>strongStats(lane,1,read))
  row.after=initial
  parent.j=97
  assert.throws(()=>strongStats(lane,1,read))
})
const keys=['closed-0','closed-1','closed-2']
const state=(overrides={},files=['closed-0.json'])=>progress(keys,new Set(files),
  {alive:true,stop:false,now:110000,threshold:60,started:4000,lastAt:6000,inputAt:10000,...overrides})
test('only a ready, running stream can stall, and a recent new input resets its age',()=>{
  eq(state().state,'stalled')
  eq(state({inputAt:null},[]).gaps,[])
  eq(state({inputAt:null},[]).state,'waiting')
  eq(state({inputAt:null}).state,'waiting')
  eq(state({inputAt:109500}).state,'running')
  eq(state({started:105000}).state,'running')
  eq(state({stop:true}).state,'STOP')
  eq(state({alive:false}).state,'inactive')
  eq(state({alive:false},keys.map(k=>k+'.json')).state,'complete')
  eq(warnings({fill:state(),delay:state({stop:true})},{alive:false,complete:true}),['fill stalled 100s','delay STOP'])
})
test('report gaps inside the contiguous prefix without treating another worker as a hole',()=>{
  const p=state({},['closed-0.json','closed-2.json','commit-1.json'])
  eq([p.done,p.last,p.next,p.gaps,p.state],[1,'closed-0','closed-1',['closed-1'],'gap'])
  const odd=['grid-185','grid-187','grid-189']
  eq(progress(odd,new Set(['grid-185.json','grid-186.json','grid-187.json']),
    {alive:true,stop:false,inputAt:null}).state,'waiting')
})
test('arena is restricted to aggregate progress even if new fields appear',()=>{
  let calls=0
  const publicFields={alive:true,stop:false,done:5,maps:360,games:21,required:1440,complete:false}
  const status=()=>{calls++;return {...publicFields,get outcomes(){assert.fail('hidden result')},root:'private'}}
  eq(independent(status),publicFields)
  eq(calls,1)
})
test('cycle validates fill linkage and paired costs, counting only sampled boards',()=>{
  const f={plan:{split:'search'}},c={plan:{revision,source:digest(f.plan),split:'search',limit:96}}
  const load=(d,k)=>(d===cycle?c:f)[k]
  const routes={keep:'base',auto:'line'},ys={base:{win:false,timeout:false},line:{win:true,timeout:false}}
  const trial={cap:10,spent:9,hit:1,win:true,second:false}
  const r={j:37,seat:0,terrain:'t',routes,ys,runs:{prior:{...trial,hit:0,win:false},conditional:trial}}
  const row={i:0,j:37,seat:0,chain:digest(c.plan),routes}
  c['sample-0']=r;c['commit-0']=row
  const u=f['closed-0']={idx:0,j:37,terrain:'t',seat:0,chain:digest(f.plan)}
  const s=c['closed-0']={i:0,j:37,terrain:'t',stamp:digest(u),chain:digest(c.plan),hash:'model',
    body:{ticket:digest(row),row:digest(r)},total:summarize([r])}
  const skip=f['closed-1']={idx:1,j:38,terrain:'t2',seat:null,chain:digest(u)}
  c['closed-1']={i:1,j:38,terrain:'t2',stamp:digest(skip),chain:digest(s),hash:'model',body:null,total:s.total}
  const result=cycleStats(2,load)
  eq([result.maps,result.n,result.play.auto.flips,result.search.conditional.rescue],[2,1,1,1])
  skip.terrain='wrong'
  assert.throws(()=>cycleStats(2,load))
  s.total.n++
  assert.throws(()=>cycleStats(1,load))
  s.total.n--
  trial.cap++;s.body.row=digest(r);s.total=summarize([r])
  assert.throws(()=>cycleStats(1,load))
  eq(cycleStats(0,()=>assert.fail('no closed boards')),null)
})
test('later SEARCH comparisons use a frozen reference on the same seats, never the retrospective rate',()=>{
  const files={plan},load=k=>{assert.ok(Object.hasOwn(files,k),'Unexpected read '+k);return files[k]}
  const stats={seats:1080},base={wins:26,timeouts:4,extraLoss:3}
  let chain=digest(plan)
  for(let k=0;k<37;k++){
    const tag=name(k),b=k-26,policy={pick:'both',b}
    const page=files[tag]={tag,chain,next:digest(policy)}
    chain=digest(page)
    if(b<9)continue
    files['policy-'+b]=policy
    const later=b===9?null:{seats:72,live:{auto:{...base,wins:27},frozen:base}}
    files['through-'+b]={plan:digest(plan),b,chain,leader:'both',policy:page.next,stats,later}
  }
  eq(evalStats(8,()=>assert.fail('no sealed reference')),null)
  eq(evalStats(9,load).later,null)
  const t=evalStats(10,load)
  eq([t.through,t.retrospective9.seats,t.later.seats,t.autoMinusFrozen9.wins],[10,1080,72,1])
  files['through-10'].later.seats=144
  assert.throws(()=>evalStats(10,load))
  files['through-10'].later.seats=72
  files['policy-9'].pick='changed'
  assert.throws(()=>evalStats(10,load))
  eq(evalStats(8,load),null)
})
