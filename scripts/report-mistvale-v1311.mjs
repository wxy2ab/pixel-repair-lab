// Self-contained analyst's report. No value estimates are rendered in the game.
import {M} from './mistvale-v1311-runtime.mjs'
import {json} from './mistvale-v1311-data.mjs'
import {output} from './mistvale-parallel.mjs'
const {head,transfer,usage,holdout,exam}=json('audit')
const train=json('train'),school=json('school'),fit=json('fit')
function report(data){
  const {head,transfer,usage,holdout,exam,labels}=data
  let en=false,index=0,suite='holdout',filter='all'
  const $=id=>document.getElementById(id)
  const tr=(zh,uk)=>en?uk:zh
  const name=key=>labels[key][en?'en':'zh']
  const signed=v=>(v>0?'+':'')+v.toFixed(2).replace('-','−')
  const mark=v=>'<strong class="'+(v>0?'good':v<0?'bad':'')+'">'+signed(v)+'</strong>'
  const ci=values=>values?values.map(signed).join(' … '):'—'
  const part=(title,text)=>'<div class="stat"><span>'+title+'</span><b>'+text+'</b></div>'
  const caption=text=>'<p>'+text+'</p>'
  function table(cols,rows){
    return '<table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+
      rows.map(row=>'<tr>'+row.map((v,i)=>'<td data-title="'+cols[i]+'">'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
  }
  const positive=()=>tr('增益','Buff')
  const negative=()=>tr('减益','Debuff')
  const strength=(a,b)=>a+' → '+b
  function rate(v){return (100*v.selectedTurns/v.turns).toFixed(1)+'%'}
  function render(){
    const H=suite==='exam'?exam:holdout
    const b=usage.base,f=usage.final
    document.documentElement.lang=en?'en':'zh-CN'
    $('language').textContent=tr('English','中文')
    $('title').textContent=tr('一回合里，什么时候值得施法？','When is it worth casting before a strike?')
    $('intro').textContent=tr('保留 V13.10 的开局指令。队友准备攻击时，V13.11 可让另一名单位原地施法，再由队友打出原定的一击。每回合最多追加一组。','V13.11 keeps the V13.10 opening and can insert one support cast before a teammate’s declared attack. Both orders expire this turn.')
    $('holdout').textContent=tr('实战抽样','Match samples')
    $('exam').textContent=tr('专项小场景','Practice lanes')
    for(const k of ['holdout','exam'])$(k).setAttribute('aria-pressed',k===suite)
    $('scope').textContent=tr('独立地图 '+H.maps+' 张，共 '+H.turns+' 个有机会追加支援的回合。每个选择和原定攻击各试走十次。','Across '+H.maps+' fresh maps, '+H.turns+' turns offered support. Each option and the original attack were replayed ten times.')
    $('numbers').innerHTML=part(tr('主动追加','Extra casts'),H.all.casts)+part(tr('每次增加的回合分','Score per cast'),mark(H.all.raw))+
      part(tr('所有机会平均','Per eligible turn'),mark(H.perTurn))+part(tr('平均分提高的局面','Higher average score'),H.all.better+' / '+H.all.casts)
    const methods=[[tr('训练模型','Learned'),{all:H.all,...H.byKind}],[tr('只看当次交换','Immediate gain'),H.immediate],[tr('手算机会成本','Cost rule'),H.cost]]
    $('same').innerHTML='<h2>'+tr('保持施法次数相同','Equal numbers of casts')+'</h2>'+
      table([tr('选招方式','Policy'),positive(),negative(),tr('每次收益','Per cast'),tr('总收益','Total')],methods.map(([label,row])=>[
        label,...['buff','debuff'].map(k=>row[k]?.casts?mark(row[k].raw)+' × '+row[k].casts:'—'),mark(row.all.raw),mark(row.all.total)]))+
      caption(tr('数值为施法后相对直接攻击的实际回合分差。两种对照都能回看整批可选时机，按各自评分挑出同样多的增益和减益。模型按对局顺序决定，不能预知稍后出现的机会。','Differences are measured against the original strike. Both controls can rank the full set of opportunities retrospectively and match the model’s counts by family. The model decides online.'))+
      caption(tr('按地图重抽样的每次收益 95% 区间为 ','Map-bootstrap 95% interval per cast is ')+ci(H.ci)+tr('。未施法的回合计零，只计入所有机会平均值。',' . Unchanged turns count as zero in the per-turn mean.'))
    $('same').innerHTML+=caption(tr('单次施法在当前攻击的预期净增量为 ','Expected net gain in this attack per support cast is ')+signed(H.all.immediate)+
      tr('。回合分差中位数为 ','. The median turn difference is ')+signed(H.all.median??0)+
      tr('。把每次回放的分差限制在 ±25 后，平均收益为 ','. Capping each trial at ±25 gives a mean of ')+signed(H.all.limited)+
      tr('。这两项用于检查少数大幅回血、晋升或溃败是否主导均值。','. These checks limit the influence of large heals, promotions and routs.'))
    if(H.strikes){
      const S=H.strikes.all
      $('same').innerHTML+='<h2>'+tr('同一批局面，实际出手多少次？','Actual actions on the same turns')+'</h2>'+
        table([tr('走法','Branch'),tr('当击造成伤害','Strike damage'),tr('当击遭反击损伤','Counter damage'),
          tr('攻击次数','Attacks'),tr('攻击与施法合计','Actions')],
          ['base','assist'].map((k,i)=>[i?tr('先支援','Support first'):tr('直接攻击','Direct'),
            ...['damage','taken','attacks','actions'].map(field=>(S[k][field]/S.trials).toFixed(2))]))+
        caption(tr('每种走法共试走 '+S.trials+' 次。伤害仅统计原定的一击及反击。次数从分支点算到本回合结束，攻击包含攻击技能，合计还计入增益、减益与治疗等施法，攻击技能只算一次。',
          S.trials+' trials per branch. Damage includes just the declared exchange. Counts cover the rest of the turn. Offensive spells count as attacks. Actions include attacks and other casts without double counting.'))
    }
    const skills=Object.keys(H.bySkill).sort((a,b)=>H.bySkill[b].casts-H.bySkill[a].casts)
    $('skills').innerHTML='<h2>'+tr('逐技能检查','Breakdown by skill')+'</h2>'+
      table([tr('技能','Skill'),tr('次数','Casts'),tr('均分更高','Higher'),tr('均分更低','Lower'),tr('每次收益','Mean'),tr('95% 区间','95% interval')],
        skills.map(k=>{const r=H.bySkill[k];return [name(k),r.casts,r.better,r.worse,mark(r.raw),ci(r.ci)]}))+
      caption(tr('未列出的技能在这批局面中没有被追加使用。稀少样本的区间可能无法估算。','Skills without extra casts are omitted. Sparse samples can lack a reliable interval.'))
    $('league').innerHTML='<h2>'+tr('完整对战 · 轮换席位','Full games · Rotating seats')+'</h2>'+
      table([tr('对手','Rival'),tr('每版席位','Seats per version'),tr('胜局','Wins'),tr('超时','Timeouts'),tr('胜率差区间','Win gap in pp')],
        [[head,'V13.10'],[transfer,'V13.9']].map(([g,id])=>[id,g.base.games,strength(g.base.wins,g.final.wins),strength(g.base.timeouts,g.final.timeouts),ci(g.paired.all.gapCI)]))+
      caption(tr('箭头从 V13.10 指向 V13.11。同图同席比较，胜率差给出按地图抽样的 95% 区间，单位为百分点。','Arrows show V13.10 to V13.11 on identical boards and seats. Win gaps use 95% intervals clustered by map.'))+
      table([tr('版本','Release'),tr('有配合的回合占比','Turns with plans'),tr('主动配合','Plans'),tr('增益跟进','Buffs used'),tr('减益跟进','Debuffs used'),tr('普通攻击','Attacks')],
        [b,f].map((v,i)=>['V13.'+(10+i),rate(v),v.selected,v.casts.followed.buff,v.casts.followed.debuff,v.attacks]))+
      caption(tr('增益跟进指受益者在效果生效时出手。减益跟进指目标在效果生效时遭攻击。包括底层自行施放的技能，每次施法只记一次，未命中也计入。','Follow-ups include the underlying policy. Count a cast once if the buffed ally attacks or the debuffed target is attacked during the same turn. Misses count.'))
    $('inspect').textContent=tr('逐例查看十次试走','Inspect all ten paired trials')
    $('filter').innerHTML=[['all',tr('全部','All')],['positive',tr('平均收益为正','Improved')],['negative',tr('平均收益为负','Worse')],...skills.map(k=>[k,name(k)])]
      .map(([k,label])=>'<option value="'+k+'">'+label+'</option>').join('')
    $('filter').value=filter
    $('prev').textContent=tr('上一个','Previous')
    $('next').textContent=tr('下一个','Next')
    $('method').innerHTML='<h2>'+tr('评分与训练','Scoring and fitting')+'</h2>'+
      caption(tr('实战评分计算敌方净失血减己方净失血。击杀加 13，阵亡扣 16，领主额外加减 45，每消耗一点技能值扣 0.55。只算当前己方回合已有单位，止于交接回合前。专项小场景锁定移动与经营，施法者仍能选择攻击或治疗。','Score is enemy HP lost minus allied HP lost, with +13 for kills, −16 for losses, ±45 for commanders and −0.55 per SP. Only the current friendly turn counts. Practice lanes freeze movement and economy but retain alternative attacks and healing.'))+
      caption(tr('训练用 '+data.school+' 张小图和 '+data.train+' 张实战图，共 '+data.pairs+' 个支援候选。按整图五折校准，64 棵树学习预估交换以外的回合收益。表格使用未经训练降噪处理的实际分差。','Training used '+data.school+' practice maps and '+data.train+' matches with '+data.pairs+' candidates. A 64-tree ensemble learns the residual beyond the immediate exchange with five map-level folds. All reported scores use raw outcomes.'))
    inspect()
  }
  function inspect(){
    const all=data[suite].examples.filter(e=>filter==='all'||(filter==='positive'?e.raw>0:filter==='negative'?e.raw<0:e.skill===filter))
    for(const k of ['prev','next'])$(k).disabled=all.length<2
    if(!all.length){$('case').textContent=tr('没有匹配的局面','No matching examples');return}
    index=(index+all.length)%all.length
    const e=all[index],x=e.x
    $('case').innerHTML='<span class="meta">'+(index+1)+' / '+all.length+' · '+tr('地图 ','Map ')+e.map+' · '+tr('回合 ','Turn ')+e.round+' · '+tr('席位 ','Seat ')+(e.seat+1)+'</span>'+
      '<h3>'+name(e.skill)+' · #'+e.cast.id+' → #'+e.cast.target+'　'+tr('攻击','Strike')+' #'+e.attack.id+' → #'+e.attack.target+'</h3>'+
      '<div class="stats">'+part(tr('当次交换预估','Immediate'),signed(x.net))+part(tr('施法者可直接打出的最高分','Alternative attack'),x.direct.toFixed(2))+
      part(tr('队友跟进预估','Follow-up estimate'),signed(x.extra))+part(tr('实际平均分差','Actual mean'),mark(e.raw))+'</div>'+
      '<div class="rolls">'+e.delta.map((d,i)=>'<div><small>'+(i+1)+'</small>'+mark(d)+'</div>').join('')+'</div>'
  }
  for(const k of ['holdout','exam'])$(k).onclick=()=>{suite=k;filter='all';index=0;render()}
  $('prev').onclick=()=>{index--;inspect()}
  $('next').onclick=()=>{index++;inspect()}
  $('filter').onchange=e=>{filter=e.target.value;index=0;inspect()}
  $('language').onclick=()=>{en=!en;render()}
  render()
}
const labels=Object.fromEntries(Object.entries(M.skills).map(([id,s])=>[id,s.name]))
const data={labels,head,transfer,usage,holdout,exam,school:school.maps,train:train.maps,pairs:fit.pairs}
const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>雾河战记 · V13.11 / Mistvale</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0c1821;color:#d9e5e6;font:16px/1.65 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:950px;margin:auto;padding:24px clamp(14px,4vw,46px) 64px}
header,nav{display:flex;flex-wrap:wrap;gap:8px;align-items:center}header{justify-content:space-between;color:#edcf96;font-weight:bold}
h1,h2,h3{line-height:1.35;text-wrap:balance;color:#ffe6b5}h1{font-size:clamp(26px,4vw,38px)}
h2{font-size:22px;margin:30px 0 15px}section{border-top:1px solid #304454;margin-top:26px}
button,select{font:inherit;color:inherit;padding:8px 13px;border-radius:8px;border:1px solid #4e6876;min-height:45px;background:#1c3444;cursor:pointer;max-width:100%}
button[aria-pressed=true]{color:#071d1e;background:#80e1c9;font-weight:700}button:disabled{opacity:.4}
p,.meta{color:#b4c9cd;font-size:15px}.stats,.rolls{display:grid;gap:8px;grid-template-columns:repeat(4,1fr)}
.stat,.rolls div{background:#152a38;padding:14px;border-radius:8px;min-width:0;overflow-wrap:anywhere}
.stat span,small{font-size:14px;display:block;color:#acc5c9}.stat b{font-size:21px}
.good{color:#86e6c7}.bad{color:#ffae91}
table{width:100%;border-collapse:collapse;text-align:left}td,th{padding:11px 6px;border-bottom:1px solid #304655}
th{font-weight:500;color:#aacbd1;font-size:14px}td{overflow-wrap:anywhere}
.rolls{grid-template-columns:repeat(5,1fr);margin-top:10px}.rolls div{padding:10px}
#case{padding-top:13px}
@media(max-width:720px){table,tbody,tr,td{display:block}thead{display:none}tr{padding:10px;background:#152a38;border-radius:9px;margin-bottom:12px}
td:first-child{color:#ffe6b5;font-weight:700}td{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap;padding:6px}
td:before{content:attr(data-title);color:#aac5ce;margin-right:auto;font-size:14px}td:last-child{border:none}
.stats,.rolls{grid-template-columns:1fr 1fr}.stat{padding:11px}.stat b{font-size:18px}select{width:100%}}
</style><main><header>MISTVALE　/　V13.11<button id="language"></button></header>
<h1 id="title"></h1><p id="intro"></p><nav><button id="holdout"></button><button id="exam"></button></nav>
<p id="scope"></p><div id="numbers" class="stats"></div><section id="same"></section><section id="skills"></section>
<section><h2 id="inspect"></h2><nav><select id="filter" aria-labelledby="inspect"></select><button id="prev"></button><button id="next"></button></nav>
<div id="case" aria-live="polite"></div></section><section id="league"></section><section id="method"></section>
</main><script>(${report.toString().replaceAll('\r\n','\n')})(${JSON.stringify(data).replaceAll('<','\\u003c')})</script></html>\n`
output(new URL('../release/Mistvale-V13.11.html',import.meta.url),page)
