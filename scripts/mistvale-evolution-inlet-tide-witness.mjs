// Re-open the completed vote, guard and model tickets, then check the
// upstream start markers. Any unobserved or late panel stays retrospective.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,home,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {jobs} from './mistvale-evolution-inlet-tide-feed.mjs'
import {root as lead} from './mistvale-evolution-inlet-tide-lead.mjs'
import {root as guard} from './mistvale-evolution-inlet-tide-guard.mjs'
import {root as flow} from './mistvale-evolution-inlet-tide-flow.mjs'
const revision=version([...sources('mistvale-evolution-inlet-tide-witness.mjs')])
export const root=join(home,'tide-witness',revision)
const eq=assert.deepEqual
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function classify(vote,guard,flags){
  return vote==='forward'&&guard==='forward'&&flags.length===12&&flags.every(t=>t===false)?'forward':'retrospective'
}
export async function run(last,mode){
  const verify=mode==='--verify'
  assert.ok(Number.isInteger(last)&&last>=10&&last<=60&&['--verify','--follow','--run'].includes(mode))
  const release=verify?()=>{}:lock(root)
  try{
    const src=inputs(),q=jobs(src),p=get(guard,'plan')
    eq([p.lead,p.lag,p.split],[digest(get(lead,'plan')),2,'search'])
    const plan={revision,source:digest(p),schedule:digest(q),split:p.split}
    console.log(root);save(root,'plan',plan,verify)
    let chain=digest(plan),prior=plan.source,vote=p.lead
    const panels=[]
    for(let b=10;b<=last;b++){
      const d=join(guard,'block-'+b),k=join(lead,'block-'+b),name='witness-'+b
      while(!exists(d,'plan')){
        assert.ok(!verify)
        if(mode!=='--follow'||!alive(guard)||existsSync(join(root,'STOP')))return
        await wait(10000)
      }
      const t=get(d,'plan'),v=get(k,'plan')
      eq([t.b,t.chain,t.through,t.ticket,v.chain,v.b,v.trained,v.indices,v.weights,v.model],
        [b,prior,b-2,digest(v),vote,b,b-2,q[b-1],digest(get(k,'weights')),digest(get(join(flow,'block-'+(b-1)),'model'))])
      prior=digest(t);vote=digest(v)
      const old=exists(root,name),started=old?get(root,name).started:q[b-1].map(j=>src.started(j))
      assert.ok(started.length===12&&started.every(t=>typeof t==='boolean'))
      const tag=classify(v.tag,t.tag,started)
      const row={b,chain,guard:prior,vote,started,tag}
      save(root,name,row,verify)
      panels.push(tag);chain=digest(row)
      console.log(JSON.stringify({b,tag,chain}))
    }
    if(last===60)save(root,'summary',{chain,panels},verify)
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3])
