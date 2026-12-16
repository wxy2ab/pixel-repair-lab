// All figures are regenerated from archived controls and league records.
import {M} from './mistvale-v1310-runtime.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {output} from './mistvale-parallel.mjs'
import {json,panel} from './mistvale-v1310-data.mjs'
const audit=json('audit'),fit=json('fit/2'),hold=json('holdout'),drills=json('drills')
const reverse=json('confirmation')
const changed=panel('confirmation').flatMap(t=>t.groups).filter(t=>t.changed)
function conditional(key,field){
  const played=changed.filter(g=>g[key]!=='base')
  const samples=played.flatMap(g=>g.results)
  const loss=samples.reduce((n,t)=>n+Math.max(0,Math.min(48,t.base-t[field])),0)
  return [played.length,(loss/samples.length).toFixed(2)]
}
const names={base:'常规行动',crossfire:'策应',pincer:'夹击',buff:'增益',debuff:'减益',heal:'治疗',aura:'光环',screen:'掩护',volley:'齐射',focus:'集火'}
const table=(head,rows)=>'<table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
const signed=v=>(v>0?'+':'')+Number(v.toFixed(2))
const races=['人族','亡灵','精灵','矮人','海族','云翼']
const count=(a,f)=>a.filter(f).length
function describe(a){
  const name='#'+a.id
  if(a.kind==='order')return name+' 发出奋进令'
  if(a.kind==='move')return name+' 移至 ('+a.x+', '+a.y+')'
  if(a.kind==='attack')return name+' 攻击 #'+a.target
  return name+' 对 #'+a.target+' 施放'+M.skills[a.skill].name.zh
}
function examples(){
  const list=[],maps=[]
  for(const t of panel('holdout')){
    const map={n:t.groups.length,gain:0}
    maps.push(map)
    for(const g of t.groups){
    const [base,...options]=g.rows
    const old=options[M.v1310Pick(options,null)]??base
    const next=options[M.v1310Pick(options)]??base
    if(old===next)continue
    const record=r=>`<p><b>${names[r.kind]}</b>　${r.actions.map(describe).join(' → ')||'交给原指挥逻辑执行'}</p>`
    const rows=next.results.map((v,i)=>[i+1,old.results[i].score,v.score,signed(v.score-old.results[i].score)])
    const sum=rows.reduce((n,r)=>n+Number(r[3]),0)
    map.gain+=sum/rows.length
    list.push(`<article data-side="${Math.sign(sum)}"><small>种子 ${t.config.seed} · ${races[t.config.races[t.seat]]} · 第 ${g.round} 回合</small>
      <h3>V13.9</h3>${record(old)}<h3>V13.10</h3>${record(next)}
      ${table(['试走','V13.9','V13.10','差值'],rows)}</article>`)
    }
  }
  const random=rng('holdout-1310')
  const diff=Array.from({length:4000},()=>{
    let total=0,n=0
    for(let i=0;i<maps.length;i++){
      const m=random.pick(maps)
      total+=m.gain
      n+=m.n
    }
    return total/Math.max(1,n)
  }).sort((a,b)=>a-b)
  return {cards:list.join(''),lo:signed(diff[99]),hi:signed(diff[3900])}
}
const compare=examples()
function league(title,s){
  const {base,final,finalVsBase:p,matched:m}=s.all
  const labels={all:'全部',duel:'双人',three:'三方',four:'四方',tide4:'海族四方',eliminate:'全歼',fog:'全雾',hard:'全雾严限'}
  const lines=Object.entries(labels).map(([k,name])=>{
    const {base:b,final:f}=s[k]
    return [name,b.games,b.wins,f.wins,b.timeouts+' / '+f.timeouts]
  })
  return `<h3>${title}</h3>
  ${table(['场景','席位','旧版胜','新版胜','超时 旧 / 新'],lines)}
  <p>同图换位后，胜率从 ${base.rate}% 到 ${final.rate}%。差 ${signed(p.gapPP)} 个百分点，按地图分组抽样的 95% 区间为 ${p.gapCI?.join(' 至 ')??'样本不足'}。原超时对局中 ${p.rescued} 场转胜，${p.defeated} 场转负，另增 ${p.added} 场超时。</p>
  <p>新版在 ${final.usage.offered} 个有候选的回合中，选择 ${final.usage.selected} 组配合，完整下令 ${final.usage.complete} 次，提前击杀 ${final.usage.early} 次。轮换后同一位置对手胜率为 ${m.matchedRate}%。</p>
  <details><summary>查看各类配合的选择次数</summary>${table(['类型','旧版','新版','新版完整下令'],Object.entries(names).slice(1).map(([k,name])=>{
    const b=base.usage.byKind[k],f=final.usage.byKind[k]
    return [name,b.selected,f.selected,f.complete]
  }))}<p>这里只计主动选择的配合。常规指挥在其他环节也可能用上同类战术。</p></details>
  <details><summary>查看各族胜场</summary>${table(['种族','席位','旧版胜','新版胜'],races.map((r,i)=>{
    const g=s['race'+i];return [r,g.final.games,g.base.wins,g.final.wins]
  }))}</details>`
}
const effects=Object.keys(names).slice(1).map(k=>{
  const a=drills.rows.filter(r=>r.worthwhile&&r.kind===k)
  return [names[k],a.length,count(a,t=>t.v139.completed),count(a,t=>t.v1310.completed),
    count(a,t=>t.v139.observed)+' / '+count(a,t=>t.v1310.observed)]
})
const d=drills.summary
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>雾河战记 · 单回合合击报告</title>
<style>
*{box-sizing:border-box}body{background:#0e1c27;color:#e7f1f5;margin:0;font:16px/1.7 system-ui,sans-serif;font-variant-numeric:tabular-nums}main{max-width:860px;margin:auto;padding:32px clamp(12px,4vw,36px);overflow-wrap:anywhere}
h1,h2,b{color:#ffe1a3}h1,h2,h3{line-height:1.4}h1{font-size:clamp(1.5rem,4vw,2.25rem)}h2{font-size:1.25rem;margin-top:2em}h3{font-size:1rem;color:#9de1cf;margin-top:1.6em}p{color:#c5d7df}small,summary{color:#8fe2ce}
article{padding:14px 12px;background:#1a3041;border:1px solid #3f596e;border-radius:12px}article h3{margin:.8em 0 .2em}article p{margin-top:0}
button,select{font:inherit;max-width:100%;background:#203d50;color:#fff0c3;cursor:pointer;border:1px solid #4b6778;padding:6px 12px;border-radius:9px;min-height:44px}nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:1rem 0}summary{cursor:pointer;min-height:44px}
table{border-collapse:collapse;width:100%;text-align:right;font-size:clamp(.75rem,3.4vw,1rem)}th,td{padding:.5em 2px;border-bottom:1px solid #355165}th:first-child,td:first-child{text-align:left}td:last-child{color:#98e4d5}
</style><main>
<small>雾河战记　/　大地图指挥　/　V13.10</small>
<h1>合击版 · 单回合配合</h1>
<p>每个己方回合最多选一组配合。先看实际净收益，再看多次试走能否重复获益。旧版为 V13.9，新版为 V13.10。训练使用 ${fit.maps} 张图，其中 ${json('school').maps} 张是专门练习，实际采到 ${fit.states} 个决策点。</p>
<h2>同一局面重复四次</h2>
<p>另取 ${hold.maps} 张新图，采集 ${hold.states} 个决策点。两版在 ${hold.changes} 个节点选择不同。新版在至少三次试走中胜过旧版的有 <b>${hold.better}</b> 个，反过来的有 <b>${hold.worse}</b> 个。所有节点平均分差为 ${signed(hold.meanDelta)}。</p>
<p>以整张地图为单位重抽 4,000 次，平均分差的 95% 区间为 ${compare.lo} 至 ${compare.hi}。选招比较使用新版到达的局面。</p>
${table(['策略','采用次数','平均增量','平均亏损','每次采用亏损'],[hold.old,hold.now].map((r,i)=>[i?'合击':'协同',r.chosen,signed(r.mean),r.downside,(r.downside*r.states/r.chosen).toFixed(2)]))}
<p>增量相对不插入指定配合的常规行动。统计时将一次差异限制在 ±48，并按所有节点平均。放弃配合记零。平均亏损只计负差的绝对值，同样除以总节点数。下面的逐局表和直接分差保留原始分值。</p>
<details open><summary>查看两版选招不同的具体回合</summary>
<nav><select id="filter" aria-label="按分差筛选"><option value="all">全部</option><option value="1">新版较好</option><option value="-1">旧版较好</option><option value="0">打平</option></select><button id="prev">上一例</button><span id="counter" aria-live="polite"></span><button id="next">下一例</button></nav>
<div id="cases">${compare.cards}</div>
<p>只列配合动作，之后由常规指挥走完本回合。得分按敌方掉血减己方掉血计算，含治疗、击杀、战损、领主和技能值。双方每次从相同随机状态起步，出手次序变化也会影响后续掷骰。</p></details>
<h2>改由旧版走到测试局面</h2>
<p>另用 ${reverse.maps} 张随机地图。从 V13.9 的真实对局中抽取 ${reverse.states} 个局面，选招不同的 ${reverse.changes} 个各试十次。新版至少七次得分更高的有 <b>${reverse.sevenWins}</b> 个，旧版有 <b>${reverse.sevenLosses}</b> 个。</p>
<p>只统计这些选招不同的局面。新版在 ${reverse.positive} 个局面平均得分更高，${reverse.negative} 个更低。原始得分差为 ${signed(reverse.delta)}，相对常规行动的平均亏损变化为 ${signed(reverse.downsideDelta)}。两组测试的局面来源和重复次数不同，分开报告。</p>
${table(['改变选招的局面','实际采用','每次采用亏损'],[['V13.9',...conditional('first','old')],['V13.10',...conditional('next','now')]])}
<p>新版更常放弃指定配合。仅统计各自实际出手的样本，平均亏损没有下降。两版出手的局面也不同。</p>
<h2>独立战术练习</h2>
<p>${drills.rows.length} 个受控场景中，${d.v139.games} 个场景的参考配合净收益和增量均为正。下表把主动选中并下达完整指令与实际观察到的配合分开。底层策略自行实现的配合也计入最后一列。</p>
${table(['配合','样例','旧完成','新完成','观察 旧 / 新'],effects)}
<p>旧版击杀 ${d.v139.killed} 个目标，新版击杀 ${d.v1310.killed} 个。平均净收益分别为 ${d.v139.mean.net} 和 ${d.v1310.mean.net}。另有 ${drills.controls.v139.games} 个反例，包括技能值不足、没有指挥点、重复光环和施法代价过高。新版误选 ${drills.controls.v1310.selected} 次。</p>
<h2>完整对局</h2>
<p>每组 36 张图，轮换 108 个席位。超时计入胜率分母。全雾严限还要求超大地图、全歼、城镇操作与交易各限一次，各分组有重叠。置信区间跨零时，不能确定胜率已经提高。</p>
${league('对阵 V13.9 · 旧版列为同图自对弈',audit.head)}
${league('对阵 V13.5 · 两版轮流挑战相同对手',audit.transfer)}
</main>
<script>
const cards=[...document.querySelectorAll('article')],by=id=>document.getElementById(id)
let current=0
function show(step){
  const key=by('filter').value,visible=cards.filter(c=>key==='all'||c.dataset.side===key)
  current=visible.length?(current+step+visible.length)%visible.length:0
  for(const c of cards)c.hidden=c!==visible[current]
  by('counter').textContent=visible.length?(current+1)+' / '+visible.length:'无样例'
  by('prev').disabled=by('next').disabled=visible.length<2
}
by('prev').onclick=()=>show(-1)
by('next').onclick=()=>show(1)
by('filter').onchange=()=>{current=0;show(0)}
show(0)
</script></html>
`
output(new URL('../release/Mistvale-V13.10.html',import.meta.url),html)
