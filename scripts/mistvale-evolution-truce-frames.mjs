// At the START of every own turn, before any command. The previous frame
// belongs to this observer only. Hidden opponents and future attacks are
// never passed to sense(). The target is read only after reconstruction.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {book as alarms,describe} from './mistvale-evolution-concert-alarm.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {evaluate} from './mistvale-evolution-adapt-situation.mjs'
import {changes} from './mistvale-evolution-adapt-play.mjs'
import {open} from './mistvale-v138-ffa.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['adapt-play','adapt-situation','truce-games','concert-alarm',
  'march-field','duty-roster','detach-lanes','relief-mask','pivot-source','council-games','known-forts']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='truce-frames/'+revision
const id=t=>t.i+'/'+t.seat
export function sense(P,v,last){
  const s=P.v4Visible(v),lord=s.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
  if(!lord)return null
  const state=evaluate(P,v,last),change=changes(last,state)
  const live=s.units.filter(t=>t.hp>0&&!t.z&&!t.transport&&!t.guard&&(!s.fog||P.explored(s,t)))
  const allies=live.filter(t=>!t.side&&t.id!==lord.id),enemy=live.filter(t=>t.side>0)
  const nearby=allies.filter(t=>P.distance(t,lord)<=3)
  const distance=enemy.map(t=>P.distance(t,lord)-P.stats(t).reach)
  const direct=enemy.filter((t,j)=>distance[j]<=P.stats(t).mp)
  const fronts=state.teams.filter(t=>t.seen)
  const z=state.zones[0],team=fronts[0]
  const p={round:s.round,players:s.gold.length,town:P.townLimits(s).actions,fog:!!s.fog,
    hp:lord.hp/P.stats(lord).hp,evade:lord.z?0:P.evasion(s,lord),army:allies.length,near:nearby.length,
    cover:nearby.filter(t=>['line','armor'].includes(P.formation(t))).length,
    heal:nearby.filter(t=>P.stats(t).heal>0).length,
    enemies:enemy.length,fronts:fronts.length,offensive:fronts.filter(t=>t.intent==='lord').length,
    direct:direct.length,min:Math.min(25,...distance),approach:team?.advance??0,
    pressure:team?.press??0,eta:z?.step??10,urgent:!!z?.urgent,firing:!!z?.firing,
    gold:s.gold[0],potion:s.bag.potion??0,stock:(s.bag.tailwind??0)+(s.bag.elixir??0),
    points:s.commands?.[0]?.points??0,defend:state.defending,change}
  return {p,state}
}
function inspect(P,t,src,alarm){
  const old=baseline(t,src).data,game=open(src.proof.row.config)
  try{
    const frames=[]
    let prev,last
    assert.equal(game.s.rng=game.s.rng>>>0,old.combat)
    for(const [offset,[seat,r,a]] of old.trace.entries()){
      assert.deepEqual([game.side,game.s.round],[seat,r])
      if(seat===t.seat&&last!==r){
        last=r
        const v=game.view()
        v.config.seed=0
        const now=sense(P,v,prev)
        if(now){
          prev=now.state
          frames.push({offset,p:now.p,zones:prev.zones,intent:prev.teams.map(t=>[t.side,t.intent]),
            roles:prev.roles.map(u=>[u.id,u.role,u.partner??null])})
        }
      }
      assert.ok(game.act(a))
    }
    assert.deepEqual(game.result(),old.result)
    assert.deepEqual(alarm.baseline,t.source)
    for(const f of frames){
      const window=alarm.windows.find(t=>t.round===f.p.round)
      f.target=window?describe(window):null
    }
    const {i,seat,terrain,index,players}=t
    return {i,seat,terrain,index,players,frames,base:t.source}
  }finally{game.dispose()}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),P=masked(M),fetch=input()
  installKnownForts(M)
  await batch(url,tag,null,({t,alarm})=>inspect(P,t,fetch(t),alarm))
}
function setup(){
  const data=alarms(),plan={revision,source:data.key,hash:digest(data.rows),engine:environment()}
  const key=digest(plan),dir=join(home,'frames',key)
  return {key,dir,data,plan}
}
export function frames(){
  const {dir,key,plan}=setup(),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(plan,get(dir,'plan'))
  return {dir,key,summary,rows}
}
if(isMainThread&&import.meta.main){
  const {dir,key,plan,data}=setup(),verify=process.argv.includes('--verify')
  write(dir,'plan',plan,verify)
  const lookup=new Map(data.rows.map(t=>[id(t),t]))
  const jobs=Array.from({length:10},(_,j)=>design(j+33)).flatMap(g=>g.tasks.map(t=>({t,alarm:lookup.get(id(t))})))
  const rows=await batch(url,tag,jobs,null,Number(process.env.TRUCE_WORKERS||2))
  const all=rows.flatMap(t=>t.frames)
  const summary={key,hash:digest(rows),seats:rows.length,observed:all.length,eligible:all.filter(f=>f.target).length,
    nextAttack:all.filter(f=>f.target?.targeted).length}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
