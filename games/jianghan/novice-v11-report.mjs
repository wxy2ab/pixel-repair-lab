// Rebuild from archived summaries. The CSV writers only emit enums and numbers.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const design=new URL('design/',import.meta.url)
const name={F1:'临川',F2:'安陵',F3:'朔原',F4:'江陵',F5:'临海',F6:'巴山'}
const scenario={standard:'江汉初起',frontier:'北关争马',delta:'百舸争流'}
const path={military:'军事',politics:'政治',economy:'商贸',welfare:'民生',score:'治绩',elimination:'覆灭'}
const key=r=>[r.scenario,r.seed,r.player,r.target].join('/')
const win=r=>r.success==='1'
const off=r=>r.player===r.winner&&!win(r)
const lin=r=>r.scenario==='standard'&&r.player==='F1'&&r.target==='politics'
const port=r=>r.player==='F5'&&r.target==='politics'
function load(id){
  const [head,...body]=readFileSync(new URL('novice-v'+id+'.csv',design),'utf8').trim().split(/\r?\n/)
  const fields=head.split(',')
  const rows=body.map(line=>{
    const data=line.split(',')
    assert.equal(fields.length,data.length)
    const r=Object.fromEntries(fields.map((field,i)=>[field,data[i]]))
    assert.ok(name[r.player]&&scenario[r.scenario]&&path[r.target])
    assert.equal(win(r),r.player===r.winner&&r.paths.split('+').includes(r.target))
    assert.ok(+r.month>0&&+r.month<=120)
    if(r.home){
      assert.ok(+r.away<=+r.month&&+r.seatless<=+r.away)
      assert.equal(+r.lost>0,+r.away>0)
      assert.ok(!+r.recovered||+r.lost>0&&+r.recovered>+r.lost)
    }
    return r
  })
  assert.equal(new Set(rows.map(key)).size,rows.length)
  return rows
}
const index=rows=>new Map(rows.map(r=>[key(r),r]))
const count=(rows,fn)=>rows.filter(fn).length
function pair(a,b,n){
  const m=index(a)
  assert.equal(m.size,n)
  assert.equal(b.length,n)
  return b.map(now=>{
    const old=m.get(key(now))
    assert.ok(m.delete(key(now)),key(now))
    return {old,now}
  })
}
const matched=(group,n)=>pair(load('11-'+group+'-control'),load('11-'+group+'-plan'),n)
const defaults=pair(load('10-default'),load('11-default'),72)
assert.ok(defaults.every(q=>win(q.now)))
for(const q of defaults)if(q.now.target!=='politics')assert.deepEqual(q.now,q.old)
const replay=pair(load('10-replay'),load('11-replay'),216)
const original=index(load('9-retest-plan'))
const drops=replay.filter(q=>win(original.get(key(q.old)))&&!win(q.old))
assert.equal(drops.length,5)
const earlier=[...load('10-holdout'),...load('10-final')]
const p0=index([...load('10-control'),...load('10-final-v9')].filter(port))
const harbor=pair(earlier.filter(port),load('11-old-port'),192)
const seats=matched('seats',157)
const lin0=[...earlier,...load('10-linchuan-plan'),...load('10-final-lin')].filter(lin)
const earlierSeats=index(lin0)
const legacy=seats.filter(q=>earlierSeats.has(key(q.old)))
assert.equal(legacy.length,144)
const world=matched('world',1440)
const river=matched('lin',160)
const extra=matched('port',144)
const shore=[...world.filter(q=>port(q.now)),...extra]
const verify=matched('verify',288)
const final=matched('final',576)
const interim=pair(shore.map(q=>q.old),load('11-port-interim'),384)
const before=pair(verify.map(q=>q.old),load('11-verify-interim'),288)
const lookup=index([...load('10-default'),...load('10-replay'),...lin0])
function compare(summary,detail){
  assert.ok(summary)
  for(const k of Object.keys(summary))assert.equal(summary[k],detail[k],key(detail)+' '+k)
}
for(const {old,now} of seats){
  assert.ok(lin(old))
  compare(lookup.get(key(old)),old)
  const check=[...defaults,...replay].find(q=>key(q.now)===key(now))
  if(check)compare(check.now,now)
}
const ids=rows=>new Set(rows.map(q=>q.old.seed))
const allSeeds=ids([...world,...river,...extra,...verify,...final])
assert.equal(ids(world).size,80)
assert.equal(ids(river).size,160)
assert.equal(ids(extra).size,48)
assert.equal(ids(verify).size,96)
assert.equal(ids(final).size,192)
assert.equal(allSeeds.size,496)
for(const group of [shore,verify,final]){
  assert.ok(group.every(q=>port(q.now)))
  for(const scenarioId in scenario)assert.equal(ids(group.filter(q=>q.now.scenario===scenarioId)).size,group.length/3)
}
const used=ids([...legacy,...replay,...defaults])
for(const seed of allSeeds)assert.ok(!used.has(seed))
for(const q of [...world,...river,...extra])assert.equal(q.now.target,'politics')
assert.ok(river.every(q=>lin(q.now)))
assert.ok(extra.every(q=>port(q.now)))
const byRiver=new Map(river.map(q=>[key(q.old),q]))
for(const q of world.filter(q=>lin(q.now))){
  const item=byRiver.get(key(q.old))
  compare(q.old,item.old)
  compare(q.now,item.now)
}
const pct=(n,total)=>n+'/'+total+'（'+(100*n/total).toFixed(1)+'%）'
const result=r=>(name[r.winner]||'无')+' · '+r.paths.split('+').map(v=>path[v]).join('、')+' · 第 '+r.month+' 月'
const table=(head,rows)=>[head,head.map(()=> '---'),...rows].map(r=>'| '+r.join(' | ')+' |').join('\n')
const totals=(label,group)=>{
  const n=group.length,a=count(group,q=>win(q.old)),b=count(group,q=>win(q.now)),other=count(group,q=>off(q.now))
  return [label,pct(a,n),pct(b,n),count(group,q=>!win(q.old)&&win(q.now)),count(group,q=>win(q.old)&&!win(q.now)),other,n-b-other]
}
const fields=['样本','第十版','第十一版','新达标','原胜局失手','本版其他胜法','本版落败']
const seatStats=(label,group)=>{
  const lost=group.filter(r=>+r.lost)
  return [label,pct(lost.length,group.length),count(lost,r=>+r.lost<=12),count(lost,r=>+r.recovered),group.reduce((n,r)=>n+Number(r.seatless),0),count(lost,win),count(group,r=>!+r.lost&&win(r))]
}
const report=[]
const add=(...items)=>report.push(...items)

const gridSeeds=ids(world)
const news=river.filter(q=>!gridSeeds.has(q.old.seed))
const paired=[...world,...news,...extra,...verify,...final]
assert.equal(index(paired.map(q=>q.now)).size,2528)
const linOld=legacy.map(q=>q.old)
const lost=linOld.filter(r=>+r.lost)
assert.equal(lost.length,34)
assert.ok(lost.every(r=>r.occupier==='F4'&&r.lastMarch==='4'&&r.left==='60'))
assert.ok(drops.every(q=>win(q.now)))
const changes=harbor.filter(q=>win(q.old)!==win(q.now))
assert.deepEqual(changes.filter(q=>!win(q.now)).map(q=>q.now.seed).sort(),['2068206768','3087236903','4044957245'])
assert.deepEqual(replay.filter(q=>win(q.old)&&!win(q.now)).map(q=>q.now.seed).sort(),['2423615936','946513929'])
const portFalls=harbor.filter(q=>win(p0.get(key(q.old)))&&!win(q.old))
const portGains=harbor.filter(q=>!win(p0.get(key(q.old)))&&win(q.old))
assert.equal(portFalls.length,14)
assert.equal(portGains.length,11)

add('# 江汉春秋 · 第十一版军师实测',
'玩家选定志向后，逐月提交军师列出的政令，出访揭晓后按建议处理，拒绝让城庇护，战斗托管。保留正常对手、胜利门槛和结算顺序，不重开、不读档。只有玩家获胜且结局包含指定路线才算达标。其他胜法包括玩家先获商胜或治绩胜利。',
'## 同一开局，新旧军师各走一次',
table(fields,[
  totals('默认四路线',defaults),
  totals('原 216 局政治复测',replay),
  totals('其中江汉初起临川',replay.filter(q=>lin(q.now))),
  totals('上轮江汉初起临川',legacy),
  totals('上轮全剧本临海',harbor),
  totals('新种子 · 三剧本六势力',world),
  totals('新种子 · 江汉初起临川',river),
  totals('新种子 · 临海首批',shore),
  totals('新种子 · 临海第二批',verify),
  totals('独立验收 · 临海',final)
]),
'共新增 496 个种子。首批 80 个覆盖 3 剧本 × 6 势力，追加 80 个只测江汉初起临川、48 个只测全剧本临海。临海再加 96 个种子发现提前商胜问题，修订后用另外 192 个未参与调整的种子独立验收。新种子每版 2,528 个不同开局，两版共 5,056 局。临川与首批临海专项包含全势力组的对应对局，不能与全势力行相加。全势力统计中每个剧本和势力等权，追加的专项不参与。默认军事、商贸、民生共 54 局与第十版逐列一致。',
'## 临川怎样守住唯一郡治',
'上轮 144 局里临川失守 34 次，攻下它的都是江陵。33 次发生在第一年。这 34 局中，临川最后一次从本城出征均在第 4 月，行军令下达时只留 60 名正兵。13 局后来收复，失守后仍以政治取胜的只有 8 局。郡治一旦全部失去，当月就会清空连任，即使九月凑够六票也不能当选。',
'新版利用江汉初起前三个月的休战期，先与接壤的民生型诸侯谈通商，用有效商约争取安全扩张的时间。只有一座郡治且该方向没有有效条约时，出征至少留 180 名正兵。回函待复仍按未生效处理。商约生效后才恢复正常留守要求。同时把与商贸势力商谈的窗口延长至第 16 月，减少改动使节顺序后错过的商路与结盟机会。',
table(['样本','开局郡治失守','首年失守','收复过','无郡治总月数','失守后政治胜','全程守住并政治胜'],[
  seatStats('旧样本 · 第十版',linOld),
  seatStats('旧样本 · 第十一版',legacy.map(q=>q.now)),
  seatStats('新样本 · 第十版',river.map(q=>q.old)),
  seatStats('新样本 · 第十一版',river.map(q=>q.now))
]),
'统计以月末结算后的归属为准。每场首次失守计一次，收复后又失守仍计入“收复过”。无郡治总月数按玩家持有的所有郡治判断。没有失守也可能输掉政治竞赛。实际失守率随种子变化，样本不能保证任意开局都不丢城。',
'以第十版是否失守分组，逐种子比较政治胜局。曾经失守的 34 个旧开局和 33 个新开局里，本版分别有 34 局和 30 局达标。原本就守得住的开局也会因使节顺序不同而改变，旧样本这一组少赢两局。新样本 21 局未达标中，仍有 16 局至少当选过一次。最早当选不保证能等到第二次表决。',
table(fields,[['上轮',legacy],['新增',river]].flatMap(([batch,group])=>[true,false].map(dropped=>
 totals(batch+' · 以前'+(dropped?'失守':'未失守'),group.filter(q=>Boolean(+q.old.lost)===dropped))))),
'## 原来退步的五局',
'三局首次分歧在停销。八城扩张与结盟方针现在会看拉票进度和友好伙伴的交易占比。年成交尚未达标且已有五票时，恢复普通停销节奏。伙伴数不足且有两位关系达标的诸侯贡献了大部分成交时，也会减少大范围停销。两局临海的第一处分歧则是第 21 或第 22 月换了使节目标。',
table(['剧本','势力','种子','第九版','第十版','第十一版'],drops.map(({old,now})=>[scenario[old.scenario],name[old.player],old.seed,result(original.get(key(old))),result(old),result(now)])),
'原 216 局中又有两场第十版胜局在本次落败。北关安陵的首个政令差异在第 29 月，第十版暂停四条外销，第十一版保留。百舸朔原第 27 月保留了一条原本会停销的木材出口。两场新版都在第 45 月首次当选，分别在第 53、54 月被对手抢先，没能等到第 57 月连任。',
table(['剧本','势力','种子','第十版','第十一版'],replay.filter(q=>win(q.old)&&!win(q.now)).map(({old,now})=>[scenario[old.scenario],name[old.player],old.seed,result(old),result(now)])),
'## 临海为什么少赢三局',
'[逐令对照](decline-review-v10.md)与[关键月份](decline-review-v10.csv)显示，临海原来有 14 场从政治胜转为落败，另有 11 场转为政治胜。9 场退步在首次当选后被抢先，4 场没有在表决时凑齐六票，1 场连续两次未能连任。只恢复第九版停销可以挽回 9 场，只恢复第九版外交可以挽回 7 场，其中 3 场重叠。直接回退还会损失部分第十版新胜局。',
'在扩张已到上限的早期九月表决中，若郡票已达所需的一半、正在等诸侯回复拥立函，先等计票，再决定是否争取邻近独立城。临海争取到两张郡票后，会结合商贸连胜、伙伴数、通商郡数和近期成交速度，逐月决定停销幅度。普通节奏每月最多两条，加快时最多四条。玩家可在核签前撤回。',
table(['剧本','第九版','第十版','第十一版','新增政治胜','本次失手'],Object.entries(scenario).map(([id,title])=>{
 const group=harbor.filter(q=>q.now.scenario===id)
 return [title,count(group,q=>win(p0.get(key(q.old))))+'/64',...totals('',group).slice(1,5)]
})),
'上次退步的 14 局中，本次找回 '+count(portFalls,q=>win(q.now))+' 局。上次新赢的 11 局中，本次保住 '+count(portGains,q=>win(q.now))+' 局。以下列出第十版和第十一版达标状况不同的全部临海开局。',
table(['剧本','种子','第九版','第十版','第十一版'],changes.map(({old,now})=>[scenario[old.scenario],old.seed,result(p0.get(key(old))),result(old),result(now)])))

const picked=before.filter(q=>win(q.old)&&off(q.now))
assert.equal(picked.length,10)
assert.ok(picked.every(q=>q.now.paths==='economy'&&q.now.month>=30&&q.now.month<=35))
const after=index(verify.map(q=>q.now))
const interimTable=(label,pairs,official)=>[label,...[pairs.map(q=>q.old),pairs.map(q=>q.now),official.map(q=>q.now)].flatMap(rows=>[count(rows,win),count(rows,off),count(rows,r=>!win(r)&&!off(r))])]
add('### 原 192 局里本次新失手的三场',
'三场最早的政令差异都是第十一版保留了第十版原本会停销的出口。两场已经当选，另一场一直缺票。表决记录能定位何时落后，不能单凭先后顺序把胜负归因于某一笔交易。',
table(['剧本与种子','首次差异','第十版','第十一版'],[
  ['江汉初起 2068206768','第 25 月保留 4 条外销','第 33 月六票，第 45 月七票连任','第 33 月七票，朔原第 38 月军事胜'],
  ['江汉初起 4044957245','第 32 月保留 3 条外销','第 45、57 月都是七票','第 45 月七票，江陵第 56 月民生胜，差一个月'],
  ['北关争马 3087236903','第 26 月保留 2 条外销','第 69、81 月都是八票','第 33、45 月都只有四票，巴山第 56 月军事胜']
]),
'按[复现说明](../README.md#复查第十一版)选择剧本和种子，运行 [ballot-audit.mjs](../ballot-audit.mjs) 可查看正式表决。附加 `--v10` 切到上版，`--out` 指定保存完整月度政令的 JSON。',
'## 临海两轮修订与独立验收',
'第一轮只调整使节与出口节奏，临海在 384 局中由 317 胜降到 311 胜。复盘看到，郡治广泽的居民和驻军合计超出住房容量，民心和治安下降后，军师仍在组织兵力。临海争第二郡时，军师现在会先查邻城的住房、存粮和道路，在兵力够用时转移部分守军。比如江汉初起种子 1527790360，第 15 月从广泽调 61 人到临海，原地保留 106 人。还会在近季成交猛增或依赖单一独立城时提示停销风险。',
'第二轮的 288 局中，输给对手的局数从 25 降至 22，但有 10 场原政治胜局在第 30 至 35 月提前商胜。这一轮也用于调整，独立验收另取 192 个种子。最后一版把近三个月成交额加到当前年成交额，作为尚未扣掉到期旧单的风险估计。接近伙伴数或通商郡数门槛时，若按这个速度就会达标，结合商胜开放时间、成交速度与地区覆盖决定是否提前停销。军师仍会保留玩家已经下达的手动订单。',
table(['样本','十版政治','十版其他','十版败','中间版政治','中间版其他','中间版败','定稿政治','定稿其他','定稿败'],[
  interimTable('首批 384 局 · 第一轮',interim,shore),
  interimTable('第二批 288 局 · 第二轮',before,verify)
]),
table(['第二轮提前商胜的剧本','种子','第十版','第二轮','定稿'],picked.map(q=>[scenario[q.now.scenario],q.old.seed,result(q.old),result(q.now),result(after.get(key(q.old)))])),
'下表按剧本拆分三批数据。只有最后三行属于临海最终独立验收。相同种子在不同剧本下的结果可能相关。',
table(fields,[['首批',shore],['第二批',verify],['独立验收',final]].flatMap(([batch,group])=>Object.entries(scenario).map(([id,label])=>totals(batch+' · '+label,group.filter(q=>q.now.scenario===id))))),
'## 新种子按势力复查',
'这里只统计 80 个全势力种子，不混入追加样本。每行 240 局。共同种子可能带来相关结果，样本胜率不能视作单局保证。',
table(fields,Object.entries(name).map(([id,label])=>totals(label,world.filter(q=>q.now.player===id)))),
'### 尚未按路线取胜的结局',
table(['结局','全势力 1,440 局','江汉初起临川 160 局','临海首批 384 局','临海第二批 288 局','临海独立 576 局'],Object.entries(path).flatMap(([id,title])=>
 [false,true].map(self=>[title+(self?' · 玩家其他胜法':' · 对手获胜'),...[world,river,shore,verify,final].map(rows=>
 count(rows,({now:r})=>!win(r)&&off(r)===self&&r.paths.split('+')[0]===id))]).filter(([, ...values])=>values.some(Boolean)))),
'### 江汉初起临川新种子中未达标的 21 局',
table(['种子','第十版郡治','第十版结局','本版首次当选月','本版结局'],river.filter(q=>!win(q.now)).map(({old,now})=>[
  old.seed,+old.lost?'第 '+old.lost+' 月失守':'守住',result(old),+now.firstBallot||'未当选',result(now)
])),
'## 原始数据与复现',
'同一剧本、势力、种子和志向逐局配对。常规表的 owned 至 streak 均为对局峰值，不代表某次表决。郡治表另记开局郡治 home、首次失守月 lost、占领方 occupier、首次收复月 recovered、失守总月数 away、无郡治月数 seatless、首次失守前末次从郡治出击的月份 lastMarch 和拟令时剩余正兵 left、首次当选月 firstBallot。未失守时 lastMarch 取全局末次，未发生的月份记为 0。',
'- [默认 72 局](novice-v11-default.csv) · [原政治 216 局](novice-v11-replay.csv) · [原临海 192 局](novice-v11-old-port.csv)\n'+
'- 临川旧样本与默认共 157 局 [第十版](novice-v11-seats-control.csv) / [第十一版](novice-v11-seats-plan.csv)\n'+
'- 新种子全势力 [第十版](novice-v11-world-control.csv) / [第十一版](novice-v11-world-plan.csv)\n'+
'- 临川专项 160 局 [第十版](novice-v11-lin-control.csv) / [第十一版](novice-v11-lin-plan.csv)\n'+
'- 临海另加 144 局 [第十版](novice-v11-port-control.csv) / [第十一版](novice-v11-port-plan.csv)\n'+
'- 临海第二批 288 局 [第十版](novice-v11-verify-control.csv) / [第十一版](novice-v11-verify-plan.csv)\n'+
'- 临海独立验收 576 局 [第十版](novice-v11-final-control.csv) / [第十一版](novice-v11-final-plan.csv)\n'+
'- 中间版本快照 [临海首批](novice-v11-port-interim.csv) / [临海第二批](novice-v11-verify-interim.csv)\n'+
'- [旧局逐月复盘](decline-review-v10.md) · [复现说明](../README.md#第十一版政治路线) · [统计脚本](../novice-v11-report.mjs)')
writeFileSync(new URL('novice-v11-results.md',design),report.join('\n\n')+'\n')
console.log(report[3])
