// Compare public, stationary forecasts. The middle state is a cost-only
// counterfactual, never a command offered by the game engine.
function viewer({cases}){
  const $=id=>document.getElementById(id)
  const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
  const stats={damage:'伤害',guard:'物防和魔防',accuracy:'命中',evade:'闪避',crit:'暴击率',
    physicalDefense:'物防',magicDefense:'魔防',physicalDamage:'物理伤害',magicDamage:'魔法伤害'}
  const phases=['施法前','只扣资源','施法后']
  const modes=[['行动代价',0,1],['技能收益',1,2],['合计变化',0,2]]
  const zero=n=>Math.abs(n)<1e-8
  const fmt=n=>!Number.isFinite(n)?'—':zero(n)?'0':Math.abs(n)<.005?(n<0?'−':'')+'&lt;0.01':n.toFixed(2)
  const signed=n=>Number.isFinite(n)&&n>1e-8?'+'+fmt(n):fmt(n)
  const tone=n=>zero(n)?'flat':n>0?'plus':'minus'
  const delta=n=>`<b class="tag ${tone(n)}">${signed(n)}</b>`
  const key=(a,b)=>a+'/'+b
  const directions=['forward','reverse']
  const reasons={ready:'可出手',acted:'已行动','enemy-turn':'可威胁',range:'射程外',guard:'守卫',
    waiting:'未激怒',unmarked:'未标记',layer:'不同层',blocked:'被遮挡',occupied:'重叠',unknown:'未知',ended:'已结束'}
  let current,owners,records,all,entries,selected,filter,from,to
  const unit=id=>owners.get(id)
  const name=id=>esc(unit(id)?.name??'角色')+' <small>#'+esc(id)+'</small>'
  const plain=id=>(unit(id)?.name??'角色')+' #'+id
  function index(state){
    const pairs=new Map(state.matrix.pairs.map(p=>[key(p.a,p.b),p]))
    const roster=new Map([...state.matrix.own,...state.matrix.foes].map(u=>[u.id,u]))
    const assigned=[new Map(),new Map()],contributions=new Map()
    for(const [d,dir] of directions.entries())for(const item of state.allocation[dir]){
      const id=d?key(item.target,item.actor):key(item.actor,item.target)
      assigned[d].set(item.actor,item.target)
      contributions.set(id,(contributions.get(id)??0)+(d?-1:1)*item.value)
    }
    return {pairs,roster,assigned,contributions,...state}
  }
  const status=(t,d)=>!t?'无记录':d&&t.potential?'可威胁':!d&&t.legal?'可出手':reasons[t.reason]??'不可用'
  const signal=a=>a?[a.name,a.damage,a.strikes,a.chance,a.crit,a.precision,a.reach,a.spCost]:null
  const changed=(a,b)=>JSON.stringify(a)!==JSON.stringify(b)
  const direct=t=>t?[t.legal,t.potential,t.reason,signal(t.attack)]:null
  const counter=t=>t?[signal(t.counter),t.first]:null
  const forecast=t=>t?[t.net,t.dealt,t.taken,t.kill,t.loss]:null
  const value=(k,j)=>records[j].contributions.get(k)??0
  function difference(k){
    const [left,right]=[from,to].map(j=>records[j].pairs.get(k))
    const {a,b}=left??right??all.get(k)
    let primary=false,response=false,other=false,weight=0
    for(const dir of directions){
      const x=left?.[dir],y=right?.[dir]
      primary ||= changed(direct(x),direct(y))
      response ||= changed(counter(x),counter(y))
      other ||= changed(forecast(x),forecast(y))
      weight+=Math.abs((x?.net??0)-(y?.net??0))
    }
    const impact=value(k,to)-value(k,from)
    const assignedChanged=[a,b].some((id,d)=>{
      const target=d?a:b
      return (records[from].assigned[d].get(id)===target)!==(records[to].assigned[d].get(id)===target)
    })
    const related=[a,b].some(id=>id===current.caster||id===current.target||current.affected.includes(id))
    const diff=primary||response||other||assignedChanged||!zero(impact)
    const reachable=!!(left?.forward?.potential||left?.reverse?.potential||right?.forward?.potential||right?.reverse?.potential)
    return {a,b,k,left,right,primary,response,other,assignedChanged,weight,impact,diff,related,reachable}
  }
  function note(rows){
    const lines=[],targets=[[],[]]
    const start=records[from],end=records[to],difference=end.score-start.score
    for(const d of [0,1])for(const [id,old] of start.assigned[d]){
      const next=end.assigned[d].get(id)
      if(next!=null&&old!==next)targets[d].push(plain(id)+' 从 '+plain(old)+' 改打 '+plain(next))
    }
    if(zero(difference)){
      lines.push(rows.some(r=>!zero(r.impact))?'各配对的贡献变化相互抵消。':'计入总分的净收益没有变化。')
    }
    for(const [d,list] of targets.entries())if(list.length)
      lines.push((d?'敌方':'我方')+'更换了计分目标，'+list[0]+(list.length>1?' 等 '+list.length+' 处':'')+'。')
    if(zero(difference)&&!targets[1].length){
      const id=current.target,t=start.assigned[1].get(id)
      lines.push(t!=null&&end.assigned[1].get(id)===t?
        '敌方 '+plain(id)+' 的计分目标仍是 '+plain(t)+'。':'敌方没有改换计分目标。')
    }
    const counters=rows.filter(r=>r.response)
    if(counters.length){
      const alone=rows.every(r=>!r.primary&&!r.assignedChanged&&(!r.other||r.response))
      lines.push((alone?'先攻参数和计分配对未变，':'')+counters.length+' 组反击参数有变化。')
    }else if(zero(difference))lines.push('反击参数也未变。')
    if(!rows.length)lines.push('所有可见配对的当前预演均相同。')
    $('note').textContent=lines.join('')
    $('note').hidden=!lines.length
  }
  function chooseCase(i){
    current=cases[i]
    records=[current.before,current.spent,current.after].map(index)
    const [start,,end]=records
    owners=new Map(records.flatMap(s=>[...s.roster]))
    all=new Map(records.flatMap(s=>[...s.pairs]))
    const {source,id,name:skillName,stat,power,kind,caster,target,affected,spCost,duration}=current
    const unitName=stats[stat]??stat
    const effect=unitName+' '+(power>0?'+':'')+power+(['accuracy','evade','crit'].includes(stat)?' 个百分点':'%')
    $('case').value=i
    $('prev').disabled=!i
    $('next').disabled=i===cases.length-1
    $('source').textContent=source??id
    $('kind').textContent=kind==='buff'?'增益':'减益'
    $('kind').className='tag '+(kind==='buff'?'plus':'minus')
    $('skill').textContent=skillName
    $('result').hidden=!current.resultText
    $('result').textContent=current.resultText?'后续实战　'+current.resultText:''
    $('who').innerHTML=name(caster)+' <span class="arrow">→</span> '+name(target)
    $('effect').textContent=effect+'　·　'+duration+' 回合'
    const u=start.roster.get(caster),v=end.roster.get(caster)
    $('spent').textContent='消耗 1 次行动、'+spCost+' 技能点'+
      (u&&v?'　·　技能点 '+u.sp+' → '+v.sp+'　·　移力 '+u.mp+' → '+v.mp:'')
    $('affected').innerHTML=affected.map(id=>{
      const before=start.roster.get(id),after=end.roster.get(id)
      const heal=before&&after&&before.hp!==after.hp?' · 生命 '+before.hp+' → '+after.hp:''
      const removed=before&&after?(before.effects??[]).filter(e=>!after.effects?.some(n=>n.name===e.name)):[]
      return '<span>'+name(id)+heal+(removed.length?' · 不再生效 '+removed.map(e=>esc(e.name)).join('、'):'')+'</span>'
    }).join('')||'无'
    $('scores').innerHTML=records.map(({features:f,score},j)=>`<div>
      <span>${j+1}　${phases[j]}</span><b>${fmt(score)}</b>
      <small>我方 ${fmt(f.offense)} − 敌方 ${fmt(f.danger)}</small></div>`).join('')
    $('tabs').innerHTML=modes.map(([text,a,b],j)=>`<button data-mode="${j}">
      <small>${phases[a]} → ${phases[b]}</small><span>${text}</span> ${delta(records[b].score-records[a].score)}</button>`).join('')
    selected=null
    filter='diff'
    chooseMode(2)
  }
  function chooseMode(i){
    from=modes[i][1]
    to=modes[i][2]
    const left=records[from],right=records[to]
    const portion=current[['cost','gain','total'][i]]??{
      offense:right.features.offense-left.features.offense,prevented:left.features.danger-right.features.danger,
      net:right.score-left.score}
    $('summary').innerHTML=`<span>我方净输出变化 ${delta(portion.offense)}</span>
      <span>敌方净输出减少 ${delta(portion.prevented)}</span><span>总分差 ${delta(portion.net)}</span>`
    for(const b of $('tabs').children)b.setAttribute('aria-pressed',String(+b.dataset.mode===i))
    entries=[...all.keys()].map(difference)
    entries.sort((a,b)=>Number(b.diff)-Number(a.diff)||Math.abs(b.impact)-Math.abs(a.impact)||
      Number(b.assignedChanged)-Number(a.assignedChanged)||b.weight-a.weight||Number(b.reachable)-Number(a.reachable)||Number(b.related)-Number(a.related))
    const diff=entries.filter(r=>r.diff)
    note(diff)
    $('filter').innerHTML=[['diff','有变化',diff.length],['related','施法者及受术者',entries.filter(r=>r.related).length],
      ['all','全部配对',entries.length]].map(([k,text,n])=>`<option value="${k}">${text}（${n}）</option>`).join('')
    $('filter').value=filter
    $('view').textContent=phases[from]+' → '+phases[to]
    table()
  }
  function reading(x,y,d){
    const l=x?.[directions[d]],r=y?.[directions[d]]
    const a=status(l,d),b=status(r,d)
    const change=(Number.isFinite(l?.net)&&Number.isFinite(r?.net))?(r.net-l.net)*(d?-1:1):0
    return `<div class="reading">${fmt(l?.net)} <span class="arrow">→</span> <b class="${tone(change)}">${fmt(r?.net)}</b></div>
      <small>${a}${a===b?'':' → '+b}</small>`
  }
  function table(){
    const list=entries.filter(t=>filter==='all'||t[filter])
    $('none').hidden=!!list.length
    $('jump').hidden=!list.length
    $('rows').innerHTML=list.map(({k,a,b,left,right,impact})=>`<tr>
      <th scope="row"><button type="button" data-id="${k}" aria-pressed="false">
       <span>${name(a)}</span><span>${name(b)}</span></button></th>
      <td>${reading(left,right,0)}</td><td>${reading(left,right,1)}</td>
      <td>${delta(impact)}<small>${fmt(value(k,from))} → ${fmt(value(k,to))}</small></td></tr>`).join('')
    let j=list.findIndex(r=>r.k===selected)
    if(j<0)j=0
    choosePair($('rows').querySelectorAll('button')[j])
    $('scroller').scrollTop=Math.max(0,($('rows').children[j]?.offsetTop??0)-75)
  }
  function chance(t){return Number.isFinite(t?.chance)?t.chance+'%':'—'}
  function odds(p){
    if(!Number.isFinite(p))return '—'
    return p>0&&p<.00005?'&lt;0.01%':p>.99995&&p<1?'&gt;99.99%':(p*100).toFixed(2)+'%'
  }
  function details(p,d){
    const label=d?'敌方先攻':'我方先攻'
    const side=`<h3>${label}<small>先攻方视角</small></h3>`
    const items=records.map(s=>s.pairs.get(p.k)?.[directions[d]])
    const line=(title,fn)=>`<tr><th scope="row">${title}</th>${items.map((t,j)=>`<td class="${j===to?'end':j===from?'start':''}">${fn(t,j)}</td>`).join('')}</tr>`
    const names=new Set(items.flatMap(t=>t?.attack?[t.attack.name]:[]))
    const heading=`<thead><tr><th></th>${phases.map((text,j)=>`<th class="${j===to?'end':j===from?'start':''}">${text}</th>`).join('')}</tr></thead>`
    return side+'<table>'+heading+'<tbody>'+
      line('行动',t=>status(t,d))+
      (names.size?
        line('出手',t=>esc(t?.attack?.name??'—'))+
        line('命中',t=>chance(t?.attack))+
        (items.some(t=>t?.counter)?line('反击命中',t=>chance(t?.counter)):'')+
        line('造成',t=>fmt(t?.dealt))+
        line('承受',t=>fmt(t?.taken))+
        line('击杀率',t=>odds(t?.kill))+
        line('阵亡率',t=>odds(t?.loss))+
        line('净伤',t=>'<b>'+fmt(t?.net)+'</b>')+
        line('计入总分',(_,j)=>{
          const item=records[j].allocation[directions[d]].find(t=>t.actor===(d?p.b:p.a)&&t.target===(d?p.a:p.b))
          return item?delta(d?-item.value:item.value):'—'
        }):'')+'</tbody></table>'
  }
  function choosePair(button){
    $('detail').hidden=!button
    if(!button)return
    const old=$('rows').querySelector('[aria-pressed="true"]')
    if(old){old.setAttribute('aria-pressed','false');old.closest('tr').classList.remove('selected')}
    selected=button.dataset.id
    button.setAttribute('aria-pressed','true')
    button.closest('tr').classList.add('selected')
    const p=entries.find(r=>r.k===selected)
    const profile=id=>{
      const u=unit(id),gear=esc(u?.gearName??'无装备')
      const start=records[0].roster.get(id),end=records[2].roster.get(id)
      const hp=start&&end&&start.hp!==end.hp?start.hp+' → '+end.hp:u?.hp
      return `<section><b>${name(id)}</b><small>${esc(u?.terrainName)} · ${gear}</small>
        <small>生命 ${hp} / ${u?.maxHp??'—'}</small></section>`
    }
    $('detail').innerHTML=`<div class="row"><h2>配对明细</h2><a class="mobile" href="#list">返回表格 ↑</a></div>
      <div class="profiles">${profile(p.a)}${profile(p.b)}</div>
      ${details(p,0)}${details(p,1)}
      <small class="help">已行动的角色仍可能反击。标为「已行动」的主动攻击仅供比较，不计入总分。反击命中指发生反击时的命中率。</small>`
  }
  if(!cases.length){$('app').textContent='暂无施法案例。';return}
  $('case').innerHTML=cases.map((c,i)=>`<option value="${i}">${i+1} · ${esc(c.name)}　${esc(c.source??c.id)}</option>`).join('')
  $('case').onchange=e=>chooseCase(+e.target.value)
  $('prev').onclick=()=>chooseCase(+$('case').value-1)
  $('next').onclick=()=>chooseCase(+$('case').value+1)
  $('filter').onchange=e=>{filter=e.target.value;table()}
  $('tabs').onclick=e=>{
    const b=e.target.closest('button')
    if(b)chooseMode(+b.dataset.mode)
  }
  $('rows').onclick=e=>{
    const b=e.target.closest('tr')?.querySelector('button')
    if(b)choosePair(b)
  }
  $('rows').onkeydown=e=>{
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
    const rows=$('rows'),i=[...rows.children].indexOf(e.target.closest('tr'))
    const j={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:rows.children.length-1}[e.key]
    const button=rows.children[j]?.querySelector('button')
    if(!button)return
    e.preventDefault()
    button.focus({preventScroll:true})
    choosePair(button)
    button.scrollIntoView({block:'nearest'})
  }
  chooseCase(0)
}

export function render(data){
  const json=JSON.stringify(data).replaceAll('<','\\u003c')
  return `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';base-uri 'none'">
<title>雾河战记 · 施法收益对照</title>
<style>
*{box-sizing:border-box}[hidden]{display:none!important}
:root{--ink:#173441;--muted:#567079;--teal:#006854;--red:#a83d2d;--line:#d8e5e5;--bg:#eff4f4}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.55 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
.wrap{width:min(1380px,95%);margin:auto}header{padding:14px 0;background:linear-gradient(120deg,#102b38,#144754);border-bottom:3px solid #d6b169;color:white}
h1,h2,h3,p{margin:0}h1{font-size:22px;letter-spacing:.05em}h2{font-size:17px}h3{font-size:14px}
button,select{max-width:100%;min-width:0;cursor:pointer;color:inherit;background:white;font:inherit;border:1px solid #bed1d2;border-radius:8px;padding:6px 10px;min-height:36px}
button:hover:not(:disabled),select:hover{border-color:#418880}button:disabled{opacity:.45;cursor:auto}
button:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #d99e2b;outline-offset:1px}
small{color:var(--muted);font-weight:400;font-size:12px}a{color:var(--teal)}
.row,.line,.profiles,h3{display:flex;gap:10px;align-items:center}.row,h3{justify-content:space-between}.row,.line{flex-wrap:wrap}
.brand small{color:#e4c78b;font-weight:bold;letter-spacing:.17em}
.tools{display:flex;gap:6px}header button,header select{color:white;border-color:#8eafb8;background:#ffffff0e}
header option{color:var(--ink)}header select{width:min(42vw,430px)}header button{font-size:18px;line-height:1;width:38px}
.pane{min-width:0;background:white;border:1px solid var(--line);border-radius:14px;padding:16px;box-shadow:0 3px 8px #17354105}
.intro{display:grid;grid-template-columns:1fr 1.15fr;gap:20px;margin:15px 0 10px;align-items:center}
#who{font-weight:650}#skill{font-size:20px}#effect{font-weight:600}#spent,#source,#affected{font-size:13px;color:var(--muted)}
#spent,#effect,#affected{margin-top:6px}.arrow{color:#739197;font-weight:400}
#affected{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
#affected:before{content:'受到影响' }#affected span{background:#eef5f5;border-radius:5px;padding:3px 6px;color:#254753}
.plus{color:var(--teal)}.minus{color:var(--red)}.tag{padding:3px 6px;background:#e6eeee;line-height:1.3;border-radius:5px;display:inline-block;font-weight:680;white-space:nowrap;color:#3b5360}
.tag.plus{background:#d9f3e9;color:var(--teal)}.tag.minus{background:#fce9e1;color:var(--red)}
.three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#scores>div{background:#f3f7f7;border-radius:10px;padding:9px 10px}#scores span{font-weight:600;color:var(--muted);font-size:13px}
#scores b{font-size:24px;line-height:1.4;display:block}#scores>div:last-child{background:#e7f3f1}
#scores small{display:block}#result{margin-top:8px;padding:7px 10px;border-left:3px solid #d9af60;background:#fff8e7;color:#634414;font-size:13px;overflow-wrap:anywhere}
#tabs button{font-weight:650;text-align:left;border:1px solid #cbdada;border-radius:10px;padding:9px 15px}
#tabs button:hover{border-color:var(--teal)}#tabs button[aria-pressed=true]{color:white;background:#144653;border-color:#144653}
#tabs button[aria-pressed=true] small{color:#ccdfdf}#tabs small{display:block;margin-bottom:3px}
#tabs span{font-size:16px;margin-right:4px}#tabs .tag{font-size:16px}
#summary{margin:9px 0;color:#405d67}#summary b{margin-left:5px}#note{font-size:13px;margin-top:7px;padding:9px 10px;border-radius:6px;background:#eaf4f3;color:#164d53}
.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(360px,32%);gap:12px;align-items:start;margin:11px 0}
#list .tools{align-items:center}#view{color:#45616a;font-size:13px}#filter{font-size:13px}
#scroller{max-height:58vh;overflow:auto;position:relative;margin-top:10px;border:1px solid var(--line);border-radius:9px}
table{border-spacing:0;width:100%}th,td{text-align:center;font-size:13px;padding:9px 6px;border-bottom:1px solid #e1e9e9}
th{color:#35555d;font-weight:600}thead th{background:#edf4f5}tr:last-child td,tr:last-child th{border-bottom:0}
#scroller thead th{position:sticky;top:0;z-index:1}#scroller th:first-child{text-align:left;padding-left:12px}
#rows tr{cursor:pointer}#rows tr:hover{background:#f5fafa}#rows tr.selected{background:#eaf5f1}
#rows .selected th{box-shadow:inset 3px 0 var(--teal)}#rows th{padding:3px 6px}
#rows button{display:block;background:none;border:none;padding:1px 2px;text-align:left;scroll-margin-top:48px}
#rows button span{display:block}#rows button span:first-child{color:#006452}#rows button span+span{color:#963727}
#rows td small{display:block;margin-top:3px}.reading{white-space:nowrap;font-size:14px}#none{padding:14px;text-align:center;color:var(--muted)}
.help{display:block;margin-top:9px}details{margin-top:12px;color:#47616a;font-size:13px}details p{margin-top:6px}
summary{cursor:pointer;color:#195759}.profiles{gap:6px;margin:10px 0}
.profiles section{flex:1;align-self:stretch;border-radius:8px;padding:8px;background:#e6f5ef}
.profiles section+section{background:#fff1ea}.profiles small{display:block}.profiles b small{display:inline}
#detail h3{margin-top:10px;margin-bottom:4px}
#detail table{table-layout:fixed}#detail th,#detail td{padding:3px;font-size:12px;overflow-wrap:anywhere}
#detail tbody th{text-align:left;padding-left:6px}#detail th:first-child{width:23%}
#detail .end{background:#e4f3ef}#detail .start{background:#f1f5f6}
#detail .tag{font-size:12px;padding:2px 3px}.mobile{display:none}
footer{padding:0 0 18px;color:var(--muted);font-size:13px}
@media(max-width:1090px){.intro{grid-template-columns:1fr 1.2fr;gap:12px}.wrap{width:97%}.pane{padding:12px}
#scores small{font-size:11px}#scores>div{padding:7px}.layout{grid-template-columns:minmax(0,1fr) 330px}
#scroller td,#scroller th{font-size:12px;padding:6px 4px}.reading{font-size:13px}}
@media(max-width:900px){.intro,.layout{grid-template-columns:minmax(0,1fr)}.wrap{width:95%}
.mobile{display:inline;font-size:12px}.tools{max-width:100%}.profiles section{padding:11px}
#detail th,#detail td{font-size:14px}#detail table th:first-child{width:21%}}
@media(max-width:665px){header{padding:9px 0}h1{font-size:19px}header .tools{width:100%}header select{flex:1;font-size:13px}
.intro{margin-top:10px}.pane{padding:10px}#skill{font-size:17px}.line{gap:5px}#who{font-size:13px}
.three{gap:4px}#scores>div,#tabs button{padding:6px}#scores span,#spent,#affected,#source{font-size:12px}
#tabs small{font-size:10px;letter-spacing:-.25px}#tabs span,#tabs .tag{font-size:14px}#tabs .tag{margin-top:2px}
#tabs span{display:block}#scores b{font-size:19px}#scores small{font-size:10px}
#summary{font-size:13px}#summary b{margin-left:0}#list .row{gap:5px}
#rows td small{font-size:11px}#rows button small{display:block;font-size:10px}#scroller th:first-child{padding-left:5px}
#rows button{font-size:11px}#scroller td,#scroller th{font-size:11px;padding:5px 2px}.reading{font-size:12px}
#detail th,#detail td{font-size:12px}#detail table th:first-child{width:22%}
#rows .reading .arrow,#rows td:last-child small{display:block;line-height:1.15}
#rows td:last-child small{font-size:10px}#rows .tag{font-size:12px}#view{font-size:12px}}
@media(max-width:365px){#tabs small{font-size:10px;min-height:31px}#scores b{font-size:17px}
#scores span{font-size:11px}#detail th,#detail td{font-size:11px}#rows td:last-child small{max-width:54px;margin:auto}#rows button{padding:0}}
</style></head><body>
<header><div class="wrap row"><div class="brand"><small>雾河战记　/　战术分析</small><h1>施法收益对照</h1></div>
<div class="tools"><button id="prev" aria-label="上一案例">‹</button><select id="case" aria-label="切换案例"></select>
<button id="next" aria-label="下一案例">›</button></div></div></header>
<main id="app" class="wrap">
<div class="intro pane"><section><small id="source"></small><div class="line"><span id="kind"></span><h2 id="skill"></h2><div id="who"></div></div>
<p id="effect"></p><p id="spent"></p><div id="affected"></div></section>
<section><div class="row"><h2>静态攻防差</h2><small>我方净输出 − 敌方净输出</small></div>
<div id="scores" class="three"></div><p id="result" hidden></p></section></div>
<div id="tabs" class="three" role="group" aria-label="选择比较方式"></div>
<div id="summary" class="line" aria-live="polite"></div>
<div class="layout"><section class="pane" id="list">
<div class="row"><div><h2>配对收益</h2><span id="view"></span></div>
<div class="tools"><a id="jump" class="mobile" href="#detail">配对明细 ↓</a><select id="filter" aria-label="筛选配对"></select></div></div>
<p id="note" hidden></p>
<div id="scroller"><table><thead><tr><th scope="col">我方 / 敌方</th><th scope="col">我先攻净伤</th><th scope="col">敌先攻净伤</th><th scope="col">计分变化</th></tr></thead>
<tbody id="rows"></tbody></table><p id="none" hidden>此对照没有符合筛选的配对，可切换至全部配对。</p></div>
<small class="help">点选一行查看三种状态。净伤含反击，绿色表示有利于我方。计分变化只统计分配到的攻击。</small>
<details><summary>哪些变化计入了分数？</summary>
<p>「只扣资源」是对照状态。施法者失去本次行动、剩余移力和施法所需的技能点，技能效果尚未生效。行动代价表示这一步带来的分数变化，技能收益包含本次附带的治疗或净化。总分差等于我方净输出变化加上敌方净输出减少量。</p>
<p>双方各自按正净伤优先分配进攻，每人最多出手一次，对同一目标造成的伤害上限为其剩余生命。敌方按下一次能从原地出手估算。计分变化等于我方分配收益的变化减敌方分配收益的变化，可能因改打其他目标而改变。</p>
<p>每格只取单个目标的最佳预演。「—」表示该项不可用。总分使用未取整的数值。静态预演不计算技能点留给未来的价值，也不预判对手移动、隐藏单位或后续指令。</p></details>
</section><aside class="pane" id="detail" aria-live="polite"></aside></div>
<footer>所有分值均为当前公开站位的期望生命值差。技能的标称持续时间不直接乘入分数。</footer>
</main><script id="data" type="application/json">${json}</script>
<script>(${viewer.toString()})(JSON.parse(document.getElementById('data').textContent))</script></body></html>`
}
