// Read the last completed rotation in each stream. In-flight seats and
// the raw count of worker files never count as wins or finished maps.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {dir as fit,loadFrozen} from './mistvale-evolution-horizon-fit.mjs'
import {dir as rescue} from './mistvale-evolution-horizon-rescue.mjs'
import {dir as offers} from './mistvale-evolution-horizon-offer-fit.mjs'
import {dir as replan} from './mistvale-evolution-horizon-budget-test.mjs'
import {directory} from './mistvale-evolution-horizon-eval.mjs'

function prefix(root){
  let n=0
  while(n<24&&existsSync(join(root,'through-'+n+'.json')))n++
  return n
}
const at=(root,n)=>read(join(root,'through-'+(n-1)+'.json'))
export function status(){
  const current=read(join(rescue,'latest.json')),hash=digest(current)
  assert.equal(digest(read(join(rescue,'history',hash+'.json'))),hash)
  const {stats,remaining,library}=current
  assert.equal(stats.won+remaining.length,1024)
  assert.equal(stats.won,935+library.length)
  assert.equal(new Set(library.map(t=>t.id)).size,library.length)
  assert.ok(library.every(t=>t.result.win&&!remaining.includes(t.id)))
  const n=prefix(fit),t=at(fit,n),checkpoint=loadFrozen(n-1)
  assert.equal(t.frozen,digest(checkpoint.summary))
  assert.equal(t.total.seats,n*9)
  const m=Math.min(n,prefix(offers),prefix(replan))
  const window={step:stats.step,completed:stats.completed,attempts:stats.attempts,
    won:stats.won,remaining:remaining.length,improvements:stats.improvements,
    added:library.map(t=>t.id),hash}
  const {seats,failed,old,multi,extra,any,unresolved,byGate,budget}=t.total
  const panel={blocks:n,maps:n*3,seats,failed,old,multi,extra,any,unresolved,
    base:byGate.keep.wins,adaptive:byGate.active.wins,budget2:budget[2]}
  const test={blocks:Math.max(0,m-12)}
  if(m>12){
    const a=at(offers,m),b=at(replan,m),trial=at(fit,m)
    assert.equal(a.batch,digest(trial))
    assert.equal(b.source,digest(trial))
    assert.equal(a.test.seats,(m-12)*9)
    Object.assign(test,{offers:a.test,losses:b.test.seats,search:b.test.stats[2]})
  }
  const d=directory(12,5,2),book=read(join(d,'summary.json'))
  assert.equal(book.hash,digest(read(join(d,'decisions.json'))))
  assert.equal(book.model,loadFrozen(12).summary.model)
  const development={frozen:12,hash:book.hash}
  for(const [k,s] of Object.entries({...book.stats.byPlayers,all:book.stats.all})){
    const {base,shared,horizon}=s.arms
    development[k]={seats:s.games,base:base.wins,shared:shared.wins,horizon:horizon.wins,
      timeouts:horizon.timeouts,delta:s.pairs.horizonVsBase.deltaPP,ci95:s.pairs.horizonVsBase.ci95PP}
  }
  return {window,panel,test,development}
}
export function lines({window:w,panel:p,test:t,development:d}){
  const b=p.budget2
  const rows=[
    '难图搜索第 '+w.step+' 轮，累计试走 '+w.attempts+' 次。1,024 张训练图中 '+w.won+' 张赢过，'+w.remaining+' 张待解。',
    '累计新增 '+w.added.join('、')+'。胜局继续改善 '+w.improvements+' 次。',
    '训练对照完成 '+p.blocks+'/24 批，'+p.maps+' 图 '+p.seats+' 席。基准 '+p.base+' 胜，逐批决策 '+p.adaptive+' 胜。',
    '未胜 '+p.failed+' 席。单次改动能救回 '+p.old+'，多回合能救回 '+p.multi+'，合并 '+p.any+'，仍未胜 '+p.unresolved+'。',
    '两倍指令上限。旧排序 '+b.old.wins+'，联合排序 '+b.active.wins+'，随机排列期望 '+b.uniform.toFixed(2)+'。']
  if(t.blocks)rows.push('后半段同步完成 '+t.blocks+'/12 批。遇到机会再选赢 '+t.offers.offer.wins+
    '/'+t.offers.seats+'，基准赢 '+t.offers.keep.wins+'。重排救回 '+t.search.replan.wins+'/'+t.losses+
    '，联合排序救回 '+t.search.active.wins+'。')
  rows.push('独立开发图固定使用第 12 批后模型。')
  for(const k of ['2','3','4','all']){
    const r=d[k]
    rows.push((k==='all'?'合计':k+' 人')+'共 '+r.seats+' 席。基准 '+r.base+' 胜，共享 '+r.shared+
      ' 胜，新模型 '+r.horizon+' 胜，新模型超时 '+r.timeouts+' 席。')
  }
  return rows
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{json:{type:'boolean'}}})
  const s=status()
  console.log(v.json?JSON.stringify(s):lines(s).join('\n'))
}
