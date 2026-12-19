// All four selectors see the same unplayed options. The original policy
// is called separately to check the reconstruction of its shortlist.
import assert from 'node:assert/strict'
import {arms,elect} from './mistvale-evolution-relay-policy.mjs'
import {at,select} from './mistvale-evolution-relay-focus.mjs'
import {best,compare,predict} from './mistvale-evolution-relay-learn.mjs'
import {idOf,hashCode} from './mistvale-evolution-campaign-variants.mjs'
import {features,fit,probability} from './mistvale-evolution-relay-fresh-rank.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'

export const selectors=['original','few','late','learned']
const roles=['axis','draft','town','growth','strike']
const cells=['opening','line','pressure','advantage'].flatMap(p=>roles.map(r=>p+'.'+r))
function votes(table,program,path){
  const changed=new Set()
  for(const e of path){
    const key=e.mode+'.'+e.role
    if(elect(program,e)!==e.ballots[program.base])changed.add(key+'='+at(program,key))
  }
  let q=0,u=0
  for(const k of changed){
    const {exposure:n=0,wins=0}=table[k]??{}
    q+=(wins-.1*n)/(2+n)
    u+=1/Math.sqrt(1+n)
  }
  return (q+.09*u)/Math.max(1,changed.size)
}
export function menu(row,model,config,step,index){
  const parent=best(row),champion=row[parent],path=champion.events
  assert.ok(champion.win)
  const options=[],tried=new Set(row.map(g=>idOf(g.program)))
  function add(program,source){
    const id=idOf(program)
    if(tried.has(id))return
    tried.add(id)
    const delta=compare(program,row,parent)
    if(!delta)return
    const exposure=path.filter(e=>elect(program,e)!==0).length/path.length
    if(!exposure)return
    const lead=predict(model,program,config),q=votes(model.table,program,path)
    const prefer=.1*(delta.first/path.length)+.22/Math.sqrt(delta.flips)
    const jitter=hashCode([step,index,id].join('/'))
    const value=lead+q+prefer-.12*exposure+.09*jitter+(source==='transfer'?.04:0)
    options.push({program,source,parent,value,exposure,...delta})
  }
  for(const p of model.library)add(p,'transfer')
  for(const k of [...roles,...cells])for(const style of arms)add({...champion.program,[k]:style},'refine')
  options.sort((a,b)=>b.value-a.value)
  if(options.length)assert.deepEqual(options[0],select(row,model,config,step,index))
  return options
}

// Deduplicate realized command streams, not just controller names. An
// independent contribution is allowed only after its whole panel closes.
export function corpus(samples,id){
  const seen=new Set(),out=[]
  for(const t of samples){
    if(t.id===id||seen.has(t.hash))continue
    seen.add(t.hash)
    out.push(t)
  }
  return out
}
export function choose(options){
  if(!options.length)return null
  function top(score){
    let k=0
    for(let i=1;i<options.length;i++)if(score(options[i])>score(options[k]))k=i
    return k
  }
  // Break ties in exactly the original proposal order.
  return {original:0,few:top(a=>-a.proposal.flips),late:top(a=>a.proposal.first),
    learned:top(a=>a.chance)}
}
export function freeze(samples,task,row,model,config,step){
  const prior=corpus(samples,task.id)
  const predictor=fit(prior,160)
  const options=menu(row,model,config,step,task.index).map(proposal=>{
    const x=features(row[proposal.parent].events,proposal,config)
    return {proposal,chance:probability(predictor,x)}
  })
  const training={n:prior.length,history:prior.filter(t=>t.from==='history').length,
    polish:prior.filter(t=>t.from==='polish').length,repeat:prior.filter(t=>t.from==='repeat').length,
    key:digest(prior)}
  return {task,training,predictor,options,selected:choose(options)}
}
