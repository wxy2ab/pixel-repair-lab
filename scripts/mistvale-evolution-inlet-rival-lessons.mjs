// SEARCH-only branch labels. A public observation is gathered before the
// first differing command. Store order identities and outcomes separately.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {root as pilot} from './mistvale-evolution-inlet-rival-hunt.mjs'
import {root as factor} from './mistvale-evolution-inlet-rival-factor.mjs'
import {root as retry} from './mistvale-evolution-inlet-refuge-retry.mjs'
import {root as initial} from './mistvale-evolution-inlet-refuge-all.mjs'
import {observe} from './mistvale-evolution-inlet-rival-view.mjs'
import {arms,defaults} from './mistvale-evolution-inlet-rival-arms.mjs'
import {forks,counts} from './mistvale-evolution-inlet-rival-steps.mjs'
const revision=version([...sources('mistvale-evolution-inlet-rival-lessons.mjs')].sort())
export const root=join(home,'rival-lessons',revision)
const eq=assert.deepEqual
function extract(M,mask,j,m,t){
  const {seat}=t,files={}
  const records=['base',...arms].map(name=>{
    const parent=name==='base'?origin:name==='column'?initial:name==='v5'?retry:
      name==='hunt0'&&j<91?pilot:factor
    const dir=join(parent,'map-'+j),key=digest(get(dir,'ticket'))
    const q=verified(dir,key,m,name==='base'?null:seat,name==='column'?defaults(m.players):name)
    const {data}=q.one,y=terminal(data,seat)
    if(name!=='base')eq(q.link,t.links[name])
    eq([y,data.terrain,data.repairs,q.receipt.repairs],[t[name],m.terrain,[],0])
    files[name]=data
    return {name,y,trace:data.trace}
  })
  const rows=forks(records,seat)
  for(const [k,group] of Map.groupBy(rows,t=>t.ref)){
    const src=files[k],offsets=new Map(group.map(t=>[t.offset,t]))
    replay(M,mask,m,src,(id,round)=>id===seat&&group.some(t=>t.round===round),
      (v,action,offset)=>{
        const node=offsets.get(offset)
        if(!node)return false
        eq([action,v.round,v.seat],[node.moves[0].action,node.round,seat])
        node.prefix=digest(src.trace.slice(0,offset))
        node.public=observe(M,v)
        assert.ok(node.public)
        offsets.delete(offset)
        return !offsets.size
      })
    eq(offsets.size,0)
  }
  return rows
}
export async function run(mode,n=360){
  const verify=mode==='verify'
  assert.ok(['run','verify','follow'].includes(mode)&&Number.isSafeInteger(n)&&n>=1&&n<=360)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const input=get(factor,'plan')
    eq(input.split,'search')
    const plan={revision,source:digest(input),split:'search',limit:360,
      rule:'First divergences between V13.12 and seven actual interventions. Retain all supporting continuations. Public observations only. Outcomes are labels, never online inputs.'}
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan),source=plan.source
    const totals=counts([]),stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      const tag='closed-'+j,closed=existsSync(join(root,tag+'.json'))
      while(!existsSync(join(factor,tag+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Missing interventions '+j)
        await wait(20000)
      }
      if(stop())return
      const s=get(factor,tag)
      eq([s.chain,s.j],[source,j])
      source=digest(s)
      let rows=[]
      if(s.result){
        const job=get(join(factor,'map-'+j),'ticket')
        eq(digest(job),s.key)
        if(closed&&!verify)rows=get(root,'rows-'+j)
        else for(const t of s.result.rows)rows.push(...extract(M,mask,j,job.m,t))
        save(root,'rows-'+j,rows,closed||verify)
      }
      const stats=counts(rows)
      for(const k in totals)totals[k]+=stats[k]
      const report={j,chain,source,rows:digest(rows),stats,totals}
      save(root,tag,report,closed||verify)
      chain=digest(report)
      if(rows.length)console.log(j,JSON.stringify(totals))
    }
    if(n===plan.limit)save(root,'summary',{chain,totals},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
