// Post-update retention check on SEARCH. Learn a small margin correction
// only when a real shorter prefix outperforms the new live route. No
// coordinates, command ordinal or map identifier enters the student.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {get,save,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime,game,audit,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {opportunity} from './mistvale-evolution-inlet-rung-policy.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {guarded,accept,size,vector} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
import {root as matches} from './mistvale-evolution-inlet-rung-loop.mjs'
import {root as stops} from './mistvale-evolution-inlet-rung-stop.mjs'
import {spec,root as credits} from './mistvale-evolution-inlet-rung-credit.mjs'
const revision=version([...sources('mistvale-evolution-inlet-rung-retain.mjs')].sort())
export const root=join(home,'rung-retain',revision)
const eq=assert.deepEqual
const edits=(q,s)=>q.one.orders[s].filter(t=>t.stage==='command/rung')
// Smallest per-example correction in squared Euclidean distance. Cycle
// through constraints and retain the original model on incompatible signs.
export function adjust(initial,examples){
  const {threshold}=initial,weights=initial.weights.slice()
  const valid=x=>x.v.length===size&&x.v.every(Number.isFinite)&&typeof x.allow==='boolean'
  assert.ok(examples.every(valid))
  for(let pass=0;pass<96;pass++){
    let ok=true
    for(const {v,allow} of examples){
      const sign=allow?1:-1,gap=.025-sign*(value(weights,v)-threshold)
      if(gap<=1e-8)continue
      const norm=v.reduce((s,t)=>s+t*t,0)
      if(!norm)return null
      for(let i=0;i<weights.length;i++)weights[i]+=sign*gap*v[i]/norm
      ok=false
    }
    if(ok)break
  }
  return examples.every(t=>(value(weights,t.v)-threshold)*(t.allow?1:-1)>=.02)?{weights,threshold}:null
}
export function labels(vs,count){
  assert.ok(Number.isInteger(count)&&count>=0&&count<=vs.length)
  return vs.slice(0,count+1).map((v,i)=>({v,allow:i<count}))
}
function features(rt,m,item,s,model){
  const moves=edits(item,s)
  if(!moves.length)return []
  let index=0,prev=null
  const result=[]
  replay(rt.M,rt.mask,m,item.one.data,(k,r,a)=>k===s&&a.kind==='attack',
    (v,a,offset)=>{
      if(offset!==moves[index]?.offset)return
      const t=moves[index++]
      eq(a,t.action)
      const e=opportunity(rt.M,v,t.prior,prev,t.level)
      const o=e.options.find(z=>z.k===t.k)
      eq(o.action,t.action)
      const x=vector(o.v,t.level)
      assert.ok(accept(model.stop,x))
      result.push(x)
      prev=t
    })
  eq(index,moves.length)
  return result
}
function play(rt,m,seat,dir,key,model,arm,mode){
  const file=path(dir,m,seat,arm),fresh=!existsSync(file)
  const execute=()=>game(rt,m,seat,guarded,model)
  if(fresh){
    assert.ok(mode!=='verify'&&mode!=='replay')
    const one=execute(),receipt=audit(rt,m,one,seat)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(dir,key,m,seat,arm)
  eq([item.one.data.repairs,item.receipt.repairs],[[],0])
  if(!fresh)eq(audit(rt,m,item.one,seat),item.receipt)
  if(mode==='replay')eq(digest(execute()),digest(item.one))
  return item
}
function select(rt,info,r,current,model){
  const {m,key,dir}=info,{seat}=r,moves=edits(current,seat),possible=[]
  const y=terminal(current.one.data,seat)
  const add=(s,arm,link,res)=>{
    if(!improves(y,res))return
    const item=verified(dir,key,m,s,arm)
    eq([item.link,item.receipt.repairs,terminal(item.one.data,seat)],[link,0,res])
    const prior=edits(item,seat),n=prior.length
    if(n>=moves.length||digest(prior)!==digest(moves.slice(0,n)))return
    const p=moves[n]
    eq(divergence(item.one.data,current.one.data,seat),p.offset)
    eq(item.one.data.trace[p.offset],[seat,p.round,p.prior])
    possible.push({n,arm,link,res,item})
  }
  add(null,'control',r.control,r.b)
  if(r.first)add(seat,'single',r.singleLink,r.single)
  for(const s of r.steps)for(const t of s.trials)add(seat,t.arm,t.link,t.y)
  const best=possible.sort((a,b)=>a.res.rounds-b.res.rounds||a.res.losses-b.res.losses)[0]
  const vs=features(rt,m,current,seat,model)
  const target=best??{link:current.link,res:y,item:current,n:moves.length,arm:'original'}
  const {item,...goal}=target
  return {expected:item,record:{seat,b:r.b,prior:r.end,y,count:moves.length,link:current.link,goal,
    rows:labels(vs,target.n),teacher:best?1:0}}
}
export function plan(){
  const p=get(credits,'plan')
  eq(p,spec())
  return {revision,source:digest(p),split:'search',limit:p.limit,
    rule:'Check pre-update wins and lost controls on each training map. Refit stopping weights only. Require exact prefix reproduction for every target.'}
}
export async function run(mode,n){
  const verify=mode==='verify'||mode==='replay',spec=plan()
  assert.ok(['run','verify','follow','replay'].includes(mode))
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=spec.limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',spec,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(spec),prev=spec.source
    const memory=[]
    rt=runtime()
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(credits,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing credit model '+j)
        if(stop())return
        await wait(30000)
      }
      const d=join(credits,'map-'+j),origin=join(matches,'map-'+j)
      const s=get(credits,'closed-'+j),model=get(d,'model'),raw=get(matches,'closed-'+j)
      const ticket=get(origin,'ticket'),{m}=ticket,rows=get(origin,'rows')
      eq([s.j,s.chain,s.model,raw.ticket,raw.rows],[j,prev,digest(model),digest(ticket),digest(rows)])
      const stopReceipt=get(stops,'closed-'+j)
      eq([s.source,stopReceipt.source],[digest(stopReceipt),digest(raw)])
      assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
      const dir=join(root,'map-'+j),closed=existsSync(join(root,'closed-'+j+'.json'))
      if(verify)assert.ok(closed)
      const frame={j,chain,source:digest(s),m,history:digest(memory),model},key=digest(frame)
      save(dir,'ticket',frame,closed||verify)
      const input={m,key:raw.ticket,dir:origin}
      const cases=[]
      if(!verify&&!closed){
        const disk=statfsSync(root)
        assert.ok(disk.bsize*disk.bavail>=5*1024**3)
      }
      for(const r of rows.filter(t=>t.b.win!==t.end.win)){
        if(stop())return
        const current=play(rt,m,r.seat,dir,key,model,'before',mode)
        cases.push(select(rt,input,r,current,model))
      }
      const examples=cases.flatMap(t=>t.record.rows)
      const newCases=cases.filter(t=>t.record.teacher)
      const revised=adjust(model.stop,memory.concat(examples))
      let passed=!!revised
      if(revised)for(const t of cases){
        if(stop())return
        const seat=t.record.seat
        const actual=play(rt,m,seat,dir,key,{...model,stop:revised},'after',mode)
        const same=digest(actual.one)===digest(t.expected.one)
        t.record.test={same,link:actual.link,y:terminal(actual.one.data,seat)}
        if(!same)passed=false
      }
      const candidate=passed?{...model,stop:revised}:model
      if(passed)memory.push(...newCases.flatMap(t=>t.record.rows))
      if(memory.length>128)memory.splice(0,memory.length-128)
      const out=cases.map(t=>t.record)
      save(dir,'rows',out,verify||closed);save(dir,'model',candidate,verify||closed)
      const seal={j,chain,source:frame.source,ticket:key,rows:digest(out),model:digest(candidate),passed,
        checked:out.length,targets:newCases.length,retained:memory.length}
      save(root,'closed-'+j,seal,verify||closed)
      chain=digest(seal);prev=frame.source
      console.log('closed',j,JSON.stringify(seal))
    }
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?36000:1)))
}
