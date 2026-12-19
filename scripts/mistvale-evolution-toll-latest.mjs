import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {home,id} from './mistvale-evolution-toll-games.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {setup} from './mistvale-evolution-toll-recruit.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {card,diff} from './mistvale-evolution-toll-compare.mjs'
import {run as review} from './mistvale-evolution-toll-review.mjs'

const base='bc42f685914a4ca464bca5df26f9e970deddd1d46253abf88994bf09257ad9c8'
const revision=version([import.meta.url,...['toll-review','toll-compare','toll-archive','toll-recruit',
  'crossfire-index','pivot-elite'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function run(verify=false){
  const db=setup(),s=get(db.dir,'summary'),trial=get(db.dir,'trial')
  assert.equal(db.key,s.key)
  assert.equal(digest(trial),s.hash)
  assert.deepEqual(get(db.dir,'plan'),db.plan)
  assert.deepEqual(trial.map(id),db.jobs.map(t=>id(t.t)))
  const prev=join(home,'archive',base),old=get(prev,'rows'),archive=get(prev,'summary'),games=get(prev,'games')
  assert.equal(digest(get(prev,'plan')),base)
  assert.deepEqual([base,digest(old),digest(games)],[archive.key,archive.hash,archive.games])
  const source=new Map(games.map(t=>[id(t),t]))
  const plan={revision,base,hash:archive.hash,extra:db.key,trial:s.hash}
  const key=digest(plan),dir=join(home,'archive',key)
  write(dir,'plan',plan,verify)
  const fetch=input(),orders=[['batch','map','seat','return_round','attempts','buy_before','buy_after','win_base','win_depart','win_return','actual_first_return_difference','file']]
  for(const [j,t] of trial.entries()){
    const {file,t:q,link}=db.jobs[j],before=packed(file),a=source.get(id(t))
    const name=t.i+'-'+t.seat+'.json.gz'
    const alt=packed(join(db.dir,'return',name)),{log,stamp,buys}=t.trials.return
    assert.deepEqual([before.link,digest([before.request,before.game,before.point])],[link,link])
    assert.deepEqual([alt.link,digest([alt.request,alt.game])],[stamp,stamp])
    if(!log.length)continue
    const data=alt.game.data,anchor=before.game.data
    const original=baseline(q,fetch(q)).data
    const c=card(original,data,t.seat,t.results.back,'back',a.cards.find(t=>t.name==='toll').planned)
    c.home={round:log[0].round,buys,first:diff(anchor.trace,data.trace,t.seat)}
    a.cards.push(c)
    orders.push([t.index,t.i,t.seat,log[0].round,log.length,...buys,+t.results.base.win,+t.results.toll.win,+t.results.back.win,
      c.home.first?.round,'training/mistvale/evolution/toll/back/'+db.key+'/return/'+name])
  }
  const {merged:rows,added}=add(old,trial)
  const wins=[['batch','map','seat','players','arm','rounds','losses','front','hash','file']]
  const seats=[['batch','map','seat','players','base','earlier','now','wins','fastest','fewest_losses']]
  for(const t of rows){
    const g=source.get(id(t))
    g.solutions=t.wins.length
    seats.push([t.index,t.i,t.seat,t.players,+t.baseline.win,+!!g.earlier,+!!t.wins.length,t.wins.length,t.fastest,t.safest])
    for(const w of t.wins)wins.push([t.index,t.i,t.seat,t.players,w.arm,w.score.rounds,w.score.losses,
      +t.front.includes(w.arm),w.score.hash,w.witnessed.path])
  }
  const pending=rows.filter(t=>!t.wins.length).map(id)
  const csv=Object.fromEntries(Object.entries({wins,seats,orders}).map(([k,v])=>[k,table(dir,k,v,verify)]))
  const summary={key,hash:digest(rows),games:digest(games),pending:digest(pending),added,csv,all:totals(rows),
    count:games.reduce((n,g)=>n+g.cards.length,0),players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
  for(const [k,v] of Object.entries({games,rows,pending,summary}))write(dir,k,v,verify)
  review(key,verify)
  console.log(JSON.stringify({key,added,count:summary.count,all:summary.all,players:summary.players.map(t=>t.witnesses)}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
