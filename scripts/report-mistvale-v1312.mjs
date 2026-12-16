import {M} from './mistvale-v1312-runtime.mjs'
import {json} from './mistvale-v1312-data.mjs'
import {output} from './mistvale-parallel.mjs'
const {previous:p,confirmation:e,pilot,exam,interim,league,recovered}=json('audit')
const samples=json('confirmation')
const {losses}=json('losses'),{games}=json('timeout'),fit=json('fit')
const n=x=>Number(x).toFixed(2)
const status=(v,zh)=>({
  out:zh?'已出局，整局超时':'Out before limit',win:zh?'胜':'Win',loss:zh?'负':'Loss',
  alive:zh?'在场超时':'Alive at limit',majority:zh?'血量过半仍超时':'Majority HP at limit',
  timeout:zh?'超时':'Timeout'
})[v]
function render(lang){
  const zh=lang==='zh',l=(x,y)=>zh?x:y
  const name=k=>M.skills[k]?.name[lang]??k
  const table=(headers,rows)=>`<div class="scroll" tabindex="0"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(a=>`<tr>${a.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
  const metrics=items=>{
    // The V13.11 branch archive predates offensive order counts.
    const attacks=items.every(([,g])=>Number.isFinite(g.shifts.attacks))
    const headers=l(['策略','施法','正收益','负收益','均分','中位数','平均亏损¹','敌方净失血差','己方净失血差'],
      ['Policy','Casts','Gains','Losses','Mean','Median','Downside¹','Enemy HP loss Δ','Ally HP loss Δ'])
    if(attacks)headers.push(l('进攻次数差','Attacks Δ'))
    return table(headers,items.map(([key,g])=>[key,g.n,g.positive,g.negative,n(g.raw),n(g.median),
      n(g.downside),n(g.shifts.hit),n(g.shifts.taken),...attacks?[n(g.shifts.attacks)]:[]]))
  }
  const pair=(before,after)=>[['V13.11',before],['V13.12',after]]
  const leagueTable=keys=>table(l(['对手','版本','胜 / 席次','超时','仍在场','血量过半','进攻','每回合进攻','增益后出手 / 增益'],
    ['Rival','Model','Wins / seats','Timeouts','Still active','Majority HP','Attacks','Per turn','Followed / buffs']),
  keys.flatMap(([title,k])=>pair(league[k].base,league[k].final).map(([model,t])=>{
    const u=t.usage,c=u.casts,total=u.attacks+c.byKind.attack
    return [title,model,t.wins+' / '+t.games,t.timeouts,t.activeTimeouts,t.majorityTimeouts,total,
      (total/u.turns).toFixed(3),c.followed.buff+' / '+c.byKind.buff]
  })))
  const a=e.sameCount,all=league.fresh.paired.all
  const action=k=>k==='direct'?l('直接进攻','Direct'):k==='same'?l('沿用','Unchanged'):l('另选','Switch to')+' '+name(k)
  const pos=t=>t.map+' · '+(t.seat+1)+' · T'+(t.round??t.turn)
  const describe=t=>t?name(t.skill)+' #'+t.caster+' → #'+t.striker+' vs #'+t.target:action('direct')
  const cards=losses.map((r,i)=>{
    const c=p.cases.find(t=>t.map===r.map&&t.seat===r.seat&&t.round===r.turn)
    const part={first:l('首击','Strike'),caster:l('施法者后续','Caster'),other:l('其余行动','Rest')}
    const d=r.delta
    return `<article data-kind="${r.kind}" data-main="${r.strongest}" data-action="${c.action==='same'?'same':'change'}">
      <div class="row"><b>#${i+1} · ${name(r.skill)}</b> <small>${pos(r)}</small></div>
      <p>${l('施法者','Caster')} #${r.cast.id} · ${l('主攻','Striker')} #${r.attack.id} → #${r.attack.target}</p>
      <div class="parts">${Object.entries(part).map(([k,v])=>`<span class="${r.strongest===k?'cost':''}">${v}<strong>${n(d[k])}</strong></span>`).join('')}</div>
      <p>${l('晋升回血差','Promotion HP Δ')} ${n(d.promotion)} · ${l('首击净伤差','First hit Δ')} ${n(d.immediate)}</p>
      <div class="row"><b>${action(c.action)}</b> <strong>${n(c.previous)} → ${n(c.current)}</strong></div>
      ${c.after&&c.action!=='same'?`<small>${describe(c.after)} · ${l('亏分','Losses')} ${c.after.losses}/10</small>`:''}</article>`
  }).join('')
  const filter=(key,list)=>`<select aria-label="${list[0][1]}" data-key="${key}">${list.map(([k,s])=>`<option value="${k}">${s}</option>`).join('')}</select>`
  return `<main lang="${lang}" ${zh?'':'hidden'}>
  <small>MISTVALE　/　V13.12</small>
  <h1>${l('增益值不值得放？','Is the buff worth the action?')}</h1>
  <p>${l('固定同一击和同一目标，比较先施法和直接出手。计算持续到本方回合结束，包含施法者放弃的进攻、治疗、击杀和晋升回血。','Hold the attack and target fixed. Compare casting first with striking directly through the end of the friendly turn, including the caster’s missed attacks, heals, kills and promotions.')}</p>
  <section><h2>${l('新地图上的增益判断','Buff choices on fresh maps')}</h2>
  <p>${l('最终复验','Final confirmation')} · ${e.maps} ${l('张独立地图','independent maps')} · ${e.turns} ${l('个随机进攻机会','sampled attacks')} · ${samples.branches} ${l('条试走分支','branches')}</p>
  <p>${l('每次都试走直接进攻和备选增益，各 8 次。此项单独比较增益，不与减益竞争。','Eight paired draws per direct attack and per buff option. Debuffs do not compete here.')}</p>
  ${metrics(pair(e.prior,e.final))}
  <p>${l('未施法时相对直接出手的收益为 0。每个进攻机会的平均分差','A direct attack adds zero. Mean change per opportunity')} <b>${n(e.delta)}</b> · ${l('按地图重采样的 95% 区间','95% interval resampling maps')} [${e.ci.map(n).join(', ')}]</p>
  <details><summary>${l('施法者还有哪些选择？','What else could the caster do?')}</summary>
  <p>${l('按施法前可见信息依次分组。优先记录可能晋升回血，其次是最佳备选攻击需要移动，再看其他攻击或治疗机会。每次施法只出现一次。','Groups use visible estimates before casting. A possible promotion takes precedence over a mobile attack, followed by other attacks or healing. Each cast appears once.')}</p>
  ${metrics(Object.entries({promotion:l('可能晋升','Promotion'),mobile:l('移动进攻','Move and hit'),
    other:l('其他攻疗','Attack or heal'),free:l('未找到攻疗','No alternative')})
    .flatMap(([k,title])=>pair(e.costs.prior[k],e.costs.final[k]).filter(([,g])=>g).map(([v,g])=>[title+' / '+v,g])))}
  </details>
  <h3>${l('相同施放次数下的排序','Ranking at equal cast count')}</h3>
  ${metrics([...pair(a.prior,a.final),[l('只看首击','Immediate'),a.immediate]])}
  <p>${l('此表按各自的预测分事后选前','Each policy ranks its top')} ${a.n} ${l('次。实战看不到未来机会，也没有施法配额。','opportunities retrospectively. Live play has no quota or access to later opportunities.')}</p>
  <details><summary>${l('第一轮发现的问题和调整','First pass and recalibration')}</summary>
  <p>${l('第一轮 96 张地图上的增益施放比旧版多 12 次，实际均分反而降低。随后补充 64 张训练图，单独惩罚重复失分。这批 96 张图保留为开发集，最终复验另用新图。','The first pass made 12 more casts on 96 maps but earned less per cast. We added 64 training maps and a penalty for repeated losses. These 96 development maps are separate from the final confirmation.')}</p>
  ${metrics([['V13.11',pilot.prior],[l('第一轮','First pass'),pilot.final],['V13.12',exam.final]])}
  </details>
  <details><summary>${l('各技能样本与计分方法','Skill samples and scoring')}</summary>
  ${metrics([...new Set([...Object.keys(e.oldSkill),...Object.keys(e.newSkill)])].flatMap(k=>pair(e.oldSkill[k],e.newSkill[k]).filter(([,g])=>g).map(([label,g])=>[name(k)+' / '+label,g])))}
  <p>${l('敌方净失血减我方净失血，击杀加 13，阵亡扣 16，领主额外加减 45，每净消耗 1 技能点扣 0.55。只统计分支开始时在场的单位。表内分数为相对直接出手的变化。¹ 平均亏损将每次施法的正分置零，再对全部施法求亏分的平均绝对值。','Enemy net HP loss minus allied net HP loss, +13 per kill, −16 per death, ±45 extra per lord, −0.55 per net SP spent. Only units present at the fork count. Scores are differences from direct play. ¹ Downside averages the negative part of each cast’s mean return over all casts.')}</p></details></section>
  <section><h2>${l('完整对局 · 同图换位','Full matches · Paired rotations')}</h2>
  ${leagueTable([['V13.11','head'],['V13.10','transfer'],[l('合计','Total'),'fresh']])}
  <p>${l('48 张地图轮换全部席位，只换被测席位的模型。进攻包括普通攻击与攻击技能。配对胜率差','48 maps with rotated seats. Only the evaluated seat changes. Attacks include offensive skills. Paired win-rate change')} ${all.gapPP} ${l('个百分点','pp')} · 95% ${all.gapCI?'['+all.gapCI.join(', ')+']':l('无可用区间','interval unavailable')}</p>
  <p>${l('第一轮也在这组地图上评估过，取得','The first pass used these rotations as well and recorded')} ${interim.fresh.final.wins} ${l('胜，','wins and ')}${interim.fresh.final.timeouts} ${l('个超时。','timeouts.')}</p>
  <details><summary>${l('哪些对局的结果变了？','Which results changed?')}</summary>
  ${table(l(['地图 · 席位','阵营数','V13.11','V13.12'],['Map · seat','Sides','V13.11','V13.12']),
    league.fresh.changes.map(t=>[t.seed+' · '+(t.seat+1),t.sides,status(t.prior,zh),status(t.current,zh)]))}
  <p>${l('超时按整局计算。自己出局后，其他阵营仍可能打到时限。','Timeouts refer to the entire match. Other teams can reach the turn limit after the evaluated player has been eliminated.')}</p></details>
  <details><summary>${l('旧对战地图复测','Historical rotations')}</summary>
  ${leagueTable([['V13.10','old-head'],['V13.9','old-transfer'],[l('合计','Total'),'history']])}</details></section>
  <section><h2>${l('为什么胜局和超时一起增加？','Why did wins and timeouts both rise?')}</h2>
  <p>${l('旧图上从 V13.10 换到 V13.11，43 个胜局全部保留，4 个负局和 3 个超时变成胜局。原 15 个超时中有 11 个仍超时、1 个转负，又有 6 个负局转超时，合计 17 个。下表跟踪这 6 局。','Going from V13.10 to V13.11, all 43 wins held. Four losses and three timeouts became wins. Of 15 timeouts, 11 remained and one became a loss. Six losses became timeouts, bringing the total to 17. Those six appear below.')}</p>
  ${table(l(['地图 · 席位','首个追加技能','V13.11','关闭追加增益','V13.12'],['Seed · seat','First assist','V13.11','Extra buffs off','V13.12']),
    games.map(g=>{
      const u=recovered.find(t=>t.seed===g.seed&&t.seat===g.seat)
      return [g.seed+' · '+(g.seat+1),name(g.all.casts[0].cast.skill),status(g.all.end.status,zh),
        status(g.modes.noBuff.end.status,zh),status(u.current==='timeout'&&u.out!=null?'out':u.current,zh)]
    }))}
  <p>${l('778224604 末六回合出手 39 次，前五回合没看见敌方领主。781947209 曾将领主打到 15 HP，之后五回合没有再攻击领主，最终回升到 93 HP。旧版去掉追加增益后这两局仍超时。','On 778224604 the team made 39 attacks in six turns but did not see the lord for the first five. On 781947209 a lord fell to 15 HP and recovered to 93 without being attacked for five turns. Both matches timed out with extra buffs disabled on V13.11.')}</p>
  <h3>${l('仅改变第一次不同的决策','Changing just the first disagreement')}</h3>
  ${table(l(['地图','回合','V13.12','撤销第一次改动','只保留第一次改动'],['Seed','Turn','V13.12','Undo first change','Keep first only']),
    json('contrast').map(t=>[t.seed,t.base.changes[0].round,...[t.base,t.undo,t.only].map(r=>
      status(r.reason==='timeout'?'timeout':r.winner===t.seat?'win':'loss',zh)+' · T'+r.rounds)]))}
  <p>${l('778224604 的第 15 回合，73 给 76 施加观星指引。撤销这一步后，73 改给 33 施法，最后落败。这是单一随机种子的结果。','On turn 15 of 778224604, unit 73 cast Guiding Star on 76. When that change was undone, 73 buffed 33 instead and the team lost. This is one fixed seed.')}</p></section>`+
  `<section><h2>${l('旧图复盘 · 39 个失分局面','Historical review · 39 losses')}</h2>
  <p>${l('35 例首击净伤提高，4 例持平。按最大亏分项分类，首击 2 例，施法者的后续行动 21 例，其余行动 16 例。26 例直接出手时施法者曾移动后攻击，另一个有重叠的 26 例少拿晋升回血。','First-hit damage improved in 35 cases and held in four. The largest cost came from the strike in two, the caster in 21 and the rest of the turn in 16. In 26 cases the caster could move and attack. In an overlapping 26 cases the team missed promotion healing.')}</p>
  ${metrics(pair(p.beforeBuff,p.afterBuff))}
  <p>${l('这里允许增益和减益竞争。下方依次列出地图种子、席位和回合，分项以指令发生次序拆分。恢复直接出手记为零。','Buffs compete with debuffs here. Cases show seed, seat and turn. Score components follow action order. Direct attacks score zero.')}</p>
  <p>${l('改为直接进攻','Switched to direct')} ${p.direct} · ${l('转正','Now positive')} ${p.positive} · ${l('仍亏分','Still negative')} ${p.cases.filter(t=>t.current<0).length} · ${l('新增失分','New losses')} ${p.newLosses.length}</p>
  <details><summary>${l('新增失分','New losses')} · ${p.newLosses.length}</summary>
  ${table(l(['地图 · 席位 · 回合','旧选择','旧分','新选择','新分'],['Seed · seat · turn','Prior','Score','New','Score']),
    p.newLosses.map(t=>[pos(t),describe(t.before),n(t.previous),describe(t.after),n(t.current)]))}</details>
  <div class="filters">
  ${filter('kind',[['',l('全部技能','All skills')],['buff',l('增益','Buff')],['debuff',l('减益','Debuff')]])}
  ${filter('main',[['',l('主要失分项','Any cost')],['first',l('首击','Strike')],['caster',l('施法者后续','Caster')],['other',l('其余行动','Rest')]])}
  ${filter('action',[['',l('全部选择','All choices')],['same',l('沿用','Same')],['change',l('已改变','Changed')]])}
  <output>39 / 39</output></div><div class="cards">${cards}</div></section>
  <footer>${fit.maps} ${l('张训练地图','training maps')} · ${fit.examples} ${l('个增益候选','buff candidates')} · 80 ${l('棵树','trees')} · ${fit.sha.slice(0,12)}</footer>
  </main>`
}
const html=`<!doctype html>
<html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>雾河战记 · V13.12 / Mistvale</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:clamp(12px,3vw,38px);max-width:1120px;background:#101c27;color:#e5edf1;font:16px/1.65 system-ui,sans-serif}
h1,h2,h3{line-height:1.35;color:#ffd997}h1{font-size:clamp(28px,5vw,48px)}h2{margin-top:0}p{max-width:86ch;color:#c2d5dd}
b,summary,output{color:#8ce0d1}summary,button,select{cursor:pointer}small,footer{color:#acbac5}
section{padding:24px 0;border-top:1px solid #47606d}.scroll{max-width:100%;overflow:auto;margin:.9em 0}table{border-spacing:0;width:100%;font-size:14px}
td,th{white-space:nowrap;text-align:right;padding:9px;border-bottom:1px solid #304657;font-variant-numeric:tabular-nums}
td:first-child,th:first-child{text-align:left;position:sticky;left:0;background:#182a37}th{color:#ffdfa1;background:#182a37}
tr:hover{background:#203a4b}button,select{background:#162f3d;color:white;border:1px solid #698695;padding:9px;border-radius:7px;font:inherit}
button{float:right}.row,.filters,.parts{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between}
.filters{justify-content:flex-start;margin:20px 0}output{margin-left:auto}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px}
article{padding:14px;border-radius:10px;background:#1a2d3d;font-size:14px}article p{margin:8px 0}.parts span{flex:1;color:#bfd1da}.parts strong{display:block;font-size:18px}
.parts .cost{color:#ffac93}details{margin:.6em 0}[hidden]{display:none}
</style><button id="lang">English</button>
${render('zh')}${render('en')}
<script>
const pages=document.querySelectorAll('main'),button=document.getElementById('lang')
button.onclick=()=>{
  for(const p of pages)p.hidden=!p.hidden
  document.documentElement.lang=pages[0].hidden?'en':'zh'
  button.textContent=pages[0].hidden?'中文':'English'
}
for(const p of pages)p.onchange=()=>{
  const cards=p.querySelectorAll('article'),filters=[...p.querySelectorAll('select')]
  let count=0
  for(const c of cards){
    c.hidden=filters.some(f=>f.value&&c.dataset[f.dataset.key]!==f.value)
    if(!c.hidden)count++
  }
  p.querySelector('output').textContent=count+' / '+cards.length
}
</script></html>
`
output(new URL('../release/Mistvale-V13.12.html',import.meta.url),html)
