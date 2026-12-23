import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {D} from './core.js'
import {rulers} from './realm.js'
import {routes} from './advisor.js'
import {names} from './scenes.js'

const file=k=>new URL('./design/novice-'+k,import.meta.url)
const scenarios=Object.keys(names)
const house=id=>D.factions.find(g=>g.id===id)?.zh||'覆亡'
const goals={military:'军事',politics:'政治',economy:'商贸',welfare:'民生',score:'治绩',elimination:'覆亡'}
const id=r=>[r.seed,r.scenario,r.player,r.target].join('/')
const pick=(r,scenario,player)=>r.scenario===scenario&&r.player===player
const politics=rows=>rows.filter(r=>r.target==='politics')
const sum=(rows,k)=>rows.reduce((n,r)=>n+Number(r[k]),0)
const count=rows=>sum(rows,'success')
const other=rows=>rows.filter(r=>r.player===r.winner&&!Number(r.success)).length
const rate=rows=>count(rows)+'/'+rows.length+'（'+(100*count(rows)/rows.length).toFixed(1)+'%）'
const group=rows=>[...new Set(rows.map(r=>r.seed))]
const bashan=rs=>politics(rs).filter(r=>pick(r,'standard','F6'))

function load(k,n){
  const [fields,...lines]=readFileSync(file(k+'.csv'),'utf8').trim().split(/\r?\n/).map(x=>x.split(','))
  assert.equal(lines.length,n,k)
  const rows=lines.map(values=>{
    assert.equal(fields.length,values.length)
    const r=Object.fromEntries(fields.map((v,i)=>[v,values[i]]))
    assert.ok(scenarios.includes(r.scenario)&&rulers.includes(r.player)&&routes.includes(r.target))
    assert.ok(Number(r.month)>0&&Number(r.month)<=120)
    assert.equal(Number(r.success),Number(r.player===r.winner&&r.paths.split('+').includes(r.target)))
    return r
  })
  assert.equal(new Set(rows.map(id)).size,n)
  return rows
}

function match(before,after){
  const old=new Map(before.map(r=>[id(r),r]))
  assert.equal(old.size,after.length)
  let gain=0,drop=0
  for(const r of after){
    const v=old.get(id(r))
    assert.ok(v,id(r))
    if(r.target!=='politics')assert.deepEqual(r,v)
    if(r.success>v.success)gain++
    if(r.success<v.success)drop++
  }
  return {gain,drop}
}

const base=load('default',72),opening=load('v9-default',72)
const prev=[...politics(base),...politics(load('validation',216)),...politics(load('holdout',216))]
const known=[...politics(opening),...load('v9-known',108)]
const before=load('v9-control',864),current=load('v9-holdout',864)
const last=load('v9-retest-v8',216),blind=load('v9-retest-plan',216)
const oldWest=load('v9-bashan-v8',20),west=load('v9-bashan-plan',20)
assert.equal(bashan(west).length,20)
const waves=[['默认开局',base,opening],['原七组政治',prev,known],['扩充组四路线',before,current],['扩充组政治',politics(before),politics(current)],['巴山专项',oldWest,west],['独立政治复测',last,blind]]
for(const [k,rows,n] of [['扩充组',current,72],['独立政治复测',blind,18],['巴山专项',west,1]]){
  for(const seed of group(rows))assert.equal(rows.filter(v=>v.seed===seed).length,n,k+' '+seed)
}
assert.equal(new Set([...group(current),...group(blind),...group(west)]).size,44)
assert.ok(!group(known).some(k=>group([...current,...blind,...west]).includes(k)))
const out=[],line=(...s)=>out.push(...s),row=(...s)=>line('| '+s.join(' | ')+' |')
function heading(...s){line('');row(...s);row(...s.map(()=>'---'))}
line('# 江汉春秋 · 第九版军师政治路线复测','',
'普通玩家开局，先选志向，战斗托管。每月只下军师列出的政令，出访结果揭晓后再采纳处置，遇到让城请求按建议谢绝。不读档、不给玩家额外资源。须由玩家获胜且结局包含选定路线，才能记作成功。抢先达成其他胜法或治绩获胜均另计。','',
'**默认开局 '+count(opening)+'/72。** 另外增加 44 个不同的随机种子。最后 12 个种子在策略及补粮方案确定后用于独立政治复测。默认组与扩充组参与了调整，不把它们算入独立成绩。','',
'## 同开局比较','',
'按剧本、种子、势力和志向逐局配对。新增成功表示旧版没有按目标获胜而新版做到了。退步表示原本达标但新版未达标。各行存在包含关系，不能相加。')
heading('范围','第八版','第九版','新增成功','退步','新版其他胜法','新版未胜')
for(const [k,a,b] of waves){
  const {gain,drop}=match(a,b)
  row(k,rate(a),rate(b),gain,drop,other(b),b.length-count(b)-other(b))
}
line('','## 巴山在江汉初起为何只赢了一局','',
'原七局中，五局被朔原以军事抢先或同月击败，一局由巴山先达成商贸。全部七局最快到第 30 月才有六票，因此错过第 21 月的九月表决。即使第 33 月成功，也必须等到第 45 月。另有一局发拥立函占掉续盟窗口，盟约到期后，尚未到期的拥立也不再提供郡票。[原七局逐郡复盘](ballot-audit.md)列出每次表决的城票。','',
'默认种子 2 的关键在陇山。第八版守在四城，第 45 月已有八票并连续两届达标，但朔原同时满足军事条件，以治绩 65 比 56 胜出。新版第 9 月已控制陇西、栈亭，提前拿到陇山郡票。第 45 月巴山直辖六城，朔原只有八城，未达到军事所需的十城。巴山以六票连任取胜。[开局方略](screenshots/江汉春秋-巴山开局.jpg) · [表决前试票](screenshots/江汉春秋-巴山连任.jpg) · [实际结局](screenshots/江汉春秋-巴山政治胜局.jpg)','',
'下表按第 9、21、33、45 月实际结算的表决顺序排列，已经结局的月份留空。表决前的试票还可能因交割、战事和民生发生变化。')
// The detailed logs include every diplomatic action. Keep only settlement
// evidence here so a report can also be rebuilt from the archived results.
if(process.argv.includes('--audit')){
  const raw=tag=>JSON.parse(readFileSync(new URL('../../test-results-jianghan/v9/ballot-'+tag+'.json',import.meta.url),'utf8'))
  const compact=g=>({
    month:g.month,winner:g.winner,paths:g.paths,orders:g.orderCount,
    ballots:g.history.filter(r=>r.ballot).map(r=>({month:r.month,counties:r.regions.filter(c=>c.winner===g.player).map(c=>c.name),
      owned:r.owned,seats:r.seats,reputation:r.rep,supporters:r.supporters,score:r.score}))
  })
  const old=raw('old'),next=raw('new')
  const summary=old.map((g,i)=>{
    assert.equal(g.seed,next[i].seed)
    return {seed:g.seed,old:compact(g),current:compact(next[i])}
  })
  assert.equal(summary.length,7)
  writeFileSync(file('v9-ballots.json'),JSON.stringify(summary,null,2)+'\n')
}
const audit=JSON.parse(readFileSync(file('v9-ballots.json'),'utf8'))
heading('种子','旧版各届票数','新版各届票数','旧版结局','新版结局')
const verdict=r=>house(r.winner)+' · '+(r.paths.map(k=>goals[k]).join('、')||'治绩')+' · 第 '+r.month+' 月'
for(const [i,v] of audit.entries()){
  const a=bashan(prev)[i],b=bashan(known)[i]
  for(const [record,check] of [[v.old,a],[v.current,b]]){
    assert.equal(String(v.seed),check.seed)
    assert.equal(String(record.month),check.month)
    assert.equal(record.winner,check.winner)
    assert.equal(record.paths.join('+'),check.paths)
    assert.equal(record.orders,Number(check.orders))
  }
  const series=g=>g.ballots.map(v=>v.counties.length).join('、')
  row(v.seed,series(v.old),series(v.current),verdict(v.old),verdict(v.current))
}
line('','未跑通的原种子 709939492 在第 33 月拿到首届六票，临海第 43 月商贸胜出，离第二届还差两个月。')
heading('巴山 · 江汉初起','旧版政治胜','新版政治胜')
for(const [k,a,b] of waves.filter(([k])=>!['默认开局','扩充组四路线'].includes(k)))row(k,rate(bashan(a)),rate(bashan(b)))
const allWest=rs=>[...bashan(rs[0]),...bashan(rs[1]),...rs[2]]
const westA=allWest([before,last,oldWest]),westB=allWest([current,blind,west])
assert.equal(group(westB).length,44)
row('全部 44 个新种子',rate(westA),rate(westB))
line('','这 44 局包括参与改进的开局，不能替代独立复测的 12 局。','',
'## 默认开局全表','',
'表内为按所选路线获胜的月份，括号内为剧本默认种子。')
heading('剧本','势力',...routes.map(k=>goals[k]))
for(const scenario of scenarios)for(const player of rulers){
  const a=opening.filter(r=>pick(r,scenario,player))
  row(names[scenario][0]+'（'+names[scenario][4]+'）',house(player),...routes.map(k=>{
    const r=a.find(v=>v.target===k)
    return Number(r.success)?r.month:'未达成'
  }))
}
line('','## 新种子按剧本和势力分列','',
'下表仅统计政治路线。每格为同一批 12 个种子的旧版与新版达标局数。')
for(const [k,a,b] of waves.slice(3).filter(([k])=>k!=='巴山专项')){
  line('','### '+k)
  heading('剧本',...rulers.map(house),'合计')
  for(const sc of scenarios){
    const both=(r,h)=>r.scenario===sc&&(!h||r.player===h)
    const cell=h=>count(a.filter(r=>both(r,h)))+' → '+count(b.filter(r=>both(r,h)))
    row(names[sc][0],...rulers.map(cell),cell())
  }
}
line('','## 扩充组四路线')
heading('路线','旧版','新版','新版其他胜法','缺粮月份','欠饷月份')
for(const k of routes){
 const a=before.filter(r=>r.target===k),b=current.filter(r=>r.target===k)
 row(goals[k],rate(a),rate(b),other(b),sum(b,'food'),sum(b,'arrears'))
}
line('','政治路线扩大版图后，新占城池容易在春收前断粮。最初在扩充组出现 22 个缺粮月份，军师现在按本月缺口安排境内调粮。扩充组更新后为 '+sum(politics(current),'food')+' 个缺粮月份。独立复测的 '+sum(blind,'month')+' 个月中，有 '+sum(blind,'food')+' 个月缺粮、'+sum(blind,'arrears')+' 个月欠饷。每月多城同时短缺只计一个月。','',
'## 逐局记录与复现','',
'- 默认组用[旧版 72 局](novice-default.csv)和[新版 72 局](novice-v9-default.csv)。原六个额外种子见[新版政治 108 局](novice-v9-known.csv)。',
'- 扩充组用[旧版 864 局](novice-v9-control.csv)和[新版 864 局](novice-v9-holdout.csv)。三条未改动的路线共 648 局，逐项核对结果相同。',
'- 巴山专项用[旧版 20 局](novice-v9-bashan-v8.csv)和[新版 20 局](novice-v9-bashan-plan.csv)。',
'- 独立复测用[旧版 216 局](novice-v9-retest-v8.csv)和[新版 216 局](novice-v9-retest-plan.csv)。',
'- [原七局逐届记录](novice-v9-ballots.json)包含郡票、直辖城、信誉、拥立者与结局。[复现方法](../README.md#第九版政治路线)列出命令。CSV 末尾的数值为各项峰值，不能代替同一月份的实际表决。')
writeFileSync(file('v9-results.md'),out.join('\n')+'\n')
console.log(out.slice(0,15).join('\n'))
