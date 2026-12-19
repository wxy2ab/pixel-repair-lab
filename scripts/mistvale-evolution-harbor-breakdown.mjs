import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {id,home} from './mistvale-evolution-harbor-games.mjs'
import {setup,families,variants} from './mistvale-evolution-harbor-family.mjs'
import {observe,replay,select,improved} from './mistvale-evolution-harbor-rerank.mjs'

const revision=version([import.meta.url,'mistvale-evolution-harbor-family.mjs',
  'mistvale-evolution-harbor-rerank.mjs','mistvale-evolution-campaign-stats.mjs'])
const sum=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
export function distribution(rows,arms){
  const total=rows.length
  const names=['base',...arms]
  const scores=Object.fromEntries(names.map(name=>{
    const hist=[...Map.groupBy(rows,t=>t.index)].map(([index,group])=>[index,sum(group,t=>t.results[name].win),
      sum(group,t=>t.results[name].timeout)])
    const wins=sum(rows,t=>t.results[name].win)
    const winRows=rows.filter(t=>t.results[name].win)
    const shots=rows.filter(t=>t.contact[name].out)
    const median=k=>{
      if(!winRows.length)return null
      const ranks=winRows.map(t=>t.results[name][k]).sort((a,b)=>a-b)
      return (ranks[Math.floor((wins-1)/2)]+ranks[Math.floor(wins/2)])/2
    }
    return [name,{wins,hist,timeout:sum(rows,t=>t.results[name].timeout),
      gain:sum(rows,t=>t.results[name].win&&!t.results.base.win),
      drop:sum(rows,t=>!t.results[name].win&&t.results.base.win),
      unique:sum(rows,t=>t.results[name].win&&!arms.some(k=>k!==name&&t.results[k].win)),
      shots:shots.length,converted:sum(shots,t=>t.contact[name].out.killed),
      rounds:median('rounds'),losses:median('losses')}]
  }))
  const different=rows.filter(t=>new Set(arms.map(k=>t.results[k].hash)).size>1)
  const mixed=rows.filter(t=>new Set(arms.map(k=>t.results[k].win)).size>1)
  const buckets=Array.from({length:arms.length+1},(_,j)=>sum(rows,t=>sum(arms,k=>t.results[k].win)===j))
  const alternatives=arms.map(k=>scores[k].wins)
  return {total,scores,different:different.length,mixed:mixed.length,buckets,
    union:total-buckets[0],onlyExtra:total-buckets[0]-Math.max(...alternatives),
    range:[Math.min(...alternatives),Math.max(...alternatives)]}
}
export function study(rows){
  const modes=['stay','switch','any']
  const training=rows.filter(t=>t.index<49),later=rows.filter(t=>t.index>=49)
  const choices=Object.fromEntries([2,3,4].map(p=>[p,select(families,training,p,49)]))
  const results={}
  for(const [family,arms] of Object.entries(families)){
    const follow=later.map(t=>({...t,results:{base:t.results.base,original:t.results[arms[0]],
      chosen:t.results[choices[t.players][family]]}}))
    results[family]={all:distribution(rows,arms),
      players:Object.fromEntries([2,3,4].map(p=>[p,distribution(rows.filter(t=>t.players===p),arms)])),
      before:distribution(training,arms),later:distribution(later,arms),
      pairs:report(rows,['base',...arms]),locked:report(follow,['base','original','chosen'])}
  }
  const history=[],attempts=[]
  for(const [index,group] of Map.groupBy(rows,t=>t.index)){
    const update=group.map(t=>observe(t,variants))
    if(index>=46)for(const [i,t] of group.entries()){
      const {players,seat}=t
      const {first,paths}=replay(families,history,update[i])
      for(const a of Object.values(paths)){
        a.actions=sum(a.path,k=>t.results[k].actions)
        assert.equal(a.success,improved(t.results.base,t.results[a.path.at(-1)]))
      }
      attempts.push({index,i:t.i,seat,players,first,base:t.results.base.win,paths})
    }
    history.push(...update)
  }
  const counts=Object.fromEntries(modes.map(k=>[k,{
    successes:sum(attempts,t=>t.paths[k].success),
    rescues:sum(attempts,t=>!t.base&&t.paths[k].success),
    betterWins:sum(attempts,t=>t.base&&t.paths[k].success),
    attempts:sum(attempts,t=>t.paths[k].path.length),actions:sum(attempts,t=>t.paths[k].actions)}]))
  const paired=report(attempts.map(t=>({...t,results:Object.fromEntries(modes.map(k=>[k,
    {win:t.paths[k].success,timeout:false,hash:digest(t.paths[k].path)}]))})),modes)
  const search={n:attempts.length,losses:sum(attempts,t=>!t.base),
    first:sum(attempts,t=>t.paths.any.path.length===1),
    same:sum(attempts,t=>t.paths.any.path.length===2&&t.paths.any.path[1]===t.paths.stay.path[1]),counts,paired}
  return {choices,results,attempts,search,history}
}
export function run(verify=false){
  const f=setup(),rows=get(f.dir,'rows'),s=get(f.dir,'summary')
  assert.deepEqual(get(f.dir,'plan'),f.plan)
  assert.equal(s.key,f.key)
  assert.equal(digest(rows),s.hash)
  assert.deepEqual(rows.map(id),f.rows.map(id))
  const plan={revision,source:f.key,hash:s.hash,domain:f.plan.domain,
    split:'training only, 43-48 select per player, 49-51 later scores, ranking from earlier batches only'}
  const key=digest(plan),dir=join(home,'family-study',key)
  write(dir,'plan',plan,verify)
  const {choices,results,attempts,search,history}=study(rows)
  const scores=[['family','execution','players','index','seats','wins','timeouts','baseline_wins','rescues','dropped_wins','wins_only_here','shots','same_turn_kills']]
  const evidence=[['batch','map','seat','players','family','execution','won','rounds','losses','shots_on_first_lord','killed','hash','link']]
  for(const [family,arms] of Object.entries(families)){
    for(const [index,group] of Map.groupBy(rows,t=>t.index))for(const [players,slice] of Map.groupBy(group,t=>t.players)){
      const a=distribution(slice,arms)
      for(const arm of arms){
        const x=a.scores[arm]
        scores.push([family,arm,players,index,slice.length,x.wins,x.timeout,a.scores.base.wins,x.gain,x.drop,x.unique,x.shots,x.converted])
        for(const t of slice){
          const v=t.results[arm],shot=t.contact[arm].out
          evidence.push([index,t.i,t.seat,players,family,arm,+v.win,v.rounds,v.losses,shot?.hits??0,
            shot?+shot.killed:'',v.hash,t.links[arm]])
        }
      }
    }
  }
  const summary={key,choices,results,search,training:digest(history),paths:digest(attempts),
    scores:table(dir,'scores',scores,verify),evidence:table(dir,'evidence',evidence,verify)}
  for(const [k,v] of Object.entries({summary,attempts,history}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,choices,counts:search.counts,
    groups:Object.fromEntries(Object.entries(results).map(([k,v])=>[k,[v.all.buckets,v.all.range,v.all.union]]))}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
