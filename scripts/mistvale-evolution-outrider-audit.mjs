// Retrospective only. No AI invocation, full board on the verifier side.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,summarize} from './mistvale-evolution-outrider-arena.mjs'
const source=version([import.meta.url,'mistvale-evolution-outrider-arena.mjs','mistvale-free-for-all.mjs',
  'mistvale-v138-ffa.mjs','mistvale-evolution-known-forts.mjs'])
const sum=(rows,f)=>rows.reduce((a,t)=>a+f(t),0)
const count=(rows,f)=>rows.filter(f).length
const dist=(rows,f)=>Object.fromEntries(Object.entries(Object.groupBy(rows,f)).map(([k,a])=>[k,a.length]))
function first(t){return t?.round??null}
function replay(M,{request,row}){
  const {proof:{row:{seat,config}},file}=request
  const {data,link}=packed(file),g=open(config),{s}=g,players=config.races.length
  const events=new Map(data.events.map(t=>[t.offset,t]))
  const seen=new Set(),orders=[],switches=[],attack=[],boost=[],training=[],reversals=[]
  let prior=null,previousTrade=null
  try{
    assert.equal(s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
    for(const [offset,[k,round,a]] of data.trace.entries()){
      assert.deepEqual([s.phase,g.side,s.round],['playing',k,round])
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      const e=events.get(offset)
      const physical=u=>u&&u.side>=0&&!u.guard?(u.side+k)%players:null
      if(e){
        assert.equal(k,seat)
        const side=(e.focus+seat)%players
        if(prior&&prior.side!==side){
          const alive=s.units.some(t=>physical(t)===prior.side&&t.type==='leader'&&t.hp>0)
          switches.push({offset,round,from:prior.side,to:side,alive,sameRound:prior.round===round})
        }
        prior={round,side}
        if(e.stage==='chief'){
          const target=s.units.find(t=>t.id===e.target)
          assert.ok(e.visible&&target?.type==='leader'&&physical(target)===side)
          assert.equal(target.hp,e.health)
        }
        orders.push({offset,round,side,stage:e.stage})
      }
      const attackOrder=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
      const target=attackOrder?s.units.find(t=>t.id===a.target):null
      const side=physical(target),hp=target?.hp,lord=target?.type==='leader'
      const contact=side!==null&&k!==side&&(k===seat||side===seat)
      const refill=k===seat&&a.kind==='use'&&['tailwind','elixir'].includes(a.item)
      const before=refill?s.units.filter(t=>!t.side).map(t=>[t,t.mp]):[]
      if(k===seat&&e&&a.kind==='economy'&&['sell','buy'].includes(a.op)){
        if(previousTrade&&previousTrade.op!==a.op&&previousTrade.type===a.type)
          reversals.push({offset,round,type:a.type,op:a.op})
        previousTrade=a
      }else previousTrade=null
      if(k===seat&&a.kind==='economy'&&a.op==='train'&&a.type==='flurry')
        training.push({offset,round,id:a.id,stage:e?.stage??null})
      g.act(a)
      if(contact){
        const left=Math.max(0,target.hp)
        attack.push({offset,round,own:k===seat,other:k===seat?side:k,id:a.id,target:a.target,lord,
          stage:e?.stage??null,damage:Math.max(0,hp-left),killed:left===0})
      }
      if(k===seat&&(a.kind==='use'||a.kind==='skill'&&M.skills[a.skill]?.kind==='buff')){
        const restored=before.filter(([u,mp])=>u.mp>mp)
        boost.push({offset,round,item:a.item??a.skill,stage:e?.stage??null,
          units:restored.length,mp:sum(restored,([u,mp])=>u.mp-mp)})
      }
    }
    assert.deepEqual(g.result(),data.result)
    const outgoing=attack.filter(t=>t.own),incoming=attack.filter(t=>!t.own)
    const shots=outgoing.filter(t=>t.lord),column=shots.filter(t=>t.stage==='chief')
    assert.equal(column.length,count(data.events,t=>t.stage==='chief'&&t.action.kind==='attack'))
    const hit=t=>t.damage>0,killed=t=>t.killed
    const pace=boost.filter(t=>t.stage==='pace')
    const p=training.filter(t=>t.stage==='power')
    const advanced=orders.find(t=>t.stage==='advance')
    return {i:row.i,seat,players,fog:config.fog,link,baseline:row.shared.win,win:data.result.winner===seat,
      out:data.result.outAt[seat],first:attack[0]??null,own:first(outgoing[0]),incoming:first(incoming[0]),
      advance:first(advanced),pace:first(pace[0]),lord:first(shots[0]),hit:first(shots.find(hit)),
      strike:shots.length,hurt:count(shots,hit),kills:count(shots,killed),
      column:column.length,columnHurt:count(column,hit),columnKills:count(column,killed),
      focus:orders[0]?.side??null,changes:switches.length,switches,shots,boost,training:p,reversals,
      targets:[...new Set(column.map(t=>t.other))],
      paceUses:pace.length,filled:sum(pace,t=>t.units),mp:sum(pace,t=>t.mp),
      commanderOrders:count(data.events,t=>t.stage==='chief'),buffOrders:count(data.events,t=>t.stage==='power'),
      leadMoves:count(data.events,t=>t.stage==='chief'&&t.action.kind==='move'),
      leadOrders:count(data.events,t=>t.stage==='chief'&&t.action.kind==='order')}
  }finally{g.dispose()}
}
export function totals(rows){
  const n=f=>count(rows,f)
  const stats=Object.fromEntries(['strike','hurt','kills','column','columnHurt','columnKills','paceUses','filled','mp',
    'commanderOrders','leadMoves','leadOrders','buffOrders','changes'].map(k=>[k,{n:n(t=>t[k]>0),sum:sum(rows,t=>t[k])}]))
  const changes=rows.flatMap(t=>t.switches),train=rows.flatMap(t=>t.training)
  return {n:rows.length,wins:n(t=>t.win),firstOwn:n(t=>t.first?.own),noContact:n(t=>!t.first),first:dist(rows,t=>first(t.first)),
    own:dist(rows,t=>t.own),lord:dist(rows,t=>t.lord),firstHurt:dist(rows,t=>t.hit),advance:dist(rows,t=>t.advance),
    firstPace:dist(rows,t=>t.pace),changes:dist(rows,t=>t.changes),items:dist(rows.flatMap(t=>t.boost),t=>t.item),
    paceItems:dist(rows.flatMap(t=>t.boost.filter(b=>b.stage==='pace')),t=>t.item),
    launchedByFirstStrike:n(t=>t.advance!==null&&t.first&&t.advance<t.first.round),
    multiLord:n(t=>t.targets.length>1),activeChange:n(t=>t.switches.some(u=>u.alive)),
    sameRound:n(t=>t.switches.some(u=>u.sameRound)),activeSwitches:count(changes,t=>t.alive),
    sameRoundSwitches:count(changes,t=>t.sameRound),flurry:train.length,
    flurryGames:n(t=>t.training.length>0),tradeReversal:n(t=>t.reversals.length>0),
    earlyExit:n(t=>t.out!==null&&t.out<=13),stats}
}
export function audit(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),{key,dir}=db
  const official=summarize(db,true),receipt=read(join(dir,'verified.json'))
  assert.equal(receipt.parent,digest(official))
  assert.equal(receipt.checks.filter(t=>t.arm==='storm').length,official.flips.length)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const rows=db.jobs.map(t=>replay(M,t))
    const summary={source,key,parent:digest(official),proof:digest(receipt),hash:digest(rows),
      all:totals(rows),lost:totals(rows.filter(t=>t.baseline&&!t.win)),won:totals(rows.filter(t=>t.win))}
    for(const k of ['players','fog']){
      summary[k]=Object.fromEntries(Object.entries(Object.groupBy(rows,r=>r[k])).map(([key,a])=>[key,totals(a)]))
    }
    const out=join(dir,'audit',source)
    write(out,'rows',rows,verify)
    write(out,'summary',summary,verify)
    console.log(JSON.stringify({out,all:summary.all}))
  }finally{undo()}
}
if(import.meta.main)audit(process.argv.includes('--verify'))
