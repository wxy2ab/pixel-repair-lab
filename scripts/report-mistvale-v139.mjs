// Standalone HTML. Each panel contains the actual rotation denominators
// and its own map-clustered uncertainty, including timeouts as non-wins.
import {output} from './mistvale-parallel.mjs'
import {panel,json} from './mistvale-v139-data.mjs'
import {advantage} from './fit-mistvale-v139.mjs'
import {M} from './mistvale-v139-runtime.mjs'
const result=json('audit'),timing=json('control/timing'),model=json('fit/2')
const old=json('diagnosis').controlled,now=json('control/skills').controlled
const validation=model.validation
const choice=json('control/selection'),margins=choice.scores
const names={buff:'增益',debuff:'减益',heal:'治疗',pincer:'夹击',aura:'光环',screen:'掩护',crossfire:'策应',volley:'齐射'}
const groups={duel:'双人',three:'三方',four:'四方',tide4:'海族四方',fog:'全雾',strict:'限次',hard:'全雾严限',war:'战争',city:'经营',eliminate:'全歼',leaders:'领主'}
const teams=['人族','亡灵','精灵','矮人','海族','云翼']
const signed=x=>(x>0?'+':'')+Number(x.toFixed(1))
const ci=p=>p.gapCI?p.gapCI.map(signed).join(' 至 '):'样本不足或无变动'
const rows=(map,line)=>Object.entries(map).map(([k,name])=>'<tr><th scope="row">'+name+'</th>'+line(k).map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')
const table=(cols,body)=>'<table><thead><tr>'+cols.map(c=>'<th scope="col">'+c+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>'
const detail=(title,html)=>'<details><summary>'+title+'</summary>'+html+'</details>'
function score(key){
  const s=result[key],{base,final,greedy,matched,finalVsBase:d,finalVsGreedy:e}=s.all
  const u=final.usage,go=greedy.usage
  const section=g=>table(['分组','场次','潮变','强制','协同'],rows(g,k=>{
    const p=s[k]
    return [p.base.games,...[p.base,p.greedy,p.final].map(r=>r.rate+'%')]
  }))
  const diff=(label,p)=>`<p>相比${label}，协同版在相同席位多赢 ${p.gained} 场、丢掉 ${p.lost} 场。胜率差 <b>${signed(p.gapPP)}</b> 个百分点，95% 区间为 ${ci(p)}。</p>`
  return `<section id="${key}">
    <h2>${key==='head'?'直接对战 V13.8':'换对手至 V13.5'}</h2>
    <p>${d.maps} 张新图，轮换 ${d.games} 个席位。${key==='head'?'潮变这一行来自全员 V13.8 的同图自对弈。':'三种策略在相同地图和席位上各自面对 V13.5。'}</p>
    ${table(['策略','胜','负','超时','胜率'],rows({base:'潮变',greedy:'强制',final:'协同'},k=>{
      const r=s.all[k]
      return [r.wins,r.losses,r.timeouts,r.rate+'%']
    }))}
    <p>协同版胜率 <b>${matched.rate}%</b>，轮换后同席位对手胜率 <b>${matched.matchedRate}%</b>。每张多人地图的每个位置都让协同版扮演一次，其余轮次取这个位置对手的平均胜率。</p>
    ${diff('潮变版',d)}${diff('有配合就执行',e)}
    <p>潮变版的 ${base.timeouts} 场超时中有 ${d.rescued} 场转胜、${d.defeated} 场转负，另新增 ${d.added} 场超时。</p>
    <p>新增超时中，${d.winningToTimeout} 场原本获胜，${d.addedElimination} 场是全歼图，${d.addedInFog} 场为全迷雾。己方仍占全场一半以上 HP 的有 ${d.addedWithMajority} 场，敌方仅剩无领主残部的有 ${d.addedRemnantsOnly} 场。各条件可能重叠。</p>
    <h3>哪类对局有效</h3>
    ${section(groups)}
    <p class="note">限次指城镇操作、交易每回合都限一次。全雾严限还要求超大地图、全迷雾、全歼，各建设、训练和制作操作也限一次。各分组有重叠。</p>
    ${detail('按种族看胜率',section(Object.fromEntries(teams.map((name,i)=>['race'+i,name]))))}
    <h3>模型实际选了哪些配合</h3>
    <p>${u.offered} 个有候选的回合中，模型采纳 ${u.selected} 次（${u.adoption}%），完整下达 ${u.complete} 组指令。提前击杀和路线变化都可能中止后续动作。强制策略在自身遇到的 ${go.offered} 个机会中全部采用。</p>
    ${table(['配合','强制选择','模型选择','完整下达'],rows(names,k=>[go.byKind[k].selected,u.byKind[k].selected,u.byKind[k].complete]))}
    <p class="note">每局最多每回合尝试一组。模型对局共施法 ${final.skills} 次，包含常规行动。${base.skills===null?'这批自对弈只记录了整局指令摘要，未拆分每个席位的施法次数。':'同席位潮变版施法 '+base.skills+' 次。'}</p>
  </section>`
}
function examples(){
  const list=[]
  for(const k of ['train/1','train/2'])for(const t of panel(k))for(const g of t.groups)if(g.full){
    const [b,...xs]=g.rows
    for(const a of xs){
      const win=r=>+(r.result.winner===t.seat)
      const change=win(a)-win(b)
      if(change)list.push({t,g,b,a,change,value:advantage(a,b,t.seat)})
    }
  }
  return [1,-1].map(dir=>{
    const p=list.filter(e=>e.change===dir).sort((a,b)=>
      Number(b.a.x.sp>0)-Number(a.a.x.sp>0)||dir*(b.value-a.value))[0]
    if(!p)return ''
    const {t,g,b,a}=p
    const describe=r=>r.result.winner===t.seat?'胜':r.result.reason==='timeout'?'超时':'负'
    const line=r=>[r.first.hp,r.second.hp,r.second.enemy,describe(r)]
    return `<article><h3>${names[a.arm]} · ${describe(b)} → ${describe(a)}</h3>
      <small>种子 ${t.config.seed} · ${teams[t.config.races[t.seat]]} · 第 ${g.round} 回合</small>
      <p>${a.plan.map(o=>'#'+o.id+({move:'移动',skill:'施放「'+M.skills[o.skill]?.name.zh+'」',attack:'攻击 #'+o.target,order:'发出冲锋令'}[o.kind])).join(' → ')}</p>
      ${table(['分支','我方 1','我方 2','敌方 2','终局'],rows({base:'原计划',pair:'配合'},k=>line(k==='base'?b:a)))}
    </article>`
  }).join('')
}
const html=`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>雾河战记 · V13.9 协同版实测</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#101c26;color:#e3edf5;font:16px/1.7 system-ui,sans-serif;font-variant-numeric:tabular-nums}main{max-width:860px;margin:auto;padding:32px clamp(12px,4vw,32px);overflow-wrap:anywhere}
h1,h2,h3{line-height:1.4}h1,h2,b{color:#ffe1a0}h1{font-size:clamp(1.6rem,6vw,2.4rem);margin-top:6px}h2{font-size:1.26em;margin-top:2em}h3{font-size:1.05em;margin:1.7em 0 .6em}
p{color:#cadae6}small,summary{color:#87e4c8}.note{font-size:.92rem;color:#adbfcb}article{background:#192f40;border:1px solid #325066;border-radius:12px;padding:1em;margin:1em 0}article h3{margin-top:0}
button,summary{min-height:44px;cursor:pointer;font:inherit}button{background:#1d3548;color:#d9e9f6;border:1px solid #56738c;border-radius:10px;padding:7px 14px}button[aria-pressed=true]{background:#ffda93;color:#102130}nav{display:flex;flex-wrap:wrap;gap:8px}
table{border-collapse:collapse;width:100%;font-size:clamp(.75rem,3.35vw,1rem);text-align:right}td,th{padding:.6em 2px;border-bottom:1px solid #355063}th:first-child{text-align:left}th{font-weight:500}td:last-child{color:#93ead4;font-weight:600}
</style>
<main><small>雾河战记　/　大地图指挥　/　V13.9</small><h1>协同版实战记录</h1>
<p>先安排队友站位或施法，再由主攻手出击。协同版在每回合开始时计算这一组行动比潮变版原走法多带来的收益。强制策略用于对照，有正收益候选就按即时排序执行。</p>
<nav hidden><button aria-controls="head">对阵 V13.8</button><button aria-controls="transfer">对阵 V13.5</button></nav>
${score('head')}${score('transfer')}
<p class="note">超时计入分母。相同种子下的换位对局有关联，区间按地图聚类，按人数分层重抽 4,000 次。若区间跨零，当前数据尚不能确定提升。分组样本小，适合排查弱点。</p>
<h2>施法时机复测</h2>
<p>复用最初诊断的 24 张地图，去除领主阵亡后的残部回合。这些地图单独统计，不计入上面的胜率。</p>
${table(['版本','回合','施法','后续普攻','减益'],rows({v138:'潮变',v139:'协同'},k=>{
  const r=timing[k];return [r.turns,r.casts,r.before,r.debuffs]
}))}
<p class="note">后续普攻指施法后本回合还有己方普攻，仅反映次序，不能据此认定增益命中主攻手。</p>
<p>继续按技能来源和受益对象核对，进攻增益或削弱防御后，效果有效期间接上对应进攻的次数从 ${old.status.direct} 增至 ${now.status.direct}。治疗量从 ${old.heal.hp} 增至 ${now.heal.hp} HP。潮变版赢 ${old.wins} 局，协同版赢 ${now.wins} 局。</p>
<h2>同一局面，换一步会怎样</h2>
<p>从两轮训练的打完分支中各取一个转胜、丢胜的例子。两路从相同存档出发，随后交还给同一套 AI。列中的 1、2 指经过一轮、两轮反击后，数值为各方存活单位总 HP。对局提前结束时沿用终局值。</p>
${examples()}
<h2>搜索和训练</h2>
<p>${model.maps} 张随机地图，${model.states} 个实战节点，${model.all.pairs} 组配对。每轮使用新地图，次轮带上首轮模型。完整分支对照胜负，其余比较两轮内双方伤亡、存活兵力和领主状态。未出现可用配合的对局也保留。</p>
${table(['方案','对照数','正回报','负回报'],rows(names,k=>{
  const r=model.byKind[k];return [r.pairs,r.positive,r.negative]
}))}
<p class="note">训练对照中没有旷野弓骑专属的策应样本。推断可借用其他兵种的通用特征，另用六类目标检查行为。策应的实战强度仍需更多数据。</p>
<p>训练按整张地图分成 ${validation.folds} 折。对已试走的候选，强制选择的每节点平均增量为 ${validation.greedy.perState}，折外优选门槛为 ${validation.best.perState}。这是训练阶段的局面分数，实际胜负见上方换位对战。</p>
<h3>多次出手对整局的影响</h3>
<p>另取 ${margins.open.games} 张校准地图和 V13.8 对战，选择出手门槛。积极版在 ${choice.gained} 局中转胜，丢掉谨慎版的 ${choice.lost} 个胜局。按胜场优先、超时更少次之选用<b>${choice.pick==='open'?'积极':'谨慎'}门槛</b>。校准地图不参与最终评测。</p>
${table(['出手门槛','采用次数','胜场','超时'],rows({open:'积极',cautious:'谨慎'},k=>[margins[k].adopted,margins[k].wins,margins[k].timeouts]))}
<p class="note">启用方法　己方回合点村庄计数 12 次，再点金币 2 次。进入超级托管的大地图指挥，选择 V13.9 协同版。默认关闭。</p></main>
<script>
const buttons=[...document.querySelectorAll('nav button')]
function choose(b){for(const x of buttons){
  x.setAttribute('aria-pressed',String(x===b))
  document.getElementById(x.getAttribute('aria-controls')).hidden=x!==b
}}
for(const b of buttons)b.onclick=()=>choose(b)
document.querySelector('nav').hidden=false
choose(buttons[0])
</script></html>
`
output(new URL('../release/Mistvale-V13.9.html',import.meta.url),html)
