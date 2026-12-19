import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {book,home,prior,id} from './mistvale-evolution-toll-games.mjs'
import {setup,propose} from './mistvale-evolution-toll-repeat.mjs'
import {flank} from './mistvale-evolution-toll-flank.mjs'
import {compare,card} from './mistvale-evolution-toll-compare.mjs'
const sample='1b06dbfa842f207a22469c5171161d6dce9273d42abe8fde9ad5c79e20fffc58'
const revision=version([import.meta.url,...['toll-games','toll-repeat','toll-flank','toll-compare','crossfire-index',
  'pivot-elite','pivot-source','council-games','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function table(dir,name,rows,verify){
  const path=join(dir,name+'.csv')
  assert.ok(rows.every(row=>row.length===rows[0].length&&row.every(x=>!/[",\r\n]/.test(x))))
  const text=rows.map(t=>t.join(',')).join('\r\n')+'\r\n'
  if(verify||existsSync(path))assert.equal(readFileSync(path,'utf8'),text)
  else writeFileSync(path,text,{flag:'wx'})
  return digest(text)
}
export function collect(n,verify=false){
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=12)
  const original=prior(),core=book('core'),rest=book('rest'),wide=flank(),g=setup()
  const start=join(g.dir,'through-'+n),run=get(start,'summary'),history=get(start,'history')
  assert.equal(run.key,g.key)
  assert.equal(run.history,digest(history))
  assert.equal(run.hash,digest(get(start,'rows')))
  const s=compare(sample),games=s.rows
  const bySeat=new Map(games.map(t=>[id(t),t]))
  const fetch=input(),tasks=new Map(Array.from({length:10},(_,j)=>design(j+33)).flatMap(d=>d.tasks.map(t=>[id(t),t])))
  const plan={revision,sample:sample,original:original.key,core:core.key,rest:rest.key,run:digest(run),flank:wide.key,n}
  const key=digest(plan),dir=join(home,'archive',key)
  write(dir,'plan',plan,verify)
  let rows=original.rows
  const rounds=[]
  function extend(group,entries,folder){
    for(const t of entries){
      const k=id(t),a=bySeat.get(k),task=tasks.get(k)
      let old
      for(const [arm,b] of Object.entries(t.trials)){
        const file=join(folder,arm,t.i+'-'+t.seat+'.json.gz')
        const blob=packed(file),{request,game,link,point}=blob
        assert.equal(link,b.link)
        assert.equal(link,digest(arm==='toll'?[request,game,point]:[request,game]))
        if(!game){assert.deepEqual(t.results[arm],task.source);continue}
        old??=baseline(task,fetch(task)).data
        const q=b.choice?.q
        const c=card(old,game.data,t.seat,t.results[arm],arm,q?.start??b.first?.round??null)
        if(q){assert.deepEqual(c.first,b.first);c.strategy=q}
        a.cards.push(c)
      }
    }
    const {merged,added}=add(rows,entries)
    rows=merged
    rounds.push({group,added,...totals(rows)})
  }
  extend('core',core.rows,core.dir)
  const feedback=[]
  for(const [j,pass] of run.passes.entries()){
    const arm='toll-'+(j+1),part=join(g.dir,arm),trial=get(part,'trial'),stage=get(part,'plan')
    assert.equal(pass.key,digest(stage))
    assert.equal(pass.hash,digest(trial))
    assert.equal(stage.history,digest(feedback))
    const jobs=propose(rows,g.positions,g.tasks,feedback)
    assert.deepEqual(stage.choices,jobs.map(({t,choice})=>[id(t),choice]))
    assert.deepEqual(stage.choices,trial.map(t=>[id(t),t.trials[arm].choice]))
    for(const t of trial){
      const {choice,edits,first}=t.trials[arm],r=t.results[arm]
      feedback.push({id:id(t),...choice,edits,first,win:r.win,actions:r.actions,hash:r.hash})
    }
    extend(arm,trial,g.dir)
    assert.deepEqual(rounds.at(-1).added,pass.added)
  }
  assert.deepEqual(history,feedback)
  assert.equal(digest(rows),run.hash)
  extend('rest',rest.rows,rest.dir)
  extend('flank',wide.rows,wide.dir)
  const seats=[['index','map','seat','players','base','before','now','wins','first_new','fastest','fewest_losses']]
  const wins=[['index','map','seat','players','arm','rounds','losses','front','hash','file']]
  const changes=[]
  const best=(t,k)=>Math.min(...t.wins.map(w=>w.score[k]))
  let faster=0,safer=0
  for(const [j,t] of rows.entries()){
    const a=bySeat.get(id(t)),o=original.rows[j]
    assert.equal(id(t),id(o))
    a.solutions=t.wins.length
    a.earlier=o.wins.length
    const gain=t.wins.length&&!o.wins.length?t.wins[0]:null
    if(gain)changes.push({id:id(t),arm:gain.arm,score:gain.score})
    if(o.wins.length){
      faster+=+(best(t,'rounds')<best(o,'rounds'))
      safer+=+(best(t,'losses')<best(o,'losses'))
    }
    seats.push([t.index,t.i,t.seat,t.players,+t.baseline.win,+!!o.wins.length,+!!t.wins.length,
      t.wins.length,gain?.arm,t.fastest,t.safest])
    for(const w of t.wins)wins.push([t.index,t.i,t.seat,t.players,w.arm,w.score.rounds,w.score.losses,
      +t.front.includes(w.arm),w.score.hash,w.witnessed.path])
  }
  const pending=rows.filter(t=>!t.wins.length).map(id)
  const csv={wins:table(dir,'wins',wins,verify),seats:table(dir,'seats',seats,verify)}
  const summary={key,hash:digest(rows),games:digest(games),pending:digest(pending),csv,rounds,changes,
    faster,safer,all:totals(rows),players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
  for(const [k,v] of Object.entries({rows,summary,pending,games}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,faster,safer,totals:summary.all}))
  return {dir,summary}
}
if(import.meta.main)collect(Number(process.argv[2]),process.argv.includes('--verify'))
