// Local, self-contained report. All figures come from the audited rows.
import {json,panel} from './mistvale-v138-maps.mjs'
import {output} from './mistvale-parallel.mjs'
const a=json('evaluation'),controls=json('control/summary'),repair=json('repair/summary')
const transfer=controls.transfer,opening=json('control/opening')
const k=json('fit/3').weights.epoch
const samples=Array.from({length:k},(_,i)=>json('train/'+(i+1)))
const sum=key=>samples.reduce((n,r)=>n+r[key],0)
const cohorts={fresh:'新图合计',random:'随机组合',shift:'全雾限次全歼',tide:'海族四方专项',mirror:'直接对阵固定援军',history:'旧图回归'}
const splits={all:'全部',duel:'双人',three:'三方',four:'四方',tide4:'海族四方'}
const actors={reserve:'固定援军',levy:'灵活招募',guard:'护主与招募',battery:'远程补员',intercept:'提前拦截',march:'远征转场',finish:'集火与追击'}
const traces=['random','shift'].flatMap(k=>panel(k+'/final')).map(t=>t.trace.filter(h=>h.round>=5))
const switches=traces.filter(t=>new Set(t.map(h=>h.name)).size>1).length
const labels=Object.entries(actors).map(([name,title])=>[title,traces.filter(t=>t.some(h=>h.name===name)).length])
const source=Object.fromEntries(Object.keys(cohorts).map(k=>[k,a[k]]))
const data=JSON.stringify(source,(key,value)=>key==='matched'?undefined:value)
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>雾河战记 · V13.8 潮变版对战报告</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#ebf5f6;background:#101c26;font:16px/1.65 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:960px;margin:auto;padding:36px 18px}h1,h2{line-height:1.35;color:#ffe0a2}h2{font-size:1.17rem;margin-top:1.7em}
p{color:#bed1d7}small{color:#92dbc8}button{font:inherit;color:#d3e2ef;border:1px solid #547083;background:#1e3442;border-radius:8px;min-height:44px;padding:5px 10px;margin:0 5px 7px 0;cursor:pointer}
button[aria-pressed=true]{background:#ffd895;color:#14232a;border-color:#ffd895}button:disabled{display:none}
article{background:#1a2c39;border:1px solid #385363;border-radius:14px;padding:16px;margin-top:15px}
b{color:#fff0bd}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.stats strong{font-size:clamp(1.12rem,4vw,2rem);display:block;color:#90e4cb}
table{width:100%;text-align:right;border-collapse:collapse;font-size:clamp(.76rem,2.7vw,1rem)}
th,td{padding:9px 2px;border-bottom:1px solid #36525f}th:first-child,td:first-child{text-align:left}
.bar{display:flex;overflow:hidden;border-radius:6px;height:13px;background:#a88681;margin:6px 0 14px}.bar i{background:#61cdb1}.bar em{background:#ffd18a}
@media(max-width:520px){main{padding:20px 10px}article{padding:12px}.stats{gap:8px;font-size:.88rem}}
</style><main>
<small>雾河战记　/　超级托管　/　V13.8</small>
<h1>潮变版对战报告</h1>
<p>前三轮在 ${sum('maps')} 张地图上完成 ${sum('episodes')} 次对局及分支，记录 ${sum('decisions')} 次多回合决策。随后在另外 ${repair.maps} 张地图上进行两轮残局回查。下方新图均未参与训练。胜率按全部出场席位计算，超时保留在分母内。</p>
<nav id="cohort"></nav><nav id="split"></nav>
<article aria-live="polite" id="results"></article>
<h2>从残局逐步往前找，能多赢多少</h2>
<p>下面三行都在同一批训练图上，搜索可以反复读档。第一行是各轮开局时的模型。后两行展示搜索保留的最佳结果，只代表这批图上能够找到的路线。</p>
<table><tr><th>训练路线</th><th>胜</th><th>超时</th><th>优势超时</th></tr>
${[['初次对战',repair.root],['只试最后一次决策',repair.lastOnly],['继续向前查找',repair.best]].map(([name,r])=>
 '<tr><td>'+name+'</td><td>'+r.wins+'</td><td>'+r.timeouts+'</td><td>'+r.majorityTimeouts+'</td></tr>').join('')}</table>
<p>共 ${repair.maps} 张随机图。${repair.trials.trials} 次替换中，${repair.trials.accepted} 次严格提高分数，${repair.multipleRepairs} 张图先后采纳了多次改进。向前回查后又多赢 ${repair.afterBacktracking.net} 场。</p>
<h2>新地图上只走一遍</h2>
<p>同一批 ${transfer.before.games} 席，搜索训练前赢 ${transfer.before.wins} 席，搜索训练后赢 ${transfer.after.wins} 席。新赢 ${transfer.paired.all.gained} 席，丢掉 ${transfer.paired.all.lost} 席，胜率变化 ${transfer.paired.all.gapPP} 个百分点，95% 区间为 ${transfer.paired.all.gapCI?.join(' 至 ')} 个百分点。整局超时从 ${transfer.before.timeouts} 场变为 ${transfer.after.timeouts} 场。</p>
<h2>开局改动是否影响双人局</h2>
<p>主评测的双人对抗中，回查训练前后分别赢 ${transfer.paired.duel.previousWins} 和 ${transfer.paired.duel.wins} 席。为检验开局变化的影响，另抽 30 张经营图和 30 张战争图进行双人换位复测。接敌切换组看见敌方部队后才使用回查后的评分。三组对手均为 V13.5。</p>
<table><tr><th>额外复测</th><th>总胜局 / 120</th><th>经营 / 60</th><th>战争 / 60</th><th>超时</th></tr>
${[['回查前','pre'],['回查后','final'],['接敌切换','contact']].map(([name,k])=>
 '<tr><td>'+name+'</td><td>'+opening.all[k].wins+'</td><td>'+opening.city[k].wins+'</td><td>'+opening.war[k].wins+'</td><td>'+opening.all[k].timeouts+'</td></tr>').join('')}</table>
<p>接敌切换相对回查后全程托管的胜率差为 ${opening.all.contactVsFinal.gapPP} 个百分点，95% 区间为 ${opening.all.contactVsFinal.gapCI?.join(' 至 ')} 个百分点。此复测单独列出，未用于更新权重。</p>
<h2>只用一套新战术，结果会怎样</h2>
<p>从随机组合中每种人数取前 12 张图，共 36 图 108 席。保持地形、开局和 V13.5 对手相同，两组单一战术从第 5 回合起一直执行到终局。</p>
<table><tr><th>指挥方式</th><th>胜</th><th>超时</th><th>优势超时</th></tr>
${Object.entries({reserve:'第 16 回合援军',levy:'始终灵活招募',guard:'始终护主与招募',unrepaired:'搜索训练前',final:'V13.8 潮变版'}).map(([k,t])=>{
 const r=controls[k].score
 return '<tr><td>'+t+'</td><td>'+r.wins+'</td><td>'+r.timeouts+'</td><td>'+r.majorityTimeouts+'</td></tr>'
}).join('')}</table>
<h2>新图中实际选择的战术</h2>
<p>486 席中，有 ${switches} 席在第 5 回合起至少切换过一次战术。每席可以选用多种战术，选择不保证每次都能执行。下表按选过该战术的席位数统计。</p>
${labels.map(([label,count])=>label+'　'+count+'<div class="bar"><i style="width:'+count/4.86+'%"></i></div>').join('')}
<p>优势超时指终局己方兵力的总生命值超过所有对手之和。已出局的席位也可能因其他玩家未分胜负而记录整局超时。差值区间按地图分组重采样，跨过零时不足以确认稳定领先。历史回归沿用旧对照，旧版迷雾英雄商店的可用性检查有差异。</p>
</main><script>
const data=${data},cohorts=${JSON.stringify(cohorts)},splits=${JSON.stringify(splits)}
let c='fresh',s='all'
const by=id=>document.getElementById(id)
function tabs(k,items,change){
 for(const [id,name] of Object.entries(items)){
   const b=document.createElement('button')
   b.textContent=name
   b.dataset.key=id
   b.onclick=()=>{change(id);render()}
   by(k).append(b)
 }
}
tabs('cohort',cohorts,id=>{c=id;s='all'})
tabs('split',splits,id=>s=id)
function render(){
 for(const b of document.querySelectorAll('button')){
   const id=b.dataset.key,sub=b.parentNode.id==='split'
   b.disabled=sub&&!data[c][id]
   b.setAttribute('aria-pressed',String(id===(sub?s:c)))
 }
 const g=data[c][s],t=g.final,d=g.vsFixed||g.vsBase
 const rival=c==='mirror'?'固定援军':'V13.5'
 let html='<small>'+cohorts[c]+'　/　'+splits[s]+'　/　对手 '+rival+'</small>'
 html+='<div class="stats"><span><strong>'+t.wins+' / '+t.games+'</strong>潮变版胜局</span><span><strong>'+t.rate+'%</strong>胜率</span><span><strong>'+t.timeouts+'</strong>整局超时</span></div>'
 html+='<p>同图同席位比较</p><table><tr><th>策略</th><th>胜率</th><th>胜</th><th>超时</th><th>优势超时</th></tr>'
 for(const [key,title] of [['base',rival],['fixed','固定援军'],['final','V13.8']]){
   const r=g[key]
   if(r)html+='<tr><td>'+title+'</td><td>'+r.rate+'%</td><td>'+r.wins+'</td><td>'+r.timeouts+'</td><td>'+r.majorityTimeouts+'</td></tr>'
 }
 html+='</table><p>与同席位的固定援军相比，新赢 <b>'+d.gained+'</b> 席，丢掉原胜 <b>'+d.lost+'</b> 席。胜率变化 '+d.gapPP+' 个百分点'+(d.gapCI?'，95% 区间为 '+d.gapCI.join(' 至 ')+' 个百分点':'')+'。</p>'
 html+='<p>原有超时中，'+d.rescued+' 席转为胜局，'+d.defeated+' 席转为失败，其余仍超时。另有 '+d.added+' 席新增超时。当前超时中有 '+t.activeTimeouts+' 席仍在场。</p>'
 by('results').innerHTML=html
}
render()
</script></html>\n`
output(new URL('../release/Mistvale-V13.8.html',import.meta.url),html)
