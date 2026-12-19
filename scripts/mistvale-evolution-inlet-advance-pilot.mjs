import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {root as flow} from './mistvale-evolution-inlet-outlook-flow.mjs'
import {root as confirm} from './mistvale-evolution-inlet-outlook-confirm.mjs'
import {root as index} from './mistvale-evolution-inlet-outlook-confirm-index.mjs'
import {jobs as alarmsFor} from './mistvale-evolution-inlet-outlook-play.mjs'
import {launch,decide} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {player,first,waves} from './mistvale-evolution-inlet-advance-policy.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-advance-pilot.mjs')])
export const root=join(home,'advance-pilot',revision)
export function previous(){
  const end=get(index,'summary'),page=get(index,'block-6')
  eq([end.split,end.pages[5],end.candidate,digest(page.heads)],['search',digest(page),
    'ecf10f7fb11caad2f11e844a22d505e0bfde48a53e801c461091a24cf04616b3',end.candidate])
  return page.heads
}
export function collect(){
  const jobs=[],keys=[],heads=previous()
  let alarms=0,quiet=0
  for(const [panel,d] of [flow,confirm].entries()){
    const spec=get(d,'plan'),seal=get(d,'summary')
    eq([spec.split,spec.engine,spec.opponent,seal.plan],['search',environment(),opponent,digest(spec)])
    let chain=seal.plan
    for(let b=1;b<=6;b++){
      const dir=join(d,'block-'+b),ticket=get(dir,'plan'),key=digest(ticket)
      eq(ticket.chain,chain)
      for(const m of ticket.scheduled){
        const path=join(dir,String(m.i)),page=get(d,'map-'+(8*b-7+m.slot)),row=get(path,'rows')
        eq([page.chain,page.key,page.i,page.rows,row.points.terrain],[chain,key,m.i,digest(row),m.terrain])
        chain=digest(page)
        for(const seat of [0,1]){
          const trigger=first(heads,row.points.points,seat)
          if(!trigger){quiet++;continue}
          if(trigger.kind==='alarm'){alarms++;continue}
          const base=row.points.base[seat]
          const alert=alarmsFor([row.points],heads.hazard)[seat].trip
          const prior=decide(heads.player,alert?.x)
          jobs.push({panel,path,key,m,seat,base,trigger,prior})
        }
      }
      const close=get(d,'closed-'+b)
      eq([close.chain,close.key],[chain,key]);chain=digest(close)
    }
    eq(chain,seal.chain)
    keys.push(chain)
  }
  eq(quiet+alarms+jobs.length,192)
  const plan={revision,keys,split:'search',candidate:digest(heads),opponent,engine:environment(),quiet,alarms,
    jobs:jobs.map(({panel,m,seat,base,trigger,prior})=>({panel,i:m.i,terrain:m.terrain,seat,base,trigger,prior}))}
  return {plan,jobs,heads}
}
export function rollout(M,mask,m,seat,arm,dir,key,driver,ref,expected,verify,closed=false){
  const call=(check,again)=>runOne(M,mask,m,seat,arm,dir,key,driver,check,again)
  const {one,link,receipt}=call(verify||closed,verify),{data,orders,observations}=one
  verifyTrace(data)
  eq([data.combat,receipt.repairs],[ref.one.data.combat,0])
  for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
  const diff=difference(data.trace,ref.one.data.trace),y=terminal(data,seat)
  if(diff)eq(diff.now[0],seat)
  if(expected){
    const mark=observations.find(e=>e.value.stage==='advance')
    eq([mark?.offset,mark?.value.x,mark?.value.arm],[expected.offset,expected.x,arm])
    if(diff)assert.ok(diff.offset>=expected.offset)
  }
  if(y.win&&diff&&!verify&&!closed)eq(call(true,true).link,link)
  return {arm,link,y,diff,orders:orders[seat].length}
}
export function report(rows){
  const total={n:rows.length,old:rows.filter(t=>t.control.y.win).length}
  for(const arm of waves){
    const saved=rows.filter(t=>!t.control.y.win&&t[arm].y.win).length
    const lost=rows.filter(t=>t.control.y.win&&!t[arm].y.win).length
    total[arm]={saved,lost,wins:total.old+saved-lost,changed:rows.filter(t=>t[arm].diff).length}
  }
  total.coverage=rows.filter(t=>!t.control.y.win&&waves.some(a=>t[a].y.win)).length
  return total
}
export function run(limit,mode){
  const verify=mode==='--verify'
  assert.ok(['--verify','--run'].includes(mode)&&Number.isSafeInteger(limit)&&limit>0)
  const {jobs,heads,plan}=collect(),key=digest(plan)
  console.log(root,jobs.length,plan.alarms,plan.quiet)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    save(root,'plan',plan,verify)
    let chain=key
    const rows=[]
    for(let j=0;j<Math.min(limit,jobs.length);j++){
      const {m,seat,trigger,path,key:source,base,prior}=jobs[j]
      const dir=join(root,'case-'+(j+1)),done=existsSync(join(dir,'done.json'))
      if(!verify&&!done&&existsSync(join(root,'STOP')))return
      const ref=verified(path,source,m,null,'base')
      eq(terminal(ref.one.data,seat),base)
      const test=(arm,driver,t)=>rollout(M,mask,m,seat,arm,dir,key,driver,ref,t,verify,done)
      const control=prior==='base'?{arm:'base',link:ref.link,y:base}:test('previous',launch(heads))
      const paired={i:m.i,seat,control,trigger}
      for(const a of waves)paired[a]=test(a,player(heads,()=>a),trigger)
      rows.push(paired)
      const totals=report(rows),page={chain,key,j,row:paired,totals}
      save(dir,'done',page,verify||done)
      chain=digest(page)
      if(!done||verify)console.log(JSON.stringify({i:m.i,seat,totals}))
    }
    if(rows.length===jobs.length)save(root,'summary',{chain,key,totals:report(rows)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv[3])
