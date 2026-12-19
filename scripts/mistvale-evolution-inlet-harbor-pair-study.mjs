// Three frozen input sets. The extra public matrix is reconstructed
// from exactly the same R1 prefix as the old board. No DEV score involved.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,save,get,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {controls,load} from './mistvale-evolution-inlet-shoal-study.mjs'
import {root as field,read} from './mistvale-evolution-inlet-harbor-field.mjs'
import {root as seed,guard,groups,restore} from './mistvale-evolution-inlet-harbor-pair-seed.mjs'
import {train,evaluate} from './mistvale-evolution-inlet-harbor-pair-train.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
const revision=version([...sources('mistvale-evolution-inlet-harbor-pair-study.mjs')])
export const root=join(home,'harbor-pair-study',revision)
const eq=assert.deepEqual
export const has=(dir,key)=>existsSync(join(dir,key+'.json'))
export function merge(data,extra){
  eq(data.length,extra.length)
  return data.map((t,j)=>{
    const m=extra[j]
    eq([t.i,t.seat,!!t.x],[m.i,m.seat,!!m.x])
    return {...t,m:m.x}
  })
}
export function readData(start,last){
  const rows=[]
  for(let j=start;j<=last;j++)rows.push(...read(j))
  return merge(load(start,last),rows)
}
export function specs(){
  const s=groups(),keys=get(field,'features')
  eq(keys.length,249)
  return {...s,matrix:{board:s.board.board,matrix:keys}}
}
export function compareResults(rows){
  const live={},search={}
  const fake=rows.map(({i,seat,calls})=>{
    const results={},routes={}
    for(const [k,call] of Object.entries(calls)){
      results[k]={win:!!call.hit,timeout:false};routes[k]=k
    }
    return {i,seat,routes,results}
  })
  for(const [a,b] of [['board','rules'],['matrix','board'],['matrix','shoal'],['auto','shoal']]){
    live[a+'-'+b]=compare(rows,a,b).all
  }
  for(const k of ['matrix','auto'])search[k]=compare(fake,k,'old').all
  return {live,search}
}
export function locked(){
  const model=get(root,'model'),p=get(root,'plan'),ticket=get(root,'ticket')
  eq([revision,digest(model),digest(p)],[p.revision,ticket.model,ticket.plan])
  return model
}
export async function run(mode){
  const verify=mode==='verify',follow=mode==='follow'
  assert.ok(verify||follow||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  const stopped=()=>!verify&&existsSync(join(root,'STOP'))
  async function ready(label){
    while(!has(field,label)){
      if(stopped())return false
      assert.ok(follow&&alive(field),'Resume harbor-field before '+label)
      await sleep(5000)
    }
    return !stopped()
  }
  try{
    console.log(root)
    if(!await ready('page-204'))return
    const ctrl=controls(),a=readData(184,200),b=readData(201,204),names=specs()
    guard(a,b)
    const plan={revision,split:'search',controls:digest(ctrl),specs:names,train:digest(a),cal:digest(b),
      protocol:'Fixed player and search policies. Compare 188 public fields plus 249 role, strength, terrain and timing fields against 188 public fields, historical 205-210.',
      seed:digest(get(seed,'ticket')),prefix:digest(get(field,'page-204'))}
    save(root,'plan',plan,verify)
    const model=train(a,b,names,ctrl),old=restore()
    for(const k of ['rules','board']){
      eq(digest(old.models[k]),digest(model.models[k]))
      eq(digest(old.audit[k]),digest(model.audit[k]))
    }
    save(root,'model',model,verify)
    const ticket={plan:digest(plan),model:digest(model)}
    save(root,'ticket',ticket,verify)
    console.log('frozen',ticket.model,model.player,model.planner)
    if(!await ready('static'))return
    const test=readData(205,210)
    guard(a.concat(b),test)
    const {rows,summary}=evaluate(locked(),ctrl,test)
    const ref=get(seed,'summary')
    for(const k of ['rules','board']){
      eq([summary.live[k],summary.search[k],summary.calibration[k]],[ref.live[k],ref.search[k],ref.calibration[k]])
    }
    save(root,'rows',rows,verify)
    save(root,'summary',{ticket:digest(ticket),fields:digest(get(field,'static')),rows:digest(rows),
      test:digest(test),compare:compareResults(rows),...summary},verify)
    console.log('complete',JSON.stringify({live:summary.live,search:summary.search}))
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
