import {starters,utility,diff,distinct,idOf,alternatives,hashCode} from './mistvale-evolution-campaign-variants.mjs'

export function archive(row){
  const available=row.map((g,i)=>i).filter(i=>i===0||!row[i].duplicate)
  const best=f=>available.reduce((i,j)=>f(row[i])>=f(row[j])?i:j)
  return [...new Set([best(g=>g.reward),best(g=>g.exchanges),best(g=>g.turns),
    best(g=>-g.survivors),best(g=>g.attacks),0])]
}

// Shrink sparse evidence towards zero. Only attribute improvements to genes
// that actually changed decisions in a parent's observable trajectory.
export function train(rows,step){
  const table={},wins=[]
  let last=0
  for(const [i,row] of rows.entries())for(let k=1;k<row.length;k++){
    const t=row[k],parent=row[t.parent]
    if(t.win){last=Math.max(last,k);wins.push({i,k,program:t.program})}
    const effort=Math.max(.25,t.actions/row[0].actions)
    const gain=(t.reward-parent.reward*.6)/Math.sqrt(effort)
    for(const key of t.credit){
      const s=table[key]??={n:0,sum:0,wins:0}
      s.n++
      s.sum+=gain/Math.max(1,Math.sqrt(t.credit.length))
      s.wins+=Number(t.win)
    }
  }
  const stale=step-1-last
  return {table,wins,stale,restart:stale>=2&&stale%3===2}
}
function support(parent,program){
  const changed=new Set()
  for(const {role,mode,picks,choice} of parent.events){
    const scoped=mode+'.'+role
    const target=program[scoped]?scoped:program[role]?role:'base'
    if(picks[program[target]]!==choice)changed.add(target+'='+program[target])
  }
  return [...changed].sort()
}
export function mark(row,older,g,proposal){
  const {parent,origin}=proposal
  const duplicate=row.some(r=>r.hash===g.hash)||older.has(g.hash)
  const reward=utility({...g,duplicate},row[0])
  return {...g,duplicate,reward,parent,origin,credit:support(row[parent],g.program)}
}
export function propose(row,index,step,model){
  const stats={generated:0,ruledOut:0}
  const queue=[],seen=new Set(),known=id=>row.some(t=>idOf(t.program)===id)
  const elites=archive(row),focus=elites[(step+index)%elites.length]
  function add(program,parent,origin,bias){
    const id=idOf(program)
    if(seen.has(id)||known(id))return
    seen.add(id)
    stats.generated++
    if(!distinct(row,program)){stats.ruledOut++;return}
    const carrier=row[parent],credit=support(carrier,program)
    let merit=0
    for(const key of credit){
      const s=model.table[key]??{n:0,sum:0}
      merit+=s.sum/(3+s.n)+.105/Math.sqrt(s.n+1)
    }
    const d=diff(carrier,program)
    const perturb=hashCode(id+'|'+index+'|'+step)
    const score=bias+merit/Math.max(1,credit.length)+.015*Math.min(5,d.count)+
      .05*(1-d.first/carrier.events.length)+perturb*(model.restart? .23:.1)
    queue.push({program,parent,origin,score})
  }
  for(const {program} of model.wins)add(program,0,'transfer',step%2===0? .33:.04)
  for(const [i,p] of starters.entries())add(p,0,'opening',
    step===1&&i===0?1:step===2&&i===1? .7:model.restart? .17:-.02)
  const parent=step%2?focus:elites[0]
  const base=row[parent],scoped=step%2===0
  const genes=alternatives(base,scoped)
  for(const [k,g] of genes.entries()){
    const program={...base.program,[g.key]:g.value}
    add(program,parent,scoped?'phase':'component',model.restart?-.14:.1)
    // After a plateau, cross different components and different phases.
    if(model.restart||step>=4){
      const other=genes[Math.floor(hashCode(k+'|'+index+'|'+step+'|peer')*genes.length)]
      if(other.key!==g.key)add({...program,[other.key]:other.value},parent,'pair',model.restart? .18:.05)
    }
  }
  if(model.restart){
    for(const peer of elites)if(peer!==parent){
      const program={...base.program}
      for(const [k,v] of Object.entries(row[peer].program))if(hashCode(k+step+index)>.4)program[k]=v
      add(program,parent,'crossover',.18)
    }
  }
  if(!queue.length)return {stats}
  queue.sort((a,b)=>b.score-a.score)
  const {program,origin,parent:p}=queue[0]
  return {program,origin,parent:p,stats}
}
