import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get,design} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,id,task,files,book as attack} from './mistvale-evolution-harbor-games.mjs'
import {protect} from './mistvale-evolution-harbor-shield.mjs'
import {book as defenses} from './mistvale-evolution-harbor-defend.mjs'
import {book as treasury} from './mistvale-evolution-harbor-bank.mjs'
import {convoy} from './mistvale-evolution-harbor-front.mjs'
import {reserve} from './mistvale-evolution-harbor-budget.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {combine} from './mistvale-evolution-harbor-hard-games.mjs'
import {read} from './mistvale-evolution-harbor-signals.mjs'
const url=new URL(import.meta.url)
const revision=version([...files,url.href,...['harbor-hard-games','harbor-shield','harbor-budget',
  'harbor-clear','relief-public','toll-position','pressure-hold','detach-lanes'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='harbor-retry/'+revision
export const prior='5013e23ec4393218690b6730d69ec7ba142e0dc09b0ab98d630b152a17a18d93'
export function option(M,ctx,intent,q,record){
  const controller={defense:protect,save:reserve,assault:convoy}[q.kind]
  return controller(visible(M),ctx,intent,q,record)
}
if(!isMainThread&&workerData===tag){
  const M=runtime()
  installKnownForts(M)
  await batch(url,tag,null,task(M,input(),frozen().model.x,option))
}

// The finished anchor supplies a deadline, not a prediction of the rival's
// next order. The live policy never receives the trace, attacker or seat.
export function vary(anchor,r,history){
  const deadline=Math.min(8,Math.max(5,anchor.in?.prior?.round??6))
  const early=Math.min(6,deadline)
  const adjusted=history.length>=2&&history.slice(-2).every(t=>!t.out)
  const plans=[
    ['assault',1,early,4,9,1,true],
    ['save',4,early,3,8,-1,true],
    ['assault',1,5,4,6,-1,false],
    ['defense',4,early,2,0,0,false],
    ['assault',2,early,1,10,-1,true],
    ['save',4,early,2,7,1,false],
    ['assault',1,4,3,6,1,false],
    ['assault',2,5,2,12,0,true],
    ['save',4,Math.min(7,deadline),4,12,-1,false],
    ['defense',3,5,3,0,0,true],
    ['assault',1,5,5,7,1,true],
    ['assault',3,early,3,8,-1,false]
  ]
  const [kind,start,turn,size,gate,axis,far]=plans[r-1]
  const fire=adjusted&&kind!=='defense'?Math.max(start+1,turn-1):turn
  return {kind,start,fire,gate,size,axis,far,span:3,screen:r%2===0,grove:far,gear:r!==10}
}
export function setup(){
  const before=join(home,'../toll/archive',prior),p=get(before,'pending')
  assert.equal(digest(get(before,'plan')),prior)
  assert.equal(digest(p),get(before,'summary').pending)
  const db=[attack(),defenses(),treasury()],signals=read('base')
  const missing=new Set(p)
  for(const g of db)for(const t of g.rows)if(t.wins.length)missing.delete(id(t))
  const source=new Map(signals.rows.filter(t=>!t.town).map(t=>[id(t),t]))
  const targets=db[0].jobs.filter(t=>t.arm==='forward').map(t=>t.t)
    .filter(t=>missing.has(id(t))).map(t=>({t,anchor:source.get(id(t))}))
  for(const {t,anchor} of targets)assert.equal(t.source.hash,anchor.hash)
  const plan={revision,engine:environment(),prior,signals:signals.key,intent:frozen().seal.key,
    previous:db.map(g=>[g.key,g.summary.hash]),targets}
  const key=digest(plan),dir=join(home,'retry',key)
  return {dir,key,plan}
}
export function book(n=12){
  const {dir,key,plan}=setup(),done=join(dir,'pass-'+n)
  const rows=get(done,'rows'),summary=get(done,'summary')
  assert.deepEqual(plan,get(dir,'plan'))
  assert.equal(key,summary.key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(id),plan.targets.map(e=>id(e.t)))
  return {dir,key,rows,summary}
}
export async function run(n=12,verify=false){
  assert.ok(Number.isInteger(n)&&n>=1&&n<=12)
  const {dir,key,plan}=setup(),release=verify?()=>{}:lock(dir)
  const {targets}=plan
  try{
    write(dir,'plan',plan,verify)
    let rows=targets.map(({t:{i,index,players,terrain,seat,source}})=>({i,index,players,terrain,seat,results:{base:source},wins:[],trials:{}}))
    const history=new Map(rows.map(t=>[id(t),[]])),passes=[]
    for(let r=1;r<=n;r++){
      const arm='retry-'+r,path=join(dir,'pass-'+r)
      const jobs=targets.filter((_,i)=>!rows[i].wins.length).map(({t,anchor})=>({
        arm,t,choice:{q:vary(anchor,r,history.get(id(t)))}
      }))
      const stage={key,r,prior:digest(rows),jobs:digest(jobs)}
      write(path,'plan',stage,verify)
      const trial=jobs.length?await batch(url,tag,jobs.map(t=>({...t,key:digest(stage),dir,verify})),null,
        Number(process.env.HARBOR_WORKERS||2)):[]
      for(const t of trial){
        const counts=t.trials[arm].counts
        history.get(id(t)).push({out:counts.volley??0})
      }
      rows=combine(rows,trial,arm)
      const pass={r,arm,n:jobs.length,hash:digest(trial),changed:trial.filter(t=>t.trials[arm].first).length,
        added:trial.filter(t=>t.wins.length).map(id),repairs:trial.reduce((v,t)=>v+t.trials[arm].repairs,0)}
      passes.push(pass)
      const summary={key,hash:digest(rows),passes,pending:rows.filter(t=>!t.wins.length).map(id)}
      for(const [k,v] of Object.entries({rows,summary}))write(path,k,v,verify)
      console.log(JSON.stringify(pass))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]??12),process.argv.includes('--verify'))
