// A contextual ridge model of *within-map* improvements. Every map gets
// equal weight even if it needed dozens of attempts. Adding a harder cohort
// cannot make a strategy look worse merely because the maps are harder.
import assert from 'node:assert/strict'
import {arms,elect} from './mistvale-evolution-relay-policy.mjs'
import {hashCode,idOf} from './mistvale-evolution-campaign-variants.mjs'

const phases=['opening','line','pressure','advantage']
const roles=['draft','axis','town','growth','strike']
const buckets=[...phases,...roles,...phases.flatMap(p=>roles.map(r=>p+'.'+r))]
const count=arms.length
const size=count*(7+phases.length+roles.length)
function cells(program){
  return phases.flatMap(mode=>roles.map(role=>
    program[mode+'.'+role]??program[role]??program[mode]??program.base))
}
export function features(program,c){
  const f=new Float64Array(size)
  const rules=[1,.45*(c.sides-3),.4*Number(c.mode==='city'),.4*Number(c.victory==='leaders'),
    .35*Number(c.fog==='all'),.35*Number(!!c.townLimits?.actions),.3*(c.size-3)]
  for(const [k,name] of cells(program).entries()){
    const i=arms.indexOf(name)
    assert.ok(i>=0)
    for(let j=0;j<rules.length;j++)f[count*j+i]+=rules[j]/20
    f[count*(7+Math.floor(k/roles.length))+i]+=.09
    f[count*(7+phases.length+k%roles.length)+i]+=.1
  }
  return f
}
export function reward(t){
  if(t.win)return 1+.05/(1+t.rounds/30)
  return .1*t.share+.025*Number(t.alive)-.035*Number(t.timeout)
}
const dot=(a,b)=>{
  let n=0
  for(let i=0;i<a.length;i++)n+=a[i]*b[i]
  return n
}
function solve(matrix,rhs){
  // Positive ridge diagonal, so no pivot or data-dependent tie breaking.
  const l=matrix.map(()=>new Float64Array(size))
  for(let i=0;i<size;i++)for(let j=0;j<=i;j++){
    let t=matrix[i][j]
    for(let k=0;k<j;k++)t-=l[i][k]*l[j][k]
    if(i===j){assert.ok(t>0);l[i][j]=Math.sqrt(t)}
    else l[i][j]=t/l[j][j]
  }
  for(let i=0;i<size;i++){
    let v=rhs[i]
    for(let j=0;j<i;j++)v-=l[i][j]*rhs[j]
    rhs[i]=v/l[i][i]
  }
  for(let i=size-1;i>=0;i--){
    let v=rhs[i]
    for(let j=i+1;j<size;j++)v-=l[j][i]*rhs[j]
    rhs[i]=v/l[i][i]
  }
  return [...rhs]
}
export function fit(samples){
  const matrix=Array.from({length:size},(_,i)=>{
    const a=new Float64Array(size)
    a[i]=.7
    return a
  })
  const rhs=new Float64Array(size),evidence=Object.fromEntries(arms.map(n=>[n,0]))
  let maps=0,games=0
  for(const {config,row} of samples){
    const seen=new Set(),trials=[]
    for(const t of row){
      if(seen.has(t.hash))continue
      seen.add(t.hash)
      trials.push({x:features(t.program,config),y:reward(t)})
      evidence[t.program.base]++
    }
    const n=trials.length
    if(n<2)continue
    maps++
    games+=n
    const avg=new Float64Array(size)
    let score=0
    for(const {x,y} of trials){
      for(let i=0;i<size;i++)avg[i]+=x[i]/n
      score+=y/n
    }
    for(const {x,y} of trials){
      for(let i=0;i<size;i++)x[i]-=avg[i]
      for(let i=0;i<size;i++)if(x[i]){
        const w=x[i]/n
        rhs[i]+=w*(y-score)
        for(let j=0;j<=i;j++)matrix[i][j]+=w*x[j]
      }
    }
  }
  return {maps,games,evidence,weights:solve(matrix,rhs)}
}
export const predict=(model,program,config)=>dot(model.weights,features(program,config))

// Keep a real winner until a better winner is found. Proxy rewards rank
// parents for exploration, never certificates of victory.
export function better(a,b){
  if(!b||a.win!==b.win)return !b||a.win
  if(!a.win)return reward(a)>reward(b)
  for(const k of ['rounds','losses','actions'])if(a[k]!==b[k])return a[k]<b[k]
  return false
}
export function best(row){
  let k=-1
  for(const [j,g] of row.entries())if(better(g,row[k]))k=j
  return k
}

// Re-apply every candidate to previous *observations*. Identical votes on
// any complete prefix ending at a terminal position imply identical play.
export function compare(program,row,parent){
  let separation=1,flips=0,first=-1
  for(const [j,g] of row.entries()){
    const path=g.events
    let d=0
    for(let i=0;i<path.length;i++)if(elect(program,path[i])!==path[i].choice){
      if(!d&&parent===j)first=i
      d++
    }
    if(!d)return null
    if(parent===j)flips=d
    separation=Math.min(separation,d/path.length)
  }
  return {separation,flips,first}
}

export function pure(model,config){
  return arms.map(base=>({program:{base},score:predict(model,{base},config)}))
    .sort((a,b)=>b.score-a.score)
}
const distinct=(p,q)=>cells(p).join('/')!==cells(q).join('/')
function transfer(samples){
  const unique=new Map()
  for(const {row} of samples){
    const t=row[best(row)]
    if(t?.win)unique.set(idOf(t.program),t.program)
  }
  return [...unique.values()]
}
export function learn(samples){
  return {...fit(samples),library:transfer(samples)}
}
export function propose(row,model,config,step,index){
  const top=best(row),incumbent=row[top]
  const parents=top<0?[]:[top]
  if(incumbent&&!incumbent.win){
    const fresh=row.map((t,i)=>i).filter(i=>i!==top&&!row[i].duplicate)
    for(const f of [t=>t.turns,t=>t.exchanges,t=>t.attacks]){
      const i=fresh.toSorted((a,b)=>f(row[b])-f(row[a]))[0]
      if(i!==undefined&&!parents.includes(i))parents.push(i)
    }
  }
  const refine=!!incumbent?.win
  const wide=!refine&&step%3===0
  const seen=new Set(row.map(t=>idOf(t.program)))
  const unique=new Set(row.map(t=>cells(t.program).join('/')))
  const queue=[]
  let generated=0,skipped=0
  const salt=index+'-'+step+'-'
  const draw=s=>hashCode(salt+s)
  const start=pure(model,config)
  function offer(program,parent,source){
    const id=idOf(program)
    if(seen.has(id))return
    seen.add(id)
    const phenotype=cells(program).join('/')
    if(unique.has(phenotype))return
    unique.add(phenotype)
    generated++
    const delta=compare(program,row,parent)
    if(!delta){skipped++;return}
    const learned=predict(model,program,config)
    const diversity=Math.sqrt(delta.separation)
    const exploration=draw(id)*(wide?.18:refine?.04:.075)
    const bias=source==='transfer'?.04:source==='local'&&!wide?.09:0
    const near=parent<0?0:delta.first/row[parent].events.length
    // Broaden the search after repeated failures. On a successful path,
    // change a small number of decisions, preferably near its end.
    const merit=refine?.18/Math.sqrt(delta.flips)+.055*near:
      (wide?.24:.115)*diversity+.015*(1-near)
    queue.push({program,parent,source,learned,score:learned+exploration+bias+merit,...delta})
  }
  if(!refine){
    for(const {program} of start)if(!['base','shared'].includes(program.base))offer(program,top,'individual')
    for(const program of model.library){
      if(!row.length&&['base','shared'].includes(program.base)&&Object.keys(program).length===1)continue
      offer(program,top,'transfer')
    }
  }
  for(const parent of parents){
    const p=row[parent].program
    // Keep a single good idea while restoring the stronger default player
    // elsewhere. This can rescue an idea from an otherwise poor full game.
    for(const key of [...phases,...roles])for(const name of arms.slice(2)){
      offer({base:'base',[key]:name},parent,'isolate')
      if(wide)offer({base:'shared',[key]:name},parent,'isolate')
    }
    const changes=new Set()
    for(const e of row[parent].events){
      for(const name of arms)if(e.ballots[name]!==e.choice){
        for(const key of [e.mode,e.role,e.mode+'.'+e.role])changes.add(key+'='+name)
      }
    }
    for(const s of changes){
      const [key,value]=s.split('=')
      const variant={...p,[key]:value}
      offer(variant,parent,refine?'refine':'local')
      if(wide){
        // Try combinations that would be rejected by hill climbing.
        const second=buckets[Math.floor(draw('key'+s)*buckets.length)]
        const expert=arms[Math.floor(draw('arm'+s)*arms.length)]
        if(second!==key)offer({...variant,[second]:expert},parent,'pair')
      }
    }
    for(const other of [...model.library,...row.map(t=>t.program)]){
      if(!distinct(p,other))continue
      const cell=draw('merge'+idOf(other))<.5?phases:roles
      const key=cell[Math.floor(draw('which'+idOf(other))*cell.length)]
      const child={...p}
      for(const mode of phases)for(const role of roles)if(mode===key||role===key){
        const group=mode+'.'+role
        child[group]=other[group]??other[role]??other[mode]??other.base
      }
      offer(child,parent,'cross')
    }
  }
  queue.sort((a,b)=>b.score-a.score)
  return {...queue[0],generated,skipped,refine,wide}
}
