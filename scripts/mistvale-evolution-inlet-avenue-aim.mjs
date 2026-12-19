import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home,grid,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {load,root as labels} from './mistvale-evolution-inlet-avenue-audit.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {goals,sites,starts,vector,likelihood} from './mistvale-evolution-inlet-avenue-sites.mjs'
const revision=version([...sources('mistvale-evolution-inlet-avenue-aim.mjs')])
export const root=join(home,'avenue-aim',revision)
function label(M,t){
  const {field:{home,rivals},attack}=t
  if(M.distance(attack,home)<=5)return 'defend'
  if(rivals.some(p=>M.distance(attack,p)<=5))return 'raid'
  return 'cross'
}
function pages(M,source,first,last){
  const rows=[]
  for(let n=first;n<=last;n++){
    const data=source.block(n,n),zones=get(labels,'batch-'+n).data
    const stamp=get(grid,'batch-'+n),plan=get(join(grid,''+n,stamp.grid),'plan')
    assert.deepEqual([digest(plan),plan.config.split], [stamp.grid,'search'])
    const groups=Map.groupBy(data.map((t,j)=>({...t,zone:zones[j].zone})),t=>t.i)
    for(const [i,ts] of groups){
      const m=plan.maps.find(t=>t.i===i),g=open(m.config)
      try{
        assert.equal(g.side,0)
        const board=M.mapOf(g.view())
        assert.equal(digest(board.tiles),ts[0].terrain)
        for(const t of ts)rows.push({...t,field:starts(M,board,t.seat)})
      }finally{g.dispose()}
    }
  }
  return rows
}
export function learn(M,rows){
  const hits=rows.filter(t=>t.attack)
  const data=hits.map(t=>({w:3/t.invest.players,v:vector(t),tag:label(M,t)}))
  return ridge(data,9,({tag})=>goals.map(k=>Number(k===tag)))
}
// Same candidate budget as the old simultaneous-arrival area. Report an
// extra unrestricted column to show the effect of filling absent areas.
export function propose(M,model,t){
  const {intent,invest,avenue,enlist,rule,field,zone}=t
  const p=likelihood(model,{intent,invest,avenue,enlist,rule})
  const all=sites(M,field,zone,p)
  const flat=sites(M,field,zone,{defend:1,raid:1,cross:1},zone.length)
  return {p,options:{original:zone,even:flat,learned:all.slice(0,zone.length),full:all}}
}
export function evaluate(M,rows,forecasts){
  const hits=rows.flatMap((t,j)=>t.attack?[{t,q:forecasts[j]}]:[])
  const report={n:rows.length,contacts:hits.length}
  for(const key of ['original','even','learned','full']){
    const distances=hits.map(({t,q})=>q.options[key].map(p=>M.distance(p,t.attack)))
    const n=f=>distances.filter(f).length
    report[key]={points:distances.reduce((s,x)=>s+x.length,0),
      first:n(xs=>xs[0]<=3),top3:n(xs=>xs.slice(0,3).some(d=>d<=3)),
      within3:n(xs=>xs.some(d=>d<=3)),within1:n(xs=>xs.some(d=>d<=1))}
  }
  return report
}
export function run(verify){
  const release=verify?()=>{}:lock(root),M=native()
  try{
    const source=load(),plan={revision,source:source.seal,split:'search',usage:'retrospective',
      train:[184,200],calibration:[201,204],replay:[205,210]}
    console.log(root)
    save(root,'plan',plan,verify)
    const model=learn(M,pages(M,source,...plan.train))
    save(root,'model',model,verify)
    const summary={plan:digest(plan),model:digest(model)}
    for(const key of ['calibration','replay']){
      const rows=pages(M,source,...plan[key]),forecasts=rows.map(t=>propose(M,model,t))
      save(root,key,forecasts,verify)
      summary[key]={hash:digest(forecasts),...evaluate(M,rows,forecasts)}
    }
    save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
