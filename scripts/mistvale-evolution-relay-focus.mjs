// Extend an otherwise strong default controller one responsibility at a
// time. Measure the result on the entire game, including all opponents.
import {arms,elect} from './mistvale-evolution-relay-policy.mjs'
import {learn,best,compare,predict,propose} from './mistvale-evolution-relay-learn.mjs'
import {idOf,hashCode} from './mistvale-evolution-campaign-variants.mjs'

export const example={base:'shared',axis:'flank'}
const roles=['axis','draft','town','growth','strike']
const phases=['opening','line','pressure','advantage']
const keys=phases.flatMap(mode=>roles.map(role=>mode+'.'+role))
export function at(program,key){
  const [mode,role]=key.split('.')
  return program[key]??program[role]??program[mode]??program.base
}

// Track effects specific to the intersection of situation and decision.
// Compare against the same seat's original loss. Split credit over edited
// cells and cap a map's total influence. The model never sees map identity.
export function train(samples){
  const model=learn(samples),table={}
  for(const {row} of samples){
    const distinct=new Map()
    for(const g of row)if(!g.duplicate&&!distinct.has(g.hash))distinct.set(g.hash,g)
    for(const g of distinct.values()){
      const changes=new Set()
      for(const e of g.events){
        const key=e.mode+'.'+e.role,style=at(g.program,key)
        if(e.choice!==e.ballots[g.program.base])changes.add(key+'='+style)
      }
      const weight=1/Math.sqrt(distinct.size*Math.max(1,changes.size))
      for(const key of changes){
        const item=table[key]??={games:0,exposure:0,wins:0}
        item.games++
        item.exposure+=weight
        if(g.win)item.wins+=weight
      }
    }
  }
  return {...model,table}
}
function votes(table,program,path){
  const found=new Set()
  for(const e of path){
    const key=e.mode+'.'+e.role
    if(elect(program,e)!==e.ballots[program.base])found.add(key+'='+at(program,key))
  }
  let q=0,u=0
  for(const id of found){
    const {exposure:n=0,wins=0}=table[id]??{}
    q+=(wins-.1*n)/(2+n)
    u+=1/Math.sqrt(1+n)
  }
  return (q+.09*u)/Math.max(1,found.size)
}
export function select(row,model,config,step,index){
  if(!row.length)return {program:{...example},source:'transfer',parent:-1}
  const parent=best(row),champion=row[parent],candidates=[],tried=new Set(row.map(t=>idOf(t.program)))
  const adapt=!champion.win&&step%4===0
  // Periodically cross whole strategies to escape a local plateau.
  if(adapt){
    const p=propose(row,model,config,3*step,index)
    if(p.program)return p
  }
  function offer(program,source){
    const id=idOf(program)
    if(tried.has(id))return
    tried.add(id)
    const d=compare(program,row,parent)
    if(!d)return
    const late=d.first/champion.events.length
    const intervention=champion.events.filter(e=>elect(program,e)!==0).length
    if(!intervention)return
    const exposure=intervention/champion.events.length
    const q=votes(model.table,program,champion.events)
    const lead=predict(model,program,config)
    const jitter=hashCode([step,index,id].join('/'))
    const prefer=champion.win?.1*late+.22/Math.sqrt(d.flips):
      .085*Math.sqrt(d.separation)+.03*(1-late)
    const value=lead+q+prefer-.12*exposure+.09*jitter+(source==='transfer'?.04:0)
    candidates.push({program,source,parent,value,exposure,...d})
  }
  for(const p of model.library)offer(p,'transfer')
  const anchors=[champion.program]
  if(!champion.win)anchors.push({base:step%2?'shared':'base'})
  for(const p of anchors)for(const key of [...roles,...keys]){
    for(const name of arms)offer({...p,[key]:name},champion.win?'refine':'single')
  }
  candidates.sort((a,b)=>b.value-a.value)
  return candidates[0]??propose(row,model,config,step,index)
}
