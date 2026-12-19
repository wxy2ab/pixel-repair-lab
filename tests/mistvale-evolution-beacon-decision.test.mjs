import assert from 'node:assert/strict'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {registerHooks} from 'node:module'
import {gap} from '../scripts/mistvale-evolution-rendezvous-zones.mjs'
import {sighting} from '../scripts/mistvale-evolution-rendezvous-sight.mjs'

// Old, unrelated trial runners eagerly load archived models on import.
// Keep their stubs inside a private module graph. All seven Beacon
// modules, the live maneuver/rally code and forests remain real.
async function isolatedModules(){
  const scope='?beacon-decision-unit'
  const unused=new Map([
    ['contact-trials',['readTrials','proposal','aliases','summarize']],
    ['challenger-games',['match','inspect']],
    ['frontier-games',['variants']],
    ['compass-policy',['deployment','compass','decide','score']]
  ])
  const hook=registerHooks({resolve(specifier,context,next){
    const result=next(specifier,context)
    if(!context.parentURL?.endsWith(scope))return result
    const name=result.url.match(/\/mistvale-evolution-([\w-]+)\.mjs$/)?.[1]
    if(unused.has(name)){
      const code='export const home="unused"\nfunction blocked(){throw Error("Unexpected archive runner")}' +
        '\nexport {'+unused.get(name).map(k=>'blocked as '+k).join(',')+'}'
      return {url:'data:text/javascript,'+encodeURIComponent(code),shortCircuit:true}
    }
    if(result.url.includes('/scripts/mistvale-')&&result.url.endsWith('.mjs'))return {...result,url:result.url+scope}
    return result
  }})
  const modules={}
  try{
    for(const k of ['policy','learn','search','cycle','data','arena','export']){
      modules[k]=await import('../scripts/mistvale-evolution-beacon-'+k+'.mjs'+scope)
    }
  }finally{hook.deregister()}
  return modules
}
const {policy,learn,search,cycle,data,arena,export:offline}=await isolatedModules()
const {beacon,localBalance,reinforcements,features,act,estimate}=policy
const {ceiling,view}=cycle
const {pivot,before,validate}=data
const {kernel,validate:validateOffline}=offline

const intent=()=>[0,1,2].map(i=>{
  const mean=[0,1,2].map(j=>Number((i+j)%3===0))
  return {n:43,mean,trees:Array.from({length:24},()=>mean.slice())}
})
const rule=(head=0,cut=0)=>({groups:{2:0,3:0,4:0},head,cut})
const cell=(x,y)=>({x,y,z:0})
function board(){
  const unit=(id,x,y,side=0)=>({id,type:id===1||side?'leader':'line',side,...cell(x,y),
    hp:40,mp:id===2?8:4})
  const units=[unit(1,0,0),unit(2,0,1),...Array.from({length:4},(_,j)=>unit(3+j,1,5+j)),unit(10,0,29,1)]
  const tiles=Array.from({length:30},(_,j)=>j===8?'f.':'..')
  const map={w:2,h:30,spawns:units.filter(t=>t.type==='leader'),rules:{victory:'leaders'},tiles}
  const M={
    distance:gap,v4Visible:s=>({...s,units:s.units.filter(t=>!t.invisible)}),mapOf:()=>map,
    townLimits:()=>({}),abilities:()=>[],formation:u=>u.type,
    stats:u=>({hp:40,mp:u.mp,reach:1,mobility:{woods:1},attacks:[{damage:4,strikes:2}]}),
    groundPower:(_,tile)=>tile==='f'?6:0,evasion:()=>0,
    moves:(_,id)=>id!==2?[]:[6,8].map(y=>({...cell(0,y),cost:y-1,
      path:Array.from({length:y-1},(_,i)=>cell(0,i+2))}))
  }
  const v={round:5,units,side:0,gold:[100,80],phase:'playing'}
  return {M,v,tiles}
}
function exercise(factory,allow){
  const {M,v}=board(),votes=[],events=[]
  const model={rule:rule(+allow),intent:intent()}
  const fallback=()=>({next:()=>({kind:'end'})})
  const play=factory(M,{fallback,notify:e=>events.push(e)},model,t=>votes.push(t))
  // Repeat the same eligible public situation with a reversed threshold.
  // A new game gets a new policy instance and must not inherit this vote.
  const first=play(v).next()
  model.rule=rule(+!allow)
  const second=play({...v,round:6}).next()
  return JSON.parse(JSON.stringify({first,second,votes,events}))
}

test('首次部署决定连续有效，浏览器内核与 Node 的动作、通知和观测完全一致',()=>{
  const portable=runInNewContext(kernel()+'\nstartBeacon')
  for(const allow of [true,false]){
    const result=exercise(beacon,allow)
    assert.deepEqual(exercise(portable,allow),result)
    assert.equal(result.votes.length,1)
    assert.equal(result.votes[0].accepted,allow)
    assert.deepEqual(result.first,{kind:'move',id:2,...cell(0,allow?8:6)})
    assert.deepEqual(result.second,result.first)
    assert.deepEqual(result.events.map(t=>t.stage),Array(2).fill(allow?'muster':'deploy'))
  }
})
test('只从可见快照生成特征，拒绝未知地格、错误行动者或无效观测',()=>{
  const {M,v}=board()
  const vote=exercise(beacon,true).votes[0]
  const p={action:vote.action,prior:vote.prior,gain:vote.x.gain,role:'decoy',side:1,
    zone:{home:cell(0,0),fixed:cell(0,5),meeting:cell(0,16)}}
  const teams=[{side:1,press:1,elsewhere:0,probe:0}]
  const observe=(view,offer=p)=>features(M,view,sighting(M,view),teams,offer)
  const x=observe(v)
  assert.deepEqual([x.seen,x.army,x.cover,x.advance,x.delta,x.decoy],[1,5,6,2,2,1])
  const hidden={...v,seed:10,rng:900,opponent:'other',outcome:true,
    units:[...v.units,{...v.units.at(-1),id:11,y:9,invisible:true,hp:200}]}
  assert.deepEqual(observe(hidden),x)
  for(const k of ['seed','opponent','winner','outcome','terrain','id','rng','actions','hash'])assert.ok(!(k in x))
  assert.throws(()=>observe(v,{...p,gain:NaN}),/Invalid deployment vector/)
  assert.throws(()=>observe(v,{...p,prior:{...p.prior,id:1}}),/Invalid public deployment/)
  const f=sighting(M,v)
  f.tiles[8]='?.'
  assert.throws(()=>features(M,v,f,teams,p),/Unknown destination/)
})
test('三轮支援计算按地形和兵种区分先后顺序，排除移动者自身与过远单位',()=>{
  const M={distance:gap}
  const place=cell(0,4)
  const unit=(id,y,opts={})=>({id,...cell(0,y),side:0,role:'line',reach:1,hp:20,mp:1,...opts})
  const units=[unit(1,0),unit(2,1,{reach:3,role:'bow'}),unit(3,0,{side:1}),unit(4,4,{side:2}),
    unit(5,4,{hp:300}),unit(6,9)]
  assert.deepEqual(localBalance(M,{units},1,place,5),{ally:22,enemy:2,other:20,shield:2,range:20,ratio:1})
  const f={w:1,h:5,tiles:['.','.','.','.','.']}
  const supply=()=>reinforcements(M,f,units.slice(0,2),place)
  assert.deepEqual(supply(),{first:0,second:3,gap:3,hp:40,count:2,archers:20,line:20})
  f.tiles[2]='w'
  assert.equal(supply().count,0)
  units[1].fly=1
  assert.equal(supply().count,1)
  assert.equal(supply().archers,20)
  f.tiles[2]='m'
  assert.equal(supply().first,8)
  assert.equal(supply().count,0)
})
test('分支等号走左侧，批准阈值等号保持原案，离线导出拒绝私有字段和损坏森林',()=>{
  const head={cut:0,trees:[['press',.5,-.4,.4],.2]}
  const model={intent:intent(),rule:rule(head,-.1)}
  assert.equal(validateOffline(model),model)
  assert.equal(estimate(head,{press:.5}),-.1)
  assert.equal(act(model.rule,{players:2,press:.5}),false)
  assert.equal(act(model.rule,{players:3,press:.6}),true)
  assert.throws(()=>act(model.rule,{players:5,press:.5}),/Invalid approval rule/)
  assert.throws(()=>estimate(head,{}),/Unknown observation/)
  assert.throws(()=>estimate({trees:[NaN]},{}),/Invalid prediction/)
  assert.throws(()=>validateOffline({...model,rows:[]}))
  assert.throws(()=>validateOffline({...model,rule:rule({cut:0,trees:[['seed',0,1,0]]})}),/Invalid public selector/)
  assert.throws(()=>validateOffline({...model,rule:rule(Infinity)}))
  const broken=intent()
  broken[1].n=42
  assert.throws(()=>validateOffline({...model,intent:broken}))
})
test('回放票据绑定同席位、轮次、原落点、地形、战斗流与首次改令前缀',()=>{
  const {prior,action}=exercise(beacon,true).votes[0]
  const offer={prior,action,round:5,role:'decoy',side:1}
  const event={offset:1,round:5,stage:'deploy',side:1,role:'decoy',action:prior}
  const prefix=[0,5,{kind:'end'}]
  const base={events:[event],trace:[prefix,[1,5,prior]],combat:1,terrain:'map',hash:'a'}
  const alt={...base,trace:[prefix,[1,5,action]],hash:'b'}
  const decision={...offer,offset:1}
  assert.equal(pivot(base,offer,1),event)
  assert.equal(before(null,null,null,null,null),null)
  validate(base,alt,1,decision)
  assert.throws(()=>pivot(base,offer,0))
  assert.throws(()=>pivot(base,{...offer,role:'archer'},1))
  assert.throws(()=>pivot(base,{...offer,round:6},1))
  assert.throws(()=>validate(base,alt,1,null))
  for(const patch of [{terrain:'other'},{combat:2},{trace:[[0,5,{kind:'move'}],alt.trace[1]]}])
    assert.throws(()=>validate(base,{...alt,...patch},1,decision))
  assert.throws(()=>validate(base,base,1,{...decision,action:prior}))
})

const game=(hash,win=false,actions=100,rounds=20,losses=8)=>({hash,win,actions,rounds,losses,timeout:false})
const row=(index,i,seat,positive)=>({
  index,terrain:'map'+i,i,seat,players:2,decision:{x:{players:2}},
  base:game('old',!positive),alternative:game('new',positive)})
test('胜负收益优先于战损，只有两案都赢才奖励更短的对局',()=>{
  const both={base:game('a'),alternative:game('b',false,1,1)}
  assert.equal(learn.outcomes(both),0)
  both.base.win=both.alternative.win=true
  assert.ok(learn.outcomes(both)>0)
  both.alternative.losses=1000
  both.base.win=false
  assert.ok(learn.outcomes(both)>.85)
  assert.equal(learn.diff(both),1)
  assert.ok(!('seed' in learn.reduce({seed:8})))
})
test('整图留批交叉检验不得泄漏同图另一席标签，分组策略只学到其他批次',()=>{
  const rows=[row(1,1,0,true),row(1,1,1,true),row(2,2,0,false),row(2,2,1,false)]
  assert.throws(()=>learn.heldOut(rows.slice(0,2)))
  assert.throws(()=>learn.heldOut([...rows,{...rows[0],index:2}]),/Repeated terrain/)
  const cross=learn.heldOut(rows)
  assert.deepEqual(cross.groups.periods.map(t=>[t.index,t.active,t.gained,t.lost]),[[1,0,0,0],[2,2,0,2]])
  assert.deepEqual([cross.groups.net,cross.groups.down,cross.groups.worst],[-2,1,-2])
  assert.equal(cross.keep.active,0)
  assert.equal(cross.all.active,4)
  assert.equal(learn.measure([{...rows[0],decision:null}],rule(1)).wins,0)
  const only=learn.policies(rows.slice(0,2))
  assert.equal(only.groups.groups[2],2/26)
  assert.equal(only.groups.groups[3],0)
})
test('小型合成配对可复现拟合，候选选择惩罚最差批次且分开报告原策略',()=>{
  const x=exercise(beacon,true).votes[0].x
  const rows=Array.from({length:30},(_,j)=>{
    const positive=(j%5)<3
    return {...row(Math.floor(j/10),Math.floor(j/2),j%2,positive),
      decision:{x:{...x,exposed:positive?0:3}}}
  })
  const fit=learn.fit(rows)
  assert.deepEqual(learn.fit(rows),fit)
  assert.equal(fit.cross.keep.net,0)
  assert.equal(fit.aboveIdentity,fit.cross[fit.name].net>0)
  assert.equal(fit.aboveGroups,fit.cross[fit.name].net>fit.cross.groups.net)
  validateOffline({intent:intent(),rule:fit.rule})
  const score={net:1,worst:0,down:0,lost:0}
  assert.equal(learn.select({keep:{...score,net:15},win:{...score,net:3,worst:-5,down:1},
    safe:{...score,net:2},balance:score,mixed:score,mixedSafe:score}),'safe')
})

function opening(i=2,won=false){
  const staged=game('base-'+i,won)
  const r={i,seat:1,players:3,rule:'eliminate',results:{staged}}
  const deployment={round:5,x:{players:3,press:.5,guardLoss:2}}
  const early={round:8,x:{risk:4}}
  const late={offer:{round:15,x:{flank:3}}}
  return {r,deployment,early,late,request:search.start(r,deployment,early,late)}
}
const controller=()=>({rule:rule(1),chosen:{rescue:'joint',refine:'short'},
  planner:{counts:{},success:.3,time:.25}})
const fixture=(request,results)=>({request,results,key:'map-'+request.id.split('/')[0]})
test('请求仅包含原轨迹可用分支，重试观测只取已付费失败，无未来标签',()=>{
  const {r,deployment,request:s}=opening()
  assert.equal(search.start(r,null,null,null),null)
  assert.deepEqual(search.start(r,deployment,null,null).options,['muster'])
  assert.deepEqual(s.options,['safer','muster','march','group'])
  const x=search.vector(s,'group')
  assert.deepEqual([x.retry,x.turn,x.after,x.erisk,x.dguardLoss,x.lflank,x.rear,x.spread],[0,15,5,4,2,3,1,1])
  assert.deepEqual(search.vector({...s,id:'another',base:{...s.base,hash:'other'}},'group'),x)
  for(const k of ['id','hash','seed','results','seat','winner','terrain'])assert.ok(!(k in x))
  const past={arm:'march',result:{...game('other',false,600,25,6),timeout:true}}
  const b=search.vector(s,'group',past)
  assert.deepEqual([b.retry,b.samePlan,b.changed,b.delta,b.damage,b.priorTimeout],[1,1,1,5,-2,1])
  assert.equal(search.vector(s,'muster',past).samePlan,0)
  assert.throws(()=>search.vector({...s,deploy:{gain:NaN}},'muster'))
})
test('训练保留所有有效请求，每个候选最多附带一个已失败的同席兄弟分支',()=>{
  const {request}=opening()
  const results={safer:game('a',false,20),muster:game('b',true,50),march:game('c',true),group:game('d',true)}
  const t=search.train([{request:null},fixture(request,results)])
  assert.equal(t.samples,7)
  assert.deepEqual(t.counts['safer/3/0'],{n:1,w:0,time:20})
  assert.deepEqual(t.counts['muster/3/0'],{n:1,w:1,time:50})
  const allWins={...results,safer:game('e',true)}
  assert.equal(search.train([fixture(request,allWins)]).samples,4)
  const full=search.train([fixture(request,results),fixture(opening(4,true).request,results)])
  assert.equal(full.counts['march/3/1'].w,0)
  assert.ok(Number.isFinite(estimate(full.success,search.vector(request,'safer'))))
  assert.ok(Number.isFinite(estimate(full.time,search.vector(request,'march'))))
})
test('联合排序同时计入预测指令成本、策略支持与同计划重试折扣',()=>{
  const {request:s}=opening(),m=controller()
  const prior={arm:'march',result:game('bad')}
  const rank=(mode,arm,last)=>search.priority(s,arm,last,m,mode)
  assert.equal(rank('rate','safer'),1/8000)
  assert.equal(rank('short','safer'),1/s.base.actions)
  assert.equal(rank('joint','muster'),1.25*rank('learned','muster'))
  assert.equal(rank('joint','group',prior),.65*rank('learned','group',prior))
  assert.equal(rank('joint','group'),rank('learned','group'))
  const cheap=rank('learned','safer')
  m.planner.time=.9
  assert.ok(rank('learned','safer')<cheap)
})
test('截断分支消耗剩余指令但不算完成、不获胜，恰好耗尽预算可计胜',async()=>{
  const {request:s}=opening(),m=controller()
  const rows=[fixture(s,{safer:game('fail',false,7),muster:game('win',true,4)})]
  for(const budget of [10,11]){
    const paid=[]
    const r=await search.run([s],m,'short',budget,(job,left)=>{
      paid.push([job.arm,left])
      return search.replay(rows)(job,left)
    })
    assert.deepEqual(paid,[['safer',budget],['muster',budget-7]])
    assert.equal(r.used,budget)
    assert.equal(r.completed,budget===10?1:2)
    assert.equal(r.retries,budget===10?0:1)
    assert.equal(r.wins,budget===10?0:1)
    assert.equal('result' in r.log[1],budget===11)
    assert.equal(r.log[1].retry,true)
  }
  const run=(starts,budget,actions)=>search.run(starts,m,'short',budget,()=>({actions,result:null}))
  await assert.rejects(run([s],10,11))
  await assert.rejects(run([s],10,4))
  await assert.rejects(run([s],0,0))
  await assert.rejects(run([s,s],10,10))
  await assert.rejects(run([{...s,options:['march','march']}],10,10))
})
test('只在失败结算后重新排序，一旦翻胜即移除同席剩余分支',async()=>{
  const m=controller()
  m.planner.success={trees:[['retry',0,['safer',0,0,1],['rear',0,0,1]]]}
  const s=opening().request
  const attempt=[]
  const r=await search.run([s,opening(3,true).request],m,'adaptive',30,({id,arm})=>{
    assert.equal(id,s.id)
    attempt.push(arm)
    return {actions:5,result:game(arm,arm==='march',5)}
  })
  assert.deepEqual(attempt,['safer','march'])
  assert.deepEqual([r.chosen,r.used,r.retries,r.wins,r.improved],['joint',10,1,1,1])
  assert.equal(r.winners[0].arm,'march')
  assert.equal(r.log[0].retry,false)
  assert.equal(r.log[1].retry,true)
})
test('优化已胜局时保留最佳终局，余下分支失败、超支或较慢都不覆盖它',async()=>{
  const m=controller(),s=opening(4,true).request
  const before=structuredClone(s)
  const results={safer:game('a',true,3,19,8),muster:game('b',true,4,19,6),
    march:game('c',false,5,10,0),group:game('d',true,6,20,2)}
  const simulate=search.replay([fixture(s,results)])
  for(const budget of [15,18]){
    const r=await search.run([s,opening().request],m,'adaptive',budget,simulate,true)
    assert.deepEqual([r.chosen,r.wins,r.improved,r.saved,r.lossesSaved],['short',0,1,1,2])
    assert.equal(r.winners[0].result.hash,'b')
    assert.deepEqual(r.log.map(t=>t.improved),[true,true,false,budget===15?undefined:false])
    assert.deepEqual(s,before)
  }
  const unchanged=await search.run([s],m,'short',10,()=>({actions:10,result:game('loss',false,10)}),true)
  assert.deepEqual(unchanged.winners,[])
  assert.equal(unchanged.improved,0)
  assert.equal(search.better(s.base,game('tie',true)),false)
  assert.equal(search.better(s.base,game('faster',true,10,18,20)),true)
  assert.equal(search.better(s.base,game('loss',false,10,2,0)),false)
})
test('自适应选择按任务分别用最近三批同预算记录，比较包含全部预算和模式',async()=>{
  const score=(mode,improved,refine=false,saved=0,budget=25000)=>({mode,improved,refine,saved,budget})
  const history=[{scores:[score('rate',100)]},{scores:[score('learned',2)]},{scores:[]},
    {scores:[score('joint',3),score('short',10,false,0,50000),score('short',1,true),score('rate',1,true,5)]}]
  assert.equal(search.select(history,false),'joint')
  assert.equal(search.select(history,true),'rate')
  const gameSet=search.arms.map(k=>[k,game(k,true,100)])
  const records=[fixture(opening().request,Object.fromEntries(gameSet))]
  const scores=await search.compare(records,controller())
  assert.equal(scores.length,2*3*search.modes.length)
  assert.deepEqual([...new Set(scores.map(t=>t.budget))],[10000,25000,50000])
  assert.ok(scores.every(t=>t.refine?t.used===0:t.wins===1))
})
test('循环上界区分翻胜和胜局改进，只有唯一有益的集结分支才单独记账',()=>{
  const m=controller()
  assert.deepEqual(view({model:{rule:m.rule,intent:'unused'},planner:m.planner,
    chosen:m.chosen,forward:'not for prediction'}),m)
  const lose=game('bad'),win=game('good',true)
  const all={safer:lose,muster:win,march:lose,group:lose}
  const rows=[{request:null},fixture(opening().request,all),fixture(opening(3).request,{...all,safer:win}),
    fixture(opening(4).request,{...all,muster:lose}),
    fixture(opening(5,true).request,{...all,muster:game('best',true,80,16,4)})]
  assert.deepEqual(ceiling(rows,false),{available:3,any:2,unique:1})
  assert.deepEqual(ceiling(rows,true),{available:1,any:1,unique:1})
})

test('竞技选择只由公开特征决定，保持、多方基线、分组规则与模型选择分开记账',()=>{
  const staged=game('staged'),alternative=game('new',true)
  const seat={players:2,shared:game('shared'),staged}
  const yes={x:{players:2}}
  const chosen=arena.select(seat,yes,alternative,rule(1),rule(-1))
  assert.equal(chosen.arm,'muster')
  assert.equal(chosen.results.beacon,alternative)
  assert.equal(chosen.results.groups,staged)
  assert.equal(chosen.results.multi,staged)
  assert.equal(arena.select(seat,yes,game('lost'),rule(1),rule(-1)).arm,'muster')
  const denied=arena.select({...seat,players:4},{x:{players:4}},alternative,rule(-1),rule(1))
  assert.equal(denied.arm,'keep')
  assert.equal(denied.results.beacon,staged)
  assert.equal(denied.results.groups,alternative)
  assert.equal(denied.results.multi,alternative)
  const absent=arena.select(seat,null,staged,null,null)
  assert.equal(absent.arm,'none')
  assert.equal(absent.results.beacon,staged)
  assert.deepEqual(arena.ceiling([{...denied,decision:yes},{...absent,decision:null},
    {decision:yes,results:{staged:alternative,muster:staged}}]),
    {n:3,base:1,windows:2,available:1,reached:1,withHindsight:2})
})
test('竞技复算涵盖所有有窗口席位，每批每人数另取无窗口席位和相应整图自对弈',()=>{
  const tasks=[[1,1,2],[1,2,2],[1,3,3],[2,4,2]].flatMap(([index,i,players])=>
    Array.from({length:players},(_,seat)=>({index,i,players,seat})))
  const rows=tasks.map(t=>{
    const active=t.i===2||t.i===3&&t.seat===1
    const decision=active?{x:{players:t.players}}:null
    const staged=game('old'),other=game('test',active&&t.seat===1)
    return {...t,decision,...arena.select({...t,staged},decision,other,rule(-1),rule(1))}
  })
  const jobs=arena.sample(tasks,rows)
  assert.deepEqual(jobs.filter(t=>t.self).map(t=>[t.i,t.seat]),[[1,0],[2,0],[3,0],[4,0]])
  assert.deepEqual(jobs.filter(t=>!t.self&&!t.decision).map(t=>[t.i,t.seat]),[[1,0],[3,0],[4,0]])
  assert.deepEqual(jobs.filter(t=>t.decision).map(t=>[t.i,t.seat]),[[2,0],[2,1],[3,1]])
  assert.deepEqual(jobs.filter(t=>t.changed).map(t=>t.arm),['keep','keep'])
  rows[0].results.muster=game('bad',true)
  assert.throws(()=>arena.sample(tasks,rows))
})
