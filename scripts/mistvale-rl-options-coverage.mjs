// Charge real command counts. A map stays urgent until a seat has a win.
// Only after exhausting the opening menu can the scheduler request a
// different tactical controller. Replay-only, never imported by a player.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {opponent,validate,runOne} from './mistvale-evolution-tideline-base.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {waves,build} from './mistvale-evolution-inlet-unwon.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
const eq=assert.deepEqual
const rl=join(home,'..','rl'),pool=join(rl,'options-pool-4574b7de55fc48057b61')
const feed=join(rl,'options-stream-4722956263bb59c6f8c7')
const snapshot=join(rl,'options-input-v1')
const raw=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc')
const revision=version([...sources('mistvale-rl-options-coverage.mjs')].sort())
export const root=join(rl,'options-coverage-'+revision)
const hash=(d,k)=>createHash('sha256').update(readFileSync(join(d,k+'.json'))).digest('hex')
const improves=(a,b)=>a.win&&(!b.win||(a.rounds<=b.rounds&&a.losses<=b.losses&&(a.rounds<b.rounds||a.losses<b.losses)))

export function allocate(seats,limit,lookup){
  assert.ok(Number.isSafeInteger(limit)&&limit>0)
  const tasks=seats.map((t,i)=>({...t,i,best:t.parent,n:0,count:0,spent:0,changes:[],arm:t.shoal}))
  const solved=new Set(tasks.filter(t=>t.best.win).map(t=>t.terrain))
  const before=solved.size,calls=[]
  let left=limit
  function run(t,arm,extra=false){
    const {commands,finish}=lookup(t.i,arm,extra)
    assert.ok(Number.isSafeInteger(commands)&&commands>0)
    const paid=Math.min(left,commands),complete=paid===commands
    left-=paid;t.spent+=paid
    calls.push({index:t.i,arm,extra,paid,complete})
    if(!complete)return
    const y=finish()
    eq(y.actions,paid)
    t.count++
    if(improves(y,t.best)){
      t.best=y;t.arm=arm
      t.changes.push(arm)
      solved.add(t.terrain)
    }
  }
  function step(t){run(t,t.options[t.n++][0])}
  for(const t of tasks){
    if(!left)break
    step(t)
  }
  const groups=Map.groupBy(tasks,t=>t.terrain)
  // Alternate physical seats so no particular faction monopolizes the retries.
  for(const [terrain,group] of groups){
    if(!left||solved.has(terrain))continue
    while(left&&!solved.has(terrain)&&group.some(t=>t.n<t.options.length)){
      for(const t of group){
        if(!left||solved.has(terrain))break
        if(t.n<t.options.length)step(t)
      }
    }
    if(!left||solved.has(terrain))continue
    for(const arm of waves(group[0].group).flat()){
      if(!left||solved.has(terrain))break
      for(const t of group){
        if(!left||solved.has(terrain))break
        run(t,arm,true)
      }
    }
  }
  while(left){
    let top,score=-Infinity
    for(const t of tasks)if(t.n<t.options.length){
      const s=t.options[t.n][1]*(t.changes.length ? .33 : 1)*(t.best.win?1:1.25)/(1+.15*(t.n-1))
      if(s>score){score=s;top=t}
    }
    if(!top)break
    step(top)
  }
  const rows=tasks.map(t=>({i:t.map,seat:t.seat,arm:t.arm,best:t.best,changes:t.changes,spent:t.spent,complete:t.count}))
  eq(rows.reduce((s,t)=>s+t.spent,0),limit-left)
  return {calls,rows,counts:{maps:groups.size,parents:before,solved:solved.size,seats:tasks.length,
    covered:tasks.filter(t=>t.count).length,improved:tasks.filter(t=>t.changes.length).length,
    rescue:tasks.filter(t=>t.best.win&&!t.parent.win).length,wins:tasks.filter(t=>t.best.win).length,
    repeat:tasks.reduce((s,t)=>s+Math.max(0,t.changes.length-1),0),complete:tasks.reduce((s,t)=>s+t.count,0),
    extra:calls.filter(t=>t.extra).length,paid:limit-left}}
}

function page(b){
  const d=join(pool,String(b)),receipt=get(d,'result')
  eq([receipt.b,receipt.files.orders],[b,hash(d,'orders')])
  let rows
  if(b<=12){
    eq(hash(snapshot,'summary'),'6fedbceacbcb41536d029fc618eac5c61f405a1fc32b1ccdb1186ab1e468d15f')
    const spec=get(snapshot,'summary').batches.find(t=>t.id===b)
    eq([spec.hash,spec.source],[hash(snapshot,b),receipt.input])
    rows=get(snapshot,b)
  }else{
    const dir=join(feed,String(b)),t=get(dir,'input')
    eq([t.b,t.source,hash(dir,'input')],[b,receipt.input,get(dir,'result').digests.input])
    rows=t.rows
  }
  const {limit,plans}=get(d,'orders')
  const seats=rows.map((r,i)=>{
    const options=plans.weighted[i][1]
    eq(options.map(([a])=>a).sort(),Object.keys(r.results).filter(a=>a!==r.shoal).sort())
    return {map:r.i,seat:r.seat,terrain:r.terrain,group:r.group,parent:r.results[r.shoal],shoal:r.shoal,options}
  })
  eq([seats.length,new Set(seats.map(t=>t.terrain)).size,limit],
    [108,36,Math.floor(195*seats.reduce((s,t)=>s+t.parent.actions,0)/100)])
  return {rows,seats,limit,key:hash(d,'orders')}
}
export async function run(mode){
  assert.ok(['--run','--verify','--follow'].includes(mode))
  const verify=mode==='--verify',unlock=lock(root)
  let rt
  try{
    const upstream=get(raw,'plan')
    eq([upstream.split,upstream.config.opponent,get(pool,'plan').split],['search',opponent,'search'])
    const spec={revision,split:'search',engine:environment(),opponent,source:digest(upstream),pool:hash(pool,'plan'),
      protocol:'First pass, unsolved boards, tactics on exhausted boards, then weighted revisits. No promotion.'}
    save(root,'plan',spec,verify)
    let chain=digest(spec),totals={}
    console.log(root)
    for(let b=1;b<=30;b++){
      const dir=join(root,String(b))
      while(!existsSync(join(pool,String(b),'result.json'))){
        if(mode!=='--follow'||existsSync(join(root,'STOP')))return
        await wait(60000)
      }
      if(!verify&&existsSync(join(root,'STOP')))return
      const {rows,seats,limit,key}=page(b)
      const plan={chain,b,key,limit,source:digest(rows)}
      save(dir,'plan',plan,verify)
      function lookup(i,arm,extra){
        const r=rows[i]
        if(!extra)return {commands:r.results[arm].actions,finish:()=>r.results[arm]}
        rt??=runtime()
        const p=get(join(raw,String(r.i)),'plan'),m=p.map
        validate([m],'search')
        eq([p.split,m.i,m.terrain,p.group],['search',r.i,r.terrain,r.group])
        const driver=build(r.group,arm,upstream.config)
        const result=runOne(rt.M,rt.mask,m,r.seat,arm,dir,digest(plan),driver,verify,false)
        eq(result.receipt.repairs,0)
        return {commands:result.one.data.trace.length,finish:()=>terminal(result.one.data,r.seat)}
      }
      const result=allocate(seats,limit,lookup)
      if(rt){rt.close();rt=null}
      save(dir,'calls',result.calls,verify)
      save(dir,'seats',result.rows,verify)
      const s={plan:digest(plan),calls:digest(result.calls),rows:digest(result.rows),counts:result.counts}
      save(dir,'result',s,verify)
      chain=digest(s)
      for(const [k,n] of Object.entries(result.counts))totals[k]=(totals[k]??0)+n
      console.log(b,JSON.stringify(result.counts))
      if(b===12||b===30){
        save(root,b===12?'retrospective':'extension',{through:b,chain,totals},verify)
        totals={}
      }
    }
  }finally{try{rt?.close()}finally{unlock()}}
}
if(import.meta.main)await run(process.argv[2])
