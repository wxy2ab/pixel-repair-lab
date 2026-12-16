// Standalone, deterministic snapshot. No fetch is needed when opened via file://.
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[c])
const label=(zh,en)=>`<span lang="zh">${escape(zh)}</span><span lang="en">${escape(en)}</span>`
const valid=n=>Number.isSafeInteger(n)&&n>=0
const count=n=>valid(n)?String(n):'—'
const rate=n=>Number.isFinite(n)?n.toFixed(2):'—'
const model=n=>n===0?'V13.12':valid(n)?'#'+n:'—'
const path=n=>'stage-'+String(n).padStart(6,'0')+'/'
const phases={
  search:['搜索策略','Searching for strategies'],fit:['训练模型','Fitting the model'],
  arena:['同图对战评测','Evaluating matches'],ready:['准备就绪','Ready'],
  paused:['已暂停','Paused'],stopped:['已停止','Stopped'],error:['运行异常','Error']
}
const reasons={
  initial:['从 V13.12 开始','Starting from V13.12'],running:['正在执行','Running'],
  'stage-limit':['达到本次阶段上限','Stage limit reached'],manual:['手动暂停','Paused manually'],
  error:['训练出现错误，请检查日志','Training error. Check the log.'],
  wins:['胜率提升通过检验','Win rate improved reliably'],
  score:['对局得分提升通过检验','Match score improved reliably'],
  'insufficient-maps':['独立地图数量不足','Too few independent maps'],
  'duplicate-pair':['检测到重复对照','Duplicate pair detected'],
  'more-timeouts':['超时次数增加','More timeouts'],'slower-attacks':['进攻频率下降','Slower attack rate'],
  uncertain:['尚无充分证据表明候选更强','Insufficient evidence of an improvement'],
  promoted:['已晋级，继续搜索','Promoted. Continuing the search.'],
  collecting:['继续收集对局数据','Collecting more matches'],
  oscillating:['多轮结果持续震荡','Repeated swings in results'],
  plateau:['多轮未见明显提升','No clear improvement over several stages'],
  regressing:['多轮表现退步','Repeated declines in performance']
}
const describe=(dict,key)=>Object.hasOwn(dict,key)?label(...dict[key]):escape(key)
function points(delta){
  const amount=Math.abs(delta)*100
  const text=amount>0&&amount<.01?'&lt;0.01':amount.toFixed(2)
  return (delta<0?'−':delta>0?'+':'')+text
}

function trend(delta,scale){
  if(!Number.isFinite(delta))return '<span></span><span>—</span>'
  const width=(Math.abs(delta)/scale*50).toFixed(3)
  return `<span class="axis" aria-hidden="true"><i style="width:${width}%"></i></span>
    <strong>${points(delta)}</strong>`
}

function stage(row,scale,latest){
  const trial=row.planner?.test
  const {stage:n,promote,reason,delta,deltaCI}=row
  const interval=Array.isArray(deltaCI)&&deltaCI.length===2&&deltaCI.every(Number.isFinite)?
    ` · ${label('胜率差 95% 区间','95% interval for win-rate change')} [${deltaCI.map(points).join(', ')}]`:''
  const files=valid(n)&&n>0?`<nav>
    <a href="${path(n)}summary.json">${label('评测记录','Results')} ↗</a>
    <a href="${path(n)}model.json">${label('候选模型','Candidate model')} ↗</a></nav>`:''
  const sameMap=(title,pair,format=count)=>`<tr><th scope="row">${title}</th>
      <td>${format(pair?.[0])}</td><td>${format(pair?.[1])}</td></tr>`
  const search=[
    [row.maps,'训练地图','Training maps'],[row.branches,'试走分支','Branches'],
    [row.improved,'找到改进','Improvements'],[row.examples,'训练样本','Examples']
  ]
  return `<details${latest?' open':''}>
    <summary class="${delta<0?'loss':delta>0?'gain':'even'}">
      <b>#${count(n)}</b>${trend(delta,scale)}
      <span class="${promote?'up':'held'}">${promote?label('晋级','Promoted'):label('未晋级','Held')}</span>
    </summary>
    <div class="detail">
      <p>${describe(reasons,reason)} · ${label('评测地图','Evaluation maps')} ${count(row.evalMaps)}${interval}</p>
      <div class="split"><table>
        <thead><tr><th scope="col">${label('同图对照','Paired results')}</th>
        <th scope="col">${label('原模型','Previous')}</th><th scope="col">${label('候选','Candidate')}</th></tr></thead>
        <tbody>${sameMap(label('胜场','Wins'),row.wins)}
        ${sameMap(label('超时','Timeouts'),row.timeouts)}
        ${row.score?sameMap(label('对局均分','Mean score'),row.score,rate):''}
        ${sameMap(label('每回合进攻','Attacks per turn'),row.attacks,rate)}</tbody>
      </table><dl>${search.map(([k,zh,en])=>`<div><dt>${label(zh,en)}</dt><dd>${count(k)}</dd></div>`).join('')}</dl></div>
      ${valid(row.originalWins)&&valid(row.revisedWins)?`<p>${label('同一批训练图，复盘前后胜场','Training wins before and after replay search')}　${row.originalWins} → ${row.revisedWins}</p>`:''}
      ${trial?`<p>${label('搜索器对照','Planner comparison')} · ${count(trial.maps)} ${label('张地图，等额搜索预算','maps, equal search budget')} ·
        ${label('胜场','Wins')} ${count(trial.base.wins)} → ${count(trial.candidate.wins)} ·
        ${describe(reasons,trial.reason)} · ${label('当前搜索器','Active planner')} ${row.planner.active?'#'+count(row.planner.active):label('初始','Initial')}</p>`:''}
      <footer><span>${label('评测后在用','Active after evaluation')} <b>${model(row.champion)}</b></span>${files}</footer>
    </div>
  </details>`
}

export function render(status){
  const {name,stage:n,champion,stale,patience,phase,done,total,reason}=status
  const records=[...(status.history??[])].sort((a,b)=>b.stage-a.stage)
  const promoted=records.filter(r=>r.promote).length
  const scale=records.reduce((m,r)=>Number.isFinite(r.delta)?Math.max(m,Math.abs(r.delta)):m,.0001)
  const current=valid(champion)&&champion>0?
    `<a href="${path(champion)}model.json">${model(champion)} ↗</a>`:model(champion)
  const progress=valid(total)&&total>0&&valid(done)?
    `<div class="row"><progress max="${total}" value="${Math.min(done,total)}" aria-labelledby="phase"></progress>
      <b>${done} / ${total}</b></div>`:''
  const metrics=[
    [current,'当前模型','Active model'],[records.length,'已完成阶段','Completed stages'],
    [promoted,'晋级次数','Promotions'],[count(stale)+' / '+count(patience),'连续未晋级','Stages without promotion']
  ]
  return `<!doctype html>
<html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mistvale · ${escape(name)}</title>
<style>
*{box-sizing:border-box}
html{color-scheme:dark;background:#101e29;color:#ecf1f2;font:16px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
html[lang="zh"] span[lang="en"],html[lang="en"] span[lang="zh"]{display:none}
body{max-width:980px;margin:auto;padding:clamp(12px,4vw,38px);overflow-wrap:anywhere}
header,nav,.row,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header{color:#f6d49c;font-weight:700;letter-spacing:.12em;font-size:.82rem}
a,.up,.gain strong{color:#86e2c1}a{padding:8px 0;text-underline-offset:4px}
button{color:#edf6fa;font:500 .9rem system-ui;background:#1b3243;border:1px solid #56758a;border-radius:7px;min-height:42px;padding:6px 12px}
button,summary{cursor:pointer}button:hover,summary:hover{background:#244358}
h1{font-size:clamp(1.65rem,4vw,2.3rem);line-height:1.3;margin:20px 0 6px}
h2{font-size:1.18rem;line-height:1.4;margin:0}
p,dt,.held,footer{color:#b4cbd8}p{margin:6px 0 14px;font-size:.93rem}
section,details{background:#192f40;border:1px solid #354f63;border-radius:11px}
section,.detail{padding:clamp(12px,2vw,20px)}
section{margin:22px 0 28px;background:linear-gradient(120deg,#203c4e,#162c3b)}
section h2{color:#ffdda4}section p:last-child{margin-bottom:0}
progress{flex:1 1 100px;min-width:0;height:14px;accent-color:#85dec4}
dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin:0;gap:12px}
dt{font-size:.88rem}dd{margin:2px 0 0;font-weight:700;font-size:1.24rem}
section dl{margin-top:18px;padding-top:14px;border-top:1px solid #435d6f;grid-template-columns:repeat(4,minmax(0,1fr))}
details{margin:8px 0}
summary{display:grid;grid-template-columns:4.5rem 1fr 5rem 5.4rem 1rem;align-items:center;gap:12px;list-style:none;padding:14px 16px;border-radius:10px}
summary::-webkit-details-marker{display:none}
summary strong,summary .up,summary .held{text-align:right}
summary:after{content:'+';font-size:1.1rem;color:#c8dbe9;text-align:center}details[open] summary:after{content:'−'}
.loss strong{color:#ffb39b}.axis{height:8px;position:relative;border-radius:9px;background:#0e202e}
.axis:after{content:'';position:absolute;left:50%;top:-3px;height:14px;width:1px;background:#a3bccb}
.axis i{position:absolute;left:50%;height:100%;background:#70cfb4;border-radius:0 9px 9px 0}
.loss i{left:auto;right:50%;background:#f89e86;border-radius:9px 0 0 9px}
.detail{border-top:1px solid #354f63}.detail p{margin-top:0}
.split{display:grid;grid-template-columns:1.5fr 1fr;align-items:center;gap:24px}
table{table-layout:fixed;border-collapse:collapse;width:100%;font-size:.93rem}
th,td{padding:5px 2px;text-align:right;border-bottom:1px solid #324e61}
th{color:#cbdae2;font-weight:500}th:first-child{text-align:left;width:42%}
footer{margin-top:15px;font-size:.9rem}footer b{color:#ecf1f2}
@media(max-width:670px){
section dl{grid-template-columns:repeat(2,minmax(0,1fr))}
.split{grid-template-columns:minmax(0,1fr);gap:14px}
summary{grid-template-columns:3.6rem minmax(0,1fr) 4rem 4.2rem .85rem;gap:4px;font-size:.82rem;padding:10px 8px}
table{font-size:.83rem}footer,nav{gap:8px}td,th{padding:6px 1px}
}
</style></head>
<body><header>MISTVALE · V13<nav><button id="reload">${label('刷新','Reload')}</button><button id="lang">${label('English','中文')}</button></nav></header>
<main><h1>${label('自动训练进度','Training progress')}</h1>
<p>${escape(name)}</p>
<section><div class="row"><h2 id="phase">${describe(phases,phase)}</h2>
  <b>${label('阶段','Stage')} ${count(n)}</b></div>
  ${reason&&reason!=='running'?`<p>${describe(reasons,reason)}</p>`:''}
  ${progress}
  <dl>${metrics.map(([value,zh,en])=>`<div><dt>${label(zh,en)}</dt><dd>${value}</dd></div>`).join('')}</dl>
</section>
<h2>${label('各阶段胜率变化','Win rate by stage')}</h2>
<p>${label('按最新阶段排序。胜率差为候选减原模型，单位为百分点。展开查看同图对照。','Newest first. Values show candidate minus previous win rate in percentage points. Expand a stage for paired results.')}</p>
${records.map((row,i)=>stage(row,scale,i===0)).join('')||`<p>${label('首轮评测完成后显示记录。','Results will appear after the first evaluation.')}</p>`}
<p>${label('刷新页面可查看已保存的最新进度。','Reload to view the latest saved progress.')}</p></main>
<script>
{
  const root=document.documentElement
  root.lang=location.hash==='#en'?'en':'zh'
  document.getElementById('lang').onclick=()=>{
    root.lang=root.lang==='zh'?'en':'zh'
    location.hash=root.lang
  }
  document.getElementById('reload').onclick=()=>location.reload()
}
</script></body></html>
`
}
