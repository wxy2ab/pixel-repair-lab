// Training diagnostics only. Never consume the post-action columns for
// live decisions. No empirical cut point is fitted from outcomes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {book} from './mistvale-evolution-truce-audit-replay.mjs'
const revision=version([import.meta.url,'mistvale-evolution-truce-audit-replay.mjs'])
const sum=(ts,fn)=>ts.reduce((n,t)=>n+Number(fn(t)),0)
const count=(ts,fn)=>ts.filter(fn).length
const group=(ts,key,f)=>Object.fromEntries([...Map.groupBy(ts,key)].map(([k,rows])=>[k,f(rows)]))
const fraction=(a,b)=>b?a/b:null
function results(rows){
  const n=rows.length,wins=count(rows,t=>t.win)
  return {maps:new Set(rows.map(t=>t.terrain)).size,n,wins,rate:fraction(wins,n),timeouts:count(rows,t=>t.timeout)}
}
function describe(rows){
  const turn=rows.map(t=>t.point.outcome)
  const metrics={...results(rows),immediate:0,sameTurn:0,killed:0,stolen:0,thirdKilled:0,thirdEarlyKill:0,targeted:0,hit:0}
  for(const k of ['immediate','sameTurn','killed','stolen','thirdKilled','thirdEarlyKill','targeted','hit'])
    metrics[k]=count(turn,t=>t[k])
  for(const k of ['nextHP','nextLord','earlyHP','earlyLord','thirdHP','thirdLord','counters','enemyHP']){
    metrics[k+'N']=count(turn,t=>t[k]>0)
    metrics[k+'Sum']=sum(turn,t=>t[k])
  }
  return {...metrics,missed:count(turn,t=>!t.firstDamage),firstVsOther:count(rows,t=>t.firstOther),
    lostToThird:count(rows,t=>!t.win&&t.point.outcome.thirdKilled),meanRound:fraction(sum(rows,t=>t.point.round),rows.length)}
}
function conditions({point:{public:x,priorOthers}}){
  return {
    playersFacing:x.facing,visible:x.visible,thirdVisible:x.visibleThird>0,otherBefore:priorOthers>0,
    thirdNearShooter:x.thirdNearShooter>0,thirdReach:x.thirdReach>0,thirdStationary:x.thirdStationary>0,
    nearest:x.nearestThird===null?'unknown':x.nearestThird<=6?'1-6':x.nearestThird<=12?'7-12':'>12',
    screen:x.screen>0,support:Math.min(2,x.nearby),exposed:x.thirdReach>0&&x.screen===0,
    lordMobile:x.lordMove>0,ward:x.ward,potion:x.potion>0||x.potionCraft,recruit:x.recruitReserve,
    canSpend:x.left===-1?'unlimited':x.left>0?'left':'spent',gold:x.gold<10?'<10':x.gold<20?'10-19':'>=20',
    ready:Math.min(2,x.follow),forecast:x.killChance===null?'unknown':x.killChance>=.5?'likely':x.killChance?'possible':'none',
    actor:x.actorTile,ground:x.actorGround>0?'benefit':x.actorGround<0?'penalty':'neutral',
    lord:x.lordTile,target:x.targetTile,hurt:x.lordHP<x.lordMax,
    protect:x.screen>0||x.ward,alert:x.thirdReach>0||priorOthers>0}
}
function profiles(rows){
  if(!rows.length)return {}
  const labels=rows.map(t=>({...t,x:conditions(t)}))
  return Object.fromEntries(Object.keys(labels[0].x).map(k=>[k,group(labels,t=>t.x[k],describe)]))
}
function table(rows){
  return {all:describe(rows),byPlayers:group(rows,t=>t.players,describe),
    byWin:group(rows,t=>t.win,describe),byAlive:group(rows,t=>t.point.active,describe),
    sameTurn:group(rows,t=>t.point.outcome.sameTurn,describe),
    sameTurnAndWin:group(rows,t=>t.point.outcome.sameTurn+'/'+t.win,describe),
    killed:group(rows,t=>t.point.outcome.killed,describe),
    earlyHP:group(rows,t=>t.point.outcome.earlyHP>0,describe),
    earlyLord:group(rows,t=>t.point.outcome.earlyLord>0,describe),
    nextLord:group(rows,t=>t.point.outcome.nextLord>0,describe),
    hit:group(rows,t=>t.point.outcome.hit,describe),
    targeted:group(rows,t=>t.point.outcome.targeted,describe),
    orders:group(rows,t=>t.point.outcome.sameTurn+'/'+(t.point.outcome.earlyLord>0),describe),
    fog:group(rows,t=>t.fog,describe),profile:profiles(rows)}
}
export function summarize(rows){
  const all=[]
  for(const r of rows){
    const {i,index,players,terrain,seat,win,fog,timeout}=r
    const records=new Set()
    for(const [j,point] of r.points.entries()){
      const {offset,foe,action,active,outcome:o,public:x}=point
      assert.ok(!records.has(foe)&&foe!==seat&&action.kind==='attack'&&active>=1)
      records.add(foe)
      assert.ok(!j||offset>r.points[j-1].offset)
      assert.ok(!o.immediate||o.sameTurn)
      assert.ok(!o.sameTurn||o.killed)
      assert.ok(o.earlyLord<=o.earlyHP&&o.earlyHP<=o.thirdHP)
      assert.ok(o.nextLord<=o.earlyLord&&o.nextHP<=o.earlyHP)
      assert.ok(!o.thirdKilled||!win)
      if(active===1)assert.ok(o.thirdHP===0&&!o.thirdKilled&&!x.thirdReach)
      const first=r.fights[0]
      const firstOther=!!(first&&first.offset<offset&&first.other!==foe)
      all.push({i,index,players,seat,terrain,win,fog,timeout,j,point,firstOther})
    }
  }
  const first=all.filter(t=>!t.j),multi=first.filter(t=>t.point.active>=2)
  const visible=multi.filter(t=>t.point.public.visibleThird>0)
  const serial=group(rows,t=>t.points.length,results)
  // These two periods are for descriptive stability only. This is not a
  // new holdout: all ten blocks have already been used in training.
  return {scope:results(rows),serial,allTargets:describe(all),
    noAttack:results(rows.filter(t=>!t.points.length)),first:table(first),
    multi:{...table(multi),byMode:group(multi,t=>t.players,table),
      byEra:group(multi,t=>t.index<38?'33-37':'38-42',table),byBatch:group(multi,t=>t.index,describe)},
    visible:table(visible)}
}
export function run(verify=false){
  const {key,dir,rows,seal}=book()
  const plan={revision,key,seal},target=join(dir,'stats',digest(plan))
  const summary={...plan,...summarize(rows)}
  write(target,'summary',summary,verify)
  console.log(JSON.stringify({target,hash:digest(summary),scope:summary.scope,first:summary.first.all,multi:summary.multi.all}))
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
