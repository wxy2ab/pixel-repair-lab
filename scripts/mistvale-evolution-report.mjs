// Reuse the frozen V13 report's offline controls, paired estimates, intervals
// and expandable history. No file reads or external dependencies at render time.
import {render as snapshot} from './mistvale-v13-auto-report.mjs'

const text=(zh,en)=>`<span lang="zh">${zh}</span><span lang="en">${en}</span>`
const valid=n=>Number.isSafeInteger(n)&&n>=0
const count=n=>valid(n)?n.toLocaleString('en-US'):'—'
const percent=x=>(x*100).toFixed(1)+'%'
const compact=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1})
const why={
  explore:['探索新的整局策略','Exploring new game plans'],
  timeout:['新增超时多于消除的超时，优先调整建设和征募规模。','More games began timing out than stopped. Adjust construction and army size.'],
  tempo:['进攻频率下降，尝试更早征募并调整雇佣上限。','Attack frequency fell. Try earlier recruitment and adjust the hiring limit.'],
  transfer:['新图上失去的胜局多于新增胜局，提高模型更换门槛。','More wins lost than gained on fresh maps. Use stricter model selection.'],
  uncertain:['尚无明确优势，继续比较新的整局策略。','No clear advantage yet. Compare new game plans.']
}
const trends={
  collecting:['积累对局','Collecting games'],promoted:['已晋级','Promoted'],
  oscillating:['表现震荡','Fluctuating'],regressing:['持续退步','Declining'],plateau:['进展停滞','Plateau']
}
const profiles={strict:['严格','Strict'],balanced:['均衡','Balanced']}
const searches={focused:['集中搜索','Focused'],diverse:['多样化搜索','Diverse']}
const causes={
  defeat:['被击败','Defeats'],'ahead-at-timeout':['生命值领先时超时','Timeouts with a majority of HP'],
  'out-before-timeout':['出局后超时','Timeouts after elimination'],
  'contested-timeout':['其余超时','Other timeouts']
}
const label=(dict,k)=>Object.hasOwn(dict,k)?text(...dict[k]):'—'
const metric=(value,zh,en)=>`<div><dt>${text(zh,en)}</dt><dd>${value}</dd></div>`
function diagnosis(d){
  if(!d)return ''
  const cycles=valid(d.cycle)&&d.cycle>0?' · '+text('已连续 '+count(d.cycle)+' 个观察周期未晋级',
    'Review periods without promotion '+count(d.cycle)):''
  return `<section class="diagnosis">
    <h2>${text('停滞诊断与自动调整','Diagnosis and automatic adjustments')}</h2>
    <p>${label(trends,d.trend)}${cycles} · ${label(why,d.reason)}</p>
    <dl>${metric(label(profiles,d.profile),'实战模型筛选','Player selection')}
      ${metric(label(searches,d.search),'候选搜索器','Search challenger')}
      ${metric(count(d.variants),'整局策略数','Game plans')}
      ${metric(count(d.plannerStale),'搜索器未晋级阶段','Stages since planner promotion')}</dl>
  </section>`
}

const styles=`
.links{justify-content:flex-start;font-size:.9rem;gap:8px 20px}
.diagnosis{margin:14px 0}
.curves{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:14px 0 26px}
.curves figure{border:1px solid #354f63;border-radius:11px;background:#142a39;padding:14px;margin:0}
.curves figcaption,h3{font-size:1rem;font-weight:650;color:#ffdda4}
.curves svg{display:block;width:100%;font:14px system-ui;fill:#bfd0db}
.curves p{margin:4px 0 0;font-size:.86rem}
.legend{display:flex;flex-wrap:wrap;gap:3px 14px;font-size:.9rem;margin:6px 0 8px}
.ref{color:#f6d49c}.candidate{color:#86e2c1}
.diagnosis dd,.work dd{font-size:1rem}
.split{margin-bottom:12px}
.work{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:10px}
h3{margin:16px 0 5px}
.detail .links{border-top:1px solid #354f63;margin-top:8px}
@media(max-width:670px){.curves{grid-template-columns:minmax(0,1fr)}.work{grid-template-columns:repeat(2,minmax(0,1fr))}}
`

// Stages on the horizontal axis. A single committed stage is a point.
// Missing samples are not rendered as zero wins or zero work.
function plot(id,rows,series,limit,format){
  const x=i=>rows.length===1?203:Math.round(100*(52+302*i/(rows.length-1)))/100
  const y=v=>Math.round(100*(132-112*v/limit))/100
  const grid=[0,.5,1].map(t=>`<line x1="52" y1="${y(t*limit)}" x2="354" y2="${y(t*limit)}" stroke="#365164"/>
    <text x="45" y="${y(t*limit)+5}" text-anchor="end">${format(t*limit)}</text>`).join('')
  const axes=rows.map((r,i)=>(i===0||i===rows.length-1)?
    `<text x="${x(i)}" y="156" text-anchor="middle">#${r.stage}</text>`:'').join('')
  const marks=series.map(({values,ref})=>{
    const ink=ref?'#f6d49c':'#86e2c1'
    const line=values.length<2?'':`<polyline fill="none" stroke="${ink}" stroke-width="2.3"${ref?' stroke-dasharray="6 5"':''}
      points="${values.map((v,i)=>x(i)+','+y(v)).join(' ')}"/>`
    return line+values.map((v,i)=>values.length>40&&i!==values.length-1?'':
      `<circle cx="${x(i)}" cy="${y(v)}" r="${ref?5:3.2}" fill="${ink}"><title>#${rows[i].stage} · ${format(v)}</title></circle>`).join('')
  }).join('')
  return `<svg viewBox="0 0 384 164" role="img" aria-labelledby="${id}">${grid}${axes}${marks}</svg>`
}
function curves(records){
  const rows=records.toReversed()
  if(!rows.length||!rows.every(r=>valid(r.stage)&&r.stage>0))return ''
  const figures=[]
  if(rows.every(r=>valid(r.evalMaps)&&r.evalMaps>0&&[0,1].every(i=>valid(r.wins?.[i])&&r.wins[i]<=r.evalMaps))){
    const series=[0,1].map(i=>({ref:i===0,values:rows.map(r=>r.wins[i]/r.evalMaps)}))
    figures.push(`<figure><figcaption id="rates">${text('独立验收胜率','Held-out win rates')}</figcaption>
      <div class="legend"><b class="ref">┄ ${text('原模型','Previous')} ${percent(series[0].values.at(-1))}</b>
        <b class="candidate">━ ${text('候选','Candidate')} ${percent(series[1].values.at(-1))}</b></div>
      ${plot('rates',rows,series,1,v=>(v*100).toFixed(0)+'%')}
      <p>${text('每阶段用新图做同席位对照。上方数值为最近一阶段，训练图复盘另计。',
      'Fresh maps and matched seats at each stage. Labels show the latest stage. Training replays are excluded.')}</p></figure>`)
  }
  if(rows.every(r=>valid(r.work?.turns))){
    let sum=0
    const values=rows.map(r=>sum+=r.work.turns)
    if(valid(sum)&&sum>0)figures.push(`<figure><figcaption id="turns">${text('累计搜索回合','Cumulative search turns')}</figcaption>
      <div class="legend"><b class="candidate">${count(sum)} ${text('回合','turns')}</b></div>
      ${plot('turns',rows,[{values}],sum,n=>compact.format(n))}
      <p>${text('累计所有席位的行动回合。原局只计一次，含双方搜索器尝试过的全部分支。',
      'All seats across completed stages. Shared roots count once. Every branch by either planner counts.')}</p></figure>`)
  }
  return figures.length?`<div class="curves">${figures.join('')}</div>`:''
}

function detail(r){
  const {work:w,diagnosis:d,failure:f,stage:n}=r
  const pair=r.planner?.test?.work
  const files=valid(n)&&n>0?'stage-'+String(n).padStart(6,'0')+'/':null
  const load=w?`<h3>${text('训练搜索实际用量','Training search workload')}</h3>
    <dl class="work">${metric(count(w.branches),'双方分支','All branches')}${metric(count(w.actions),'动作','Actions')}
      ${metric(count(w.turns),'行动回合','Turns')}${metric(count(w.rounds),'轮次','Rounds')}</dl>`:''
  const contest=pair?`<p>${text('搜索器对照子集，原搜索器与挑战者实际动作','Planner subset, actual actions by incumbent and challenger')}
    ${count(pair.base)} / ${count(pair.candidate)} · ${text('按图计入评测','Scored within each map’s budget')}
    ${count(pair.baseUsed)} / ${count(pair.candidateUsed)} · ${text('每方预算合计','Total budget per side')} ${count(pair.ceiling)}</p>`:''
  const decisions=d?`<p>${text('本阶段设置','Stage settings')} · ${label(profiles,d.profile)} · ${label(searches,d.search)} ·
    ${text('整局策略数','Game plans')} ${count(d.variants)} ·
    ${r.programAccepted?text('已纳入候选模型','Included in the candidate'):text('沿用原整局策略','Previous game plan retained')}</p>`:''
  const failure=f?`<h3>${text('独立验收复盘','Held-out results')}</h3>
    ${r.unchanged?`<p>${text('候选与原模型的决策相同，复用同一场对局。','Policies were identical. Each match was played once.')}</p>`:''}
    <dl class="work">${metric(count(f.newWins),'新增胜局','Wins gained')}${metric(count(f.lostWins),'失去胜局','Wins lost')}
      ${metric(count(f.newTimeouts),'新增超时','New timeouts')}${metric(count(f.resolvedTimeouts),'消除超时','Timeouts resolved')}</dl>
    <p>${Object.entries(f.cases??{}).map(([k,v])=>label(causes,k)+' '+count(v?.count)).join(' · ')}</p>`:''
  const links=files?`<nav class="links">
    <a href="${files}plan.json">${text('策略方案','Game plans')} ↗</a>
    <a href="${files}planner.json">${text('搜索器候选','Planner candidate')} ↗</a>
    <a href="${files}maps.json">${text('地图清单','Map manifest')} ↗</a>
    <a href="${files}examples.json.gz" download>${text('训练样本','Training samples')} ↓</a>
  </nav>`:''
  return load+contest+decisions+failure+links
}

export function render(status){
  const records=[...(status.history??[])].sort((a,b)=>b.stage-a.stage)
  const show=['search','program','arena'].includes(status.phase)
  let base=snapshot(show?status:{...status,done:0,total:0})
  if(status.forked)base=base.replaceAll('>V13.12<','>'+text('导入模型','Imported model')+'<')
  let i=0
  const links=`<nav class="links">
    <a href="champion.json">${text('当前冠军','Current champion')} ↗</a>
    <a href="config.json">${text('实验配置','Configuration')} ↗</a>
    <a href="status.json">${text('状态记录','Saved status')} ↗</a>
  </nav>`
  return base.replace('MISTVALE · V13','MISTVALE · EVOLUTION')
    .replace('</style>',styles+'</style>')
    .replace('<h2 id="phase">program</h2>',`<h2 id="phase">${text('整局策略对照','Comparing full-game strategies')}</h2>`)
    .replace('</div>\n  <p>disk-space</p>','</div><p>'+text('可用磁盘空间不足','Low disk space')+'</p>')
    .replace(text('连续未晋级','Stages without promotion'),
      text('未晋级阶段 / 调整间隔','Stages held / adjustment interval'))
    .replace(text('各阶段胜率变化','Win rate by stage'),text('独立验收胜率差','Held-out win-rate change'))
    .replaceAll(text('试走分支','Branches'),text('原搜索器分支','Incumbent branches'))
    .replaceAll('replay search</span>　','replay search</span> ')
    .replace('</section>',()=>'</section>'+links+diagnosis(status.diagnosis)+curves(records))
    .replaceAll('<footer><span>',()=>detail(records[i++])+'<footer><span>')
}
