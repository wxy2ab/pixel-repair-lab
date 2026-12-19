// Human-readable review of the fixed trial only. Read-only with respect
// to the policy, comparisons, game archives and development decisions.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {directory} from './mistvale-evolution-horizon-eval.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'

export const folder=directory(12,5,2)
export const path=join(folder,'独立对照.html')
const prices={gold:'金',wood:'木材',stone:'石材',metal:'金属',gem:'宝石',crystal:'水晶'}
function cost(q){
  return Object.entries(q).map(([k,n])=>{
    assert.ok(prices[k]&&Number.isFinite(n))
    return n+' '+prices[k]
  }).join('、')
}
export function collect(){
  const M=runtime(),get=k=>read(join(folder,k+'.json'))
  const plan=get('plan'),summary=get('summary'),rows=get('decisions')
  assert.equal(digest(plan),summary.key)
  assert.equal(digest(rows),summary.hash)
  assert.equal(plan.rival,'v1312')
  assert.equal(plan.n,12)
  assert.equal(rows.length,216)
  assert.deepEqual(summary.stats,report(rows,['base','shared','horizon']))
  const lookup=new Map(plan.tasks.map(t=>[t.i+'/'+t.seat,t]))
  const panels=plan.indices.map(k=>boards(k,{worker:true}))
  assert.deepEqual(panels.map(t=>t.hash),plan.panels)
  const records=rows.map(r=>{
    const {i,seat,players,changes,results}=r
    const task=lookup.get(i+'/'+seat)
    assert.equal(task.players,players)
    const proof=panels[plan.indices.indexOf(Math.floor(i/36))].load(task)
    assert.equal(proof.row.terrain,r.terrain)
    const race=proof.row.config.races[seat]
    lookup.delete(i+'/'+seat)
    const {data,link}=packed(join(folder,'games',i+'-'+seat+'.json.gz'))
    assert.equal(link,r.link)
    assert.equal(link,digest([summary.key,task,data]))
    assert.equal(data.hash,results.horizon.hash)
    const edits=data.events.filter(t=>t.kind==='edit')
    assert.equal(edits.length,changes.length)
    const hires=edits.map((e,j)=>{
      const {action,original,round,offset,features:f}=e
      assert.equal(e.arm,'hire')
      assert.deepEqual({offset,round,original,action},changes[j])
      const unit=M.baseRank({type:original.type,side:0,twilight:race===1&&M.twilightType(original.type)}).name.zh
      const hero=M.heroInfo({hero:{id:action.hero,level:1,talents:{}}}).name.zh
      return {offset,round,unit,hero,was:cost(f.originalCost),now:cost(f.cost),
        gold:f.gold,left:f.reserve,guards:f.screens,long:f.shooters}
    })
    return {i,seat,players,hires,results}
  })
  assert.equal(lookup.size,0)
  return {records,stats:summary.stats,model:summary.model,hash:summary.hash}
}

function browse({records,stats,model,hash}){
  const $=id=>document.getElementById(id)
  function el(tag,text,cls){
    const e=document.createElement(tag)
    if(cls)e.className=cls
    if(text!=null)e.textContent=text
    return e
  }
  const state=t=>t.win?'胜':t.timeout?'超时':'负'
  const pair=r=>r.results.horizon.win===r.results.base.win?'same':r.results.horizon.win?'gain':'lost'
  function refresh(){
    const size=+$('size').value,mode=$('mode').value
    const set=records.filter(r=>(!size||r.players===size)&&(
      mode==='all'||mode===pair(r)||mode==='timeout'&&r.results.horizon.timeout||
      mode==='none'&&!r.hires.length))
    const src=size?stats.byPlayers[size]:stats.all
    const p=src.pairs.horizonVsBase
    $('score').textContent=src.maps+' 张地图 · '+src.games+' 席，基准 '+src.arms.base.wins+' 胜，共享 '+
      src.arms.shared.wins+' 胜，优先雇佣 '+src.arms.horizon.wins+' 胜。比基准多 '+
      p.deltaPP.toFixed(2)+' 个百分点，95% 区间 '+p.ci95PP.map(x=>x.toFixed(2)).join(' 至 ')+'。'
    $('total').textContent='符合条件的席位共 '+set.length+' 个'
    const out=$('list')
    out.replaceChildren()
    for(const r of set){
      const box=el('details'),head=el('summary')
      head.append(el('strong','图 '+r.i+' · '+r.seat+' 号席'),el('span',r.players+' 人'),
        el('span',({gain:'救回',lost:'丢失',same:'胜负未变'})[pair(r)],pair(r)),
        el('span',state(r.results.base)+' → '+state(r.results.horizon)),
        el('span',r.hires.length?'改雇 '+r.hires.length+' 次':'未触发'))
      box.append(head)
      const table=el('table')
      for(const line of [['方案','结果','回合','己方损失','全席命令'],...[
        ['基准','base'],['共享','shared'],['优先雇佣','horizon']].map(([name,k])=>{
          const t=r.results[k]
          return [name,state(t),t.rounds,t.losses,t.actions]
        })]){
        const row=el('tr')
        for(const text of line)row.append(el(table.rows.length?'td':'th',text))
        table.append(row)
      }
      box.append(table)
      if(!r.hires.length)box.append(el('p','全局没有触发合法替换，沿用基准的命令。'))
      for(const e of r.hires){
        const card=el('section')
        card.append(el('b','第 '+e.round+' 回合 · 全席第 '+(e.offset+1)+' 条命令'),
          el('p','原定招募'+e.unit+'（'+e.was+'），改雇'+e.hero+'（'+e.now+'）。'),
          el('small','金币 '+e.gold+' → '+e.left+'。当时己方除主将外，掩护者 '+e.guards+' 名，射程至少三格的单位 '+e.long+' 名。'))
        box.append(card)
      }
      out.append(box)
    }
  }
  $('size').onchange=$('mode').onchange=refresh
  $('source').textContent='模型 '+model+' ｜ 记录 '+hash
  refresh()
}
export function render(data){
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>雾河战记 · 独立对照</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:900px;padding:30px 16px;background:#f6f6f1;color:#183037;font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif}
h1{font-size:clamp(24px,5vw,36px);letter-spacing:.03em;line-height:1.2;margin:8px 0 18px}
aside{padding:18px;background:#14363b;color:#f9fcf9;border-radius:10px;font-weight:600}label{display:inline-block;margin:18px 12px 8px 0}
select{font:inherit;padding:6px;border:1px solid #90a6a4;border-radius:5px;color:inherit;background:white}
small,footer{color:#455f63}#total{margin:0 0 14px}details{border:1px solid #d2dcd9;border-radius:8px;background:white;margin:8px 0}
summary{display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr;gap:10px;align-items:center;cursor:pointer;padding:13px 16px}
summary strong:before{content:"＋ ";color:#34736f}details[open] strong:before{content:"− "}summary:hover,details[open] summary{background:#edf4ef}
.gain{color:#096342;font-weight:700}.lost{color:#a23620;font-weight:700}
section,details p{margin:14px 16px}section p{margin:2px 0}section{border-left:4px solid #cfa856;padding-left:12px}
table{border-collapse:collapse;width:calc(100% - 32px);margin:10px 16px;text-align:right}th,td{padding:6px 3px;border-bottom:1px solid #dee6e4}
tr>:first-child{text-align:left}footer{overflow-wrap:anywhere;font-size:12px;margin:24px 0}
@media(max-width:600px){body{font-size:14px}summary{grid-template-columns:repeat(3,1fr);gap:6px;padding:10px}summary strong{grid-column:span 2}table{font-size:13px}}
</style>
<small>雾河战记　/　独立开发图　/　冻结模型 12</small>
<h1>招募改雇英雄，哪些对局变了？</h1>
<aside id="score"></aside>
<p>同图轮换所有席位，其余各方使用 V13.12。每席从开局打完。第一笔替换前的命令与基准完全一致。第二笔起的原定招募由改变后的局面决定。地图与席位从 0 编号。</p>
<label>对局人数　<select id="size"><option value="0">全部</option><option value="2">双人</option><option value="3">三人</option><option value="4">四人</option></select></label>
<label>相对基准　<select id="mode"><option value="all">全部记录</option><option value="gain">救回</option><option value="lost">丢失</option><option value="same">胜负未变</option><option value="timeout">新方案超时</option><option value="none">未触发</option></select></label>
<p id="total" aria-live="polite"></p><main id="list"></main>
<footer>顶部胜率差按人数统计。下方可以再按结果筛选。区间按人数分层，对整张地图重复抽样一万次。超时计未胜。<p id="source"></p></footer>
<script>(${browse.toString()})(${JSON.stringify(data).replaceAll('<','\\u003c')})</script></html>\n`
}
export function review(verify=false){
  const data=collect(),html=render(data)
  if(!verify&&!existsSync(path))writeFileSync(path,html,{flag:'wx'})
  assert.equal(readFileSync(path,'utf8'),html)
  return {path,records:data.records.length,hash:digest(html)}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(review(v.verify)))
}
