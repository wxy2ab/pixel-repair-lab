// Separate forecasts at a decision, observed replies after the turn, and
// the eventual outcome. Replay the actual commands up to the next own
// refresh. No counterfactual outcome becomes a live decision feature.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {response} from './mistvale-evolution-pressure-data.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['pressure-games','pressure-data','known-forts','runtime'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(trials.dir,'reply',revision)
export function observe(M,proof,game,event){
  const {config,seat,terrain}=proof.row
  const g=open(config),s=g.s,seen=new Set(),{id}=event.action
  try{
    assert.equal(terrain,digest(M.mapOf(g.view()).tiles))
    assert.equal(s.rng>>>0,game.combat)
    let active=null,start,chief,from,type,end,acted=0,moved=0,attack=0,reply=0
    const find=()=>s.units.find(t=>t.id===id&&t.hp>0)
    const pos=u=>u?[u.x,u.y,u.z??0]:null
    const ledger=()=>g.result().losses[seat]
    for(const [j,[k,r,a]] of game.trace.entries()){
      if(j>event.offset&&k===seat&&reply)break
      assert.deepEqual([g.side,s.round],[k,r])
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(j===event.offset){
        assert.deepEqual([k,r,a.id,a.kind],[seat,event.round,id,'move'])
        const allies=s.units.filter(t=>!t.side&&t.hp>0)
        active=new Map(allies.map(t=>[t.id,{hits:0,ranged:0}]))
        chief=allies.find(t=>t.type==='leader')?.id
        from=pos(find())
        type=find().type
        start=ledger()
      }
      if(active){
        if(k!==seat){
          reply++
          response(M,s,a,active)
        }else{
          if(j!==event.offset&&a.id===id){
            acted++
            moved+=+(a.kind==='move')
            attack+=+(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack')
          }
          if(a.kind==='end')end=pos(find())
        }
      }
      g.act(structuredClone(a))
    }
    assert.ok(active?.has(id))
    const own=active.get(id),hit=Array.from(active.values()).reduce((n,t)=>n+t.hits,0)
    return {type,from,end:end??null,reply,acted,moved,attack,
      target:+(own.hits>0),focus:+(own.hits>=2),lost:+!find(),hits:own.hits,ranged:own.ranged,
      others:hit-own.hits,chief:active.get(chief)?.hits??0,losses:ledger()-start}
  }finally{g.dispose()}
}
export function summarize(rows){
  const stats={n:rows.length}
  for(const side of ['control','trial']){
    const a=rows.map(r=>r[side]),sum=f=>a.reduce((n,t)=>n+f(t),0)
    stats[side]=Object.fromEntries(['attack','moved','target','focus','lost','hits','ranged','others','chief','losses']
      .map(k=>[k,sum(t=>t[k])]))
    stats[side].noReply=sum(t=>+!t.reply)
    stats[side].relocated=sum(t=>+(t.moved>0))
  }
  const n=f=>rows.filter(f).length
  stats.sameEnd=n(t=>t.control.end&&t.trial.end&&t.control.end.join()===t.trial.end.join())
  stats.saved=n(t=>t.control.lost&&!t.trial.lost)
  stats.endangered=n(t=>!t.control.lost&&t.trial.lost)
  stats.savedToWin=n(t=>t.control.lost&&!t.trial.lost&&t.swung===1)
  stats.won=n(t=>t.swung===1)
  stats.lost=n(t=>t.swung===-1)
  return stats
}
export function audit(index,verify=false){
  const db=trials.readTrial('search-'+index,'divert')
  const folder=join(dir,'search-'+index),M=runtime(),undo=installKnownForts(M)
  const rows=[]
  try{
    for(const job of db.jobs){
      const {row,data}=trials.unpack(job)
      assert.deepEqual(row,db.rows[job.j])
      if(!row.x)continue
      assert.equal(data.events.length,1)
      const e=data.events[0]
      assert.deepEqual(job.base.trace[e.offset],[row.seat,e.round,e.original])
      const control=observe(M,job.proof,job.base,e)
      const trial=observe(M,job.proof,data,e)
      assert.deepEqual([trial.from,trial.type],[control.from,control.type])
      const {id,j,i,seat,players,results}=row
      rows.push({id,j,i,seat,players,results,control,trial,swung:+results.trial.win-Number(results.control.win),
        event:{round:e.round,offset:e.offset,before:e.before,after:e.after,original:e.original,action:e.action,
          gain:e.gain,screen:e.x[9],heal:e.x[12],reach:e.x[10]}})
    }
  }finally{undo()}
  const summary={index,revision,source:db.summary.hash,hash:digest(rows),stats:summarize(rows)}
  const locked=verify||existsSync(join(folder,'summary.json'))
  write(folder,'rows',rows,locked)
  write(folder,'summary',summary,locked)
  console.log(JSON.stringify({index,folder,...summary.stats}))
}
export function snapshot(index){
  const folder=join(dir,'search-'+index)
  const summary=read(join(folder,'summary.json')),rows=read(join(folder,'rows.json'))
  assert.equal(summary.revision,revision)
  assert.equal(summary.index,index)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(summary.stats,summarize(rows))
  return {summary,rows}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  for(const i of v.index.split(',').map(Number))audit(i,v.verify)
}
