// A read-only checkpoint across independently versioned experiments.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {bestIndex} from './mistvale-evolution-fork-order.mjs'
import {dir as original} from './mistvale-evolution-horizon-rescue.mjs'
import {dir as recovery} from './mistvale-evolution-race-recover.mjs'
import {dir as trial} from './mistvale-evolution-race-trial.mjs'
import {dir as search} from './mistvale-evolution-decision-search.mjs'
import {dir as depth} from './mistvale-evolution-decision-depth.mjs'
import {dir as selection} from './mistvale-evolution-decision-depth-search.mjs'
import {dir as continuation} from './mistvale-evolution-decision-invest.mjs'
import {frozen} from './mistvale-evolution-decision-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const json=(folder,name)=>read(join(folder,name+'.json'))
const ready=(folder,name)=>existsSync(join(folder,name+'.json'))
export function progress(){
  const snapshot=json(recovery,'latest'),hash=digest(snapshot)
  assert.equal(digest(json(recovery,'history/'+hash)),hash)
  const {stats,remaining,library,cutoff}=snapshot
  const first=json(original,'history/'+cutoff),plan=json(recovery,'plan')
  assert.equal(cutoff,digest(first))
  assert.equal(plan.cutoff,cutoff)
  const winners=new Map(first.library.map(t=>[t.id,t]))
  let prev=digest(plan),completed=0,attempts=0,improvements=0
  const added=[]
  for(let step=1;step<=stats.step;step++){
    for(let group=0;group<10&&(step<stats.step||group<=stats.group);group++){
      const b=json(recovery,'step-'+step+'-'+group)
      assert.deepEqual([b.step,b.group,b.prev,b.key],[step,group,prev,digest([prev,step,group])])
      const confirms=[],improved=[],newWins=[]
      const jobs=plan.ids.slice(9*group,9*group+9)
      assert.equal(jobs.length,b.results.length)
      for(const [i,r] of b.results.entries()){
        completed++
        if(!r)continue
        attempts++
        const {entry}=r,{id,result,input,link}=entry
        assert.equal(id,jobs[i][0])
        const game=packed(join(recovery,'games',input+'.json.gz'))
        assert.equal(game.link,link)
        assert.equal(digest([input,game.data]),link)
        assert.equal(game.data.hash,result.hash)
        if(!result.win)continue
        assert.deepEqual(terminal(game.data,result.winner),result)
        confirms.push(link)
        const old=winners.get(id)
        if(old&&!bestIndex([old,entry]))continue
        winners.set(id,entry)
        if(old)improved.push(id)
        else newWins.push(id)
      }
      assert.deepEqual(b.confirmed,confirms)
      assert.deepEqual(b.newWins,newWins)
      assert.deepEqual(b.improved,improved)
      added.push(...newWins)
      improvements+=improved.length
      prev=digest(b)
    }
  }
  assert.equal(prev,snapshot.prev)
  assert.deepEqual([completed,attempts,improvements],[stats.completed,stats.attempts,stats.improvements])
  assert.deepEqual(remaining,plan.ids.map(([id])=>id).filter(id=>!winners.has(id)))
  assert.equal(stats.won,first.stats.won+added.length)
  assert.equal(stats.won+remaining.length,1024)
  assert.equal(library.length,winners.size)
  for(const item of library){
    const w=winners.get(item.id)
    assert.equal(item.link,w.link)
    assert.deepEqual(item.result,w.result)
  }
  return {hash,completed,attempts,improvements,added,won:stats.won,remaining:remaining.length}
}
export function status(){
  const {dir,summary}=frozen(),home=join(dir,'evaluation')
  const d=json(join(home,'combined-7-8'),'summary')
  assert.equal(d.model,summary.model)
  const rows=d.pairs.flatMap(({index,hash})=>{
    const folder=join(home,'dev-'+index),part=json(folder,'summary')
    assert.equal(digest(part),hash)
    assert.equal(part.model,d.model)
    return json(folder,'decisions')
  })
  assert.equal(digest(rows),d.hash)
  assert.deepEqual(report(rows,['base','shared','decision']),d.stats)
  const development={}
  for(const [label,g] of Object.entries({...d.stats.byPlayers,all:d.stats.all})){
    const {base,shared,decision}=g.arms
    development[label]={played:g.games,wins:decision.wins,base:base.wins,shared:shared.wins,
      timeouts:decision.timeouts,vsBase:g.pairs.decisionVsBase.ci95PP,vsShared:g.pairs.decisionVsShared.ci95PP}
  }
  const old=json(trial,'summary'),follow=json(search,'summary')
  assert.equal(follow.hash,digest(json(search,'seats')))
  assert.deepEqual(old.reference,follow.curves[1].reference)
  const investment={}
  for(const n of [2,3,4])if(ready(depth,'players-'+n)){
    const t=json(depth,'players-'+n)
    assert.equal(t.rows.length,24*n)
    investment[n]=t.stats.map(s=>s.wins)
  }
  const variants=ready(selection,'summary')?json(selection,'summary'):null
  const stop=ready(continuation,'summary')?json(continuation,'summary').stats:null
  return {recovery:progress(),model:d.model,development,
    search:{seats:old.losses,reference:old.reference.wins,patient:old.active.wins,
      paired:follow.curves[1].paired.wins},investment,variants,stop}
}
export function lines(s){
  const {recovery:r,search:q,development:d}=s
  const items=['训练图已有胜局 '+r.won+'/1024，剩余 '+r.remaining+'。本期新增 '+(r.added.join('、')||'暂无')+
    '，改善旧胜局 '+r.improvements+' 次。','两倍预算下的 '+q.seats+' 个未胜席，旧排序救回 '+q.reference+
    '，分段版 '+q.patient+'，改排序版 '+q.paired+'。']
  for(const k of [2,3,4,'all']){
    const t=d[k]
    items.push((k==='all'?'合计':k+' 人')+'实战 '+t.wins+'/'+t.played+' 胜，原策略 '+t.base+'，共享策略 '+t.shared+'。')
  }
  for(const [n,v] of Object.entries(s.investment))items.push(n+' 人训练图限改 0/1/2/3 笔投资，各胜 '+v.join('/')+' 席。')
  if(s.variants){
    const {coverage:v}=s.variants
    items.push('训练败席试完候选的覆盖由 '+v.earlier+' 升至 '+v.now+'，共 '+v.lost+' 席。')
  }
  if(s.stop)items.push('留后回测，原策略 '+s.stop.base.wins+'，连续投资 '+s.stop.full.wins+
    '，逐笔判断 '+s.stop.adaptive.wins+'。')
  return items
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{json:{type:'boolean'}}})
  const s=status()
  console.log(v.json?JSON.stringify(s):lines(s).join('\n'))
}
