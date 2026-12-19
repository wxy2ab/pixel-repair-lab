// Referee-only matched measurements. Separate casualties inflicted by
// this side's ordinary attacks (including counters) from other armies'
// attrition. Check the next 1, 3 and 6 turns of the same physical seat.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {setup,readGames,inspect} from './mistvale-evolution-circuit-games.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  'mistvale-evolution-circuit-games.mjs','mistvale-evolution-known-forts.mjs'])
export const horizons=[1,3,6]
export function snapshot(g,seat,offset,hits){
  const result=g.result()
  const casualties=result.losses[seat]
  const enemy=result.losses.reduce((n,x)=>n+x,0)-casualties
  const own=g.s.units.filter(u=>u.hp>0&&(u.side+g.side)%result.losses.length===seat)
  return {offset,hits,casualties,enemy,hp:result.hp[seat],lord:result.lordHP[seat],
    alive:own.length,finished:g.s.phase!=='playing',out:result.outAt[seat]!==null}
}
export function measure(M,proof,data,point){
  const {config,seat,terrain,split}=proof.row
  assert.equal(split,'search')
  const g=open(config),n=config.races.length,out={}
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    let orphan=false,hits=0
    for(const [j,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!orphan&&!g.s.units.some(w=>!w.side&&w.type==='leader')){
        orphan=true;g.remnantTurns[k]++
      }
      if(j===point.offset){
        assert.equal(r,point.round)
        assert.equal(k,seat)
        out[0]=snapshot(g,seat,j,0)
      }
      const h=r-point.round
      if(k===seat&&horizons.includes(h)&&!out[h])out[h]=snapshot(g,seat,j,hits)
      const counters=j>=point.offset&&a.kind==='attack'?
        new Set(g.s.units.filter(u=>(u.side+k)%n===seat).map(u=>u.id)):null
      const events=g.act(a)
      if(counters)for(const e of events)if(e.kind==='strike'&&e.hp===0&&counters.has(e.id)&&!counters.has(e.target))hits++
      if(a.kind==='end'||g.side!==k)orphan=false
    }
    assert.deepEqual(g.result(),data.result)
    for(const h of horizons)out[h]??=snapshot(g,seat,data.trace.length,hits)
    return out
  }finally{g.dispose()}
}
export function change(a,b){
  return {hits:b.hits-a.hits,casualties:b.casualties-a.casualties,enemy:b.enemy-a.enemy,
    hp:b.hp-a.hp,army:b.alive-a.alive,lord:b.lord-a.lord,net:b.hits-a.hits-b.casualties+a.casualties}
}
export function delta(row,h){
  const [a,b]=row.phases
  const left=change(a[0],a[h]),right=change(b[0],b[h])
  const diff=Object.fromEntries(Object.keys(left).map(k=>[k,right[k]-left[k]]))
  return {left,right,diff,complete:!a[h].finished&&!b[h].finished}
}
export function describe(rows,h){
  const groups={all:[],ahead:[],same:[],behind:[]}
  for(const t of rows){
    const p=delta(t,h)
    if(!p.complete)continue
    const v={...p,win:t.newWin,base:t.oldWin}
    groups.all.push(v)
    groups[p.diff.net>0?'ahead':p.diff.net<0?'behind':'same'].push(v)
  }
  return Object.fromEntries(Object.entries(groups).map(([k,a])=>{
    const sum=f=>a.reduce((s,v)=>s+f(v),0)
    const pair=f=>['left','right'].map(n=>sum(v=>v[n][f]))
    return [k,{n:a.length,casualties:pair('casualties'),kills:pair('hits'),net:pair('net'),
      gained:a.filter(t=>t.win&&!t.base).length,lost:a.filter(t=>!t.win&&t.base).length}]
  }))
}
export function folder(index){return join(setup(index).dir,'period',revision)}
export function readPeriod(index){
  const dir=folder(index),summary=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  assert.equal(summary.revision,revision)
  assert.equal(summary.hash,digest(rows))
  assert.equal(summary.source,digest(readGames(index).summary))
  return {summary,rows}
}
export function run(index,verify=false){
  const db=setup(index),dir=join(db.dir,'period',revision),get=input(),M=runtime()
  const source=readGames(index),rows=[]
  const undo=installKnownForts(M)
  try{
    for(const [i,t] of db.tasks.entries()){
      const r=source.rows[i]
      if(!r.decision)continue
      const job=get(t.t)
      assert.deepEqual(inspect(t,job),r)
      const phases=[t.t.file,t.file].map(file=>measure(M,job.proof,packed(file).data,r.decision))
      assert.deepEqual(phases[0][0],phases[1][0])
      const {staged,safer}=r.results
      rows.push({index,i:r.i,seat:r.seat,players:r.players,terrain:r.terrain,link:r.link,
        oldWin:staged.win,newWin:safer.win,parentCost:staged.actions,cost:safer.actions,
        score:r.decision.x.score,x:r.decision.x,phases})
    }
  }finally{undo()}
  const summary={index,revision,source:digest(source.summary),hash:digest(rows),n:rows.length,
    stats:horizons.map(h=>describe(rows,h))}
  const sealed=verify||existsSync(join(dir,'summary.json'))
  write(dir,'rows',rows,sealed)
  write(dir,'summary',summary,sealed)
  console.log(JSON.stringify({index,dir,n:rows.length,byHorizon:summary.stats.map(t=>t.all)}))
  return {summary,rows}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  run(Number(v.index??8),v.verify)
}
