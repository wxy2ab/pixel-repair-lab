// Multiple successful routes for the same map and seat may trade tempo
// for survival. Retain every distinct winner and mark the Pareto frontier.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {home,get} from './mistvale-evolution-pivot-source.mjs'
import {book} from './mistvale-evolution-pivot-games.mjs'
const revision=version([import.meta.url,...['pivot-source','pivot-games','fork-play','fork-source',
  'sentry-atlas'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function dominates(a,b){
  return a.rounds<=b.rounds&&a.losses<=b.losses&&(a.rounds<b.rounds||a.losses<b.losses)
}
export function elite(records){
  const wins=[],seen=new Set()
  for(const t of records){
    if(!t.score.win||seen.has(t.score.hash))continue
    assert.equal(t.score.timeout,false)
    seen.add(t.score.hash)
    wins.push(t)
  }
  const front=wins.filter(t=>!wins.some(u=>dominates(u.score,t.score)))
  const fastest=front.toSorted((a,b)=>a.score.rounds-b.score.rounds||a.score.losses-b.score.losses)[0]
  const safest=front.toSorted((a,b)=>a.score.losses-b.score.losses||a.score.rounds-b.score.rounds)[0]
  return {wins,front:front.map(t=>t.arm),fastest:fastest?.arm??null,safest:safest?.arm??null}
}
export function totals(all){
  const count=f=>all.filter(f).length
  const starts=t=>t.baseline.win
  const reworked=t=>starts(t)&&t.wins.some(u=>dominates(u.score,t.baseline))
  const covered=t=>!!t.wins.length
  const sum=f=>all.reduce((n,t)=>n+f(t),0)
  const maps=[...Map.groupBy(all,t=>t.terrain).values()]
  const old=t=>t.wins.filter(w=>w.arm.startsWith('cycle-'))
  const improved=t=>old(t).length>0&&t.wins.some(w=>!w.arm.startsWith('cycle-')&&
    old(t).every(other=>dominates(w.score,other.score)))
  return {n:all.length,maps:maps.length,first:count(starts),old:count(t=>old(t).length),won:count(covered),
    postOnly:count(t=>covered(t)&&!old(t).length),overAllEarlier:count(improved),
    witnesses:sum(t=>t.wins.length),reworked:count(reworked),several:count(t=>t.wins.length>1),
    tradeoffs:count(t=>t.fastest!==t.safest),allSeats:maps.filter(g=>g.every(covered)).length,
    noSeat:maps.filter(g=>!g.some(covered)).length,attempts:sum(t=>t.attempts)}
}
export function run(through,verify=false){
  assert.ok(Number.isInteger(through)&&through>=33&&through<16384)
  const fetch=input(),all=[],links=[],seen=new Set()
  for(let index=33;index<=through;index++){
    const a=book(index,'staged','reinforce'),b=book(index,'staged','drive')
    assert.equal(a.db.key,b.db.key)
    const original=join(home,'../detach/cycle',a.db.plan.cycle)
    const rows=get(original,'rows'),summary=get(original,'summary')
    assert.equal(summary.hash,digest(rows))
    links.push([digest(summary),digest(a.summary),digest(b.summary)])
    let k=0
    for(const group of Map.groupBy(rows,t=>t.terrain).values()){
      const {terrain,players}=group[0]
      assert.equal(group.length,players)
      assert.equal(new Set(group.map(t=>t.seat)).size,players)
      assert.ok(!seen.has(terrain))
      seen.add(terrain)
    }
    for(const [j,t] of rows.entries()){
      const {i,seat,players,terrain}=t,u=a.db.rows[j]
      assert.deepEqual([u.i,u.seat,u.terrain],[i,seat,terrain])
      const records=['staged','pressure','flank'].flatMap(arm=>t.wins[arm]?[t.wins[arm]]:[])
      assert.equal(records.length,Object.values(t.results).filter(o=>o.win).length)
      if(u.point){
        for(const f of [a,b]){
          const r=f.rows[k]
          assert.equal(!!r.win,r.score.win)
          if(r.win)records.push(r.win)
        }
        k++
      }
      const {proof,env}=fetch(t)
      assert.equal(proof.row.terrain,terrain)
      const result=elite(records)
      for(const w of result.wins){
        const {link,request,game}=packed(join(root,w.witnessed.path))
        assert.equal(digest(proof),w.witnessed.proof)
        assert.equal(link,w.witnessed.link)
        assert.equal(link,digest([request,game]))
        const arm=w.arm.split('-').at(-1)
        const id=arm==='drive'?b.key:arm==='reinforce'?a.key:null
        const query=id?[id,arm,proof,env.config.policy,u.link]:[u.cycle,proof,env.config.policy,arm]
        assert.equal(digest(query),request)
        assert.deepEqual(terminal(game.data,seat),w.score)
        if(verify)scan({proof,base:{...game.data,win:true}},undefined,[])
      }
      all.push({i,seat,index,players,terrain,baseline:t.results.staged,attempts:t.order.length+(u.point?2:0),...result})
    }
    assert.equal(k,a.rows.length)
  }
  const plan={through,revision,links}
  const key=digest(plan),dir=join(home,'elite',key),report={key,hash:digest(all),...totals(all),
    players:[2,3,4].map(p=>({players:p,...totals(all.filter(t=>t.players===p))}))}
  write(dir,'plan',plan,verify)
  write(dir,'rows',all,verify)
  write(dir,'summary',report,verify)
  const file=join(dir,'wins.csv')
  const csv=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file',
    ...all.flatMap(t=>t.wins.map(({arm,score:s,witnessed:w})=>[t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,
      +t.front.includes(arm),+(t.fastest===arm),+(t.safest===arm),s.hash,w.path].join(',')))].join('\r\n')+'\r\n'
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  console.log(JSON.stringify(report))
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'))
