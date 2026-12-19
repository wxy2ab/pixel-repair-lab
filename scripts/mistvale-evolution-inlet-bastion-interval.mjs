// Descriptive paired uncertainty. Keep each physical map and all its
// seats together, stratifying by player count. Never touch DEV.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {panel,root as fit} from './mistvale-evolution-inlet-bastion-fit.mjs'
const forward=join(home,'bastion-forward','6b1f80af24739f8284de99b68e2e49bca94767982abf3ea801614d93ba066749')
export function paired(rows,choices,a,b){
  const diffs=[]
  assert.deepEqual(rows.map(t=>[t.i,t.seat]),choices.map(t=>[t.i,t.seat]))
  let wins=0,control=0,saved=0,lost=0
  for(const [j,t] of rows.entries()){
    const {routes}=choices[j],x=+t.results[routes[a]].win,y=+t.results[routes[b]].win
    wins+=x;control+=y;saved+=+(x>y);lost+=+(x<y)
    diffs.push({i:t.i,d:x-y})
  }
  const maps=[...Map.groupBy(diffs,t=>t.i).values()]
  const strata=[...Map.groupBy(maps,t=>t.length).values()].map(xs=>xs.map(t=>t.reduce((s,r)=>s+r.d,0)))
  const rate=x=>+(100*x/rows.length).toFixed(3)
  let seed=774639
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const distribution=Array.from({length:10000},()=>{
    let net=0
    for(const g of strata)for(let j=0;j<g.length;j++)net+=g[Math.floor(random()*g.length)]
    return net
  }).sort((x,y)=>x-y)
  return {a,b,maps:maps.length,n:rows.length,wins,control,saved,lost,pp:rate(wins-control),
    interval:[rate(distribution[249]),rate(distribution[9749])]}
}
export function run(verify=false){
  const {test}=panel(),choices=get(fit,'choices'),summary=get(fit,'summary')
  assert.equal(digest(choices),summary.actions)
  const plan=get(forward,'plan')
  const pivot=join(home,'pivot-stream','b71720dd797b0060a7785a618bed373283c35f4fc104f91900f39cb87d368200')
  assert.deepEqual([plan.split,plan.pivot],['search',digest(get(pivot,'plan'))])
  const rows=[],actions=[]
  let chain=digest(plan)
  for(let b=1;b<=7;b++){
    const dir=join(forward,'block-'+b),s=get(dir,'plan'),p=get(dir,'predictions'),out=get(forward,'closed-'+b)
    const t=get(join(pivot,'block-'+b),'rows'),src=get(pivot,'closed-'+b)
    assert.deepEqual([s.b,s.chain,s.tag,out.key,out.predictions,out.upstream,src.rows],
      [b,chain,'retrospective',digest(s),digest(p),digest(src),digest(t)])
    rows.push(...t);actions.push(...p.choices)
    chain=digest(out)
  }
  const pairs=[['terrain','base'],['matrix','base'],['matrix','local'],['matrixDraft','base'],['matrixDraft','localDraft']]
  const data={split:'search',historical:summary.actions,chain,
    replay:pairs.map(([a,b])=>paired(test,choices,a,b)),
    additional:[...pairs,['updated','base'],['updated','purse']].map(([a,b])=>paired(rows,actions,a,b))}
  save(join(home,'bastion-interval'),digest(data),data,verify)
  console.log(digest(data))
  for(const t of [data.replay,data.additional])console.log(JSON.stringify(t.map(r=>[r.a,r.b,r.pp,r.interval])))
  return data
}
if(import.meta.main)run(process.argv.includes('--verify'))
