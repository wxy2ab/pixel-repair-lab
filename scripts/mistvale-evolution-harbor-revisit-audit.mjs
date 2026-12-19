// Reconstruct the 27-seat panel. A line is a full command trace, not a policy name.
// Audit replays every native trace and checks the exact map, deployment, RNG and rival.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {card,diff} from './mistvale-evolution-toll-compare.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {book as previous,inspect} from './mistvale-evolution-harbor-hard-games.mjs'
import {names,layout} from './mistvale-evolution-harbor-revisit-policy.mjs'
import {home,id,prior,book,run as replay} from './mistvale-evolution-harbor-revisit-games.mjs'
const arms=names.map(k=>'revisit-'+k)
const revision=version([import.meta.url,...['harbor-revisit-games','harbor-revisit-policy','toll-compare',
  'toll-archive','crossfire-index','fork-source','sentry-atlas','harbor-hard-games','toll-position'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const stat=(rows,fn)=>rows.reduce((s,t)=>s+Number(fn(t)),0)
const count=(rows,fn)=>rows.filter(fn).length
const roles=['home','escort','screen','picket','intercept']
// Only compare the very same chief at two completed own turns. Omit
// observations after elimination or when the game ends during that turn.
function formation(proof,data,launch){
  const frames={before:null,after:null}
  scan({proof,base:{...data,win:data.result.winner===proof.row.seat}},({round,view})=>{
    if(round!==launch-1&&round!==launch)return
    const b=situation(M,view)
    if(!b)return
    const {lord,friends,direct}=b,adj=friends.filter(u=>M.distance(u,lord)===1)
    frames[round===launch?'after':'before']={round,id:lord.id,hp:lord.hp,direct,
      guard:count(adj,u=>['armor','line'].includes(M.formation(u))),
      medic:count(adj,u=>M.stats(u).heal>0)}
  },['end'])
  const {before,after}=frames
  if(before&&after)assert.equal(before.id,after.id)
  return frames
}
function report(rows){
  const result={}
  for(const name of ['base',...arms]){
    const group=rows.map(t=>t.cards.find(c=>c.name===name))
    const delta=group.map(c=>c.aliveChange),hard=group.map(c=>c.vsSecond)
    const paired=group.map(t=>t.frames).filter(q=>q.before&&q.after)
    result[name]={won:count(group,c=>c.win),timeout:count(group,c=>c.timeout),
      changed:count(group,c=>c.first),repairs:stat(group,c=>c.repairs),replicated:count(group,c=>c.repeated.length),
      historical:count(group,c=>c.historical.length),newTraces:count(group,c=>name!=='base'&&!c.repeated.length&&!c.historical.length),
      livedLonger:count(delta,v=>v>0),same:count(delta,v=>v===0),shorter:count(delta,v=>v<0),
      medianAliveChange:delta.toSorted((a,b)=>a-b)[Math.floor(delta.length/2)],
      vsSecond:{longer:count(hard,v=>v>0),same:count(hard,v=>v===0),shorter:count(hard,v=>v<0)},
      formation:{paired:paired.length,guardedBefore:count(paired,q=>q.before.guard),guardedAfter:count(paired,q=>q.after.guard),
        lostGuard:count(paired,q=>q.before.guard&&!q.after.guard),gainedGuard:count(paired,q=>!q.before.guard&&q.after.guard),
        healerBefore:count(paired,q=>q.before.medic),healerAfter:count(paired,q=>q.after.medic),
        dangerBefore:count(paired,q=>q.before.direct),dangerAfter:count(paired,q=>q.after.direct)},
      reachedLaunch:count(group,c=>c.launched),usedWind:count(group,c=>c.wind>0),
      scriptedAssaultOrders:count(group,c=>c.attacks>0),
      roles:Object.fromEntries(roles.map(k=>[k,{seats:count(group,c=>c.roles[k]),commands:stat(group,c=>c.roles[k])}]))}
  }
  return {maps:new Set(rows.map(t=>t.terrain)).size,seats:rows.length,solved:rows.filter(t=>t.solutions.length).map(id),
    traces:stat(rows,t=>t.traces),novel:stat(rows,t=>t.novel),result}
}
export function check(g,t,src,played,old,town,hard){
  const {i,index,seat,players,terrain}=t
  const {proof,env}=src
  const {row}=proof
  const original=baseline(t,src).data
  assert.deepEqual([old.town,old.original.hash,old.solutions],[town,original.hash,0])
  assert.deepEqual([row.i,row.seat,row.config.races.length,row.rival,row.split,row.terrain],
    [i,seat,players,'v1312','search',terrain])
  assert.deepEqual([played.i,played.index,played.players,played.terrain,played.seat,played.results.base],
    [i,index,players,terrain,seat,t.source])
  const launch=layout(town,players,names[0]).launch
  const alive=data=>data.result.outAt[seat]??data.result.rounds
  const arm='harbor-hard-2',saved=hard.rows.find(r=>id(t)===id(r)),priorTrial=saved.trials[arm]
  const prev=packed(join(hard.dir,arm,i+'-'+seat+'.json.gz'))
  assert.equal(prev.link,digest([prev.request,prev.game]))
  assert.equal(prev.link,priorTrial.link)
  const earlier=prev.game.data
  assert.equal(priorTrial.choice.q.launch,launch)
  const oldCard=card(original,earlier,seat,saved.results[arm],arm,priorTrial.choice.q.start)
  assert.equal(oldCard.hash,old.cards.find(c=>c.name===arm).hash)
  const controls=[old.original,...old.cards]
  const traces=new Map(),details=[],cards=[]
  for(const name of ['base',...arms]){
    let data=original,planned=null,log=[],repairs=0,link=t.link,file=null
    if(name!=='base'){
      const trial=played.trials[name],choice=trial.choice
      assert.deepEqual(choice.q,layout(town,players,name.slice('revisit-'.length)))
      assert.equal(choice.q.launch,launch)
      planned=choice.q.start
      const path=join(g.dir,name,i+'-'+seat+'.json.gz')
      const packedGame=packed(path),{game,request}=packedGame
      file=relative(root,path).replaceAll('\\','/')
      assert.equal(request,digest([g.key,t,proof,env.config.policy,choice,name]))
      assert.equal(digest([request,game]),trial.link)
      assert.equal(packedGame.link,trial.link)
      link=trial.link
      data=game.data
      const inspected=inspect(t,original,game,choice.q)
      assert.deepEqual(inspected,{result:played.results[name],edits:trial.edits,first:trial.first})
      log=game.log
      repairs=game.repairs.length
      assert.equal(repairs,trial.repairs)
      assert.equal(log.length,trial.edits)
      for(const e of log.filter(e=>e.post)){
        assert.equal(name,'revisit-'+e.post)
        assert.ok(e.round>=planned&&e.round<launch&&roles.includes(e.reason))
      }
      if(played.results[name].win||repairs){
        assert.deepEqual(get(join(g.dir,name),'proof-'+i+'-'+seat),{arm:name,link,request,hash:data.hash})
      }
    }
    const result=card(original,data,seat,played.results[name],name,planned)
    if(name!=='base')assert.deepEqual(result.first,played.trials[name].first)
    const witness=played.wins.filter(w=>w.arm===name)
    assert.equal(witness.length,Number(result.win))
    if(result.win){
      assert.deepEqual(witness[0].witnessed,{path:file,proof:digest(proof),link})
      assert.deepEqual(witness[0].score,played.results[name])
    }
    const repeated=[]
    for(const [other,previous] of traces){
      const first=diff(previous.trace,data.trace,seat)
      assert.equal(first===null,previous.hash===data.hash)
      details.push({from:other,to:name,first})
      if(!first)repeated.push(other)
    }
    traces.set(name,data)
    const historical=name==='base'?[]:controls.filter(c=>c.hash===data.hash).map(c=>c.name)
    const post=log.filter(e=>e.post)
    cards.push({...result,link,file,repairs,repeated,historical,frames:formation(proof,data,launch),vsSecond:alive(data)-alive(earlier),
      attacks:count(log,e=>['opening','confirm','second'].includes(e.reason)&&e.action.kind==='attack'),
      alive:alive(data),aliveChange:alive(data)-alive(original),out:data.result.outAt[seat],
      launched:data.trace.some(([actor,r])=>seat===actor&&r===launch),wind:count(log,e=>e.reason==='wind'),
      roles:Object.fromEntries(roles.map(k=>[k,count(post,e=>e.reason===k)]))})
  }
  return {index,i,seat,players,terrain,town,fog:old.fog,rival:row.rival,seed:row.config.seed,combat:original.combat,
    proof:digest(proof),launch,previous:{...oldCard,alive:alive(earlier),link:prev.link},cards,details,
    traces:new Set(cards.slice(1).map(c=>c.hash)).size,
    novel:count(cards.slice(1),c=>!c.repeated.length&&!c.historical.length),solutions:cards.filter(c=>c.win).map(c=>c.name)}
}
export async function run(verify=false,repeat=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  if(repeat)await replay(true,true)
  const g=book(),base=join(home,'../harbor/archive',prior)
  const games=get(base,'games'),receipt=get(base,'summary'),priorRows=get(base,'rows')
  assert.equal(receipt.games,digest(games))
  assert.equal(receipt.hash,digest(priorRows))
  const fetch=input(),sources=new Map(games.map(t=>[id(t),t]))
  const hard=previous()
  assert.ok(get(base,'plan').inputs.some(([key,hash])=>key===hard.key&&hash===digest(hard.summary)))
  const rows=g.selected.map(({t,town},k)=>{
    const row=check(g,t,fetch(t),g.rows[k],sources.get(id(t)),town,hard)
    console.log((k+1)+'/'+g.selected.length)
    return row
  })
  const {merged,added}=add(priorRows,g.rows)
  assert.deepEqual(added.map(t=>t[0]),g.summary.solved)
  assert.deepEqual(merged.filter(t=>!t.wins.length).map(id),get(base,'pending').filter(k=>!g.summary.solved.includes(k)))
  const plan={prior,revision,games:receipt.games,experiment:g.key,summary:digest(g.summary)}
  const key=digest(plan),dir=join(home,'audit',key)
  const closed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,closed)
  const lines=[['batch','map','seat','players','town','fog','seed','combat','rival','posture','first_round','first_command',
    'win','winner','timeout','end_round','out_at','survival_change','vs_hard_2','losses','launch','reached_launch','wind_orders','assault_attacks',
    ...roles,'guard_before','guard_after','medic_before','medic_after','repairs','same_as','same_as_archive','trace','file']]
  for(const t of rows)for(const c of t.cards){
    lines.push([t.index,t.i,t.seat,t.players,t.town,+t.fog,t.seed,t.combat,t.rival,c.name,c.first?.round,c.first?.offset+1||'',
      +c.win,c.winner,+c.timeout,c.rounds,c.out,c.aliveChange,c.vsSecond,c.losses,t.launch,+c.launched,c.wind,c.attacks,
      ...roles.map(k=>c.roles[k]),c.frames.before?.guard,c.frames.after?.guard,c.frames.before?.medic,c.frames.after?.medic,
      c.repairs,c.repeated.join('|'),c.historical.join('|'),c.hash,c.file])
  }
  const duplicate=rows.flatMap(t=>t.cards.slice(1).filter(c=>c.repeated.length||c.historical.length)
    .map(c=>({seat:id(t),arm:c.name,also:c.repeated,historical:c.historical})))
  const all=report(rows)
  assert.equal(all.traces,g.summary.unique)
  assert.deepEqual(all.solved,g.summary.solved)
  const summary={key,hash:digest(rows),csv:table(dir,'orders',lines,closed),nativeReplays:rows.length*arms.length,controlReplays:rows.length,
    all,added,duplicate,players:Object.fromEntries([2,3,4].map(p=>[p,report(rows.filter(t=>t.players===p))]))}
  write(dir,'rows',rows,closed)
  write(dir,'summary',summary,closed)
  console.log(JSON.stringify({key,all,duplicate}))
  return {dir,key,summary,rows}
}
if(import.meta.main)await run(process.argv.includes('--verify'),process.argv.includes('--repeat'))
