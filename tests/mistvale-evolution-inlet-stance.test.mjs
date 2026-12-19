import test from 'node:test'
import assert from 'node:assert/strict'
import {offers,player,driver,select,width,rate} from '../scripts/mistvale-evolution-inlet-stance-policy.mjs'
import {fit,plan,labels,advance} from '../scripts/mistvale-evolution-inlet-stance-learn.mjs'
import {collect} from '../scripts/mistvale-evolution-inlet-stance-loop.mjs'
import {inspect} from '../scripts/mistvale-evolution-inlet-stance-play.mjs'

const eq=assert.deepEqual
const diag={bad:0,dry:0},initial=fit([],diag)
const b={win:false,losses:12,rounds:20,actions:100,timeout:false},win={...b,win:true}
const prior={kind:'attack',id:1,target:2},shot={...prior,attack:1}
const move={kind:'move',id:1,x:1,y:0,z:0}
const board=(x=0,round=3)=>({phase:'playing',side:0,round,config:{sides:3,victory:'leaders'},
  units:[{id:1,side:0,x,y:0,hp:15,mp:1-x},{id:2,side:1,x:2,y:0,hp:20,mp:1}]})
// Closing the gap makes the short weapon available. Its becoming the
// new default must not change the original ranged weapon.
const M={v4Visible:v=>({...v,units:v.units.filter(u=>!u.hidden)}),
  distance:(a,b)=>Math.abs(a.x-b.x),sight:()=>true,mapOf:()=>({w:3,h:1,tiles:['...']}),
  moves:()=>[{x:1,y:0,cost:1,path:[{x:1,y:0}]}],stats:()=>({hp:25,mp:1,reach:2,attacks:[{reach:1},{reach:2}]}),
  formation:()=> 'bow',terrainInfo:(_s,x)=>({defense:20+20*x}),
  preview:(_s,id,target,attack)=>{eq([id,target,attack],[1,2,1]);return {}},
  exchangeOdds:u=>({dealt:u.x?12:5,taken:0,loss:0,kill:0,revive:0,enemyRevive:0})}
const build=(_M,ctx)=>()=>({next(){ctx.notify({stage:'original',action:prior});return prior}})
const commands=(controller,engine=M)=>{
  const logs=[],fallback=()=>({next:()=>({kind:'end'})})
  return {logs,start:controller(engine,{notify:t=>logs.push(t)},fallback)}
}
test('offers only use public reachable cells and retain the original target and weapon',()=>{
  const v=board(),copy=structuredClone(v),e=offers(M,v,prior)
  eq(v,copy)
  eq(e.shot,shot)
  eq(e.orders.map(t=>t.action),[move])
  eq(select(initial.model,e).v.length,width)
  const other=board()
  other.config.seed=993
  other.units.push({id:9,side:2,x:1,y:0,hp:5,hidden:true})
  eq(offers(M,other,prior),e)
  other.units[1].hidden=true
  eq(offers(M,other,prior),undefined)
  eq(offers({...M,explored:(_s,p)=>p.x!==1},{...v,fog:true},prior),undefined)
  eq(offers({...M,mapOf:()=>({w:3,h:1,tiles:['.v.']})},v,prior),undefined)
  eq(offers(M,v,{...shot,attack:0}),undefined)
  const t=e.before
  eq(rate(t,{...t,loss:t.loss+.02,dealt:99},0,0),null)
})

test('relocate before firing, cancel the stale action queue and enforce the horizon across turns',()=>{
  for(const limit of [1,4]){
    const controller=limit===1?driver(build,null,{position:0,index:0,limit}):player(build,initial.model)
    const {logs,start}=commands(controller)
    for(let j=0;j<limit;j++){
      const turn=start(board(0,3+j))
      eq(turn.next(),move)
      eq(turn.next(board(1,3+j)),shot)
      eq(turn.next(board(1,3+j)),{kind:'end'})
    }
    eq(start(board(0,8)).next(),prior)
    eq(logs.map(t=>t.stage),[...Array(limit).fill(['stance','stance-fire']).flat(),'original'])
  }
})

test('a failed shot after moving is discarded and the base player replans',()=>{
  const engine={...M,preview:(v,...args)=>v.units.length===1?null:M.preview(v,...args)}
  const {start,logs}=commands(player(build,initial.model),engine),turn=start(board())
  eq(turn.next(),move)
  const after=board(1)
  after.units[1].hidden=true
  eq(turn.next(after),{kind:'end'})
  eq(turn.next(board(1)),{kind:'end'})
  eq(logs.map(t=>t.stage),['stance'])
})

const event=(round,strength)=>({offset:round*3,round,
  orders:[{v:[1,...Array(26).fill(0)],strike:strength,screen:strength}]})
const early=event(2,4),late=event(8,10),last=event(15,15)
const cautious={...initial,model:{...initial.model,margin:.04}}
const id=({position,index,limit})=>[position,index,limit]
const record=(c,y,count=1)=>{
  const key=id(c).join('-')
  return {arm:key,link:key,y,edits:Array(count).fill(move)}
}
test('the first pair is fixed, the live choice is chronological and only search ranks the suffix',()=>{
  const prefix=plan([early,late],b,cautious)
  eq(plan([early],b,cautious).live,null)
  eq(id(prefix.live),[1,0,4])
  const extended=plan([early,late,last],{...win,rounds:25,actions:250},cautious)
  eq(extended.paired.map(id),[[0,0,4],[0,0,1]])
  eq(id(extended.live),id(prefix.live))
  eq(extended.live.v,prefix.live.v)
  eq(id(extended.top),[2,0,4])
  // A first-pair win does not excuse skipping a different live action.
  const out=collect(prefix,b,c=>record(c,c.position?b:win),false)
  eq(out.trials.map(t=>t.kind),['pair','pair','live'])
  eq(out.y,b)
  eq(advance(diag,[{b,...out}]).now.missed,1)
})

test('an unchanged longer horizon shares one physical trace and stops after success unless exploration widens',()=>{
  const options=plan([early,late],b,initial),calls=[]
  const play=c=>{calls.push(id(c));return record(c,win)}
  const out=collect(options,b,play,false)
  eq(calls,[[0,0,4]])
  eq(out.trials.map(t=>[t.limit,!!t.alias]),[[4,false],[1,true]])
  const r={i:5,seat:0,b,...out},now=advance(diag,[r]).now
  eq([now.games,now.orders,now.aliases,now.pairedChanges],[1,100,1,0])
  eq(labels([r]).map(t=>[t.w,t.causal]),[[1.5,true],[1.5,true]])
  eq(collect(options,b,play,true).trials.map(t=>t.kind),['pair','pair','search'])
  eq(collect(null,b,()=>assert.fail('unexpected simulation'),true),{live:null,y:b,trials:[]})
})

test('when both horizons fail a later rescue teaches only the search ranker',()=>{
  const options=plan([early,late],b,initial)
  const out=collect(options,b,c=>record(c,c.position?win:b,c.limit===4?2:1),false)
  eq(out.trials.map(t=>[t.kind,!!t.alias]),[['pair',false],['pair',false],['search',false]])
  const r={i:7,seat:0,b,...out},data=labels([r])
  eq(data.map(t=>[t.causal,t.outcome[0]]),[[true,0],[true,0],[false,1]])
  const paired=fit(data.slice(0,2),diag),full=fit(data,diag)
  eq(full.model,paired.model)
  assert.notDeepEqual(full.ranks[0],paired.ranks[0])
  eq(full.ranks[1],null)
  const {now}=advance(diag,[r])
  eq([now.live,now.found,now.again,now.missed,now.games],[0,1,1,1,3])
  const guarded=fit(data,{bad:2,dry:3})
  assert.ok(guarded.wide&&guarded.model.penalty>full.model.penalty)
})

test('branch verification rejects an altered prefix, combat stream, firing order or destination',()=>{
  const e={...offers(M,board(),prior),offset:1},c={position:0,index:0,limit:1}
  const parent={terrain:'field',combat:12,trace:[[1,2,{kind:'end'}],[0,3,prior]]}
  const edit={stage:'command/stance',round:3,prior,shot,action:move,offset:1,position:0,index:0}
  const fire={stage:'command/stance-fire',round:3,action:shot,offset:2}
  const one={orders:[[edit,fire]],data:{...parent,trace:[parent.trace[0],[0,3,move],[0,3,shot]]}}
  eq(inspect(parent,one,0,e,c),[edit])
  for(const change of [
    t=>t.data.combat++,t=>t.data.trace[0][1]++,t=>t.data.trace[2][2]={...shot,attack:0},
    t=>t.orders[0][0].action.x++,t=>t.orders[0][1].offset++
  ]){
    const bad=structuredClone(one)
    change(bad)
    assert.throws(()=>inspect(parent,bad,0,e,c))
  }
})
