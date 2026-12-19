// Measure actual enemy commitments after the initial objective choice.
// Isolate target ranking by holding the choice window and eligible set fixed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {existsSync} from 'node:fs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {target} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {within} from './mistvale-evolution-tempo-direction.mjs'
import {budget} from './mistvale-evolution-relief-budget.mjs'
import {setup} from './mistvale-evolution-relief-adjust.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'

const revision=version([import.meta.url,'mistvale-evolution-relief-axis.mjs','mistvale-evolution-tempo-direction.mjs'])
const home=join(root,'training/mistvale/evolution/relief')
const tag='dc6594e199da63abb63930c2e26dbd529ea62e5bcb2325d428a9ae77f0730502'
const arms=['budget','pressure','flank']
function labels(M,proof,data,decision){
  const {config,seat}=proof.row,{round,bids}=decision
  const offset=data.trace.findIndex(([k,r])=>k===seat&&r===round)
  assert.ok(offset>=0)
  const g=open(config),events=[]
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    for(const [j,[actor,r,a]] of data.trace.entries()){
      if(r>round+4||r===round+4&&actor>=seat)break
      assert.equal(g.side,actor)
      assert.equal(g.s.round,r)
      if(j>=offset&&within(seat,actor,r,round)&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const enemy=g.s.units.find(t=>t.id===a.target)
        assert.ok(enemy?.side>0)
        events.push({round:r,offset:j,actor,from:{id:a.id},defender:(actor+enemy.side)%config.sides})
      }
      g.act(a)
    }
  }finally{g.dispose()}
  const observe=b=>target(events,seat,(seat+b.side)%config.sides,offset,round)
  return {pressure:observe(bids[0]),flank:observe(bids.at(-1))}
}
export function farthest(bids){
  return bids.slice().sort((a,b)=>b.eta-a.eta||a.side-b.side)[0]
}
// A matched fork on a public choice already made on the common prefix.
// The command at that decision and every subsequent order are live.
function repeat(M,src,model,round,side){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    let enabled=false
    const team=parent(ctx,src.env.config.policy)
    const api=Object.create(M,{v7Context:{value(s){
      const c=M.v7Context(s)
      if(!enabled)return c
      const ranked=c.ranked.filter(t=>t.goal&&t.side===side)
      return ranked.length?{...c,ranked}:c
    }}})
    const start=budget(api,team,model,{intent:true},log)
    return checked(M,team,v=>{enabled=v.round>=round&&v.round<=10;return start(v)},t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function stats(rows){
  const seen=rows.filter(t=>t.bids),groups={}
  for(const branch of arms){
    const census=k=>Object.fromEntries(['press','elsewhere','probe','quiet'].map(label=>[label,
      seen.filter(t=>t.observed[branch][k]===label).length]))
    groups[branch]={pressure:census('pressure'),flank:census('flank')}
  }
  const wins=xs=>Object.fromEntries([...arms,'far','learned'].map(k=>[k,xs.filter(t=>t[k].win).length]))
  const notNear=seen.filter(t=>t.bids.at(-1).eta>=t.bids[0].eta)
  const outcomes=[...Map.groupBy(rows,t=>t.terrain).values()].map(xs=>wins(xs))
  return {n:rows.length,maps:outcomes.length,wins:wins(rows),assigned:seen.length,observed:groups,
    notNear:{n:notNear.length,wins:wins(notNear)},sameFar:seen.filter(t=>t.far.hash===t.flank.hash).length,
    byPlayers:[3,4].map(n=>({players:n,n:rows.filter(t=>t.players===n).length,wins:wins(rows.filter(t=>t.players===n))})),
    mapsBetter:outcomes.filter(t=>t.flank>t.pressure).length,mapsWorse:outcomes.filter(t=>t.flank<t.pressure).length}
}
export function run(verify=false){
  const db=setup(),src=join(db.dir,'compare',tag)
  const parentPlan=read(join(src,'plan.json')),meta=read(join(src,'24/summary.json')),log=read(join(src,'24/attempts.json'))
  assert.equal(digest(parentPlan),tag)
  assert.equal(meta.key,tag)
  assert.equal(meta.hash,digest(log))
  assert.equal(log.length,51)
  const plan={revision,source:digest(meta),tag,window:'same decision and public candidates. Rank by largest fourth arrival time.'}
  const key=digest(plan),dir=join(home,'audit',key)
  write(dir,'plan',plan,verify)
  const get=input(),M=runtime(),undo=installKnownForts(M),rows=[]
  try{
    for(const t of log){
      const {id,players,terrain}=t,row=db.rows.find(r=>r.i+'/'+r.seat===id)
      const input=get(row),{proof}=input
      const games={}
      for(const k of arms){
        const file=join(k==='budget'?db.dir:src,k,id.replace('/','-')+'.json.gz')
        const {request,game,link}=packed(file)
        assert.equal(t[k].link,link)
        assert.equal(digest([request,game]),link)
        assert.deepEqual(terminal(game.data,row.seat),t[k].score)
        games[k]=game
      }
      const item={id,players,terrain,pressure:t.pressure.score,flank:t.flank.score,budget:t.budget.score,learned:t[t.live].score}
      const pick=games.pressure.log.find(t=>t.assignment)
      if(!pick){assert.deepEqual(item.pressure,item.budget);rows.push({...item,far:item.budget});continue}
      const {round,bids}=pick
      assert.deepEqual(games.flank.log.find(t=>t.assignment).bids,bids)
      const prefix=game=>game.data.trace.slice(0,game.data.trace.findIndex(([k,r])=>k===row.seat&&r===round))
      const start=prefix(games.budget)
      const observed={}
      for(const k of arms){
        assert.deepEqual(prefix(games[k]),start)
        observed[k]=labels(M,proof,games[k].data,pick)
      }
      const distant=farthest(bids),same=arms.slice(1).find(k=>t[k].assignment===distant.side)
      let far=same?item[same]:null,witnessed=null
      if(!same){
        const name=id.replace('/','-'),file=join(dir,name+'.json.gz')
        const request=digest([key,proof,round,distant.side])
        if(!existsSync(file)){
          assert.ok(!verify)
          const game=repeat(M,input,db.model,round,distant.side)
          compress(file,{request,game,link:digest([request,game])})
        }
        const {game,link,request:stored}=packed(file)
        assert.equal(stored,request)
        assert.equal(link,digest([request,game]))
        assert.deepEqual(prefix(game),start)
        far=terminal(game.data,row.seat)
        if(far.win){
          assert.deepEqual(repeat(M,input,db.model,round,distant.side),game)
          witnessed=evidence(row,proof,'far',file,link,game.data,far)
        }
      }
      rows.push({...item,round,bids,observed,far,same:same??null,witnessed})
    }
    const summary={key,hash:digest(rows),...stats(rows)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
