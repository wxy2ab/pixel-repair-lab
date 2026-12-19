// Evidence index for the two development panels. Keep this retrospective
// search distinct from play-once win rates and from hard training receipts.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {trials as now} from './mistvale-evolution-joint-student-games.mjs'
import {trials as later} from './mistvale-evolution-entry-games.mjs'
import {select} from './mistvale-evolution-entry-retry-check.mjs'

const recovery='df966100fcd6592ee5b43b44ae612abb1ac1abe63474bc6683f59efbb0e99c22'
const revision=version([import.meta.url,...['entry-retry-check','entry-map-retry','entry-games',
  'routing-games','joint-student-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function replay(M,config,data,seat){
  const g=open(structuredClone(config))
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    let remnant=false
    for(const [actor,round,action] of data.trace){
      assert.equal(g.side,actor)
      assert.equal(g.s.round,round)
      if(!remnant&&!g.s.units.some(t=>!t.side&&t.type==='leader')){
        remnant=true
        g.remnantTurns[actor]++
      }
      g.act(action)
      if(action.kind==='end'||actor!==g.side)remnant=false
    }
    assert.notEqual(g.s.phase,'playing')
    assert.deepEqual(g.result(),data.result)
    assert.equal(g.result().winner,seat)
  }finally{g.dispose()}
}
export function winners(list){
  return list.filter(t=>t.result.win).sort((a,b)=>a.result.rounds-b.result.rounds||
    a.result.losses-b.result.losses||a.result.actions-b.result.actions)
}
export function book(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,id}=select(true)
  const trials=read(join(folder,'rows.json')),origin=digest(trials)
  assert.equal(origin,read(join(folder,'summary.json')).hash)
  const extra=join(folder,'recovery',recovery)
  const additions=read(join(extra,'rows.json')),more=digest(additions)
  assert.equal(more,read(join(extra,'summary.json')).hash)
  assert.equal(digest(read(join(extra,'plan.json'))),recovery)
  const M=runtime(),rows=[]
  for(const index of [20,21]){
    const group='dev-'+index,{env,book}=readPanel('dev',index)
    const a=now.readTrial(group,'student'),b=later.readTrial(group,'defer')
    for(const [j,task] of env.input.tasks.entries()){
      const t=trials[rows.length],{i,seat,players,terrain}=t
      assert.deepEqual([i,seat,players,index],[task.i,task.seat,task.players,t.index])
      const r=load(env,task)
      assert.deepEqual(r.row,book.rows[j])
      const options=[]
      const add=(name,file,data,expected)=>{
        assert.equal(data.terrain,terrain)
        assert.equal(data.combat,r.data.base.combat)
        const result=terminal(data,seat)
        if(expected)assert.deepEqual(result,expected)
        options.push({name,file:relative(root,file).replaceAll('\\','/'),result,data})
      }
      add('shared',env.file(task),r.data.shared??r.data.base,t.results.shared)
      add('immediate',a.jobs[j].file,now.unpack(a.jobs[j]).data,t.results.immediate)
      add('later',b.jobs[j].file,later.unpack(b.jobs[j]).data,t.results.later)
      add('base',env.file(task),r.data.base)
      for(const u of additions.filter(v=>v.i===i&&v.seat===seat)){
        const file=join(extra,'games',u.j+'.json.gz'),{data,link}=packed(file)
        assert.equal(link,u.link)
        assert.equal(digest([digest([recovery,u.j,a.jobs[j].key]),data]),link)
        add(u.mode,file,data,u.result)
      }
      const best=winners(options)[0]
      if(best)replay(M,env.input.load(task).row.config,best.data,seat)
      rows.push({i,seat,players,terrain,chosen:best?.name??null,
        options:options.map(({name,file,result})=>({name,file,result}))})
      if(rows.length%36===0)console.log(rows.length)
    }
  }
  const plan={revision,id,recovery,origin,more}
  const key=digest(plan),out=join(folder,'book',key)
  const stats=[1,2,3,4,7].map(k=>{
    const won=rows.filter(t=>t.options.slice(0,k).some(u=>u.result.win))
    return {k,seats:won.length,maps:new Set(won.map(t=>t.terrain)).size,
      byPlayers:[2,3,4].map(n=>won.filter(t=>t.players===n).length)}
  })
  const summary={key,stats,hash:digest(rows),maps:new Set(rows.map(t=>t.terrain)).size,
    seats:rows.length,replayed:rows.filter(t=>t.chosen).length}
  write(out,'plan',plan,verify)
  write(out,'rows',rows,verify)
  write(out,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)book(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
