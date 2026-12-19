import test from 'node:test'
import assert from 'node:assert/strict'
import {basename,join} from 'node:path'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root as pair} from '../scripts/mistvale-evolution-inlet-lance-pair-direct.mjs'
import {root as transfer} from '../scripts/mistvale-evolution-inlet-lance-kestrel-transfer.mjs'
import {root as fill} from '../scripts/mistvale-evolution-inlet-lance-harbor-fill.mjs'
import {root as relay} from '../scripts/mistvale-evolution-inlet-lance-kestrel-relay.mjs'
import {rolling,windows,signals} from '../scripts/mistvale-evolution-inlet-lance-kestrel-report.mjs'
import {create,tally,update} from '../scripts/mistvale-evolution-inlet-lance-kestrel-trust.mjs'

const initialize=()=>({state:create(),predict:()=>({
  first:'guild',arm:'guild',queue:['guild','line','caravan','foundry'],method:'test'
})})
function fixture(){
  const files=new Map()
  const store=(d,k,t)=>files.set(join(d,k),structuredClone(t))
  const read=(d,k)=>structuredClone(files.get(join(d,k)))
  const state=create(),parent={split:'search'},player={test:true}
  const old={counts:{2:0,3:0,4:0}}
  store(fill,'summary',old);store(pair,'closed-95',{j:95})
  const plan={prior:digest(old),revision:basename(transfer),split:'search',start:96,limit:360,warm:digest(state),
    parent:digest(parent),player:digest(player)}
  store(transfer,'plan',plan);store(pair,'plan',parent);store(relay,'policy-10',player)
  let chain=digest(plan)
  for(const j of [96,97]){
    const seat=j-96,first='guild',queue=['guild','line','caravan','foundry']
    const view={c:{n:2,goal:'leaders',slots:1},incumbent:'base'}
    const arms=['base',...queue],ys={},proof={}
    for(const a of arms){
      ys[a]={hash:a,win:a===first,timeout:false,actions:10}
      proof[a]={origin:a==='base'?'control':a===first?'fresh':'prior'}
    }
    const stamp='source-'+j,prev=digest(read(pair,'closed-'+(j-1)))
    const m={players:2,seats:[0,1],config:{townLimits:{actions:1}}}
    const t={stamp,chain:prev,m,views:[view,view]}
    store(join(pair,'map-'+j),'ticket',t)
    const u={j,stamp,chain:prev,data:{key:digest(t)}},up=digest(u),k='closed-'+j
    const score=tally(state,view,first,first,ys,queue)
    const ticket={method:'test',j,seat,chain,stamp:u.stamp,up,policy:digest(state),queue,first,accept:score.accept}
    const panel={view,ys,proof},d=join(transfer,'map-'+j)
    update(state,view.c,'base',first,first,ys,queue)
    store(pair,k,u);store(d,'ticket',ticket);store(d,'panel',panel);store(d,'model',state)
    const result={ticket:digest(ticket),panel:digest(panel),prior:'base',b:ys.base,first,arm:first,...score}
    const n=j-95,totals={seats:n,keep:0,direct:n,auto:n-1,accepted:n-1,
      fresh:n,reused:3*n,fixed:n,learned:n,orders:n*10}
    const s={j,counts:{2:n,3:0,4:0},stamp:u.stamp,chain,seat,result,model:digest(state),totals,up}
    store(transfer,k,s);chain=digest(s)
  }
  return {read,store}
}
test('rolling report separates prior, direct and accepted wins and verifies cumulative cost',()=>{
  const {read,store}=fixture(),q=rolling(2,read,initialize)
  assert.deepEqual([q.keep,q.direct,q.auto,q.missed,q.gained,q.orders],[0,2,1,1,1,20])
  const corrupted=read(transfer,'closed-97')
  corrupted.totals.orders++
  store(transfer,'closed-97',corrupted)
  assert.throws(()=>rolling(2,read,initialize),assert.AssertionError)
})
test('a tampered ticket or model breaks the transfer chain',()=>{
  for(const field of ['ticket','panel','model']){
    const {read,store}=fixture(),d=join(transfer,'map-96')
    store(d,field,{...read(d,field),extra:1})
    assert.throws(()=>rolling(2,read,initialize),assert.AssertionError)
  }
})
test('the first eligible map is checked even if the model file and seal agree with each other',()=>{
  const {read,store}=fixture(),d=join(transfer,'map-96'),s=read(transfer,'closed-96')
  const fake={...read(d,'model'),dry:900}
  store(d,'model',fake)
  store(transfer,'closed-96',{...s,model:digest(fake)})
  assert.throws(()=>rolling(1,read,initialize),assert.AssertionError)
})
test('a re-sealed first ticket cannot swap two low ranked proposals',()=>{
  const {read,store}=fixture(),d=join(transfer,'map-96'),s=read(transfer,'closed-96')
  const ticket=read(d,'ticket')
  ticket.queue=['guild','line','foundry','caravan']
  store(d,'ticket',ticket)
  s.result.ticket=digest(ticket)
  store(transfer,'closed-96',s)
  assert.throws(()=>rolling(1,read,initialize),assert.AssertionError)
})
test('a change of fallback on the common prefix need not alter the actual opening',()=>{
  assert.deepEqual(windows([
    {b:'caravan',a:'guild',last:'base'},
    {b:'line',a:'base',last:'line'},
    {b:'guild',a:'line',last:'line'},
    {b:'base',a:'base',last:'guild'},
    {b:'foundry',a:'caravan',last:'caravan'}
  ]),{proposals:4,openingRoutes:2,sharedStarts:2,sharedReverted:1,lateRevisions:3})
  assert.throws(()=>windows([{b:'line',a:'base',last:'foundry'}]),assert.AssertionError)
})
test('contact coverage separates absence of sight from a visible but out of range threat',()=>{
  const x={enemy_n:1,eta:2,matrix_danger:0,matrix_adverse:0,matrix_favorable:0,
    matrix_isolated:0,terrain_goodMeeting:1}
  const t=signals([{x,now:{...x,matrix_danger:1}},{x:{...x,enemy_n:0},now:null}])
  assert.deepEqual([t.x.samples,t.x.visible,t.x.quickApproach,t.x.danger],[2,1,1,0])
  assert.deepEqual([t.now.samples,t.now.danger],[1,1])
  assert.throws(()=>signals([{x:{...x,matrix_danger:undefined}}]),assert.AssertionError)
})
