// Read committed blocks only. Each statistic compares paired outcomes at
// exactly the same fork. No partial later block or development data enters.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {parseArgs} from 'node:util'

const dir=new URL('../training/mistvale/evolution/fork/7/',import.meta.url)
const digest=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex')
const hash=/^[a-f0-9]{64}$/
const races=['晨辉人族','暮影亡灵','苔林精灵','熔炉矮人','潮汐海族','云翼族']
const units={
  leader:'领主',infantry:'王国步兵',archer:'森林游侠',priest:'圣光祭司',rider:'翼狮骑兵',mage:'星火法师',
  outrider:'旷野弓骑',lamplancer:'提灯卫士',wispwing:'磷火夜枭',gravepike:'墓园戟卫',
  groveblade:'青叶剑客',thornbow:'栗弓哨兵',dryad:'花灵',stag:'白鹿巡卫',briarbow:'鹿背弓手',rootcaller:'根语师',
  ironwall:'铸铁盾卫',runist:'铭文师',miner:'矿道探路者',smith:'炎锤铁匠',boltguard:'砦弩卫',cinderseer:'炉心祭师',
  tidelance:'潮汐卫士',coral:'珊瑚祭司',siren:'雾歌海妖',turtle:'巨甲龟',reefbow:'珊瑚弩手',foamrider:'浪尖巡骑',
  falcon:'银羽隼',tempest:'雷云术士',sunwing:'日翼使者',gryphon:'金喙狮鹫',skybow:'云帆弓手',windward:'风障近卫'
}
const dusk={infantry:'骸骨守卫',archer:'幽影射手',priest:'暗月术士',rider:'夜翼兽',mage:'亡灵巫师'}
function heroes(){
  const src=readFileSync(new URL('../games/mistvale/heroes.js',import.meta.url),'utf8')
  const pairs=[...src.matchAll(/define\('([^']+)','[^']+','([^']+)'|specialist\(\{id:'([^']+)',type:'[^']+',name:\['([^']+)'/g)]
  const names=Object.fromEntries(pairs.map(m=>[m[1]??m[3],m[2]??m[4]]))
  assert.equal(names.odan,'奥丹')
  return names
}
function checkResult(g,task){
  assert.match(g.hash,hash)
  assert.ok(g.winner===null||Number.isInteger(g.winner)&&g.winner>=0&&g.winner<task.players)
  assert.equal(g.win,g.winner===task.seat)
  assert.ok(typeof g.timeout==='boolean'&&(!g.timeout||g.winner===null))
  assert.ok([g.rounds,g.losses,g.actions].every(v=>Number.isSafeInteger(v)&&v>=0))
}
function check(config,blocks){
  assert.ok(config.group==='7'&&config.tasks.length===128)
  assert.ok(Number.isInteger(blocks.length)&&blocks.length>=1&&blocks.length<=4,'Expected 1–4 blocks')
  const key=digest(config),rows=[]
  for(const [block,book] of blocks.entries()){
    assert.equal(book.block,block,'Nonconsecutive block')
    assert.equal(book.key,key,'Unexpected configuration')
    assert.equal(book.rows.length,32,'Incomplete block')
    assert.equal(book.hash,digest(book.rows),'Changed block')
    for(const row of book.rows){
      const task=config.tasks[rows.length],{i,players,seat,race,original}=row
      assert.deepEqual({i,players,seat},task)
      assert.ok(i===rows.length&&[2,3,4].includes(players)&&Number.isInteger(seat)&&seat>=0&&seat<players)
      assert.ok(Number.isInteger(race)&&races[race])
      checkResult(original,task)
      const seen=new Set()
      for(const {point:p,results:r} of row.cases){
        assert.ok(['purchase','advance'].includes(p.kind)&&!seen.has(p.kind),'Repeated or invalid fork')
        seen.add(p.kind)
        assert.deepEqual(r.original,original)
        const c=p.context
        assert.ok(c.sides===players&&['war','city'].includes(c.mode)&&['pressure','contact','clear'].includes(c.contact))
        assert.ok(Number.isInteger(p.round)&&p.round>=5&&p.round<=original.rounds)
        assert.ok(Number.isInteger(p.offset)&&p.offset>=0&&p.offset<original.actions)
        const keys=Object.keys(p.options)
        assert.deepEqual(Object.keys(r).sort(),['original',...keys].sort())
        if(p.kind==='purchase'){
          assert.equal(p.original.kind,'recruit')
          assert.deepEqual(keys.sort(),p.options.formation?['formation','hero']:['hero'])
          assert.ok(p.options.hero.length===1&&p.options.hero[0].kind==='hireHero')
          if(p.options.formation){
            const [a]=p.options.formation
            assert.ok(a.type!==p.original.type&&p.options.formation.length===1)
            assert.deepEqual(a,{...p.original,type:a.type},'Recruitment cell changed')
          }
        }else{
          assert.deepEqual(keys.sort(),['duo','trio'])
          assert.equal(p.options.trio.length,3)
          assert.deepEqual(p.options.duo,p.options.trio.slice(0,2))
          assert.deepEqual(p.features.orders.map(t=>t.action),p.options.trio)
        }
        for(const arm of keys){
          const g=r[arm],n=p.options[arm].length
          checkResult(g,task)
          assert.equal(g.input,digest([key,task,original.hash,p,arm]),'Mismatched branch identity')
          assert.match(g.link,hash)
          assert.ok(Number.isSafeInteger(g.issued)&&g.issued>0&&g.issued<=n&&g.rounds>=p.round)
          assert.equal(g.complete,g.issued===n)
          assert.ok(g.actions>=p.offset+g.issued)
        }
      }
      rows.push(row)
    }
  }
  return rows
}

// This pure calculation is also embedded in the offline page.
export function comparison(rows,kind,players=0,mode='all',contact='all'){
  const arms=kind==='purchase'?['original','hero','formation']:['original','duo','trio']
  const cases=[]
  for(const r of rows){
    if(players&&r.players!==players)continue
    for(const fork of r.cases){
      const c=fork.point.context
      if(fork.point.kind!==kind||mode!=='all'&&c.mode!==mode||contact!=='all'&&c.contact!==contact)continue
      cases.push({i:r.i,...fork,paired:arms.every(k=>!!fork.results[k])})
    }
  }
  const common=cases.filter(t=>t.paired),n=common.length
  const count=fn=>common.filter(t=>fn(t.results)).length
  const scores=arms.map(arm=>{
    const wins=count(r=>r[arm].win),timeouts=count(r=>r[arm].timeout)
    return {arm,wins,timeouts,defeats:n-wins-timeouts,interrupted:count(r=>r[arm].complete===false),
      gained:count(r=>!r.original.win&&r[arm].win),lost:count(r=>r.original.win&&!r[arm].win)}
  })
  const [,left,right]=arms
  const gained=count(r=>!r[left].win&&r[right].win),lost=count(r=>r[left].win&&!r[right].win)
  return {cases,arms,n,scores,gained,lost}
}


function dashboard({rows,races,units,dusk,heroes},compare){
  const $=id=>document.getElementById(id)
  let kind='purchase',selected=3,view
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const get=(o,k)=>Object.hasOwn(o,k)?esc(o[k]):esc(k)
  const names={original:'原路线',hero:'雇佣英雄',formation:'改招兵种',duo:'步弓推进',trio:'步弓法推进'}
  const roles={front:'近战',bow:'弓手',magic:'法术'}
  const intensity={clear:'未接敌',contact:'已接敌',pressure:'受压'}
  const modes={war:'战争',city:'城市'}
  const num=n=>'#'+String(n).padStart(2,'0')
  const sides=n=>['','','双人','三方','四方'][n]
  const place=p=>`(${esc(p.x)}, ${esc(p.y)}${p.z?', '+esc(p.z):''})`
  const label=(k,map)=>`${get(map,k)} <code>${esc(k)}</code>`
  const team=t=>'近战 '+t.front+' · 弓手 '+t.bow+' · 法术 '+t.magic
  const badge=g=>!g?'<span class="na">—</span>':`<span class="badge ${g.win?'win':g.timeout?'timeout':'loss'}">${g.win?'胜':g.timeout?'超时':g.winner===null?'平':'负'}</span>`
  const cost=c=>Object.entries(c).filter(([,v])=>v>0).map(([k,v])=>
    esc(v)+' '+get({gold:'金',stone:'石',wood:'木',metal:'金属',gem:'宝石',crystal:'水晶'},k)).join(' · ')||'无'
  function command(a,types){
    const actor=a.id==null?'':'单位 '+esc(a.id)+' '
    if(a.kind==='hireHero')return '雇佣 '+label(a.hero,heroes)
    if(a.kind==='recruit')return '招募 '+label(a.type,types)+'<small>落点 '+place(a)+'</small>'
    if(a.kind==='move')return actor+'移至 '+place(a)
    if(a.kind==='attack')return actor+'攻击单位 '+esc(a.target)+' · 招式 '+esc(a.attack)
    const verb={end:'结束行动',skill:'使用技能',economy:'城镇经营',promote:'晋升',train:'训练',learn:'学习',
      bond:'传承',levelHero:'提升等级',item:'使用道具',use:'使用道具',equip:'装备',command:'下达命令',talent:'选择天赋'}
    const op={build:'建造',upgrade:'升级',buy:'买入',sell:'出售',train:'训练',craft:'制作',capital:'都城',project:'工程'}
    const item=a.type??a.skill??a.item??''
    const titles={hall:'英雄会馆',trade:'万里商路',cloak:'披风',medal:'勋章',crystal:'水晶',...types}
    return actor+get(verb,a.kind)+' '+(a.op?get(op,a.op)+' ':'')+
      (Object.hasOwn(titles,item)?label(item,titles):esc(item))+(a.amount?' × '+esc(a.amount):'')+(a.target!=null?' → '+esc(a.target):'')
  }
  function route(t,k){
    const {point:p,results:r}=t,g=r[k],f=p.features
    const row=rows[t.i],types=row.race===1?{...units,...dusk}:units
    if(!g)return `<article class="empty"><h3>${names[k]}</h3><p>本局没有符合条件的替代兵种，未试走该路线。</p></article>`
    const actions=k==='original'?[p.original]:p.options[k]
    const issued=g.issued??1
    const describe=(a,j)=>{
      if(k==='duo'||k==='trio'){
        const u=f.orders[j]
        return `<b>${get(roles,u.role)} · ${label(u.type,types)}</b><small>单位 ${esc(a.id)}　${place(u.from)} → ${place(a)}</small>`
      }
      return command(a,types)
    }
    let meta=''
    if(p.kind==='purchase'){
      const h=f.hero
      const price=k==='hero'?h.cost:k==='original'?h.originalCost:{gold:f.formation.cost}
      meta='<p>花费 '+cost(price)+'</p>'
      if(k==='hero')meta+='<p>基础兵种 '+label(h.type,types)+'</p>'
      if(k==='formation')meta+='<p>招募点附近的编组</p><p>'+team(f.formation.before)+'<br>→ '+team(f.formation.after)+'</p>'
    }else if(k==='original')meta='<p>沿用原策略，显示该回合首条指令。</p>'
    else meta='<p>实际执行 '+issued+' / '+actions.length+' 条，随后重新决策。</p>'
    const victor=g.winner===null?'无人获胜':'第 '+(g.winner+1)+' 席获胜'
    return `<article class="route ${k}">
      <div class="row"><h3>${names[k]}</h3>${badge(g)}</div>
      <div class="commands">${actions.map((a,j)=>`<div class="${j>=issued?'skipped':''}">${j>=issued?'未执行 · ':''}${describe(a,j)}</div>`).join('')}</div>
      <div class="meta">${meta}</div>
      <div class="result"><div><b>${g.rounds}</b>回合</div><div><b>${g.losses}</b>己方损失</div><div><b>${g.actions}</b>全席指令</div></div>
      <p class="victor">${victor}${k!=='original'&&g.hash===r.original.hash?' · 轨迹相同':''}</p>
      <details><summary>原始指令与轨迹指纹</summary><pre>${esc(JSON.stringify(actions.slice(0,issued),null,2))}</pre><code>${g.hash}</code></details>
    </article>`
  }
  function show(i){
    const t=view.cases.find(t=>t.i===i)
    $('detail').hidden=!t
    if(!t)return
    selected=i
    const {point:p}=t,c=p.context,row=rows[i]
    const index=view.cases.indexOf(t)
    $('previous').disabled=index===0
    $('next').disabled=index===view.cases.length-1
    $('position').textContent=(index+1)+' / '+view.cases.length
    $('at').textContent='地图 '+num(i)+'　·　第 '+p.round+' 回合'
    $('scope').textContent=sides(row.players)+' · 第 '+(row.seat+1)+' 席 · '+races[row.race]+' · '+modes[c.mode]+' · '+intensity[c.contact]
    $('facts').textContent='金币 '+c.gold+'　己方 '+c.troops+' 人　英雄 '+c.heroes+' 人　可见敌军 '+c.visible+' 人　近敌 '+c.near+' 人　'+
      (c.fog?'有迷雾':'无迷雾')+'　分叉前相同指令 '+p.offset+' 条'
    $('goal').textContent=kind==='purchase'?(t.paired?'同一购买时机，分别保持原招募、改雇英雄和更换兵种。':'此图只有英雄替代，未纳入三路线共同统计。'):
      '共同目标 '+place(p.features.goal)+'。两种替代方案前两条指令相同，第三条尝试让远程法术单位跟进。'
    $('routes').innerHTML=view.arms.map(k=>route(t,k)).join('')
    for(const b of $('body').children)b.setAttribute('aria-pressed',String(+b.dataset.map===i))
    const btn=$('body').querySelector('[aria-pressed=true]')
    const rect=btn.getBoundingClientRect(),pane=$('body').getBoundingClientRect()
    if(rect.bottom>pane.bottom)$('body').scrollTop+=rect.bottom-pane.bottom
    if(rect.top<pane.top)$('body').scrollTop+=rect.top-pane.top
  }
  function draw(){
    const buy=kind==='purchase'
    for(const el of $('kinds').children)el.setAttribute('aria-pressed',String(el.dataset.kind===kind))
    view=compare(rows,kind,+$('players').value,$('mode').value,$('contact').value)
    const {arms,cases,scores,n,gained,lost}=view
    $('eligible').textContent=cases.length+' 个分叉点 · '+n+' 个三路线齐全'
    $('caption').textContent=buy?'购买方案':'推进方案'
    $('bars').innerHTML=scores.map(({arm,wins,defeats,timeouts,gained,lost})=>`<div class="score">
      <b>${names[arm]}</b><span class="bar"><i style="flex:${wins}"></i><i style="flex:${defeats}"></i><i style="flex:${timeouts}"></i></span>
      <span>${n?[wins,defeats,timeouts].join(' / '):'—'}</span><strong>${n?(100*wins/n).toFixed(1)+'%':'—'}</strong>
      <span>${arm==='original'||!n?'—':gained+' / '+lost}</span></div>`).join('')
    $('pair').textContent=!n?'当前筛选没有三条路线都可比较的地图。':
      '同图比较，'+names[arms[2]]+'相对'+names[arms[1]]+'新增 '+gained+' 胜，丢失 '+lost+' 胜，另外 '+(n-gained-lost)+' 图是否获胜不变。'
    $('note').textContent='统计仅含三条路线都有实测结果的 '+n+' 图。'+(buy?
      (cases.length-n)+' 图仅有英雄替代，保留在明细中。':
      '步弓法计划有 '+scores[2].interrupted+' 次未全部执行，终局仍计入。')+
      '每种方案每图仅试一次，'+(n<20?'当前样本较小，':'')+'不能据此断言哪种策略更强。'
    $('cols').innerHTML='<span>地图</span><span>回合</span>'+arms.map(k=>'<span>'+names[k]+'</span>').join('')
    $('body').innerHTML=cases.map(t=>`<button data-map="${t.i}"><b>${num(t.i)}</b><span>${t.point.round}</span>${arms.map(k=>badge(t.results[k])).join('')}</button>`).join('')
    $('none').hidden=!!cases.length
    $('foot').textContent=buy?'只比较购买选择，不叠加推进指令。':'只改变当回合的推进指令，不叠加购买改动。'
    show(cases.some(t=>t.i===selected)?selected:cases[0]?.i)
  }
  $('kinds').onclick=e=>{
    if(!e.target.dataset.kind)return
    kind=e.target.dataset.kind
    draw()
  }
  for(const id of ['players','mode','contact'])$(id).onchange=draw
  $('reset').onclick=()=>{
    for(const id of ['players','mode','contact'])$(id).selectedIndex=0
    draw()
  }
  $('body').onclick=e=>{
    const b=e.target.closest('button')
    if(b)show(+b.dataset.map)
  }
  const step=d=>show(view.cases[view.cases.findIndex(t=>t.i===selected)+d]?.i)
  $('previous').onclick=()=>step(-1)
  $('next').onclick=()=>step(1)
  const skipped=rows.filter(r=>!r.cases.length).length
  $('fullLabel').textContent='全部 '+rows.length+' 张原图 · 含 '+skipped+' 张无分叉地图'
  $('allRows').innerHTML=rows.map(r=>`<tr><td>${num(r.i)}</td><td>${sides(r.players)}</td><td>${r.seat+1}</td><td>${races[r.race]}</td>
    <td>${badge(r.original)}</td><td>${r.original.rounds}</td><td>${r.original.losses}</td>
    <td>${r.cases.map(t=>`<button data-kind="${t.point.kind}" data-id="${r.i}">${t.point.kind==='purchase'?'购买':'推进'} · ${t.point.round} 回合</button>`).join(' ')||'无分叉'}</td></tr>`).join('')
  $('allRows').onclick=e=>{
    if(!e.target.dataset.kind)return
    kind=e.target.dataset.kind
    selected=+e.target.dataset.id
    $('reset').click()
    $('detail').scrollIntoView({block:'start'})
  }
  draw()
}


const style=`
*{box-sizing:border-box}
:root{--ink:#223749;--muted:#576975;--border:#dce3e5;--back:#f4f5f3;--teal:#086959;--gold:#deb469;--blue:#295375}
body{font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;margin:0;color:var(--ink);background:var(--back)}
button,select{font:inherit;color:inherit;border:0;padding:0;background:none;cursor:pointer}
button:disabled{cursor:default;opacity:.45}
button:not(:disabled):hover,select:hover{background:#e9f3f4;color:#153e4c}
:focus-visible{outline:3px solid #e19039;outline-offset:-2px}
main,.wrap{width:min(1340px,95%);margin:auto}
h1,h2,h3,p{margin:0}
h1{font-size:28px;letter-spacing:.05em}
h2{font-size:18px}
h3{font-size:16px}
.row,.line,nav,.filters,.steps,.toggle{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.row,nav{justify-content:space-between}
header{position:relative;background:linear-gradient(115deg,#112a40,#224e61 80%);color:#fff;overflow:hidden}
header .wrap{display:flex;align-items:center;gap:22px;padding:23px 0}
header svg{width:83px;flex-shrink:0}
header small{font-size:12px;letter-spacing:.15em;color:#f6d78e}
header p{color:#d1e1e7;font-size:13px}
nav{padding:16px 0}
.toggle{border:1px solid var(--border);border-radius:10px;background:white;gap:4px;padding:4px}
.toggle button{padding:7px 20px;border-radius:7px;font-weight:bold}
.toggle [aria-pressed=true]{background:var(--blue);color:white}
.filters label{color:var(--muted);font-size:13px}
.filters select,.steps button,#reset{border:1px solid #cad6dc;border-radius:7px;background:#fff;padding:6px 8px;margin-left:6px;color:var(--ink)}
#reset{font-size:13px;margin:0}
.panel{background:white;border-radius:15px;border:1px solid var(--border);box-shadow:0 3px 6px #43515a05;padding:18px 20px;min-width:0}
#eligible,#position,.caption,#scope,footer,#note,.meta,.victor{font-size:12px;color:var(--muted)}
.comparison{display:grid;grid-template-columns:1.7fr 1fr;align-items:center;gap:22px}
.score{display:grid;grid-template-columns:80px minmax(60px,1fr) 125px 69px 93px;align-items:center;text-align:center;padding:4px 0;gap:6px}
.score>*:first-child{text-align:left}
.score.caption{margin:6px 0 2px;font-size:12px}
.bar{display:flex;height:13px;border-radius:5px;overflow:hidden;background:#f3f4f5}
.bar i:first-child,.mark:first-child:before{background:#118774}
.bar i:nth-child(2),.mark:nth-child(2):before{background:#93aabd}
.bar i:last-child,.mark:last-child:before{background:#e6ac49}
.mark:before{content:"";display:inline-block;width:8px;height:8px;border-radius:2px;margin:0 4px 0 7px}
.summary{background:#f2f7f7;padding:14px 16px;border-radius:10px}
.summary strong{font-size:15px}
#pair{padding:4px 0}
.layout{display:grid;grid-template-columns:332px minmax(0,1fr);gap:14px;margin:14px 0}
aside.panel{padding:17px 12px}
aside h2{margin-left:6px}
#cols,#body button{display:grid;width:100%;grid-template-columns:.84fr .75fr .9fr 1fr 1fr;gap:3px;text-align:center;align-items:center;font-size:12px}
#cols{color:var(--muted);margin:8px 0 3px;padding:6px 2px}
#body{max-height:434px;overflow:auto;scrollbar-width:thin}
#body button{padding:5px 3px;border-radius:7px}
#body button[aria-pressed=true]{background:#e3eff5;box-shadow:inset 3px 0 var(--blue)}
#body .badge{margin:auto}
.badge,.na{min-width:36px;padding:2px 5px;border-radius:5px;text-align:center;display:inline-block;font-size:12px;font-weight:650}
.win{color:#046553;background:#d5f2e6}
.loss{color:#3e576c;background:#e9eef2}
.timeout{color:#854308;background:#ffedc5}
.na{color:#8996a2}
#none{padding:32px 0}
#detail{scroll-margin-top:12px}
.steps{gap:5px}
.steps button{padding:4px 9px;font-size:13px;margin:0}
#scope{margin-top:2px;font-size:13px}
#facts{margin:14px 0 8px;background:#f5f6f6;padding:9px 12px;color:#394f5b;font-size:13px;border-radius:7px}
#goal{font-size:13px}
#routes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:11px;margin-top:15px}
article{min-width:0;padding:14px 13px;border:1px solid var(--border);border-top:3px solid #498373;border-radius:10px;overflow-wrap:anywhere}
.route{display:flex;flex-direction:column}
article.original{border-top-color:#7693af}
article.hero,article.duo{border-top-color:#dcab55}
article.empty{border-top-color:var(--border);color:var(--muted)}
.empty p{font-size:13px;margin-top:20px}
.commands>div{font-size:14px;font-weight:600;margin-top:13px}
.commands small{display:block;margin-top:3px;color:var(--muted);font-weight:400;font-size:12px}
.commands .skipped,.commands .skipped small{color:#925617}
code{font:12px ui-monospace,Consolas,monospace;color:#44576b;overflow-wrap:anywhere}
.meta{padding:10px 0 15px}
.meta p+p{margin-top:5px}
.result{margin-top:auto;display:flex;gap:6px;justify-content:space-between;border-top:1px solid var(--border);padding-top:10px;color:var(--muted);font-size:12px}
.result b{display:block;font-size:19px;line-height:1.3;color:var(--ink)}
.victor{margin:8px 0}
summary{cursor:pointer;color:var(--blue);font-weight:600}
.route summary{font-size:12px}
pre{white-space:pre-wrap;word-break:break-word;font:12px/1.5 Consolas,monospace}
#full{overflow:auto}
table{width:100%;margin-top:12px;border-collapse:collapse;white-space:nowrap;font-size:13px;text-align:left}
td,th{border-bottom:1px solid var(--border);padding:7px 9px}
td button{color:var(--blue);padding:3px 5px;text-decoration:underline}
footer{padding:14px 4px 27px}
footer p+p{margin-top:4px}
@media(max-width:1100px){
 .comparison{grid-template-columns:1fr;gap:10px}
 .layout{grid-template-columns:1fr}
 #body{max-height:166px}
 #cols,#body button{grid-template-columns:repeat(5,1fr)}
 .summary{padding:10px 13px}
}
@media(max-width:760px){
 .panel{padding:14px}
 header svg{width:59px}
 header .wrap{gap:13px}
 .score{font-size:13px;grid-template-columns:65px 1fr 110px 55px 70px}
 #routes{grid-template-columns:1fr}
 .filters{gap:8px}
 .filters select,#reset{margin-left:0}
 .result{justify-content:flex-start;gap:30px}
}
@media(max-width:540px){
 h1{font-size:24px}
 header svg{display:none}
 header .wrap{padding:17px 0}
 .filters{justify-content:space-between;gap:4px;width:100%;align-items:end}
 .filters label{display:flex;flex-direction:column;font-size:12px}
 .filters select,#reset{padding:6px 4px;font-size:12px;margin-top:3px;min-height:32px}
 .score,.score.caption{font-size:12px;grid-template-columns:1.12fr 1.67fr .95fr 1.18fr;gap:2px}
 .score.caption span:nth-child(2){display:none}
 .bar{grid-column:1/-1;grid-row:2;height:7px}
 .score .mark:before{margin:0 2px}
 #cols,#body button{font-size:11px}
 #at{font-size:16px}
 .steps button{padding:3px 7px}
 .toggle{width:100%}
 .toggle button{flex:1;padding:6px}
}
`


export function render(config,blocks){
  const rows=check(config,blocks)
  const data=JSON.stringify({rows,races,units,dusk,heroes:heroes()}).replaceAll('<','\\u003c')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>对局分叉 · 雾河战记 · 第七期 ${rows.length} 张训练图</title>
<style>${style}</style>
</head>
<body>
<header><div class="wrap">
<svg aria-hidden="true" viewBox="0 0 86 86" fill="none" stroke="#f1c576" stroke-linecap="round" stroke-width="3">
<path d="M43 71V14 M14 14v12q0 9 9 12l11 4q9 3 9 12 M72 14v12q0 9-9 12l-11 4q-9 3-9 12"/>
<g stroke="#bccfda" fill="#143049"><circle cx="14" cy="14" r="7"/><circle cx="43" cy="14" r="7"/><circle cx="72" cy="14" r="7"/></g>
<path d="M43 62l9 9-9 9-9-9z" fill="#f1c576"/></svg>
<div><small>雾河战记　/　第七期训练　·　${rows.length} 张图</small><h1>对局分叉</h1>
<p>同图、同席、同回合。沿用相同的战斗随机流，从同一决策点分别走到终局。</p></div>
</div></header>
<main>
<nav>
<div class="toggle" id="kinds" role="group" aria-label="分叉类型"><button data-kind="purchase">购买对照</button><button data-kind="advance">推进对照</button></div>
<div class="filters">
<label>人数<select id="players"><option value="0">全部</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select></label>
<label>接敌<select id="contact"><option value="all">全部</option><option value="clear">未接敌</option><option value="contact">已接敌</option><option value="pressure">受压</option></select></label>
<label>模式<select id="mode"><option value="all">全部</option><option value="city">城市</option><option value="war">战争</option></select></label>
<button id="reset">重置筛选</button>
</div>
</nav>
<section class="panel comparison"><div>
<div class="row"><h2 id="caption"></h2><span id="eligible"></span></div>
<div class="score caption"><span>路线</span><span><span class="mark">胜</span><span class="mark">负或平</span><span class="mark">超时</span></span><span>胜 / 负平 / 超时</span><span>胜率</span><span>较原路线<br>新增 / 丢失</span></div>
<div id="bars"></div>
</div><div class="summary" aria-live="polite"><strong>两条替代路线的胜负变化</strong><p id="pair"></p><p id="note"></p></div></section>
<div class="layout">
<aside class="panel"><h2>逐局查看</h2><div id="cols"></div><div id="body"></div><p id="none">当前筛选没有分叉，请调整条件。</p></aside>
<section class="panel" id="detail">
<div class="row"><h2 id="at"></h2><div class="steps"><button id="previous" aria-label="上一局">←</button><span id="position"></span><button id="next" aria-label="下一局">→</button></div></div>
<p id="scope"></p><p id="facts"></p><p id="goal"></p><div id="routes"></div>
</section>
</div>
<details class="panel"><summary id="fullLabel"></summary>
<div id="full"><table><thead><tr><th>地图</th><th>人数</th><th>席位</th><th>种族</th><th>原结果</th><th>回合</th><th>己方损失</th><th>查看分叉</th></tr></thead><tbody id="allRows"></tbody></table></div></details>
<footer>
<p id="foot"></p>
<p>每图固定一个席位，从第 5 回合起分别取首个符合条件的购买和推进时机。购买与推进的样本可能重叠，不能相加。地图编号从 0 起，席位从 1 起。</p>
<p>近敌为离己方任一单位 5 格内的可见敌军，双方都不计守卫。近敌数达到己方人数的一半时记为受压。步、弓、法分别指近战、物理远程和远程法术角色。</p>
<p>新增指原先未胜、改动后获胜的地图数，丢失反之。超时算作未胜。缺少替代方案时显示「—」。这些训练图经过条件筛选，结果不能外推为独立地图胜率。</p>
<p>区组指纹　<code>${digest(blocks.map(b=>b.hash))}</code></p>
</footer>
</main>
<script>(${dashboard.toString()})(${data},${comparison.toString()})</script>
</body>
</html>
`.replaceAll('\r\n','\n')
}

export function report({count=1,verify=false}={}){
  assert.ok(Number.isSafeInteger(count)&&count>=1&&count<=4,'--count must be 1..4')
  const read=name=>JSON.parse(readFileSync(new URL(name+'.json',dir),'utf8'))
  const blocks=Array.from({length:count},(_,i)=>read('block-'+i))
  const html=render(read('config'),blocks),hash=digest(html)
  const file='对局分叉-'+count+'.html',target=new URL(file,dir)
  if(!verify&&!existsSync(target))writeFileSync(target,html,{flag:'wx'})
  assert.equal(digest(readFileSync(target,'utf8')),hash,'Report differs from source blocks')
  return {file,count,maps:count*32,hash}
}
if(import.meta.main){
  const {values}=parseArgs({options:{count:{type:'string',default:'1'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(report({...values,count:Number(values.count)})))
}
