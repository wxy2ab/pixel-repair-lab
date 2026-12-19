// Full-seat archive with replayable witnesses. Merging policies offline
// is NOT a live player: winner selection here is deliberately hindsight.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup as late,home as campaign} from './mistvale-evolution-compass-games.mjs'
import {setup as early} from './mistvale-evolution-circuit-games.mjs'
import {sequence,location} from './mistvale-evolution-compass-muster-series.mjs'
import {out} from './mistvale-evolution-beacon-inside.mjs'
import {dest,bestOf} from './mistvale-evolution-beacon-review.mjs'
import {home} from './mistvale-evolution-beacon-data.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['routing-games','fork-source','fork-play',
  'circuit-games','compass-games','compass-muster-series','beacon-inside','beacon-review'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const folder=join(home,'atlas',revision)
export function summary(rows){
  const boards=[...Map.groupBy(rows,t=>t.terrain).values()]
  const wins=rows.filter(t=>t.score.win),na=f=>boards.filter(f).length
  const remaining=rows.filter(t=>!t.score.win).map(t=>[t.i,t.seat])
  const counts=Object.fromEntries(Object.entries(Object.groupBy(wins,t=>t.arm)).map(([k,v])=>[k,v.length]))
  return {n:rows.length,maps:boards.length,won:wins.length,none:na(b=>b.every(t=>!t.score.win)),
    complete:na(b=>b.every(t=>t.score.win)),additional:wins.filter(t=>!t.previous.win).length,
    refined:wins.filter(t=>t.previous.win&&t.score.hash!==t.previous.hash).length,
    actions:wins.reduce((n,t)=>n+t.score.actions,0),counts,remaining}
}
function replay(index,prior){
  const {env,book}=readPanel('search',index),stage=late(index),contact=early(index)
  const file=join(location,String(index)),muster=read(join(file,'summary.json'))
  assert.equal(digest(muster),read(join(file,'seal.json')).key)
  return prior.map((t,j)=>{
    const {i,seat,players,terrain,best}=t,task=env.input.tasks[j]
    assert.deepEqual(task,{i,players,seat})
    const proof=env.input.load(task),{row,data}=load(env,task)
    assert.deepEqual(book.rows[j],row)
    assert.equal(proof.row.terrain,terrain)
    assert.equal(proof.row.rival,'v1312')
    const base=terminal(data.base,seat),shared=terminal(data.shared??data.base,seat)
    const {arm:pick,result:score}=bestOf(best.result,{shared,base})
    const arm=pick==='keep'?(best.arm==='keep'?'staged':best.arm):pick
    const name=i+'-'+seat+'.json.gz'
    const files={staged:stage.tasks[j].t.file,safer:contact.tasks[j].file,
      march:stage.tasks[j].file,group:stage.tasks[j].file,
      muster:join(campaign,'muster',muster.key,'games',name),anchor:join(out,String(index),'games',name),
      base:env.file(task),shared:env.file(task)}
    let witnessed=null
    if(score.win){
      const path=files[arm],record=packed(path)
      const game=arm==='base'||arm==='shared'?record.data[arm]??record.data.base:
        arm==='march'||arm==='group'?record.variants[arm]:record.data
      assert.deepEqual(terminal(game,seat),score)
      assert.equal(game.combat,data.base.combat)
      scan({proof,base:{...game,win:true}},undefined,[])
      witnessed={path:relative(root,path).replaceAll('\\','/'),proof:digest(proof),link:record.link}
    }
    return {i,seat,players,index,terrain,arm,score,previous:best.result,base,shared,witnessed}
  })
}
export function run(verify=false){
  const result=read(join(dest,'summary.json')),prior=read(join(dest,'best.json'))
  assert.equal(result.hash,digest(prior))
  const all=[]
  for(const index of sequence){
    const dir=join(folder,String(index)),plan={revision,index,source:digest(result)}
    const done=verify||existsSync(join(dir,'seal.json'))
    write(dir,'plan',plan,done)
    const rows=done&&!verify?read(join(dir,'rows.json')):replay(index,prior.filter(t=>t.index===index))
    const stats=summary(rows)
    write(dir,'rows',rows,done)
    write(dir,'seal',{plan:digest(plan),hash:digest(rows),stats},done)
    all.push(...rows)
    console.log(JSON.stringify({dir,index,won:stats.won,none:stats.none}))
  }
  assert.equal(all.length,648)
  assert.equal(new Set(all.map(r=>r.terrain)).size,216)
  const report={revision,source:digest(result),hash:digest(all),...summary(all),
    groups:[2,3,4].map(n=>summary(all.filter(t=>t.players===n)))}
  write(folder,'rows',all,verify)
  write(folder,'summary',report,verify)
  const {remaining,groups,...small}=report
  console.log(JSON.stringify({folder,...small}))
  return report
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  run(values.verify)
}
