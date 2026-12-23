// Rebuild from actual V11 and V12 results, including the missed objectives.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
const root=new URL('design/',import.meta.url)
const path={politics:'政治',military:'军事',economy:'商贸',welfare:'民生',score:'治绩',elimination:'覆灭'}
const house={F1:'临川',F2:'安陵',F3:'朔原',F4:'江陵',F5:'临海',F6:'巴山'}
const scenarios={standard:'江汉初起',frontier:'北关争马',delta:'百舸争流'}
const key=r=>[r.scenario,r.seed,r.player,r.target].join('/')
const win=r=>r.success==='1'
const off=r=>!win(r)&&r.winner===r.player
const count=(list,fn)=>list.filter(fn).length
const lin=r=>r.player==='F1'&&r.scenario==='standard'
const northern=r=>['F2','F3'].includes(r.player)
const front=r=>r.player==='F2'&&r.scenario==='frontier'
const index=rows=>new Map(rows.map(r=>[key(r),r]))
function load(name){
  const [header,...body]=readFileSync(new URL('novice-v'+name+'.csv',root),'utf8').trim().split(/\r?\n/)
  const fields=header.split(',')
  const rows=body.map(line=>{
    const values=line.split(',')
    assert.equal(fields.length,values.length)
    const r=Object.fromEntries(fields.map((k,i)=>[k,values[i]]))
    assert.ok(house[r.player]&&scenarios[r.scenario]&&path[r.target])
    assert.equal(win(r),r.player===r.winner&&r.paths.split('+').includes(r.target))
    assert.ok(+r.month>=1&&+r.month<=120)
    if(r.home){
      assert.ok(+r.away<=+r.month&&+r.seatless<=+r.away)
      assert.ok(!+r.firstBallot||+r.firstBallot%12===9&&+r.firstBallot<=+r.month)
    }
    return r
  })
  assert.equal(rows.length,index(rows).size)
  return rows
}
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
const matches=(id,n)=>pair(load('12-'+id+'-control'),load('12-'+id+'-plan'),n)
const defaults=pair(load('11-default'),load('12-default-plan'),72)
assert.ok(defaults.every(q=>win(q.now)))
for(const {old,now}of defaults)if(now.target!=='politics')assert.deepEqual(now,old)
const replay=pair(load('11-replay'),load('12-replay-plan'),216)
const oldLin=pair(load('11-lin-plan'),load('12-old-lin-plan'),160)
const oldNorth=pair(load('11-world-plan').filter(northern),load('12-old-north-plan'),480)
const v10=index(load('10-replay'))
const ref=index(load('11-world-control'))
const drops=replay.filter(q=>win(v10.get(key(q.old)))&&!win(q.old))
const changes=oldNorth.filter(q=>win(ref.get(key(q.old)))!==win(q.old))
const missed=oldLin.filter(q=>!win(q.old)&&+q.old.firstBallot)
assert.equal(missed.length,16)
assert.equal(drops.length,2)
assert.equal(changes.length,8)
assert.ok([...missed,...drops,...changes].every(q=>win(q.now)))
assert.ok(missed.every(q=>q.now.firstBallot==='33'&&q.now.month==='45'))
const world=matches('world',1800),extra=matches('lin',260),north=matches('north',912),check=matches('front',160)
const mid=pair(load('12-north-control'),load('12-north-interim'),912)
const midIndex=index(mid.map(q=>q.now))
const river=[...world.filter(q=>lin(q.old)),...extra]
const all=[...world,...extra,...north,...check]
const ids=list=>new Set(list.map(q=>q.old.seed))
assert.ok(all.every(q=>q.old.target==='politics'&&q.now.home))
assert.ok(river.every(q=>lin(q.old)))
assert.ok(north.every(q=>northern(q.old)))
assert.ok(check.every(q=>front(q.old)))
for(const [group,size]of [[world,100],[extra,260],[north,152],[check,160],[all,672]])assert.equal(ids(group).size,size)
const previous=ids([...defaults,...replay,...oldLin,...oldNorth])
for(const r of [...load('11-port-plan'),...load('11-verify-plan'),...load('11-final-plan'),...load('11-seats-plan')])previous.add(r.seed)
for(const seed of ids(all))assert.ok(!previous.has(seed))
assert.equal(index(all.map(q=>q.now)).size,3132)
const fmt=(n,m)=>n+'/'+m+'（'+(n*100/m).toFixed(1)+'%）'
const result=r=>house[r.winner]+' · '+r.paths.split('+').map(v=>path[v]).join('、')+' · 第 '+r.month+' 月'
const table=(header,rows)=>[header,header.map(()=> '---'),...rows].map(row=>'| '+row.join(' | ')+' |').join('\n')
const fields=['样本','第十一版','第十二版','转胜','旧胜局未达标','本版其他胜法','本版落败']
const totals=(label,batch)=>{
  const n=batch.length,a=count(batch,q=>win(q.old)),b=count(batch,q=>win(q.now)),z=count(batch,q=>off(q.now))
  return [label,fmt(a,n),fmt(b,n),count(batch,q=>win(q.now)&&!win(q.old)),count(batch,q=>!win(q.now)&&win(q.old)),z,n-b-z]
}
const seatRow=(title,rs)=>{
  const elected=rs.filter(r=>+r.firstBallot)
  return [title,rs.length,count(rs,r=>+r.lost),count(rs,r=>+r.seatless),elected.length,count(elected,r=>!win(r)),
    count(elected,r=>win(r)&&+r.month===+r.firstBallot+12)]
}
const seatFields=['样本','局数','失去开局郡治','曾无郡治','至少当选一次','当选过仍未政治胜','首任后隔年连任获胜']
const seats=(title,group)=>[seatRow(title+' · 旧',group.map(q=>q.old)),seatRow(title+' · 新',group.map(q=>q.now))]
const first=table(fields,[
  totals('默认四路线',defaults),totals('原政治复测',replay),totals('原临川',oldLin),
  totals('原安陵与朔原',oldNorth),totals('新增 · 三剧本六势力',world),totals('新增 · 江汉初起临川',river),
  totals('新增 · 安陵与朔原',north),totals('独立验收 · 北关安陵',check)
])
const report=['# 江汉春秋 · 第十二版军师连任实测',
'以玩家身份逐条下达军师建议，出访后按揭晓的事件再拟令。战斗托管，谢绝庇护，不读档或重开。仅统计玩家取得目标胜利的对局。胜利条件、对手决策和结算顺序保持原样。提前取得商贸等胜利单列，失手包含转为其他胜法和输给对手。',
first,
'新增 672 个随机种子。100 个覆盖全部 18 种政治组合，260 个追加临川，152 个追加安陵和朔原的三个剧本，最后 160 个单独复验北关安陵。每版 3,132 个不同开局，共 6,264 局。临川 360 局中含全势力行的 100 局，不能相加。全势力行按 18 个组合等权。默认 54 场非政治路线的各列结果均与第十一版一致。不同剧本共享种子，胜率只描述本批样本。',
'## 临川的 16 场连任失利',
'第十一版有 16 场至少当选过一次却没有按政治路线赢。临海商胜 6 场，对手民生 4 场，对手军事 3 场，临川自己先商胜 3 场。其中两场本方商胜和一场对手商胜就在首次当选当月。第十二版这 16 场均在第 33 月首次当选、第 45 月连任。原样本用于调试，另列新增种子的结果。',
table(seatFields,[...seats('原临川',oldLin),...seats('新增临川',river)]),
table(['种子','原首次当选月','原结局','本版首次当选月','本版结局'],missed.map(({old,now})=>[old.seed,old.firstBallot,result(old),now.firstBallot,result(now)])),
'### 军师何时出手',
'• 先看公开预警首次出现在哪个月。军事、商贸在连续达标一个月时公布，民生在三个月时公布。若连续达标不中断，军师按规则推算最早获胜月，与下次表决比较。预警中断就重新计时。没有可靠的起始记录时不报具体日期。预警出现前，城数、郡治数和接壤关系也能提示风险，但不能证明对方已经满足全部条件。',
'• 试算九月支持。每城只算当前合格的票，盟约和拥立以较早到期者为准。若一郡三城都支持我方，以第二张城票的到期日判断还能否保住这郡。军师也会争取分持同郡两城的两家盟友。单郡的军事盟友若即将到期，先续盟，再请求拥立。',
'• 临川面对有两座郡治的邻近商贸势力时，在商胜开放前三个月优先织造。以 4065814629 为例，第 36 月军师提示临海最快第 40 月商胜。第 40 月拟令前，临川商品有效出口从旧方案的 1,114 文提高到 4,185 文，临海总成交额从 11,935 降到 9,604 文。双方仍有拥立关系。两版差异包括多项政策，不能把全部变化归于一次织造令。自己发展到五城后，也会更早检查是否需要限制其他外销。',
'• 军事盟友已占足够郡治并且城数继续逼近门槛时，临川留用铁和战马。首届表决时若八城强邻仍在扩张，本城缺马且距离商胜尚远，可在通商约下限价采购。625467 在第 33 月分两单购买 27 匹和 20 匹战马。会增加双方成交，不能保证一定阻止扩军。',
'### 仍未达标的原样本',
'原 21 局未达标中，20 局转为政治胜。另有 6 场旧胜局出现退步，其中 4 场被军事对手抢先或同月取胜，1 场江陵民生胜，1 场临川提前商胜。新增临川 360 局中，至少当选一次仍未达标的局数从 25 降至 15。军事威胁仍是主要风险。',
table(['种子','第十一版','第十二版','本版首次当选月'],oldLin.filter(q=>!win(q.now)).map(({old,now})=>[old.seed,result(old),result(now),+now.firstBallot||'未当选'])),
'[逐局的首次政令差异](reelection-linchuan-v12.md)和[逐月记录](reelection-linchuan-v12.csv)涵盖原 21 场未达标与本轮新增的 6 场失手。'
]
report.push('## 安陵与朔原的出口时机',
'原政治复测的两场退步都在第 45 月首次当选。北关安陵第 29 月比第十版少停四条外销，第 51 月失去最后一座郡治广泽，朔原第 53 月军事胜。百舸朔原第 27 月少停一条木材外销，巴山第 49 至 54 月连达商贸条件。两局本次都在第 57 月连任。',
table(['剧本','势力','种子','第十版','第十一版','第十二版'],drops.map(({old,now})=>[scenarios[old.scenario],house[old.player],old.seed,result(v10.get(key(old))),result(old),result(now)])),
'原 1,440 局中的安陵与朔原各有 240 局。安陵丢了 1 场且没有转胜。朔原新增 3 场政治胜，另有 3 场转为对手胜、1 场自己提前商胜，合计少赢 1 场。这 8 场连同原 216 局中变动的 5 场，最初的政令差异均在停销。第十二版复跑了这两个势力的全部 480 局。',
table(fields,['F2','F3'].map(id=>totals(house[id],oldNorth.filter(q=>q.now.player===id)))),
table(['剧本','势力','种子','第十版','第十一版','第十二版'],changes.map(({old,now})=>[scenarios[old.scenario],house[old.player],old.seed,result(ref.get(key(old))),result(old),result(now)])),
'安陵与朔原采取八城扩张方针时，军师会检查伙伴数、大买家占比和已有停销数。扩张型势力已拥有足够的贸易伙伴时，不会因为试票满五郡就一概放缓停销。结盟型势力在仅剩一座郡治、手握五票时会尽量留住商路。票数不足两郡、已多次停销且主要买家集中的北关安陵，也会优先维持剩余往来。',
'[第十一版退步逐令复盘](reelection-review-v11.md)与[关键月份](reelection-review-v11.csv)记录双方首处分歧和后续表决。影响不止一笔交易，还包括武备、外交、战场和竞争者此后的决策。',
'### 北关安陵第二轮复查',
'首轮调整在新增的 912 局里合计少赢一场。北关安陵有三场从政治胜转为落败。2090123110 和 799999600 曾分别有 15 个月和 43 个月没有郡治。3470067636 有郡治，第 69 月当选后未能连任。军师补上上述北关安陵的保商路条件后，重新跑了所有受影响的北关安陵开局。',
table(['样本','第十一版','调整前','最终版','最终版曾无郡治'],[['安陵和朔原合计',north],['其中北关安陵',north.filter(q=>front(q.old))]].map(([label,rs])=>[
  label,fmt(count(rs,q=>win(q.old)),rs.length),fmt(count(rs,q=>win(midIndex.get(key(q.old)))),rs.length),fmt(count(rs,q=>win(q.now)),rs.length),count(rs,q=>+q.now.seatless)
])),
table(['北关安陵种子','第十一版','中间版','最终版','最终版无郡治月数'],north.filter(q=>front(q.old)&&[q.old,midIndex.get(key(q.old)),q.now].map(win).some(w=>w!==win(q.now))).map(({old,now})=>[
 old.seed,result(old),result(midIndex.get(key(old))),result(now),now.seatless
])),
'### 另外 160 个未参与调整的北关安陵种子',
table(fields,[totals('独立验收',check)]),
table(seatFields,seats('北关安陵',check)),
'失守开局郡治不等于失去全部郡治。统计以每个月末的归属为准。无郡治总月数为 '+check.reduce((n,q)=>n+Number(q.old.seatless),0)+' → '+check.reduce((n,q)=>n+Number(q.now.seatless),0)+'。独立验收包含胜转败对局，胜率不能保证单个存档也会改善。',
'唯一退步是 2606409170。两版第 45 月都得五郡，第 46 月首处分歧是新版暂停赤岩的铁、木和湖口、渔阳的木材外销。第 57 月两版均以七郡当选。第 69 月仍有相同四家拥立，旧版得八郡，新版只得五郡。朔原控制安陵和榆关，使中陵、朔野少了关键城票。辽川民心 45、治安 49，不能投票，辽东也失去多数。第 80 至 88 月又失去全部郡治，错过第 81 月的七票，朔原第 98 月民生胜。此例说明还应结合盟友的城池和投票资格判断支持是否足够。保留独立验收结果，未再据此调整参数。',
'可从仓库根目录运行 `node games/jianghan/ballot-audit.mjs --scenario=frontier --player=F2 --seeds=2606409170 --out=test-results-jianghan/v12/holdout12.json`。加 `--v11` 并换用另一个输出文件可对照旧版。',
'## 新种子分布',
'第一张表只使用 100 个全势力种子。每行 300 局，其中每个剧本各 100 局。第二张表单列 152 个安陵、朔原追加种子。最后 160 个北关种子不在这两张表中。',
table(fields,Object.entries(house).map(([id,label])=>totals(label,world.filter(q=>q.now.player===id)))),
table(fields,['F2','F3'].flatMap(p=>Object.entries(scenarios).map(([id,label])=>totals(label+' · '+house[p],north.filter(q=>q.now.player===p&&q.now.scenario===id))))),
'### 新种子中，旧版政治胜、本版未达标的全部开局',
table(['剧本','势力','种子','上版连任月','本版首次当选月','本版结局','本版无郡治月数'],all.filter(q=>win(q.old)&&!win(q.now)).map(({old,now})=>[
 scenarios[old.scenario],house[old.player],old.seed,old.month,+now.firstBallot||'未当选',result(now),now.seatless
])),
'安陵与朔原追加的 912 局里，朔原在江汉初起的 469537560 于第 45 月当选，第 52 月巴山商胜。百舸争流的 2139416626 一直未当选，第 110 月巴山民生胜。两局都保有郡治。',
'### 新增临川 360 局的非政治结局',
table(['结局','第十一版','第十二版'],Object.entries(path).flatMap(([id,label])=>[false,true].map(self=>[label+(self?' · 玩家其他胜法':' · 对手获胜'),...['old','now'].map(k=>count(river,q=>!win(q[k])&&q[k].paths.split('+')[0]===id&&off(q[k])===self))])).filter(r=>r[1]||r[2])),
'## 原始记录',
'按剧本、势力、种子和目标配对。表中 owned 至 streak 是最高值，不能取代表决当月数据。firstBallot 是首次当选月，lost 是开局郡治首次失守月，seatless 记录无郡治月数。只在对应该事件发生时计数，0 表示没有发生。',
'- [默认 72 局](novice-v12-default-plan.csv) · [原政治 216 局](novice-v12-replay-plan.csv) · [原临川 160 局](novice-v12-old-lin-plan.csv) · [原安陵和朔原 480 局](novice-v12-old-north-plan.csv)\n'+
'- 新种子 1,800 局 [第十一版](novice-v12-world-control.csv) / [第十二版](novice-v12-world-plan.csv)\n'+
'- 临川追加 260 局 [第十一版](novice-v12-lin-control.csv) / [第十二版](novice-v12-lin-plan.csv)\n'+
'- 安陵和朔原追加 912 局 [第十一版](novice-v12-north-control.csv) / [中间版](novice-v12-north-interim.csv) / [第十二版](novice-v12-north-plan.csv)\n'+
'- 北关安陵独立 160 局 [第十一版](novice-v12-front-control.csv) / [第十二版](novice-v12-front-plan.csv)\n'+
'- [第十一版报告](novice-v11-results.md) · [复现说明](../README.md#第十二版政治路线) · [统计脚本](../novice-v12-report.mjs)')
writeFileSync(new URL('novice-v12-results.md',root),report.join('\n\n')+'\n')
console.log(first)
