// Rescue trajectories that ended before the first actionable pairing.
// The last turn is known only to the offline search. The live controllers
// receive a public view, never a trace or an opponent's bag.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {book,controls,home} from './mistvale-evolution-duel-book.mjs'
import {evaluate} from './mistvale-evolution-duel-games.mjs'
import {shelter} from './mistvale-evolution-duel-shelter.mjs'
import {tempo} from './mistvale-evolution-duel-tempo.mjs'

const revision=version([import.meta.url,...['duel-tempo','duel-shelter','duel-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'rescue',revision)
const tag='duel-opening/'+revision

export function openings(M,record){
  const {base,proof:{row:{seat,config}}}=record,{trace}=base
  const last=trace.findLast(([k])=>k===seat)[1]
  const out=[],seen=new Set()
  function project(offset,style,choose){
    const g=open(config)
    try{
      g.s.rng=g.s.rng>>>0
      assert.equal(g.s.rng,base.combat)
      assert.equal(digest(M.mapOf(g.view()).tiles),base.terrain)
      for(let j=0;j<offset;j++){
        const [k,n,a]=trace[j]
        assert.equal(g.side,k)
        assert.equal(g.s.round,n)
        g.act(a)
      }
      const round=g.s.round
      assert.equal(g.side,seat)
      const view=()=>{const v=g.view();v.config.seed=0;return v}
      const driver=choose(view())
      if(!driver)return
      // A policy branch can share initial orders with the historical
      // controller. Rebuild those normally up to the actual difference.
      const actions=[]
      let start=offset,gold
      while(g.s.phase==='playing'&&g.side===seat&&g.s.round===round){
        const v=view(),a=driver.next(v)
        if(!a)break
        if(!actions.length&&JSON.stringify(a)===JSON.stringify(trace[start]?.[2]))start++
        else{
          if(!actions.length)gold=v.gold[0]
          actions.push(a)
        }
        assert.ok(actions.length<150)
        g.act(a)
        if(a.kind==='end')break
      }
      if(!actions.length)return
      const stamp=digest([start,actions])
      if(seen.has(stamp))return
      seen.add(stamp)
      const [actor,when,original]=trace[start]
      assert.deepEqual([actor,when],[seat,round])
      const point={offset:start,round,original,context:{gold},options:{[style]:actions}}
      out.push({point,arm:style})
    }finally{g.dispose()}
  }
  const sequence=actions=>({next:()=>actions.shift()})
  for(const round of [last,last-1]){
    const start=trace.findIndex(([k,n])=>k===seat&&n===round)
    if(start<0)continue
    for(const mode of ['early','rush'])project(start,mode,v=>tempo(M,v,mode))
  }
  const end=trace.findLastIndex(([k,n,a])=>k===seat&&n===last&&a.kind==='end')
  if(end>=0)project(end,'shelter',v=>{
    const top=shelter(M,v,{kind:'end'})[0]
    if(top)return sequence([top.action,...(top.followup?[top.followup]:[])])
  })
  const first=trace.findIndex(([k,n])=>k===seat&&n===last)
  project(first,'mist',v=>{
    const s=M.v4Visible(v),chief=s.units.find(t=>!t.side&&t.type==='leader')
    if(!chief||chief.tonic)return
    const cast={kind:'use',item:'veilmist',id:chief.id}
    if(M.usable(s,chief,'veilmist'))return sequence([cast])
    const craft={kind:'economy',op:'craft',type:'veilmist'}
    if(M.economy.quote(s,craft))return sequence([craft,cast])
  })
  return out
}
function play(M,{record,locked,repeat}){
  const rows=[]
  for(const item of openings(M,record)){
    const {point,arm}=item
    const file=join(dir,'games',record.id+'-'+point.offset+'-'+arm+'.json.gz')
    const t=evaluate(M,record,[item],file,locked,repeat)
    assert.equal(t.result.issued,point.options[arm].length)
    if(t.result.win)assert.equal(packed(file).data.result.winner,record.proof.row.seat)
    rows.push({...item,...t})
  }
  return {id:record.id,rows}
}
if(workerData?.startsWith?.(tag+'/')){
  const M=runtime()
  installKnownForts(M)
  if(workerData===tag+'/try')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>play(M,job))
}
export async function run({verify=false,repeat=false,threads=2}={}){
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    const b=book('hard'),db=controls('hard')
    assert.equal(db.key,b.plan.key)
    const rows=b.rows.flatMap((r,j)=>r.events.length?[]:[db.rows[j]])
    assert.equal(rows.length,10)
    const plan={revision,source:b.hash,ids:rows.map(t=>t.id)}
    write(dir,'plan',plan,locked)
    console.log(JSON.stringify({dir,maps:rows.length}))
    const out=await batch(new URL(import.meta.url),tag+(repeat?'/repeat':'/try'),rows.map(record=>({record,locked,repeat})),null,threads)
    const wins=out.filter(t=>t.rows.some(v=>v.result.win)).map(t=>t.id)
    const summary={plan:digest(plan),attempts:out.reduce((s,t)=>s+t.rows.length,0),wins,rows:out}
    write(dir,'summary',summary,locked)
    assert.equal(digest(read(join(dir,'summary.json'))),digest(summary))
    for(const t of out)console.log(t.id,t.rows.map(u=>u.arm+'@'+u.point.round+' '+(u.result.win?'win':'lost')+' '+u.result.rounds))
    console.log(JSON.stringify({attempts:summary.attempts,wins}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}})
  if(v.threads)v.threads=Number(v.threads)
  await run(v)
}
