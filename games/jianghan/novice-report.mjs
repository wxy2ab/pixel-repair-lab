// Run after the batches in README.md. No rerolls or dropped games.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {routes} from './advisor.js'
import {rulers} from './realm.js'
import {D} from './core.js'

const scenarios={standard:'江汉初起',frontier:'北关争马',delta:'百舸争流'}
const paths={military:'军事',politics:'政治',economy:'商贸',welfare:'民生',score:'治绩',elimination:'覆亡'}
const houses=Object.fromEntries(D.factions.map(r=>[r.id,r.zh]))
const url=name=>new URL('design/novice-'+name,import.meta.url)
const key=r=>r.scenario+' '+r.player+' '+r.target
const total=(rows,k)=>rows.reduce((n,r)=>n+Number(r[k]),0)
const wins=rows=>total(rows,'success')
const rate=rows=>wins(rows)+'/'+rows.length+'（'+(100*wins(rows)/rows.length).toFixed(1)+'%）'
const off=rows=>rows.filter(r=>r.winner===r.player&&r.success==='0').length
const losses=rows=>rows.length-wins(rows)-off(rows)
const active=rows=>rows.filter(r=>r.success==='1')
const missing=rows=>72-new Set(active(rows).map(key)).size
const mean=rows=>rows.length?(total(rows,'month')/rows.length).toFixed(1):'—'
const by=(rows,id)=>rows.filter(r=>r.target===id)
const seeds=rows=>[...new Set(rows.map(r=>r.seed))].join(',')
function load(name,repeat){
  const [header,...lines]=readFileSync(url(name+'.csv'),'utf8').trim().split(/\r?\n/)
  const cols=header.split(',')
  const rows=lines.map(l=>{
    const row=l.split(',')
    assert.equal(row.length,cols.length)
    const r=Object.fromEntries(cols.map((c,i)=>[c,row[i]]))
    assert.ok(r.month>=1&&r.month<=120)
    assert.equal(Number(r.success),Number(r.winner===r.player&&r.paths.split('+').includes(r.target)))
    assert.ok(scenarios[r.scenario]&&rulers.includes(r.player)&&routes.includes(r.target))
    return r
  })
  assert.equal(rows.length,72*repeat)
  assert.equal(new Set(rows.map(r=>key(r)+' '+r.seed)).size,rows.length)
  for(const k of new Set(rows.map(key)))assert.equal(rows.filter(r=>key(r)===k).length,repeat)
  assert.equal(new Set(rows.map(key)).size,72)
  return rows
}
const old=load('v7',1),first=load('default',1),extra=load('validation',3),fresh=load('holdout',3)
assert.deepEqual(old.map(r=>[key(r),r.seed]),first.map(r=>[key(r),r.seed]))
for(const r of fresh)assert(!extra.concat(first).some(v=>v.seed===r.seed))
const rows=[...first,...extra,...fresh]
const out=[],line=(...args)=>out.push(...args)
const matrix=(...args)=>line('| '+args.join(' | ')+' |')
function header(...args){line('');matrix(...args);matrix(...args.map(()=>'---'))}
line('# 江汉春秋 · 从第一月跟随军师到结局','',
'每局只设一次志向，全程按军师拟令，战斗托管。结局必须由玩家获胜且胜法包含选定路线。先以其他路线获胜、十年治绩胜均另计。','',
'三剧本 × 六势力 × 四条路线，共 72 种组合。默认开局按指定路线获胜 '+rate(first)+'。每种组合连同另外六个种子各试七次，至少一次按目标获胜的有 '+(72-missing(rows))+' 种，七次全胜的有 '+first.filter(r=>wins(rows.filter(v=>key(v)===key(r)))===7).length+' 种。','',
'## 四条路线')
header('路线','旧版默认','新版默认','另外三组（参与改进）','另三组独立复测','七组同路胜','获胜平均月','本人其他胜法','未胜')
for(const id of [...routes,null]){
  const pick=a=>id?by(a,id):a
  const all=pick(rows)
  matrix(paths[id]||'全部',rate(pick(old)),rate(pick(first)),rate(pick(extra)),rate(pick(fresh)),rate(all),mean(active(all)),off(all),losses(all))
}
line('','同一默认开局，旧版没有追加政令的月份为 '+total(old,'empty')+'/'+total(old,'month')+'，新版为 '+total(first,'empty')+'/'+total(first,'month')+'。空月表示沿用既有安排，未必是失误。新版共试 '+rows.length+' 局、'+total(rows,'month')+' 个月，累计发出 '+total(rows,'orders')+' 条政令，出现缺粮的有 '+total(rows,'food')+' 个月，欠饷或欠俸的有 '+total(rows,'arrears')+' 个月。同月多城出问题按一个月计。','',
'## 哪些地方容易卡住','',
'1. 旧版只给单项提示。在这套新手模型中，军事组没有发出过攻城令，政治组单局最多拿到一张郡票。商贸组的最长连续达标纪录是四个月，均衡长局需要六个月。民生组没有取得四座直辖城。新版把扩张、内政、外交和探索放进同一份可以核签的月计划。',
'2. 政治需要跨年守票。默认「江汉初起」临川和江陵在首届达标后，尚未等到下一次表决，临海已在第 41 月和第 40 月取得商贸胜利。巴山在第 45 月连续两届达标，朔原同月达成军事胜利，按同月决胜规则朔原胜出。',
'3. 争取指定路线和尽快赢有时冲突。在改进组 54 局政治对照里，[加入停销前](novice-before-reserve.csv)为 29 局政治胜、13 局其他胜法，加入后为 37 局政治胜、1 局其他胜法。指定路线多赢 8 局，总胜局少了 4 局。游戏会在核签前提示风险，可撤回停销令。独立组的政治胜局同样是 37/54。',
'4. 在本轮七组开局中，「江汉初起」巴山走政治最难，仅种子 2687479394 在第 45 月以政治获胜。临海在这批开局里三剧本合计 84 局都达成指定目标。这两个结果都只适用于当前样本和跟随方式。','',
'## 剧本与势力','',
'每格为默认结果及结局月份，加号前后分别是改进组和独立组的同路胜局数（各三局）。例如「胜 42 · 2+3」表示默认第 42 个月按目标胜出，另两组分别赢了 2 局和 3 局。「转商贸」表示玩家先达成商贸胜利，「负」表示未胜。')
const short=r=>r.success==='1'?'胜':r.player===r.winner?'转'+r.paths.split('+').map(k=>paths[k]).join('、'):'负'
for(const [scenario,name] of Object.entries(scenarios)){
  line('','### '+name)
  header('势力',...routes.map(id=>paths[id]),'七组合计')
  for(const player of rulers){
    const match=r=>r.scenario===scenario&&r.player===player
    matrix(houses[player],...routes.map(id=>{
      const p=g=>by(g.filter(match),id)
      const [r]=p(first)
      return short(r)+' '+r.month+' · '+wins(p(extra))+'+'+wins(p(fresh))
    }),rate(rows.filter(match)))
  }
  const g=rows.filter(r=>r.scenario===scenario)
  matrix('合计',...routes.map(id=>rate(by(g,id))),rate(g))
}
line('','## 默认开局未按指定路线取胜的对局')
header('剧本','玩家','目标','结局月','胜者','实际结果','目标连续达标峰值','另六局同路胜','可复现的胜局种子及月份')
for(const r of first.filter(r=>!Number(r.success))){
  const group=[...extra,...fresh].filter(v=>key(v)===key(r))
  const example=active(group)[0]
  matrix(scenarios[r.scenario],houses[r.player],paths[r.target],r.month,houses[r.winner]||'—',r.paths.split('+').map(k=>paths[k]).join('、'),r.streak,rate(group),example?example.seed+' · 第 '+example.month+' 月':'尚未取胜')
}
line('','## 浏览器逐月复现','',
'四次操作回放都在「江汉初起」，逐月核对军师给出的政令，首月验证整套撤回、重新拟令和读档，最后核对胜负、胜法和日期。回放用于检验界面，不再计入 504 局。','',
'| 路线 | 势力 | 世界种子 | 浏览器尺寸 | 结局 |',
'| --- | --- | --- | --- | --- |',
'| 军事 | 朔原 | 2 | 1366 × 850 | [第 42 月](screenshots/江汉春秋-新手军事胜局.jpg) |',
'| 政治 | 巴山 | 2687479394 | 390 × 844 | [第 45 月](screenshots/江汉春秋-新手政治胜局.jpg) |',
'| 商贸 | 临海 | 2 | 844 × 390 | [第 25 月](screenshots/江汉春秋-新手商贸胜局.jpg) |',
'| 民生 | 江陵 | 2 | 320 × 660 | [第 35 月](screenshots/江汉春秋-新手民生胜局.jpg) |','',
'## 复测方法','',
'- [旧版对照](novice-v7.csv)与[新版默认](novice-default.csv)用相同剧本种子。'+Object.entries(scenarios).map(([id,n])=>n+' '+first.find(r=>r.scenario===id).seed).join('，')+'。已知默认开局参与过调整。',
'- [改进组](novice-validation.csv)为 '+seeds(extra)+'。分析这一组的失利后调整过政治路线。',
'- [独立复测](novice-holdout.csv)为 '+seeds(fresh)+'。各用同一批启动参数完整跑完 72 局，未剔除失利。每种组合的样本量很小，结果用于找卡点，不能当作真人胜率。',
'- 旧版模型执行前三张建议卡片和选定路线中的可拟政令及给定具体对象与操作的手动指示，按局势刷新。需自行判断是否宣战、选兵、选目标等步骤时不自行补全。旧版数据衡量这种跟随方式的局限。',
'- 新版从普通玩家开局。只用本月方略列出的政令，出访揭晓后再采纳处置，遇到让城求庇护按建议谢绝。不重开、不读档、不使用玩家 AI，不提前读取结算。每条建议须通过玩家的下令检查。胜负由原有结算判定。',
'- CSV 记录实际月数、胜者和胜法。orders 为政令数，empty 为未追加政令的月数，longest 为最长连续空月，attacks 为攻城令，trips 为出访数，food 和 arrears 统计短缺月份。owned 至 streak 均为各指标各自的结算峰值，可能分属不同月份，不能用峰值拼出胜利。',
'- [执行命令与操作说明](../README.md#新手跟随推演)可重跑每一局，也可按月查看政令、收支、四条路线进展和城池状态。')
writeFileSync(url('results.md'),out.join('\n')+'\n')
console.log(rate(first),rate(extra),rate(fresh),rate(rows),'uncovered',missing(rows))
