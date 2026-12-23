// Run after simulate.mjs --panel=prior, wide and verify. Each world counts once.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {D} from './core.js'
import {newGame,advance} from './engine.js'
import {panelSeeds,prove} from './simulate.mjs'
import {draw} from './seed.js'

const path=file=>new URL('./design/'+file,import.meta.url)
const read=(dir,kind='balance')=>{
  const [head,...lines]=readFileSync(path(dir+'/'+kind+'.csv'),'utf8').trim().split(/\r?\n/)
  const fields=head.split(',')
  return lines.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],/^\d+$/.test(v)?Number(v):v])))
}
const names={standard:'江汉初起',frontier:'北关争马',delta:'百舸争流'}
const houses=Object.fromEntries(D.factions.filter(x=>x.id.startsWith('F')).map(f=>[f.id,f.zh]))
const routes={military:'军事',politics:'政治',economy:'商贸',welfare:'民生',score:'治绩'}
const label=id=>id.split('+').map(k=>houses[k]||routes[k]).join('＋')
const oldDirs=['v5-legacy','v5-random'],newDirs=['v6-prior','v6-wide','v6-verify']
const worlds=dirs=>dirs.flatMap(dir=>read(dir))
const prior=[worlds(oldDirs),read(newDirs[0])]
const wide=[read('v6-baseline'),read(newDirs[1])]
const verify=[read('v6-control'),read(newDirs[2])]
const full=prior.map((v,i)=>v.concat(wide[i],verify[i]))
const key=g=>g.scenario+'/'+g.seed
for(const [sample,panel] of [[prior,'prior'],[wide,'wide'],[verify,'verify']]){
  const expected=Object.keys(names).flatMap(s=>panelSeeds(panel).map(seed=>s+'/'+seed)).sort()
  for(const games of sample)assert.deepEqual(games.map(key).sort(),expected)
}
assert.equal(new Set(full[1].map(key)).size,1800)
const sum=(a,k)=>a.reduce((n,r)=>n+r[k],0)
const hits=(a,k,id)=>a.filter(g=>g[k]===id).length
const only=(a,s)=>a.filter(g=>g.scenario===s)
const pct=(n,d)=>(100*n/d).toFixed(1)+'%'
const avg=(n,d)=>(n/d).toFixed(2)
const fraction=(n,d)=>n+'（'+pct(n,d)+'）'
const pair=(batches,calc)=>batches.map(calc).join(' → ')
const allPaths=[...new Set(['military','politics','economy','welfare',...full.flat().map(g=>g.route)])]
const out=[]
const emit=(...lines)=>out.push(...lines)
function table(cols,records){
  const line=values=>'|'+values.join('|')+'|'
  emit(line(cols),'|---|'+'---:|'.repeat(cols.length-1),...records.map(line),'')
}
emit('# 第六版 · 1,800 个配对开局','','[改动与限制](14-四路胜负与战阵.md) · 箭头从第五版指向第六版。600 个种子各跑三个剧本，两个版本均用均衡长局，含探索、委托、装备与城策。每局只计一次，同月双胜单列，治绩为第 120 月按分数决胜。首次新增组用于复查并调整临海留资策略，末批 360 局独立验证。','','## 胜局与胜率','')
for(const [k,ids] of [['route',allPaths],['winner',Object.keys(houses)]]){
  table([k==='route'?'路线':'势力','原有 840 局','新增 600 局','独立 360 局','第五版 1,800 局','第六版 1,800 局'],ids.map(id=>[
    label(id),...[prior,wide,verify].map(g=>pair(g,t=>hits(t,k,id))),...full.map(t=>fraction(hits(t,k,id),t.length))
  ]))
}
for(const [games,title] of [[full,'全部种子，每个剧本 600 局'],[wide,'首次新增，每个剧本 200 局'],[verify,'独立复核，每个剧本 120 局']]){
  emit('## '+title,'')
  for(const [k,ids] of [['winner',Object.keys(houses)],['route',allPaths]]){
    table(['剧本',...ids.map(label)],Object.entries(names).map(([s,n])=>[n,...ids.map(id=>pair(games,t=>hits(only(t,s),k,id)))]))
  }
}
emit('## 独立复核的逐局变化','','配对到具体的剧本和种子。两版都满足条件的局计入保留，另外两列只计其中一版满足条件的局。路线只计单独胜利。','')
const byWorld=new Map(verify[0].map(g=>[key(g),g]))
table(['观察项','局数','保留','仅第五版','仅第六版','胜率变化'],[
  ...allPaths.slice(0,4).map(k=>[label(k),'',g=>g.route===k]),
  ['北关争马 · 巴山','frontier',g=>g.winner==='F6'],
  ['百舸争流 · 临海','delta',g=>g.winner==='F5']
].map(([name,s,won])=>{
  const games=s?only(verify[1],s):verify[1]
  const retained=games.filter(g=>won(g)&&won(byWorld.get(key(g)))).length
  const lost=games.filter(g=>!won(g)&&won(byWorld.get(key(g)))).length
  const gained=games.filter(g=>won(g)&&!won(byWorld.get(key(g)))).length
  return [name,games.length,retained,lost,gained,(gained>lost?'+':'')+avg((gained-lost)*100,games.length)+' 个百分点']
}))
emit('## 两个剧本的领先势力','','按该剧本的开局数计算胜率。末列仅统计在第 45 月或更早取胜的场次。','')
table(['剧本与势力','原有 280 局','新增 200 局','独立 120 局','合计 600 局','军事','政治','商贸','民生','前 45 月胜局'],[['frontier','F6'],['delta','F5']].map(([s,f])=>{
  const wins=t=>only(t,s).filter(g=>g.winner===f)
  return [names[s]+' · '+houses[f],...[prior,wide,verify,full].map(game=>pair(game,t=>fraction(wins(t).length,only(t,s).length))),
    ...allPaths.slice(0,4).map(id=>pair(full,t=>hits(wins(t),'route',id))),pair(full,t=>wins(t).filter(g=>g.month<=45).length)]
}))
emit('## 进程诊断','','以下用两批新增 960 局的逐月观测。十城三郡与十城四郡均要求郡治稳固。任一势力达标一次即计入，相同对局可能出现在多列。安居六个月沿用第五版观察点，未必达到第六版终局。','')
const traces=[['v6-baseline','v6-control'],newDirs.slice(1)].map(dirs=>dirs.flatMap(d=>read(d,'map')))
table(['剧本','十城三郡','十城四郡','同四城安居六月','巴山平均最大城数','巴山取得陇西','临海商贸曾达标'],Object.entries(names).map(([s,n])=>[
  n,...['tenThree','tenFour','firstWelfare','bashanPeak','bashanPass','linhaiFirst'].map(k=>pair(traces,a=>{
    const g=only(a,s)
    return k==='bashanPeak'?avg(sum(g,k),g.length):g.filter(r=>r[k]).length
  }))
]))
emit('下表按世界种子预先决定的临海留资策略分组。只统计百舸争流。国库目标仍是 42,000 文，留资较低时会继续采购。不同组的开局构成有差异，组间比较不代表单项改动的因果效应。','')
table(['版本','留资','开局数','临海胜局','临海平均获胜月份'],full.flatMap((t,i)=>[42000,37000].map(cap=>{
  const a=only(t,'delta').filter(g=>(draw(g.seed,15,5)%2===0)===(cap===42000))
  const wins=a.filter(g=>g.winner==='F5')
  return [i?'第六版':'第五版',cap,a.length,fraction(wins.length,a.length),avg(sum(wins,'month'),wins.length)]
})))
const units=[[...oldDirs,'v6-baseline','v6-control'],newDirs].map(dirs=>dirs.flatMap(dir=>read(dir,'regiments')))
const atlas={}
const regiment=(id,calc)=>pair(units,list=>calc(list.filter(v=>v.city===id)))
emit('## 地方战法','','实际生效指移除该项加成后，本次伤害、承伤或城门损失会改变。按各兵种的参战场次折算，避免把战斗总量变化当成技能调整。每百场可以生效超过 100 次。','')
table(['战法','实效次数','每百场参战实效'],[['C02','drill','新禾主动变招'],['C12','cover','白沙掩护']].map(([id,k,n])=>[
 n,regiment(id,r=>sum(r,k)),regiment(id,r=>avg(sum(r,k)*100,sum(r,'participations')))
]))
emit('有效局为至少一次改变伤害的开局。末三列分别列出第六版主战法、变招、掩护真正生效的次数。','')
table(['乡兵','有效局','参战场次','发动','实际生效','主战法','变招','掩护'],D.localities.map(({city,guard})=>{
 const b=units[1].filter(r=>r.city===city)
 assert.equal(sum(b,'effective'),sum(b,'main')+sum(b,'drill')+sum(b,'cover'))
 atlas[city]={games:full[1].length,...Object.fromEntries(['fought','affected','participations','main','drill','cover'].map(k=>[k,sum(b,k)]))}
 return [D.cities.find(c=>c.city===city).name+' · '+guard,...['affected','participations','triggers','effective'].map(k=>regiment(city,r=>sum(r,k))),...['main','drill','cover'].map(k=>sum(b,k))]
}))
table(['版本','局数','平均月数','战斗场次','战法发动','实际生效'],full.map((g,i)=>[
  i?'第六版':'第五版',g.length,avg(sum(g,'month'),g.length),sum(g,'battles'),sum(units[i],'triggers'),sum(units[i],'effective')
]))
emit('## 逐局记录','','第五版新增组只扩大种子取值范围并补记过程。每个剧本使用相同 320 个新种子，观察席轮换和玩家指令检查均不计入胜率。数字反映电脑间对局，不能推算真人胜率。','')
for(const [label,dir] of [['第五版原有甲组',oldDirs[0]],['第五版原有乙组',oldDirs[1]],['第五版新增','v6-baseline'],['第五版独立','v6-control'],['第六版原有',newDirs[0]],['第六版新增',newDirs[1]],['第六版独立',newDirs[2]]]){
 emit('- '+label+'　[结局]('+dir+'/balance.csv) · [地方兵]('+dir+'/regiments.csv) · [经营活动]('+dir+'/activity.csv) · [进程]('+dir+'/map.csv)')
}
writeFileSync(path('balance-v6.md'),out.join('\n')+'\n')
writeFileSync(path('v6-prior/coverage.json'),JSON.stringify(atlas,null,2)+'\n')
console.log(out.slice(6,15).join('\n'))
// Feature a real hit from each revised branch, even when the regiment's
// first recorded hit in the batch was its primary skill.
const examplesPath=path('v6-prior/examples.json')
const samples=JSON.parse(readFileSync(examplesPath,'utf8'))
const wanted=new Map([['C02','drill'],['C12','cover']])
for(const {scenario,seed} of prior[1]){
  if(!wanted.size)break
  const s=newGame({scenario,seed,player:'F1',auto:true})
  while(wanted.size&&s.phase!=='over'){
    advance(s)
    for(const {id,field,city:battle,skills} of s.report.clashes)for(const {city,owner,example} of skills||[]){
      if(!example||example.mode!==wanted.get(city))continue
      samples[city]={scenario,seed,month:s.report.month,id,field,owner,battle,...example}
      wanted.delete(city)
    }
  }
}
assert.equal(wanted.size,0)
writeFileSync(examplesPath,JSON.stringify(samples,null,2)+'\n')
// Use the first standard outright wins for the two named campaign reviews.
for(const [house,route] of [['F2','politics'],['F4','welfare']]){
  const row=prior[1].find(g=>g.scenario==='standard'&&g.winner===house&&g.route===route)
  assert.ok(row,'Missing campaign for '+house)
  const {months,...header}=prove(row.scenario,row.seed,house)
  assert.equal(header.paths,route)
  assert.equal(header.month,row.month)
  const body=JSON.stringify(header,null,2).slice(0,-2)+',\n  "months": [\n'+months.map(m=>'    '+JSON.stringify(m)).join(',\n')+'\n  ]\n}\n'
  writeFileSync(path('v6-prior/'+house+'.json'),body)
}
