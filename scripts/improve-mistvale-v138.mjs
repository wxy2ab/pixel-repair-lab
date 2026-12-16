// Learn paired policy corrections from all the attempts, not just the
// best replay. Each comparison shares its parent state and observation.
import {M} from './mistvale-v138-runtime.mjs'
import {panel,json,write} from './mistvale-v138-maps.mjs'
import {verify,initial} from './repair-mistvale-v138.mjs'
import {forest,publish} from './fit-mistvale-v138.mjs'

const scale=(tree,k)=>Array.isArray(tree)?[tree[0],tree[1],scale(tree[2],k),scale(tree[3],k)]:
  Math.round(tree*k*1e7)/1e7
function corrections(data,prior){
  const rows={}
  const prediction=(x,name)=>prior.trees[name]?M.v138Value(x,prior.trees[name]):0
  for(const t of data){
    const seq=verify(t,prior)
    for(const r of t.trials){
      const parent=r.parent?t.trials[r.parent-1]:t.root
      const [before,x]=seq[r.parent][r.at],after=r.arm
      // Credit the action actually changed. A later successful search
      // cannot improve the reward of this comparison retrospectively.
      const q=b=>b.score*.996**(b.result.rounds-x.round)
      const delta=q(r)-q(parent)
      const predicted=prediction(x,after)-prediction(x,before)
      const residual=(delta-predicted)*([before,after].includes('reserve')?1:.5)
      if(after!=='reserve')(rows[after]??=[]).push({x,y:residual})
      if(before!=='reserve')(rows[before]??=[]).push({x,y:-residual})
    }
  }
  return rows
}
export function update(pass,data,prior){
  const rows=corrections(data,prior)
  const weights=structuredClone(prior),observations={}
  weights.repairs=pass
  for(const name of Object.keys(rows).sort()){
    const samples=rows[name]
    observations[name]=samples.length
    if(samples.length<24)continue
    const old=prior.trees[name]??[0]
    const adjust=forest(samples,'repair/'+pass+'/'+name,false,24)
    const total=old.length+adjust.length
    // Limit the effect of a single noisy search batch.
    weights.trees[name]=[...old.map(t=>scale(t,total/old.length)),
      ...adjust.map(t=>scale(t,.64*total/adjust.length))]
  }
  return {observations,weights}
}
if(import.meta.main){
  const pass=Number(process.argv[2]),key='repair/'+pass
  const model=update(pass,panel(key),initial(pass))
  write('repair/model-'+pass,{pass,data:json(key).sha,...model})
  console.log(model.observations)
  if(process.argv.includes('--publish'))console.log(publish(model.weights))
}
