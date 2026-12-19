import {test} from 'node:test'
import assert from 'node:assert/strict'
import {approval,slotValue,roster,vanguard} from '../scripts/mistvale-evolution-vanguard.mjs'
import {combine} from '../scripts/mistvale-evolution-vanguard-data.mjs'
import {assess,labels,utility} from '../scripts/mistvale-evolution-vanguard-fit.mjs'
import {paired} from '../scripts/mistvale-evolution-vanguard-balance.mjs'
import {features,rank,summary,dataset} from '../scripts/mistvale-evolution-vanguard-search.mjs'
import {picks} from '../scripts/mistvale-evolution-vanguard-arena.mjs'

const forest=(p,h=0)=>({mean:[0,0,0],trees:[[p,0,h]]})
const vote=(p,h=0)=>({forest:forest(p,h),caution:.2,margin:.02})
const situation={n:4,front:0,fire:1,healer:0,hurt:2,urgent:1,pace:5,reach:1,delay:2}
const rider={screen:0,fly:0,reach:1,hp:32,mp:5,cost:13,power:12,magic:0,
  stranded:0,refill:1,eta:1,ranged:0,heal:0}
function board(){
  const stats=(type,cost,reach=1)=>({type,cost,reach,hp:32,mp:5,attacks:[{damage:4,strikes:3,reach}]})
  const menu=[stats('rider',13),stats('line',13),stats('armor',14),stats('wing',15),stats('fire',25,3)]
  const M={stats:u=>menu.find(t=>t.type===u.type),formation:u=>u.type,
    v4Visible:v=>v,distance:(u,v)=>Math.abs(u.x-v.x)+Math.abs(u.y-v.y),
    abilities:()=>[],recruitTypes:()=>menu.map(t=>t.type),twilightUnit:(_,u)=>u,
    mapOf:()=>({w:2,h:1,tiles:['..'],spawns:[],rules:{city:true}}),townLimits:()=>({actions:1}),
    explored:(_,u)=>u.x<2,ecoStock:()=>({wood:1}),economy:{recipes:{tailwind:{cost:{gold:11,wood:1}}}}}
  const live={round:1,phase:'playing',gold:[24,99],side:0,fog:true,eco:true,units:[
    {id:1,side:0,type:'rider',hp:13,x:1,y:0,mp:4},
    {id:2,side:1,type:'unknown',hp:50,x:2,y:0,mp:6}]}
  const order={kind:'recruit',type:'rider',x:0,y:0}
  return {M,live,order}
}
test('screen, missing recovery, arrival and cash reserve change the proposed value',()=>{
  const score=(t={},a={})=>slotValue({...rider,...t},{...situation,...a})
  assert.ok(score({screen:1})>score())
  assert.ok(score({screen:1},{front:3})<score({screen:1}))
  assert.ok(score({heal:4})>score({heal:4},{healer:1}))
  assert.ok(score({eta:4})<score())
  assert.ok(score({cost:14,stranded:1,refill:0})<score())
})
test('the alternative is an affordable screen on the original tile, with all 15 differences',()=>{
  const {M,live,order}=board(),q=roster(M,live,order)
  assert.deepEqual(q.action,{...order,type:'line'})
  assert.deepEqual([q.before.screen,q.after.screen,q.after.refill,q.after.left],[0,1,1,11])
  assert.equal(q.x.length,73)
  assert.deepEqual(q.x.slice(58),q.x.slice(43,58).map((x,i)=>x-q.x[i+28]))
  assert.equal(q.x[8],4)
  assert.equal(q.x[13],1)
  assert.equal(q.x[16],0)
  live.units.pop()
  live.config={seed:123}
  live.gold[1]=0
  assert.deepEqual(q,roster(M,live,order))
  live.units.push({side:1,hp:20,x:1,y:0,type:'fire'})
  assert.equal(roster(M,live,order).x[16],1)
})
test('no alteration of an inaccessible, expired, non-purchase or single-choice action',()=>{
  const {M,live,order}=board()
  for(const patch of [{x:2},{kind:'move'},{type:'fire'}])assert.equal(roster(M,live,{...order,...patch}),null)
  for(const patch of [{phase:'done'},{side:1},{round:8},{gold:[12,42]}])assert.equal(roster(M,{...live,...patch},order),null)
  M.recruitTypes=()=>['rider']
  assert.equal(roster(M,live,order),null)
})
test('one change invalidates the cached queue, a veto preserves the original driver',()=>{
  for(const accept of [true,false]){
    const {M,live,order}=board(),events=[]
    let calls=0,decisions=0
    const player=vanguard(M,{fallback:()=>{calls++;return {next:()=>order}},notify:e=>events.push(e)},
      null,null,null,x=>{assert.equal(x.length,73);decisions++;return accept})
    const driver=player(live)
    assert.equal(driver.next().type,accept?'line':'rider')
    assert.equal(driver.next().type,'rider')
    assert.equal(player(live).next().type,'rider')
    assert.equal(calls,accept?3:2)
    assert.equal(events.length,+accept)
    assert.equal(decisions,1)
  }
})
test('a high risk purchase can be declined despite positive estimated difference',()=>{
  assert.ok(approval(vote(.56),[]))
  assert.ok(!approval(vote(.56,.6),[]))
})
const won={win:true,timeout:false,hash:'win'},lost={win:false,timeout:false,hash:'loss',losses:8,rounds:15,actions:65}
const event={x:[0],arms:[1],offset:6}
const source={key:'m',i:3,j:5,index:1,seat:1,players:2,games:[lost,won,lost],events:[event]}
const timing={models:[forest(.8),forest(.1)],margin:0,caution:0}
const offer={x:Array(73).fill(0),offset:2,round:1}
test('paired targets use original timing, reject mismatched buys and do not invent a new result',()=>{
  const {M,live,order}=board()
  const q=roster(M,live,order)
  const base={trace:[[1,1,order]]},row={...source,terrain:'m',results:{control:lost,trial:lost}}
  const data={trace:[[1,1,q.action]],events:[{...q,original:order,offset:0,round:1,stage:'vanguard'}]}
  const t=combine(source,{row,data},base,timing)
  assert.equal(t.control,won)
  assert.equal(labels([t])[0].y[2],1)
  assert.equal(assess([t],vote(.9)).metrics.lost,1)
  assert.equal(assess([t],vote(.2)).metrics.wins,1)
  assert.throws(()=>combine(source,{row,data},{trace:[]},timing))
  assert.throws(()=>combine(source,{row,data:{events:[]}},base,timing))
  assert.equal(paired(t,source,timing).offer,t.offer)
  assert.equal(paired(t,{...source,events:[{...event,offset:0}]},timing).offer,null)
  assert.throws(()=>paired(t,{...source,seat:0},timing))
  const a=assess([t],vote(.2)).metrics
  assert.ok(utility([a])>utility([{...a,timeouts:1}]))
})
test('search only reads the completed loss and available plans, never the new outcomes',()=>{
  const state={loss:lost,offer,timing:{round:5,choice:2}}
  const row={key:'a',state,results:[lost,lost,won]},model=vote(.9)
  assert.deepEqual(features(state),features({...state,results:[lost,won,lost],winner:1}))
  assert.deepEqual(dataset([row])[0].x,features(state))
  assert.equal(rank(state,model),2)
  assert.equal(rank({...state,offer:null},model),1)
  assert.equal(rank({...state,timing:null},vote(0)),2)
  assert.equal(rank({...state,timing:null,offer:null},model),0)
  assert.equal(rank({...state,loss:won},model),0)
  assert.deepEqual(picks({direct:model,balanced:vote(0),retry:vote(0)},state),
    {direct:true,balanced:false,fixed:2,retry:1})
  const rows=[row,{...row,state:{...state,offer:null}},{...row,state:{...state,loss:won},results:[won,lost,lost]}]
  assert.equal(summary(rows,null).stats.trials,2)
  assert.equal(summary(rows,vote(0)).stats.trials,2)
  assert.equal(summary(rows,vote(0)).stats.solved,1)
  assert.equal(summary(rows,model).stats.solved,2)
})
