// One classifier per public (menu, natural action, alternative) family.
// The only persistent observation is the previous intervention's meaning.
import {category} from './mistvale-evolution-adaptive-recipe.mjs'

// Order breaks equal-gain ties. Prefer visible tactical or economic facts
// to troop counts and use a within-menu rank only for equivalent categories.
const fields=[
  'sameTarget','lord','hero','ownLeader','kill','loss','pressure','gain','dealt','taken','distance',
  'visible','near','guarded','region','ready','alternatives','leader','life','hp','level','reach',
  'power','heal','mp','fly','reachGain','powerGain','damage','guard','healing',
  'saving','reserve','gold','price','cost','paid','yield_gold',
  ...['gem','crystal','metal','wood','stone'].flatMap(k=>['left_'+k,'yield_'+k,'cost_'+k]),
  'foes','troops','rank'
]

// A relation between two current targets is public. Never retain either ID.
function feature(row,k){
  if(k==='rank')return row.rank
  if(k==='sameTarget'){
    const a=row.keep.plan?.actions?.[0]?.target
    return +(a!=null&&a===row.option.plan?.actions?.[0]?.target)
  }
  const v=row.option.x?.[k]
  if(!Number.isFinite(v))return
  // Ignore simulation-scale floating point noise in expected damage and
  // probabilities. Thresholds remain in the units of the public preview.
  if(k==='kill'||k==='loss'||k==='pressure')return Math.round(v*20)/20
  if(k==='gain'||k==='taken'||k==='dealt')return Math.round(v)
  return v
}
const label=p=>JSON.stringify(category(p))
function visit(trees,kind,plans,previous,accept){
  const group=trees[kind]?.[label(plans[0])]
  if(!group)return 0
  const seen=new Map()
  for(let i=1;i<plans.length;i++){
    const option=plans[i],to=label(option),tree=group[to]
    if(tree===undefined)continue
    const rank=seen.get(to)??0
    seen.set(to,rank+1)
    const row={option,keep:plans[0],rank,previous}
    if(accept(tree,row,i))return i
  }
  return 0
}

function predict(tree,row){
  while(Array.isArray(tree)){
    const [key,threshold,left,right]=tree
    if(key==='previous')tree=row.previous===threshold?left:right
    else{
      const v=feature(row,key)
      if(v===undefined)return 0
      tree=v<=threshold?left:right
    }
  }
  return tree
}

export function dispatch(policy){
  if(policy?.version!==1||!policy.trees)throw Error('Invalid shared policy')
  let previous=null
  return (kind,plans)=>{
    const choice=visit(policy.trees,kind,plans,previous,predict)
    if(choice)previous=kind+'/'+label(plans[choice])
    return choice
  }
}

const logMass=n=>n?n*Math.log(n):0
const impurity=(n,p)=>logMass(n)-logMass(p)-logMass(n-p)
function grow(rows){
  const size=rows.length,yes=rows.reduce((n,r)=>n+r.y,0)
  if(!yes||yes===size)return +!!yes
  let best=Infinity,key,cut
  for(const k of fields){
    let min=Infinity,max=-Infinity
    for(const row of rows){
      const v=feature(row,k)
      if(v===undefined){min=Infinity;break}
      if(v<min)min=v
      if(v>max)max=v
    }
    if(min>=max)continue
    const sorted=rows.map(r=>({v:feature(r,k),y:r.y})).sort((a,b)=>a.v-b.v)
    let p=0
    for(let i=1;i<size;i++){
      const {v,y}=sorted[i-1],next=sorted[i].v
      p+=y
      if(v===next)continue
      const score=impurity(i,p)+impurity(size-i,yes-p)
      if(score<best-1e-10){
        best=score
        key=k
        const mid=v/2+next/2
        cut=mid>=v&&mid<next?mid:v
      }
    }
    if(best<=1e-10)break
  }
  // Try prior semantics only when current public observations cannot
  // distinguish these rows. There is no clock or action counter.
  if(!key){
    const prior=[...new Set(rows.map(r=>r.previous))].sort()
    if(prior.length<2)return null
    key='previous'
    for(const value of prior){
      const same=rows.filter(r=>r.previous===value)
      const p=same.reduce((n,r)=>n+r.y,0)
      const score=impurity(same.length,p)+impurity(size-same.length,yes-p)
      if(score<best){best=score;cut=value}
    }
  }
  const left=[],right=[]
  for(const r of rows){
    const low=key==='previous'?r.previous===cut:feature(r,key)<=cut
    if(low)left.push(r)
    else right.push(r)
  }
  const a=grow(left)
  if(a===null)return null
  const b=grow(right)
  return b===null?null:[key,cut,a,b]
}

export function synthesize(paths){
  const trees={}
  // Families never chosen need no training rows. Their only prediction
  // is the ordinary action, including on previously unseen menus.
  for(const path of paths)for(const {kind,plans,choice} of path){
    if(!kind?.startsWith('edit-')||!Array.isArray(plans)||!Number.isInteger(choice)||
      choice<0||!plans[choice])return null
    if(!choice)continue
    const from=(trees[kind]??={})[label(plans[0])]??={}
    from[label(plans[choice])]??=[]
  }
  for(const path of paths){
    let previous=null
    for(const {kind,plans,choice} of path){
      visit(trees,kind,plans,previous,(rows,row,i)=>{
        rows.push({...row,y:+(i===choice)})
      })
      if(choice)previous=kind+'/'+label(plans[choice])
    }
  }
  for(const byKind of Object.values(trees))for(const family of Object.values(byKind)){
    for(const [to,rows] of Object.entries(family)){
      family[to]=grow(rows)
      if(family[to]===null)return null
    }
  }
  const policy={version:1,trees}
  for(const path of paths){
    const decide=dispatch(policy)
    for(const {kind,plans,choice} of path)if(decide(kind,plans)!==choice)return null
  }
  return policy
}
