import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,get} from './mistvale-evolution-pivot-source.mjs'
import {book} from './mistvale-evolution-pivot-division.mjs'
import {schedule} from './mistvale-evolution-pivot-recovery.mjs'

const revision=version([import.meta.url,...['pivot-index','pivot-division','pivot-recovery','sentry-atlas',
  'beacon-atlas','beacon-search'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const anchor='b88093d1bb8c15b9a042c4f16dbf9a0ee674809a5145b30af4bdf49239304911'
const label=t=>t.i+'/'+t.seat
export function run(verify=false){
  const parent=book('pivot/index/'+anchor)
  const rows=parent.rows.map(t=>({...t,previous:t.score}))
  const table=new Map(rows.map(t=>[label(t),t])),receipts=[],witnesses=[],added=[]
  assert.equal(table.size,648)
  const fetch=input()
  for(const arm of ['reinforce','drive']){
    const batch=schedule(arm),{dir,key,plan}=batch
    const report=get(dir,'summary'),samples=get(dir,'rows')
    assert.equal(key,report.key)
    assert.deepEqual(plan,get(dir,'plan'))
    assert.equal(report.hash,digest(samples))
    assert.equal(samples.length,plan.tasks.length)
    receipts.push({key,hash:digest(report)})
    for(const [j,s] of samples.entries()){
      const job=plan.tasks[j],t=table.get(s.id)
      assert.deepEqual([label(job),job.k,job.terrain],[s.id,s.axis,t.terrain])
      assert.equal(!!s.win,s.score.win)
      if(!s.win)continue
      const file=join(root,s.win.witnessed.path),{proof,env}=fetch(job),{link,request,game}=packed(file)
      assert.equal(link,s.link)
      assert.equal(digest([request,game]),link)
      assert.equal(request,digest([key,job,proof,env.config.policy]))
      assert.deepEqual(s.win,evidence(job,proof,s.win.arm,file,link,game.data,s.score))
      const special=game.data.events.filter(e=>e.stage==='pivot-'+arm)
      const witness={id:s.id,round:s.point.round,prefix:s.offset,...s.win,
        moves:special.filter(t=>t.action.kind==='move').length,aid:special.filter(t=>t.action.kind==='skill').length,
        recruits:special.filter(t=>t.action.kind==='recruit').length}
      witnesses.push(witness)
      if(!t.score.win)added.push(s.id)
      if(better(t.score,s.score))Object.assign(t,s.win)
    }
  }
  const plan={revision,anchor,previous:digest(parent.summary),receipts}
  const key=digest(plan),dir=join(home,'atlas',key)
  const result={...summary(rows),hash:digest(rows),key,witnesses,added,
    distribution:[2,3,4].map(players=>{
      const group=rows.filter(t=>t.players===players)
      return {players,n:group.length,won:group.filter(t=>t.score.win).length}
    })}
  for(const t of rows)if(t.score.win)assert.ok(existsSync(join(root,t.witnessed.path)))
  assert.equal(result.won,parent.summary.won+added.length)
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',result,verify)
  const csv=['map,seat,players,winning_route,rounds,losses,trace_hash,proof_path',...rows.map(t=>[t.i,t.seat,t.players,
    ...(t.score.win?[t.arm,t.score.rounds,t.score.losses,t.score.hash,t.witnessed.path]:['','','','',''])].join(','))].join('\r\n')+'\r\n'
  const file=join(dir,'seats.csv')
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  const {won,complete,none,distribution}=result
  console.log(JSON.stringify({key,won,complete,none,distribution,added,witnesses:witnesses.map(({id,arm,round,prefix,aid,recruits,moves,score})=>
    ({id,arm,round,prefix,aid,recruits,moves,finish:score.rounds}))}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
