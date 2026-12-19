// Read-only evaluation of search order on fully populated training panels.
// Compare equal budgets by *map*, since a single self-play is the reference
// for every rotated seat. The full panel is a coverage bound for these arms.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-estuary-series.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

const origin='a0fa5659c00e492a5a69a7b05d684792b1f3751583b3b06bf0e27d586acd3d1a'
const modes=['fixed','greedy','lookahead','live','exhaust']
const count=(rows,f)=>rows.filter(f).length
export function ledger(verify=false){
  const base=join(home,'bootstrap',origin)
  const old=get(base,'plan'),s=get(base,'summary'),folds=get(base,'folds')
  assert.deepEqual([digest(old),s.key,s.hash,old.split],[origin,origin,digest(folds),'search'])
  const rows=folds.flatMap(t=>t.rows)
  const plan={revision:version([import.meta.url,'mistvale-evolution-campaign-stats.mjs']),origin,source:s.hash}
  const key=digest(plan),dir=join(home,'ledger',key)
  write(dir,'plan',plan,verify)
  const trials=[['batch','map','seat','players','fog','size','mode','arm','win','rounds','losses','timeout','changed',
    'improved','trace','selected',...modes]]
  const steps=[['first','last','seats','winsBefore','strategyWins','rawAnchor',...modes]]
  const selected=[['batch','map','seat','players','fog','baseWin','arm','winner','rounds','losses','trace','firstWinAt','distinct']]
  const scored=[]
  for(const {start,rows:part} of folds){
    const wins=arm=>count(part,t=>t.results[arm].win)
    const used=t=>t.results[t.pick].win
    steps.push([start,start+5,part.length,wins('base'),count(part,used),wins('anchor'),...modes.map(k=>count(part,t=>t.log[k].better))])
    for(const t of part){
      const {i,index,seat,fog,size,mode,players,results:r,pick,log}=t
      const b=r.base,results={}
      for(const k of modes){
        const a=log[k],seen=new Set()
        let best=b
        for(const u of a.history){
          assert.ok(!seen.has(u.arm))
          seen.add(u.arm)
          const g=r[u.arm]
          if(improves(best,g))best=g
          assert.deepEqual([g.hash,best.hash],[u.hash,u.best])
        }
        assert.deepEqual([best,improves(b,best),seen.size],[a.best,a.better,k==='exhaust'?Object.keys(r).length-1:2])
        results[k]={win:a.better,timeout:false,hash:a.best.hash}
      }
      scored.push({i,seat,players,results})
      for(const [arm,g] of Object.entries(r))trials.push([index,i,seat,players,fog,size,mode,arm,+g.win,g.rounds,
        g.losses,+g.timeout,+(g.hash!==b.hash),+improves(b,g),g.hash,+(pick===arm),
        ...modes.map(k=>log[k].history.findIndex(t=>t.arm===arm)+1)])
      const e=log.exhaust,last=e.best,chain=e.history
      const arm=chain.find(t=>t.hash===last.hash)?.arm??'base'
      const first=chain.findIndex(t=>r[t.arm].win)
      selected.push([index,i,seat,players,fog,+b.win,arm,+last.win,last.rounds,last.losses,last.hash,
        b.win?0:first<0?'':first+1,count(chain,t=>t.different)])
    }
  }
  const boards=[...Map.groupBy(rows,t=>t.i).values()]
  const solved=t=>t.log.exhaust.best.win
  const groups={}
  for(const [fog,x] of Map.groupBy(rows,t=>t.fog)){
    groups[fog]={n:x.length,arms:Object.fromEntries(Object.keys(x[0].results).map(k=>[k,{
      win:count(x,t=>t.results[k].win),flipped:count(x,t=>!t.results.base.win&&t.results[k].win),
      lost:count(x,t=>t.results.base.win&&!t.results[k].win),
      changes:count(x,t=>t.results.base.hash!==t.results[k].hash)}]))}
  }
  const {all}=report(scored,modes)
  const summary={key,n:rows.length,maps:boards.length,solved:count(rows,solved),complete:count(boards,m=>m.every(solved)),
    zero:count(boards,m=>!m.some(solved)),groups,contrasts:all.pairs,
    trials:table(dir,'trials',trials,verify),steps:table(dir,'blocks',steps,verify),selected:table(dir,'best',selected,verify)}
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,n:summary.n,maps:summary.maps,solved:summary.solved,complete:summary.complete,zero:summary.zero,
    greedy:all.pairs.greedyVsFixed,lookahead:all.pairs.lookaheadVsFixed}))
}
if(import.meta.main)ledger(process.argv.includes('--verify'))
