// Seal the main coverage index. Perturbation tests and development games
// have no import path into either the training model or this catalogue.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {catalog} from './mistvale-evolution-truce-catalog.mjs'
import {experiment} from './mistvale-evolution-truce-bank.mjs'
import {panel} from './mistvale-evolution-truce-early.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
const revision=version([import.meta.url,...['truce-catalog','truce-bank','truce-survey','truce-early',
  'pivot-elite','crossfire-index','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
export function summarize(verify=false){
  const db=catalog(42,true,verify),attempt=panel(),risk=survey(),pool=experiment(42,verify)
  const plan={revision,previous:db.key,early:attempt.key,hash:attempt.summary.hash,risk:risk.key,optimizer:pool.key}
  const key=digest(plan),dir=join(home,'archive',key)
  write(dir,'plan',plan,verify)
  const {merged:rows,added}=add(get(db.dir,'rows'),attempt.rows)
  const initial=new Map(readFileSync(join(db.dir,'seats.csv'),'utf8').trim().split('\r\n').slice(1)
    .map(s=>[s.split(',').slice(1,3).join('/'),s.split(',').slice(0,-3)]))
  const head=readFileSync(join(db.dir,'seats.csv'),'utf8').split('\r\n')[0].split(',').slice(0,-3)
  const seats=[[...head,'alert_round','early','early_commands','solutions','safest','fastest'].join(',')]
  const wins=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file']
  const positions=['batch,map,seat,players,round,town_limit,base_win,observed_attack,burst,danger,clock_risk,win_estimate,clock_outlook']
  for(const t of risk.rows)positions.push([t.n,t.i,t.seat,t.players,t.round,t.town,+t.win,+t.attack,+t.burst,
    t.danger,t.schedule,t.victory,t.outlook].join(','))
  const lookup=new Map(attempt.rows.map(t=>[id(t),t]))
  const signal=new Map()
  for(const t of risk.rows)if(t.danger>=.25&&!signal.has(id(t)))signal.set(id(t),t)
  const pending=[]
  for(const t of rows){
    const a=lookup.get(id(t)),trial=a?.trials.early,outcome=a?.results.early
    const commands=trial?.log.flatMap(t=>t.sent.map(e=>e.reason)).join('|')
    seats.push([...initial.get(id(t)),trial?.log[0].round,!outcome?'':outcome.win?'win':outcome.timeout?'timeout':'loss',
      commands,t.wins.length,t.safest,t.fastest].join(','))
    if(!t.wins.length){
      const warning=signal.get(id(t))
      pending.push({i:t.i,seat:t.seat,index:t.index,players:t.players,attempts:t.attempts,terrain:t.terrain,
        alarm:warning?{round:warning.round,danger:warning.danger,victory:warning.victory}:null})
    }
    for(const {arm,score:s,witnessed:w} of t.wins){
      // The parent already rechecked every older command archive in catalog().
      if(arm==='early'){
        const {link,game,request}=packed(join(root,w.path))
        assert.equal(link,w.link)
        assert.equal(link,digest([request,game]))
        assert.equal(game.data.terrain,t.terrain)
        assert.deepEqual(terminal(game.data,t.seat),s)
        assert.ok(s.win&&!s.timeout)
      }
      wins.push([t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,+t.front.includes(arm),
        +(t.fastest===arm),+(t.safest===arm),s.hash,w.path].join(','))
    }
  }
  const csv={}
  for(const [name,lines] of Object.entries({seats,wins,positions})){
    const file=join(dir,name+'.csv'),content=lines.join('\r\n')+'\r\n'
    assert.ok(lines.every(s=>s.split(',').length===lines[0].split(',').length))
    if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),content)
    else writeFileSync(file,content,{flag:'wx'})
    csv[name]=digest(content)
  }
  const summary={key,hash:digest(rows),added,csv,pending:digest(pending),all:totals(rows),
    byPlayers:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
  assert.equal(summary.all.n,540)
  assert.equal(summary.all.won+pending.length,540)
  assert.equal(wins.length,summary.all.witnesses+1)
  for(const [k,value] of Object.entries({rows,pending,summary}))write(dir,k,value,verify)
  console.log(JSON.stringify({key,added,all:summary.all}))
}
if(import.meta.main)summarize(process.argv.includes('--verify'))
