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
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {home} from './mistvale-evolution-ledger-games.mjs'
import {rosterBook} from './mistvale-evolution-ledger-roster.mjs'
import {fieldBook} from './mistvale-evolution-ledger-field.mjs'
import {union,index,id} from './mistvale-evolution-ledger-union.mjs'
import {tempo} from './mistvale-evolution-ledger-tempo.mjs'
import {guard} from './mistvale-evolution-ledger-guard.mjs'
import {summarize} from './mistvale-evolution-ledger-loop.mjs'
const revision=version([import.meta.url,...['ledger-union','ledger-games','ledger-roster','ledger-field','ledger-loop',
  'ledger-tempo','ledger-guard','pivot-elite','crossfire-index','fork-play','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const result=r=>!r?'':r.win?'win':r.timeout?'timeout':'loss'
const label=a=>a?[a.kind,a.hero??a.type??a.op].filter(Boolean).join('-'):''
function table(dir,name,lines,verify){
  assert.ok(lines.every(r=>r.length===lines[0].length))
  const text=lines.map(r=>r.map(v=>{
    const x=String(v??'')
    return /[",\r\n]/.test(x)?'"'+x.replaceAll('"','""')+'"':x
  }).join(',')).join('\r\n')+'\r\n'
  const file=join(dir,name+'.csv')
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),text)
  else writeFileSync(file,text,{flag:'wx'})
  return digest(text)
}
export function archive(verify=false){
  const db=union(),first=rosterBook(33,40),last=rosterBook(41,42)
  const extra=[...first.rows,...last.rows],roles=index(extra)
  assert.deepEqual([...roles.keys()].sort(),db.rows.filter(t=>!t.wins.length).map(id).sort())
  const {merged:revised,added}=add(db.rows,extra),before=index(db.before)
  const field=fieldBook(),observed=index(field.rows)
  const {merged:rows,added:defended}=add(revised,field.rows)
  const turn=tempo(true),loop=summarize(42,true),optimizer=guard(42,true)
  const orders=index(get(loop.dir,'rows')),pulses=index(turn.rows),retries=index(get(optimizer.dir,'rows'))
  const plan={revision,source:db.source,roles:[first,last].map(x=>[x.key,digest(x.summary)]),
    tempo:turn.key,loop:loop.key,optimizer:optimizer.key,field:[field.key,digest(field.summary)]}
  const key=digest(plan),dir=join(home,'archive',key)
  write(dir,'plan',plan,verify)
  const seats=[['batch','map','seat','players','base','prior_wins','decision_round','town_limit','gold',
    'original','cost','substitute','substitute_cost','draft','save','save_first','save_rebought','supply',
    'economic_choice','economic_result','focus6','split6','focus7','split7','timing_choice','timing_result',
    'second_search_round','bank','roster_order','gap','retry1','retry2','retry_winner',
    'watch','modes_by_round','solutions','safest','fastest']]
  const wins=[['batch','map','seat','players','route','rounds','losses','pareto','fastest','safest','trace_hash','file']]
  const pending=[],changes=[]
  for(const t of rows){
    const k=id(t),o=before.get(k),e=db.economic.get(k),p=e.point?.proposal,g=roles.get(k)
    const turn=orders.get(k),a=pulses.get(k),r=retries.get(k).attempts[1]
    const q=g?.trials.gap?.menu.options[0],f=observed.get(k)
    seats.push([t.index,t.i,t.seat,t.players,result(t.baseline),o.wins.length,e.point?.round,p?.board.cap,
      p?.board.gold,label(p?.original.action),p?.original.cost.gold,label(p?.choices.draft?.action),p?.choices.draft?.cost.gold,
      result(e.trials.draft&&e.results.draft),result(e.trials.save&&e.results.save),label(e.turn.save?.first),
      e.turn.save?.repeated,result(e.trials.supply&&e.results.supply),turn?.choice,result(turn?.results.learned),
      result(a?.results.focus6),result(t.players>2&&a?.results.split6),result(a?.results.focus7),
      result(t.players>2&&a?.results.split7),a?.choice,result(a?.results.learned),g?.point?.round,
      result(g?.results.bank),label(q?.action),result(q&&g?.results.gap),r.used[0]?.name,r.used[1]?.name,
      r.winner,result(f?.results.watch),f?.trials.watch.log.map(a=>a.round+'-'+a.mode).join('|'),
      t.wins.length,t.safest,t.fastest])
    if(!t.wins.length)pending.push({i:t.i,index:t.index,seat:t.seat,players:t.players,terrain:t.terrain,
      attempts:t.attempts,round:g?.point?.round??null,alternatives:g?.trials.gap?.menu.options.slice(1).map(u=>u.action)??[]})
    const fresh=t.wins.slice(o.wins.length)
    assert.deepEqual(t.wins.slice(0,o.wins.length),o.wins)
    if(fresh.length)changes.push({id:k,original:o.wins.length,added:fresh.map(w=>w.arm),
      faster:o.wins.length>0&&Math.min(...fresh.map(w=>w.score.rounds))<Math.min(...o.wins.map(w=>w.score.rounds)),
      safer:o.wins.length>0&&Math.min(...fresh.map(w=>w.score.losses))<Math.min(...o.wins.map(w=>w.score.losses))})
    for(const {arm,score:s,witnessed:w} of t.wins){
      const {link,game,request}=packed(join(root,w.path))
      assert.equal(link,w.link)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.terrain,t.terrain)
      assert.equal(traceHash(game.data.trace),s.hash)
      assert.deepEqual(terminal(game.data,t.seat),s)
      assert.ok(s.win&&!s.timeout)
      wins.push([t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,+t.front.includes(arm),
        +(t.fastest===arm),+(t.safest===arm),s.hash,w.path])
    }
  }
  const csv={seats:table(dir,'seats',seats,verify),wins:table(dir,'wins',wins,verify)}
  const summary={key,hash:digest(rows),csv,pending:digest(pending),changes:digest(changes),
    history:[...db.history,{stage:'roster',added},{stage:'watch',added:defended}],
    before:totals(db.before),all:totals(rows),
    players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))})),
    fresh:changes.filter(t=>!t.original).length,faster:changes.filter(t=>t.faster).length,
    safer:changes.filter(t=>t.safer).length}
  for(const [k,v] of Object.entries({rows,pending,changes,summary}))write(dir,k,v,verify)
  return {dir,summary,key}
}
if(import.meta.main){
  const {summary:s}=archive(process.argv.includes('--verify'))
  console.log(JSON.stringify({key:s.key,all:s.all,fresh:s.fresh,faster:s.faster,safer:s.safer}))
}
