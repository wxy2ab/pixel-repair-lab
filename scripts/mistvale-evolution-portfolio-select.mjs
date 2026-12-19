import {arms,elect} from './mistvale-evolution-relay-policy.mjs'
import {best,reward} from './mistvale-evolution-relay-learn.mjs'
import {select,train} from './mistvale-evolution-relay-focus.mjs'
import {hashCode} from './mistvale-evolution-campaign-variants.mjs'
import {context,pick} from './mistvale-evolution-portfolio-policy.mjs'

export const specOf=t=>t.spec??{program:t.program,patches:{},support:'off'}
const plain=t=>!t.spec||(!Object.keys(t.spec.patches).length&&t.spec.support==='off')
const kinds=['focus','patch','buff']
const label=(k,e)=>k+'/'+e.role
const votes=new WeakMap()
// Under this language, identical partitions of votes imply identical
// agreement with the eventual choice. Compress repeats for exact pruning.
function sites(t){
  if(votes.has(t))return votes.get(t)
  const by=new Map()
  for(const [i,e] of t.events.entries()){
    const key=context(e)
    if(!by.has(key))by.set(key,{key,e,first:i,n:0})
    by.get(key).n++
  }
  const result=[...by.values()]
  votes.set(t,result)
  return result
}
function repeats(spec,row){
  return row.some(t=>specOf(t).support===spec.support&&sites(t).every(({e})=>pick(spec,e)===e.choice))
}
export function fit(items){
  const tables={},history={},samples=[]
  for(const {proof,row} of items){
    const regular=row.filter(plain)
    samples.push({row:regular,config:proof.row.config})
    // Center outcomes within a map. A site contributes once per trajectory.
    // Estimate the advantage of following each coalition, including keep.
    const distinct=row.filter(t=>!t.duplicate)
    const mean=distinct.reduce((s,t)=>s+reward(t),0)/Math.max(1,distinct.length)
    for(const t of distinct){
      const w=1/distinct.length
      for(const {key,e} of sites(t)){
        for(const name of arms)if(e.ballots[name]===e.choice){
          for(const id of [key+'/'+name,label(name,e)]){
            const s=tables[id]??={n:0,adv:0}
            s.n+=w
            s.adv+=w*(reward(t)-mean)
          }
        }
      }
    }
    for(const t of row)if(t.operator&&!t.refine){
      const h=history[t.operator]??={games:0,wins:0,duplicates:0}
      h.games++
      h.wins+=t.win
      h.duplicates+=t.duplicate
    }
  }
  return {tables,history,regular:train(samples)}
}
function priority(table,key,e,arm){
  const value=id=>{
    const t=table[id]
    return t?t.adv/(t.n+3):0
  }
  return value(key+'/'+arm)+.6*value(label(arm,e))
}

function patch(row,model,step,salt,top){
  const winner=row[top].win
  const parents=[top]
  if(!winner){
    const others=row.map((g,i)=>i).filter(i=>i!==top&&!row[i].duplicate)
    for(const f of [t=>t.exchanges,t=>t.attacks,t=>t.turns]){
      const i=others.toSorted((a,b)=>f(row[b])-f(row[a]))[0]
      if(i!==undefined&&!parents.includes(i))parents.push(i)
    }
  }
  const offers=[]
  for(const parent of parents){
    const t=row[parent],original=specOf(t)
    for(const {key,e,n,first} of sites(t)){
      const seen=new Set([e.choice])
      for(const name of arms){
        const choice=e.ballots[name]
        if(seen.has(choice))continue
        seen.add(choice)
        const patches={...original.patches,[key]:name}
        if(choice===elect(original.program,e))delete patches[key]
        const spec={...original,patches}
        const late=first/t.events.length
        const jitter=hashCode([salt,step,parent,key,name].join('/'))
        const score=priority(model.tables,key,e,name)+
          (winner?.28/Math.sqrt(n)+.15*late+.05*jitter:
          .09*(1-late)+.05*Math.min(1,n/3)+.16*jitter+.055*Number(parent===top))
        offers.push({spec,operator:'patch',parent,score,key,first,flips:n})
      }
    }
  }
  offers.sort((a,b)=>b.score-a.score)
  return offers.find(m=>!repeats(m.spec,row))
}
function buff(row,step,top){
  // Try the best unassisted strategy first. If it never gets a chance to
  // cast, switching off quiet casts cannot add a new action on that path.
  const indices=row.map((_,i)=>i).filter(i=>specOf(row[i]).support==='off')
  indices.sort((i,j)=>reward(row[j])-reward(row[i]))
  if(indices.includes(top))indices.unshift(indices.splice(indices.indexOf(top),1)[0])
  for(const parent of indices){
    const t=row[parent]
    if(row.some(g=>g.supportParent===t.link&&(!g.casts||g.supportMode==='all'&&g.hash===t.hash)))continue
    for(const support of step%2?['all','active']:['active','all']){
      const spec={...specOf(t),support}
      if(!repeats(spec,row))return {spec,operator:'buff',parent}
    }
  }
}
function focus(row,model,config,step,index){
  const regular=row.filter(plain)
  const proposal=select(regular,model.regular,config,9+step,index)
  if(!proposal.program)return
  const spec={program:proposal.program,patches:{},support:'off'}
  if(!repeats(spec,row))return {spec,operator:'focus',parent:row.indexOf(regular[proposal.parent])}
}

// Visit every unsolved board. After the paired opening and a first support
// trial, allocate attempts using recent successes and uncertainty. The
// fixed rotation guarantees continued exploration despite early bad luck.
export function plan(item,model,step,index){
  const {row,proof,origin}=item
  const top=best(row),refine=row[top].win
  if(refine&&(index+step)%4!==0)return null
  const draw=k=>hashCode(origin+'/'+step+'/'+k)
  const scores={}
  for(const k of kinds){
    const {games=0,wins=0,duplicates=0}=model.history[k]??{}
    scores[k]=(wins+1-.12*duplicates)/(games+20)+.14/Math.sqrt(games+1)+draw(k)*.028
  }
  const first=refine?'patch':step===1?'buff':step%4===0?kinds[(index+step/4)%3]:null
  const order=kinds.toSorted((a,b)=>Number(b===first)-Number(a===first)||scores[b]-scores[a])
  for(const op of order){
    const move=op==='patch'?patch(row,model,step,origin,top):op==='buff'?buff(row,step,top):
      focus(row,model,proof.row.config,step,index)
    if(move)return [{...move,refine}]
  }
  return null
}

export function paired(item,model,index){
  const {row,proof,origin}=item
  const top=best(row)
  if(row[top].win)return null
  const a=focus(row,model,proof.row.config,1,index)
  const b=patch(row,model,1,origin,top)
  if(!a||!b)return plan(item,model,1,index)
  return [a,b].map(m=>({...m,paired:true,refine:false}))
}
