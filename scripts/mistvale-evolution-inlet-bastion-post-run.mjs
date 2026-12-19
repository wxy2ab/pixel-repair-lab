// First isolate the command conflict in the two known losses. Separate
// later blocks test both automatic variants without selecting outcomes.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as cover} from './mistvale-evolution-inlet-advance-cover-run.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {reserve} from './mistvale-evolution-inlet-bastion-post.mjs'

const revision=version([...sources('mistvale-evolution-inlet-bastion-post-run.mjs')])
export const root=join(home,'bastion-post',revision)
const eq=assert.deepEqual,exists=(d,k)=>existsSync(join(d,k+'.json'))
const arms=['evade-late','guard-late']
export function jobs(){
  const first=[432927,432939].map(i=>({b:2,i,seat:0,diagnostic:true}))
  return first.concat(Array.from({length:64},(_,j)=>({b:3+Math.floor(j/16),slot:Math.floor(j/2)%8,seat:j%2,diagnostic:false})))
}
export function report(rows){
  const stats={}
  for(const t of rows)for(const group of t.results){
    const {y:prior}=group
    for(const {mode,y,spent,held} of group.changes){
      const r=stats[group.arm+'/'+mode]??={n:0,prior:0,wins:0,saved:0,lost:0,timeout:0,changed:0,held:0,charge:0}
      r.n++;r.prior+=+prior.win;r.wins+=+y.win;r.saved+=+(!prior.win&&y.win);r.lost+=+(prior.win&&!y.win)
      r.timeout+=+y.timeout;r.changed+=+(y.hash!==prior.hash)
      r.held+=+(held.length>0);r.charge+=+spent.some(e=>e.order==='charge')
    }
  }
  return stats
}
export function test(M,mask,m,seat,arm,mode,folder,key,origin,verify){
  const label=arm+'-'+mode
  const trial=rollout(M,mask,m,seat,label,folder,key,reserve(arm,mode),origin,null,verify)
  const item=verified(folder,key,m,seat,label),{one}=item
  const held=one.observations.filter(e=>e.value.stage==='reserve')
  const spent=one.observations.filter(e=>e.value.stage==='spend')
  for(const e of spent){
    const [actor,round,a]=one.data.trace[e.offset]
    eq([actor,round,a.order,a.id],[seat,e.value.round,e.value.order,e.value.id])
  }
  if(held.length){
    const e=held[0],offset=e.offset
    eq(one.data.trace.slice(0,offset),origin.one.data.trace.slice(0,offset))
    eq(origin.one.data.trace[offset],[seat,e.value.round,{kind:'order',order:'ward',id:e.value.id}])
  }else eq(trial.y.hash,origin.one.data.hash)
  return {...trial,mode,held:held.map(e=>e.value.round),spent:spent.map(e=>e.value)}
}
export async function run(limit,mode){
  const verify=mode==='--verify'
  assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=66&&['--verify','--run','--follow'].includes(mode))
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const p=get(cover,'plan')
    eq([p.split,p.engine,p.opponent],['search',environment(),opponent])
    const plan={revision,source:digest(p),engine:environment(),opponent,arms,split:'search',jobs:jobs(),
      modes:['attack','always'],diagnostic:['tenth','attack','always']}
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    console.log(root)
    const rows=[]
    let chain=digest(plan)
    for(let j=0;j<limit;j++){
      const q=plan.jobs[j],{b,seat,diagnostic}=q,block=join(cover,'block-'+b)
      while(!exists(cover,'closed-'+b)){
        assert.ok(!verify)
        if(mode!=='--follow'||!alive(cover)||existsSync(join(root,'STOP')))return
        await wait(10000)
      }
      const ticket=get(block,'plan'),parent=digest(ticket)
      const m=diagnostic?ticket.scheduled.find(t=>t.i===q.i):ticket.scheduled[q.slot]
      const input=join(block,String(m.i)),folder=join(root,'seat-'+(j+1)),data=get(input,'rows')
      const page=get(cover,'map-'+(8*b-7+m.slot)),t=data.rows[seat]
      eq([get(cover,'closed-'+b).key,page.key,page.i,page.rows,t.i,t.seat],[parent,parent,m.i,digest(data),m.i,seat])
      const spec={j,b,i:m.i,seat,diagnostic,chain,parent,rows:page.rows},key=digest(spec)
      const done=exists(folder,'done')
      if(!verify&&!done&&existsSync(join(root,'STOP')))return
      save(folder,'plan',spec,verify||done)
      const run=()=>{
        const results=[]
        for(const arm of arms){
          const origin=verified(join(input,'seat-'+seat),parent,m,seat,arm)
          eq([origin.link,terminal(origin.one.data,seat)],[t[arm].link,t[arm].y])
          const changes=[]
          for(const k of diagnostic?plan.diagnostic:plan.modes)changes.push(test(M,mask,m,seat,arm,k,folder,key,origin,verify))
          results.push({arm,y:t[arm].y,link:origin.link,changes})
        }
        return {i:m.i,seat,diagnostic,results}
      }
      const row=done&&!verify?get(folder,'done').row:run()
      rows.push(row)
      const summary=report(rows.filter(r=>r.diagnostic===diagnostic)),out={key,chain,row,summary}
      save(folder,'done',out,verify||done)
      chain=digest(out)
      if(!done||verify)console.log(JSON.stringify({j,i:m.i,seat,diagnostic,summary}))
    }
    if(limit===plan.jobs.length)save(root,'summary',{chain,stats:report(rows.slice(2))},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3])
