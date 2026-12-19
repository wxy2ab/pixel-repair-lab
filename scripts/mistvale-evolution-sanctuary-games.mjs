import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {contact,previous} from './mistvale-evolution-sentinel-recovery.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {sanctuary} from './mistvale-evolution-sanctuary-policy.mjs'

const revision=version([import.meta.url,...['sanctuary-policy','sentinel-recovery','bastion-autopsy',
  'duty-hard','rendezvous-play','lineup-games','adaptive-driver','runtime','known-forts']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const source='6081a90fb6005b6af41846e44f695bb7dab9b7f10b2bb7339502a334dbb6b805'
export function setup(M){
  const base=join(root,'training/mistvale/evolution/bastion-autopsy',source)
  const archive=read(join(base,'rows.json')),digestRow=read(join(base,'summary.json'))
  assert.equal(source,digest(read(join(base,'plan.json'))))
  assert.equal(digestRow.hash,digest(archive))
  const db=hard(),prior=load(previous),jobs=new Map(db.rows.map(t=>[t.id,t]))
  const candidates=archive.filter(t=>t.strikes[0]?.turn===t.death.turn)
  candidates.sort((a,b)=>Number(b.death.targeted===1)-Number(a.death.targeted===1)||
    b.death.remaining-a.death.remaining||b.death.hp-a.death.hp)
  const targets=candidates.slice(0,8).map(t=>{
    assert.ok(prior.remaining.includes(t.id))
    const job=jobs.get(t.id)
    assert.equal(t.hash,job.base.hash)
    const seat=job.proof.row.seat
    const round=contact(M,job)
    assert.equal(round,t.death.lastEnd.round)
    return {id:t.id,seat,proof:digest(job.proof),round,remaining:t.death.remaining,
      hash:t.hash,death:t.death.round,lord:t.death.lord.id,original:outcome(job.base,seat)}
  })
  const plan={previous,revision,source,hard:db.key,targets}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/sanctuary',key)
  return {key,dir,plan,jobs}
}

function finish(M,{job,task,key}){
  const log=[]
  const data=match(M,job.proof,ctx=>sanctuary(M,ctx,task,log))
  const link=digest([key,data,log])
  check(job,data)
  return {link,data,log}
}
export function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const M=runtime(),db=setup(M),{key,dir,plan,jobs}=db,all=[],rows=[],wins=[]
  const locked=verify||existsSync(join(dir,'summary.json'))
  console.log(JSON.stringify({dir}))
  write(dir,'plan',plan,locked)
  const restore=installKnownForts(M)
  try{
    // Each winner is independently replayed. The next arm is only started
    // if even a win and its replay would still fit the game cap.
    for(const [arm,before,after] of [['once',0,0],['sustained',0,5],['early',3,5]]){
      for(const t of plan.targets){
        if(rows.length+wins.length>=23)break
        const task={id:t.id,arm,start:t.round-before,stop:t.round+after}
        const job=jobs.get(t.id),file=join(dir,arm,t.id+'.json.gz')
        const item={job,task,file,key:digest([key,task])}
        if(locked)assert.ok(existsSync(file))
        if(!existsSync(file))compress(file,finish(M,item))
        const {link,data,log}=packed(file)
        assert.equal(link,digest([item.key,data,log]))
        const actual=outcome(data,t.seat)
        assert.deepEqual(check(job,data),actual.result)
        const events=data.events
        const attacks=data.trace.filter(([k,r,a])=>k===t.seat&&r>=task.start&&r<=task.stop&&
          (a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'))
        const row={...task,key:item.key,link,actual,log,
          supplied:events.filter(e=>e.stage==='supply').map(e=>e.action),
          moved:events.filter(e=>e.stage==='withdraw').length,
          attacks:attacks.length,changed:actual.result.hash!==t.hash}
        if(actual.result.win){
          const name='proof-'+arm+'-'+t.id
          const sealed=locked||existsSync(join(dir,name+'.json'))
          if(!sealed)assert.equal(finish(M,item).link,link)
          write(dir,name,{key:item.key,link},sealed)
          wins.push(link)
        }
        console.log(JSON.stringify([arm,t.id,row.supplied.length,row.moved,actual.survived,t.original.survived,actual.result.win]))
        rows.push(row)
        all.push(item)
      }
    }
    const summary={key,hash:digest(rows),attempted:rows.length,wins,total:rows.length+wins.length}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(JSON.stringify(summary))
    return {db,all,rows,summary}
  }finally{restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
