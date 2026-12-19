// True response window. Every archived action is executed on the engine.
// Stop at the beginning of the next own turn, or the end of the game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {attack} from './mistvale-evolution-beacon-cover-report.mjs'
import {home} from './mistvale-evolution-crossfire-source.mjs'
import {book as first} from './mistvale-evolution-crossfire-games.mjs'
import {book as later} from './mistvale-evolution-crossfire-late.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['crossfire-games','crossfire-late',
  'crossfire-source','beacon-cover-report','known-forts','runtime'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const economy=['recruit','hireHero','economy']
const hp=(s,id)=>s.units.find(t=>t.id===id)?.hp??0
function follow(M,g,t,trace,arm){
  const {point:{offset,proposal:p},players,seat}=t
  const id=p.unit?.id??p.id,helper=p[arm]?.id,target=p[arm]?.attack?.target
  const top=(p.base?.[0]??p.attack).id
  const life=()=>({hp:hp(g.s,id),helper:hp(g.s,helper),threat:hp(g.s,top),
    losses:g.result().losses[seat],target:hp(g.s,target)})
  const before=life(),orders=[],hits=[]
  let end=null
  for(const [k,r,a] of trace.slice(offset)){
    if(end&&k===seat)break
    assert.equal(g.side,k)
    assert.equal(g.s.round,r)
    let hit
    if(k===seat)orders.push(a)
    else{
      end??=life()
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
        const u=g.s.units.find(t=>t.id===a.target)
        if(u&&(u.side+k)%players===seat){
          hit={...attack(M,g.s,a),seat:k,hp:u.hp}
          hits.push(hit)
        }
      }
    }
    assert.ok(g.act(a))
    if(hit)hit.damage=hit.hp-hp(g.s,a.target)
  }
  end??=life()
  const after=life()
  return {before,end,after,orders,hits,attacked:hits.some(a=>a.target===id),
    predicted:hits.some(a=>a.target===id&&a.actor===top),
    guarded:hits.filter(a=>a.target===id&&a.guards.includes(helper)).length,
    hitHelper:hits.some(a=>a.target===helper),dead:after.hp===0,lost:after.losses-before.losses,
    threatGone:!end.threat,economic:orders.filter(a=>economy.includes(a.kind)).length}
}
function audit(M,fetch,db,t,task){
  const src=fetch(task),old=baseline(task,src).data,cut=t.point.offset
  const prefix=old.trace.slice(0,cut)
  assert.equal(digest(prefix),t.point.hash)
  const g=open(src.proof.row.config)
  try{
    for(const [,,a] of prefix)assert.ok(g.act(a))
    const cp=g.snapshot(),hits={base:follow(M,g,t,old.trace,'base')}
    for(const [arm,trial] of Object.entries(t.trials)){
      const {request,game,link}=packed(join(db.dir,arm,t.i+'-'+t.seat+'.json.gz'))
      assert.equal(link,trial.link)
      assert.equal(link,digest([request,game]))
      assert.deepEqual(game.data.trace.slice(0,cut),prefix)
      g.restore(cp)
      hits[arm]=follow(M,g,t,game.data.trace,arm)
    }
    return {i:t.i,seat:t.seat,players:t.players,point:t.point,hits,results:t.results}
  }finally{g.dispose()}
}
export function stats(rows,arm){
  const active=rows.filter(t=>t.hits[arm])
  const group=k=>active.map(t=>t.hits[k])
  const count=(s,k)=>s.reduce((v,t)=>v+Number(t[k]),0)
  const metrics=s=>Object.fromEntries(['attacked','predicted','guarded','hitHelper','dead','lost','threatGone',
    'economic'].map(k=>[k,count(s,k)]))
  const countWins=k=>active.filter(t=>t.results[k].win).length
  return {n:active.length,wins:[countWins('base'),countWins('pass'),countWins(arm)],
    base:metrics(group('base')),pass:metrics(group('pass')),branch:metrics(group(arm)),
    noSpend:active.filter(t=>t.hits.base.economic&&!t.hits[arm].economic).length,
    gained:active.filter(t=>t.results[arm].win&&!t.results.base.win).map(t=>[t.i,t.seat]),
    lost:active.filter(t=>!t.results[arm].win&&t.results.base.win).map(t=>[t.i,t.seat])}
}
export function run(n,mode,verify=false){
  assert.ok(['first','late'].includes(mode))
  const db=mode==='first'?first(n):later(n),M=runtime(),restore=installKnownForts(M),fetch=input()
  const plan={n,mode,revision,source:db.key,hash:db.summary.hash},key=digest(plan),dir=join(home,'review',key)
  try{
    write(dir,'plan',plan,verify)
    const rows=db.rows.flatMap((t,j)=>t.point?[audit(M,fetch,db,t,(db.db??db.src).rows[j])]:[])
    const summary={key,hash:digest(rows),cover:stats(rows,'cover'),hunt:stats(rows,'hunt')}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({key,mode,n,...summary[mode==='first'?'hunt':'cover']}))
  }finally{restore()}
}
if(import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  run(n,process.argv[3],process.argv.includes('--verify'))
