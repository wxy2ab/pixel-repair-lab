// All leader seats on subsequent training boards. Reverse only the
// priority of factions, not the trigger, force size or fighting rules.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {attempts} from './mistvale-evolution-pivot-learn.mjs'
import {design,get,home} from './mistvale-evolution-pivot-source.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {allocate} from './mistvale-evolution-pivot-generate.mjs'

const prior='ca52cdd6851ae79c713358127fd26f74bb84259c2bbfa4e7613631c8b74fae06'
const url=new URL('./mistvale-evolution-pivot-zero.mjs',import.meta.url)
const revision=version([import.meta.url,url.href,...['campaign-stats','pivot-learn','pivot-source',
  'pivot-generate'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const names=['counter','weak','muster']
export function panel(raw,trials){
  const pool=Map.groupBy(trials,r=>r.i+'/'+r.seat)
  assert.equal(pool.size,raw.length)
  const rows=raw.map(t=>{
    const {i,seat,index,players,terrain}=t
    const g=pool.get(i+'/'+seat)
    const expected=players===2?['counter','muster']:names
    assert.deepEqual(g.map(r=>r.arm),expected)
    assert.equal(new Set(g.map(t=>t.cut)).size,1)
    const cut=g[0].cut,results={stay:t.results.staged,pressure:t.results.pressure}
    for(const r of g){
      if(!cut)assert.equal(r.score.hash,results.stay.hash)
      results[r.arm]=r.score
    }
    if(players===2)results.weak=results.counter
    const covered=Object.values(t.results).some(r=>r.win)
    const retry=Object.fromEntries(['pressure',...names].map(k=>[k,attempts(results,'stay',k)]))
    return {i,seat,index,players,terrain,cut,covered,results,retry}
  })
  const play=report(rows,['stay',...names])
  const multi=report(rows.filter(t=>t.players>2),['stay','weak','counter','muster'])
  const search=report(rows.map(t=>({...t,results:t.retry})),['pressure',...names])
  const wins=rows.filter(t=>!t.covered&&names.some(k=>t.results[k].win))
  return {rows,summary:{play,multi,search,active:rows.filter(t=>t.cut).length,
    extra:wins.map(t=>[t.i,t.seat,names.filter(k=>t.results[k].win&&(t.players>2||k!=='weak'))]),
    repairs:trials.reduce((n,r)=>n+r.repairs,0)}}
}
export async function run(first,through,verify=false){
  assert.ok(Number.isSafeInteger(first)&&first>=39&&through>=first)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const basis=get(join(home,'zero',prior),'plan')
  assert.equal(digest(basis),prior)
  assert.equal(frozen().seal.key,basis.intent)
  const maps=allocate(through),blocks=[],data=[]
  for(let index=first;index<=through;index++){
    const {cycle}=design(index).plan,dir=join(home,'../detach/cycle',cycle)
    const rows=get(dir,'rows'),s=get(dir,'summary')
    assert.equal(digest(rows),s.hash)
    const boards=maps.batches.find(t=>t.index===index).maps.filter(t=>t.victory==='leaders')
    assert.equal(boards.length,18)
    for(const t of rows)assert.ok(boards.some(u=>u.i===t.i&&u.terrain===t.terrain))
    blocks.push({index,cycle,summary:digest(s)})
    data.push(...rows)
  }
  const plan={revision,prior,blocks,names}
  const key=digest(plan),dir=join(home,'direction',key)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const jobs=data.flatMap(({i,index,seat,players,terrain,results})=>names.filter(k=>players!==2||k!=='weak')
      .map(arm=>({t:{i,index,seat,players,terrain,baseline:results.staged},arm,key,dir,verify,cycle:blocks[index-first].cycle})))
    console.log(JSON.stringify({key,n:jobs.length}))
    const trials=await batch(url,'pivot-zero/'+basis.revision,jobs,null,Number(process.env.PIVOT_WORKERS||3))
    const {rows,summary}=panel(data,trials)
    write(dir,'trials',trials,verify)
    write(dir,'rows',rows,verify)
    write(dir,'summary',{key,hash:digest(rows),trials:digest(trials),...summary},verify)
    console.log(JSON.stringify({key,active:summary.active,added:summary.extra.length,repairs:summary.repairs,
      play:summary.play.all.arms,multi:summary.multi.all.pairs.counterVsWeak,retry:summary.search.all.arms}))
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]),Number(process.argv[3]),process.argv.includes('--verify'))
