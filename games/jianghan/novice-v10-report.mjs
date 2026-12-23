// Rebuild with node games/jianghan/novice-v10-report.mjs.
// The novice CSV writer only emits enums, ids and numbers. No quoted fields.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'

const root=new URL('./design/',import.meta.url)
function read(name){
  const [head,...lines]=readFileSync(new URL(name+'.csv',root),'utf8').trim().split(/\r?\n/)
  const keys=head.split(',')
  return lines.map(line=>{
    const values=line.split(',')
    assert.equal(values.length,keys.length)
    return Object.fromEntries(keys.map((k,i)=>[k,values[i]]))
  })
}
const houses={F1:'临川',F2:'安陵',F3:'朔原',F4:'江陵',F5:'临海',F6:'巴山'}
const scripts={standard:'江汉初起',frontier:'北关争马',delta:'百舸争流'}
const paths={military:'军事',politics:'政治',economy:'商贸',welfare:'民生',score:'治绩'}
const key=r=>[r.scenario,r.seed,r.player,r.target].join('/')
const win=r=>r.success==='1'
const other=r=>!win(r)&&r.winner===r.player
const result=r=>houses[r.winner]+' · '+r.paths.split('+').map(p=>paths[p]).join('、')+' · 第 '+r.month+' 月'
const lin=r=>r.scenario==='standard'&&r.player==='F1'&&r.target==='politics'
function pairs(before,after,n){
  const rows=read('novice-'+before),current=read('novice-v10-'+after)
  const index=new Map(rows.map(r=>[key(r),r]))
  assert.equal(rows.length,n)
  assert.equal(index.size,n)
  assert.equal(current.length,n)
  return current.map(r=>{
    const old=index.get(key(r))
    assert(index.delete(key(r)),key(r))
    for(const v of [old,r]){
      assert.ok(scripts[v.scenario]&&houses[v.player]&&paths[v.target])
      assert.equal(win(v),v.player===v.winner&&v.paths.split('+').includes(v.target))
      assert.ok(+v.month>0&&+v.month<=120)
    }
    if(after!=='default')assert.equal(r.target,'politics')
    if(r.target!=='politics')assert.deepEqual(old,r)
    return {old,r}
  })
}
const defaults=pairs('v9-default','default',72)
assert.ok(defaults.every(({r})=>win(r)))
const replay=pairs('v9-retest-plan','replay',216)
const first=pairs('v10-control','holdout',720)
const extra=pairs('v10-linchuan-v9','linchuan-plan',40)
const final=pairs('v10-final-v9','final',432)
const special=pairs('v10-final-lin-v9','final-lin',40)
const seeds=new Set([...defaults,...replay].map(({r})=>r.seed))
for(const [batch,n,only] of [[first,40,false],[extra,40,true],[final,24,false],[special,40,true]]){
  const ids=new Set(batch.map(({r})=>r.seed))
  assert.equal(ids.size,n)
  assert.ok(batch.every(({r})=>r.target==='politics'&&(!only||lin(r))))
  for(const id of ids){assert.ok(!seeds.has(id));seeds.add(id)}
}
assert.equal(replay.filter(({r})=>lin(r)).length,12)
const review=new Map(read('ballot-review-v9').map(q=>[[q.scenario,q.seed,q.player,'politics'].join('/'),q.reason]))
const missed=replay.filter(({old})=>!win(old))
assert.equal(missed.length,37)
assert.equal(review.size,37)
assert.equal(num(missed,q=>other(q.old)),6)
const reasons={reset:'失去郡治，连任中断',seat:'票数够，缺郡治',first:'首届达标后被抢先',between:'只在非表决月够票',short:'全程未凑够六票',trade:'本人先获商贸胜利'}
const group=q=>review.get(key(q.old))
assert.ok(missed.every(q=>reasons[group(q)]))
function num(rows,p){return rows.filter(p).length}
const rate=(k,n)=>k+'/'+n+'（'+(100*k/n).toFixed(1)+'%）'
const table=(headers,rows)=>[headers,headers.map(()=> '---'),...rows].map(row=>'| '+row.join(' | ')+' |').join('\n')
function line(title,rows){
  const yes=num(rows,({r})=>win(r)),others=num(rows,({r})=>other(r))
  return [title,rate(num(rows,({old})=>win(old)),rows.length),rate(yes,rows.length),num(rows,q=>!win(q.old)&&win(q.r)),
    num(rows,q=>win(q.old)&&!win(q.r)),others,rows.length-yes-others]
}
const cols=['范围','第九版','第十版','新增达标','原胜局失手','新版其他胜法','新版落败']
const focus=rows=>rows.filter(({r})=>lin(r))
const losses=rows=>rows.filter(q=>win(q.old)&&!win(q.r))
const combine=[...first,...final]
const report=[]
const add=(...text)=>report.push(...text)
function linchuanTable(){
  const input=focus([...defaults,...replay])
  const evidence=version=>new URL('../../test-results-jianghan/v10/'+version+'.json',import.meta.url)
  const logs=version=>{
    const args=['--scenario=standard','--player=F1','--seeds='+input.map(q=>q.r.seed).join(','),'--out='+fileURLToPath(evidence(version))]
    if(version==='lin-v9')args.push('--v9')
    else args.push('--v10')
    execFileSync(process.execPath,[fileURLToPath(new URL('ballot-audit.mjs',import.meta.url)),...args])
    return JSON.parse(readFileSync(evidence(version),'utf8'))
  }
  const before=logs('lin-v9'),after=logs('lin-v10')
  function ballot(g,r){
    assert.equal(g.seed,+r.seed)
    assert.equal(g.orderCount,+r.orders)
    assert.equal(g.winner,r.winner)
    assert.equal(g.month,+r.month)
    return g.history.filter(m=>m.ballot).map(m=>m.won.length+(m.seats?'':'＊')).join('、')
  }
  const rows=input.map(({r,old},i)=>[r.seed,ballot(before[i],old),ballot(after[i],r),result(old),result(r)])
  writeFileSync(new URL('linchuan-ballots-v10.csv',root),['seed,before,after,oldResult,newResult',...rows.map(row=>row.join(','))].join('\n')+'\n')
}
if(process.argv.includes('--audit'))linchuanTable()
add('# 江汉春秋 · 第十版军师政治路线实测',
'默认开局按三剧本、六势力、四志向各走一局，72 局均由玩家以所选路线获胜。军事、商贸、民生的 54 局逐列与第九版一致。政治路线另用 144 个不同的新种子，分两轮与第九版逐局配对。',
'每月只采纳军师列出的政令，出访后按军师建议处置，战斗托管，谢绝让城庇护。不读档，不预读随机事件，不替玩家调用对手 AI。仅当玩家胜出且结局包含所选志向，才算跑通。贸易抢先、治绩胜利单计。下表的“新版落败”指玩家没有赢。',
'## 结果怎么读',
'原 216 局用来定位问题。第一轮新增 80 个种子后，发现失守的临川有时会主动向占城方求和，于是补做收复郡治的调整，并重新检验受影响的临川开局。最后 64 个新种子只用于验收。每轮都包含全势力对局和只测江汉初起临川的追加对局。临川合并样本含全势力测试中的临川，不能与全势力行相加。',
table(cols,[
  line('默认开局',defaults),
  line('复跑旧政治样本',replay),
  line('其中江汉初起临川',focus(replay)),
  line('首轮新种子 · 全势力',first),
  line('首轮新种子 · 江汉初起临川',[...focus(first),...extra]),
  line('最后独立验收 · 全势力',final),
  line('最后独立验收 · 江汉初起临川',[...focus(final),...special]),
  line('两轮合计 · 全势力',combine),
  line('两轮合计 · 江汉初起临川',[...focus(combine),...extra,...special])
]),
'全势力每个种子对应 18 场对局，三剧本和六势力等权。专项追加局不计入全势力胜率。同一个种子的各势力对局可能相关，小样本的升降不能视作固定胜率。',
'## 临川为何容易误了表决',
'临川只带一座郡治开局。第九版一直为攻打邻近商埠保留机会，打下石津后可能又出兵珠湾。同郡的第二座城不稳，清江郡就难以提供稳定的一票。原 12 局有两局在表决时已有六票却失去全部郡治。另有三局第 33 月只得五票，第 34 至 36 月才凑齐六票，等到第 45 月首次胜出，连任前已被抢先。',
'现在单城开局留住与港口谈判的机会，优先争取能带来多郡支持的诸侯，扩张上限从八城收至六城。失去全部郡治后，军师会为收复邻近的同郡郡治或敌方郡治留路，不主动向占城方新签妨碍收复的条约，仍尊重已有盟约。商贸型势力到达扩张上限后，会把邻近独立城也纳入拉票对象。',
'以种子 3359311144 为例，两个版本在第 10 月都被江陵夺去临川。第九版直到第 59 月落败都没有夺回郡治。新版在第 18、38、39 月组织反攻，第 39 月夺回临川。第 45 月六票当选，第 57 月八票连任。',
'旧样本中仍输的江汉临川是种子 3514401038。第 9 月失去唯一郡治后，直到第 80 月朔原以民生获胜都未收复。保留反攻机会也有代价，这局始终没能恢复足够的郡票。可查看种子 3359311144 的[失守后月度建议](screenshots/江汉春秋-临川失守.jpg)与[实机连任结局](screenshots/江汉春秋-临川连任.jpg)。',
'下面逐届比较江汉初起临川。数字依次为第 9、21、33、45 月及其后每年九月实际结算的郡票，星号表示当时没有郡治。第 33 月能否当选还要看信誉和条约。',
table(['种子','旧版郡票','新版郡票','旧版结局','新版结局'],read('linchuan-ballots-v10').map(v=>[v.seed,v.before,v.after,v.oldResult,v.newResult])),
'## 37 局未按志向达成的原因及去向',
'[逐月复盘](ballot-review-v9.md)核对了 2,117 个游戏月、20,665 条政令和 167 次正式表决。[关键月份](ballot-review-v9.csv)记录失守、支持方、民心、治安与实际郡票。分类互斥，取旧版首要限制。',
table(['旧版限制','局数','转为政治胜','仍是其他胜法','仍落败'],Object.entries(reasons).map(([k,title])=>{
  const groupRows=missed.filter(q=>group(q)===k)
  return [title,groupRows.length,num(groupRows,q=>win(q.r)),num(groupRows,q=>other(q.r)),num(groupRows,q=>q.r.winner!==q.r.player)]
})),
'6 场提前胜利都是商贸胜。两局江陵已有足够成交额，第五个伙伴达标即触发。其余四局中买家转购其他城市或品类。成交保留 12 个月，停销次月生效。新版从商贸胜利开放前两个月开始，在国库至少达到目标的 75%、近一年成交达 60%、伙伴数和覆盖郡各差不超过两个时，最多暂停四条年成交至少 160 文的出口。若平均每城已停两条且伙伴仍未达标，就退回原有的较窄范围。玩家手动挂出的当月报价不会被覆盖。停销有延误其他胜机的代价，核签时可以撤回。',
'军师按本月试票点明失效城票、关键盟友和两份条约中先到期的一份。剩两至三个月时可申请续约，剩一个月只能等到期再谈。八月是当年发新函的最后机会。即使暂时六票，结算前仍要留意战事、缺粮和背约。',
table(['剧本','势力','种子','第九版限制','第九版结局','第十版结局'],missed.map(q=>[scripts[q.r.scenario],houses[q.r.player],q.r.seed,reasons[group(q)],result(q.old),result(q.r)])),
'### 旧样本中原本能赢、本次失手的开局',
table(['剧本','势力','种子','第九版','第十版'],losses(replay).map(({r,old})=>[scripts[r.scenario],houses[r.player],r.seed,result(old),result(r)])))
add('## 三个剧本与六势力',
'两轮全势力对局合计 1,152 局。下表只计算政治路线。最后一列单列未参与调试的 24 个种子。',
table(['剧本','势力','第九版','第十版','最后 24 局旧版','最后 24 局新版'],Object.entries(scripts).flatMap(([scenario,title])=>
 Object.entries(houses).map(([player,name])=>{
   const match=q=>q.r.scenario===scenario&&q.r.player===player
   return [title,name,...line('',combine.filter(match)).slice(1,3),...line('',final.filter(match)).slice(1,3)]
 }))),
table(cols,Object.entries(houses).map(([id,name])=>line(name,combine.filter(q=>q.r.player===id)))),
'## 独立验收中的其他结局',
'下表按实际结局分类，不能仅凭终局判断丢票发生的月份。表内“其他胜法”均为玩家获胜。',
table(['实际结局','全势力 432 局','江汉初起临川 64 局'],[...Object.entries(paths)].flatMap(([key,label])=>{
 const counts=[final,[...focus(final),...special]]
 const tally=own=>counts.map(rows=>num(rows,q=>!win(q.r)&&other(q.r)===own&&q.r.paths.split('+')[0]===key))
 return [[label+' · 对手获胜',...tally(false)],[label+' · 本人其他胜法',...tally(true)]].filter(x=>x[1]||x[2])
})),
'## 原始记录',
'每行按剧本、种子、势力和志向配对。month 为终局月份，orders 为执行命令数，empty 为没有新命令的月份，food 和 arrears 为出现缺粮、欠饷的月份。owned 至 streak 是全局峰值，不能替代九月表决的实际票数。',
'- [默认 72 局](novice-v10-default.csv) · [原 216 局复跑](novice-v10-replay.csv) · [临川逐届表决](linchuan-ballots-v10.csv)\n'+
'- 首轮全势力 [旧版](novice-v10-control.csv) / [新版](novice-v10-holdout.csv)，临川追加 [旧版](novice-v10-linchuan-v9.csv) / [新版](novice-v10-linchuan-plan.csv)\n'+
'- 独立验收全势力 [旧版](novice-v10-final-v9.csv) / [新版](novice-v10-final.csv)，临川追加 [旧版](novice-v10-final-lin-v9.csv) / [新版](novice-v10-final-lin.csv)\n'+
'- [旧版 37 局复盘](ballot-review-v9.md) · [复现命令](../README.md#第十版政治路线)')
writeFileSync(new URL('novice-v10-results.md',root),report.join('\n\n')+'\n')
console.log(report.find(v=>v.startsWith('| 范围')))
