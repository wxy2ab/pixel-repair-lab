// Final V13.12 training archive. Keep a comparable trace table as well
// as the best known replay. None of the map IDs enter an online model.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {replay} from './mistvale-evolution-relief-reaction.mjs'
import {combine} from './mistvale-evolution-relief-union.mjs'
const base=join(root,'training/mistvale/evolution')
const rev='relief/revisit/a16b9e478945d2a7ed529b71222ca276cac4c5733bd0ca32914c117ffad8df38',fleet='relief/revisit/a16b9e478945d2a7ed529b71222ca276cac4c5733bd0ca32914c117ffad8df38/fleet/c9f7195e576b6bb77ee9a7a41ad74c920020f8fd0b2c27b0d85d720a953b35ab',compare='relief/revisit/a16b9e478945d2a7ed529b71222ca276cac4c5733bd0ca32914c117ffad8df38/fleet/c9f7195e576b6bb77ee9a7a41ad74c920020f8fd0b2c27b0d85d720a953b35ab/adjust/e53ef8e36f39fd04d906ca0fcc731e835d6225feffe6994688170a12ae3873c3/compare/dc6594e199da63abb63930c2e26dbd529ea62e5bcb2325d428a9ae77f0730502',audit='relief/audit/a74774885059a424e843fcaf22998b5e02e5be32ff41a2572dc59444dc39daf8'
const revision=version([import.meta.url,...['audit','compare','union','reaction'].map(k=>'mistvale-evolution-relief-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
function source(loc,step,field,hash){
  const path=join(base,loc),meta=read(join(path,step,'summary.json')),items=read(join(path,step,field+'.json'))
  assert.equal(digest(read(join(path,'plan.json'))),loc.split('/').at(-1))
  assert.equal(meta.key,loc.split('/').at(-1))
  assert.equal(digest(items),meta[hash])
  return {items,meta}
}
export function paired(items,other,rows){
  const byId=new Map(rows.map(t=>[id(t),t]))
  const cases=[]
  for(const a of other.filter(t=>!t.pilot&&t.method==='muster')){
    const {id,players}=a,terrain=byId.get(id).terrain
    const trials=[...items,...other].filter(t=>t.id===id)
    const q={id,players,terrain}
    for(const k of ['one','timed','blind','muster','quiet']){
      const t=trials.filter(t=>t.method===k)
      assert.equal(t.length,1)
      assert.equal(t[0].players,players)
      q[k]=t[0].score
    }
    cases.push(q)
  }
  assert.equal(cases.length,83)
  const table=xs=>{
    const result={}
    for(const k of ['one','timed','blind','muster','quiet']){
      const count=f=>xs.filter(t=>f(t[k],t.muster)).length
      result[k]={wins:count(t=>t.win),actions:xs.reduce((n,t)=>n+t[k].actions,0),
        musterGain:count((t,u)=>!t.win&&u.win),musterLoss:count((t,u)=>t.win&&!u.win)}
    }
    return {n:xs.length,maps:new Set(xs.map(t=>t.terrain)).size,...result}
  }
  return {cases,results:table(cases),byPlayers:[2,3,4].map(n=>({players:n,...table(cases.filter(t=>t.players===n))}))}
}
export function run({stamp,verify=false}){
  assert.match(stamp,/^[0-9a-f]{64}$/)
  const parent=source('relief/union/'+stamp,'','rows','hash')
  const rows=parent.items
  if(verify)combine(parent.meta.steps,stamp)
  const prev=source(rev,'437','attempts','attempts'),next=source(fleet,'194','attempts','attempts')
  const pairs=source(compare,'24','attempts','hash'),directions=source(audit,'','rows','hash')
  const plan={revision,stamp,sources:[parent,prev,next,pairs,directions].map(t=>digest(t.meta))}
  const key=digest(plan),dir=join(base,'relief/catalog',key)
  const {cases,results,byPlayers}=paired(prev.items,next.items,rows)
  const reaction=replay(directions.items)
  const get=input(),changes=[]
  for(const [j,t] of pairs.items.entries()){
    const row=rows.find(a=>id(a)===t.id)
    const q=directions.items[j]
    assert.deepEqual([t.id,t.terrain,t.players],[q.id,row.terrain,row.players])
    const awards=[t.pressure.proofOfWin,t.flank.proofOfWin,q.witnessed].filter(Boolean)
    for(const win of awards){
      const {arm,witnessed,score}=win
      if(!better(row.score,score))continue
      const {proof}=get(row)
      const file=join(root,witnessed.path),{request,game,link}=packed(file)
      assert.equal(link,digest([request,game]))
      assert.deepEqual(evidence(row,proof,arm,file,link,game.data,score),win)
      changes.push({id:t.id,arm,first:!row.score.win,link})
      Object.assign(row,win)
    }
  }
  const stats=summary(rows)
  assert.equal(stats.won,parent.meta.won+changes.filter(t=>t.first).length)
  const sizes=[2,3,4].map(players=>{
    const group=rows.filter(t=>t.players===players)
    return {players,n:group.length,won:group.filter(t=>t.score.win).length}
  })
  const report={key,hash:digest(rows),...stats,sizes,changes,results,byPlayers,paired:digest(cases),
    calibration:reaction.summary,model:digest(reaction),objective:digest(directions.items)}
  for(const [k,v] of Object.entries({plan,rows,paired:cases,objectives:directions.items,reaction,summary:report}))write(dir,k,v,verify)
  const csv=join(dir,'seats.csv')
  const lines=['map,seat,players,winning_route,rounds,losses,trace_hash',...rows.map(t=>[t.i,t.seat,t.players,
    ...(t.score.win?[t.arm,t.score.rounds,t.score.losses,t.score.hash]:['','','',''])].join(','))].join('\r\n')+'\r\n'
  if(verify||existsSync(csv))assert.equal(readFileSync(csv,'utf8'),lines)
  else writeFileSync(csv,lines,{flag:'wx'})
  console.log(JSON.stringify({key,won:stats.won,complete:stats.complete,none:stats.none,sizes,
    new:changes.filter(t=>t.first).map(t=>t.id),results,calibration:reaction.summary}))
}
if(import.meta.main){
  const {values}=parseArgs({options:{stamp:{type:'string'},verify:{type:'boolean'}}})
  run(values)
}
