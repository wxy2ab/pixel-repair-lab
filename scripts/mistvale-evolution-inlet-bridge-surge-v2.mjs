import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {prefix,opening,prior} from './mistvale-evolution-inlet-finish-origin.mjs'
import {trio} from './mistvale-evolution-inlet-bridge-surge-v2-policy.mjs'
import {surge} from './mistvale-evolution-inlet-bridge-surge-sun-policy.mjs'
import {record} from './mistvale-evolution-inlet-book.mjs'

const standard={count:1,gate:0,standoff:14,start:2,school:4,save:false,pass:true,branch:1,keep:true,
  after:1,team:1,hold:false,skew:2,invest:false,guard:[],steps:0,chase:false,reserve:false,limit:10,cache:true}
const thrust={cheap:true},assault={pause:1,duo:true,evade:true}
export const choices=[
  {...thrust,label:'inventory'},
  {...thrust,label:'cover',support:true},
  {...thrust,label:'confirm',confirm:true},
  {...thrust,label:'wave',hornAt:'wave'},
  {...thrust,label:'close',hornAt:'reach'},
  {...thrust,label:'trained',hornAt:'trained'},
  {...thrust,label:'wave-cover',hornAt:'wave',support:true},
  {...thrust,label:'trained-cover',hornAt:'trained',support:true},
  {...thrust,label:'wave-pair',hornAt:'wave',after:2,count:2,shared:true,duo:true},
  {...assault,label:'delay',hornAt:'wave',after:2},
  {...thrust,label:'launch',hornAt:'open',immediate:true,invest:'force',cache:false},
  {...thrust,label:'wave-flex',hornAt:'wave',immediate:true,invest:'light',team:2,cache:false}
].map((q,i)=>({...standard,start:7,school:0,cohere:true,...q,name:'v2-'+(i+1)}))
const edge='2d4e9f02cf6ad0dee17ecdb816acf8303f4487df00ee19615e2f36715e70ed95'
const folder='inlet-bridge-surge-v2'
const revision=version([...sources('mistvale-evolution-inlet-bridge-surge-v2.mjs')])
function setup(){
  const root=join(home,'../inlet-march',prior),p=get(root,'plan'),rows=get(root,'rows')
  assert.deepEqual([digest(p),p.split,p.engine,p.opponent,digest(rows)],
    [prior,'search',environment(),opponent,'0c7bbab5620e5804581f82fa76ad14ceb7807d6dcbb165ebab3809cbe6302974'])
  const {map,seat,combat,menu}=p.tasks.find(t=>t.map.i===3965&&t.seat===3),entry=menu[0]
  const a=rows.find(t=>t.i===map.i&&t.seat===seat).paid[0],b=verified(root,prior,map,seat,a.arm)
  assert.deepEqual([b.link,b.one.data.combat,entry.q,a.prior,map.config.fog],[a.link,combat,a.q,entry.old.link,'off'])
  const riskDir=join(home,'../cairn/fit',p.risk),risk=get(riskDir,'model')
  assert.equal(digest(risk),get(riskDir,'summary').model)
  const last=join(home,'../inlet-bridge-surge-edge',edge)
  assert.equal(digest(get(last,'plan')),edge)
  const compare=verified(last,edge,map,seat,'edge-1')
  const plan={revision,edge,old:compare.link,parent:prior,arm:a.arm,source:b.link,
    map,seat,combat,entry,choices,split:'search',sight:'protectedView',opponent,risk:p.risk}
  const key=digest(plan),dir=join(home,'..',folder,key)
  return {key,dir,plan,ref:b.one,risk,compare}
}
export function run(verify=false){
  const {key,dir,plan,ref,risk,compare}=setup(),{map,seat,entry}=plan
  write(dir,'plan',plan,verify)
  const M=native(),restore=installKnownForts(M),rows=[],legacy=[]
  console.log(key)
  function play(q,old=false){
    const mask=old?observer(M):protectedView(M),arm=q.name+(old?'-legacy':'')
    const drive=(P,ctx,base,note)=>surge(P,ctx,base,
      sink=>trio(P,sink,base,inner=>opening(P,inner,base,note,risk,entry),q),q)
    try{
      const {one,link,receipt}=runOne(M,mask,map,seat,arm,dir,key,drive,verify,false)
      const d=one.data,result=terminal(d,seat),report=metrics(M,map,d,seat,arm)
      assert.deepEqual([d.repairs,d.combat,d.hash,receipt.n,receipt.hash],[[],plan.combat,result.hash,d.trace.length,d.hash])
      const common=prefix(ref.data.trace,d.trace)
      if(q.label==='inventory'){
        assert.equal(prefix(compare.one.data.trace,d.trace),402)
        assert.deepEqual(d.trace[401],[seat,6,{kind:'economy',op:'craft',type:'hawkbrew'}])
        assert.deepEqual(d.trace[402],[seat,6,{kind:'use',item:'hawkbrew',id:22}])
      }
      assert.ok(!d.trace[common]||d.trace[common][0]===seat)
      for(const e of one.orders[seat])assert.deepEqual(d.trace[e.offset],[seat,e.round,e.action])
      const actions=one.orders[seat].filter(e=>['command/surge','command/tandem','command/bridge','command/finish'].includes(e.stage))
      const changes=actions.filter(t=>t.stage==='command/surge')
      const horns=actions.filter(t=>t.action.item==='skyhorn'&&t.action.kind==='use')
      const roles=actions.find(e=>e.roles)?.roles
      const same=old?digest(one)===digest(verified(dir,key,map,seat,q.name).one):null
      if(old)assert.ok(same)
      console.log(arm,common,roles?.lead,roles?.wings,changes.length,horns.length,result.win,result.rounds,report.own.map(t=>t.round+'/'+t.left).join(','))
      return {i:map.i,index:map.index,seat,key,arm,q,link,result,report,prior:plan.source,common,actions,changes:changes.length,horns,roles,same}
    }finally{mask.close()}
  }
  try{
    for(const q of choices){
      const t=play(q)
      rows.push(t)
      if(q.label==='inventory')write(dir,'inventory',t,verify)
    }
    const target={i:map.i,index:map.index,players:map.players,seat,won:[]}
    for(const row of rows.filter(t=>t.result.win)){
      const t=play(row.q,true)
      legacy.push(t)
      record(target,plan,t,folder,'sun')
    }
    const summary={key,hash:digest(rows),legacyHash:digest(legacy),n:rows.length,distinct:new Set(rows.map(t=>t.result.hash)).size,
      commands:rows.reduce((n,t)=>n+t.result.actions,0),wins:rows.filter(t=>t.result.win).map(r=>r.arm),target}
    write(dir,'rows',rows,verify);write(dir,'legacy',legacy,verify);write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
