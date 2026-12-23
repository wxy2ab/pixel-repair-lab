// Run after simulate.mjs --panel=legacy and --panel=random.
// Each scenario and seed has weight one, irrespective of the observer runs.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {D} from './core.js'
import {panelSeeds} from './simulate.mjs'

const path=file=>new URL('./design/'+file,import.meta.url)
function rows(name,file='balance'){
  const [head,...data]=readFileSync(path(name+'/'+file+'.csv'),'utf8').trim().split(/\r?\n/)
  const cols=head.split(',')
  return data.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[cols[i],/^\d+$/.test(v)?Number(v):v])))
}
const names={standard:'江汉初起',frontier:'北关争马',delta:'百舸争流'}
const factions=Object.fromEntries(D.factions.filter(r=>r.id.startsWith('F')).map(r=>[r.id,r.zh]))
const routes={military:'军事',politics:'政治',economy:'商贸',welfare:'民生'}
const paths=['expanded-v4','holdout-v4','final-v4']
const group=(folders,key)=>folders.flatMap(f=>rows(f,key))
const before=[group(paths),rows('v5-old-random')]
const after=[rows('v5-legacy'),rows('v5-random')]
const old=before.flat(),all=after.flat()
// V5 replays remain archived alongside these records.
const mapKey=row=>row.scenario+'/'+row.seed
for(const [i,key] of ['legacy','random'].entries()){
  const worlds=Object.keys(names).flatMap(name=>panelSeeds(key).map(seed=>name+'/'+seed)).sort()
  for(const g of [before[i],after[i]])assert.deepEqual(g.map(mapKey).sort(),worlds)
}
const out=[]
const emit=(...lines)=>out.push(...lines)
function table(columns,body){
  const line=values=>'|'+values.join('|')+'|'
  emit(line(columns),'|---|'+'---:|'.repeat(columns.length-1),...body.map(line),'')
}
const sum=(a,key)=>a.reduce((n,r)=>n+r[key],0)
const count=(a,k,id)=>a.filter(r=>r[k]===id).length
const pc=(n,d)=>(100*n/d).toFixed(1)+'%'
const pair=(x,y)=>x+' → '+y
const name=id=>id.split('+').map(k=>routes[k]||factions[k]||({score:'治绩'}[k]??k)).join('＋')
const filtered=(a,s)=>a.filter(r=>r.scenario===s)
const unique=[...new Set([...Object.keys(routes),...all.concat(old).map(r=>r.route)])]
const fraction=(a,key,v)=>count(a,key,v)+'（'+pc(count(a,key,v),a.length)+'）'
emit('# 第五版 · 840 个配对开局','','[调整说明](13-九郡博弈与地方兵.md) · 由 balance-v5.mjs 基于逐局记录生成。每个箭头从第四版指向第五版。','','## 势力与路线','')
for(const [key,ids] of [['winner',Object.keys(factions)],['route',unique]]){
  table([key==='winner'?'势力':'路线','原有 360 局','新增 480 局','旧版 840 局','新版 840 局'],ids.map(id=>[
    name(id),...before.map((b,i)=>pair(count(b,key,id),count(after[i],key,id))),fraction(old,key,id),fraction(all,key,id)
  ]))
}
emit('双路线同月达标按一个结局单列。以下每个剧本 280 局，包含 120 个原种子和 160 个新种子。新种子在调参结束前不查看胜负。','','## 分剧本的胜局数','')
for(const [key,ids] of [['winner',Object.keys(factions)],['route',unique]]){
  table(['剧本',...ids.map(name)],Object.entries(names).map(([s,n])=>[n,...ids.map(v=>pair(count(filtered(old,s),key,v),count(filtered(all,s),key,v)))]))
}
emit('## 新种子复核','','以下每个剧本只计新增的 160 局，单独检验调整在未用于选型的开局中能否复现。','')
table(['剧本',...Object.values(factions)],Object.entries(names).map(([s,n])=>[n,...Object.keys(factions).map(v=>pair(count(filtered(before[1],s),'winner',v),count(filtered(after[1],s),'winner',v)))]))
const timeline=['v5-old-random','v5-random'].map(d=>rows(d,'map'))
const compare=(s,calc)=>pair(...timeline.map(t=>calc(filtered(t,s))))
emit('以下跟踪整盘中曾经达到的状态。失守包括之后夺回的情况。取下白沙既包括归附，也包括战斗占领。四城和四城安居分别按实际直辖数、达标城数统计。达到一次条件并不保证连续达标。','')
table(['剧本','安陵曾失守','首先失于朔原','安陵曾获六票','朔原平均最大城数','江陵取得白沙','江陵曾有四城','四城安居','江陵商贸曾达标'],Object.entries(names).map(([s,n])=>[
 n,compare(s,t=>t.filter(r=>r.lostSeat).length),compare(s,t=>count(t,'firstCaptor','F3')),compare(s,t=>sum(t,'sixVotes')),compare(s,t=>(sum(t,'northPeak')/t.length).toFixed(1)),compare(s,t=>t.filter(r=>r.baisha).length),compare(s,t=>sum(t,'fourCities')),compare(s,t=>sum(t,'fourFit')),compare(s,t=>sum(t,'tradeStreak'))
]))
emit('## 城市战法','','有效局计至少一次改变伤害、承伤或城门耐久的对局数。参战按交战场次累计，发动和有效按单次出手累计。主战法、变招和掩护三列拆分新版有效次数。','')
const oldUnits=group([...paths,'v5-old-random'],'regiments')
const newUnits=group(['v5-legacy','v5-random'],'regiments')
const town=id=>D.cities.find(c=>c.city===id).name
const atlas={}
table(['乡兵','有效局（840 局）','参战场次','发动','有效','主战法','变招','掩护'],D.localities.map(({city,guard})=>{
  const [a,b]=[oldUnits,newUnits].map(t=>t.filter(r=>r.city===city))
  assert.equal(sum(b,'effective'),sum(b,'main')+sum(b,'drill')+sum(b,'cover'))
  atlas[city]={games:all.length,fought:sum(b,'fought'),affected:sum(b,'affected')}
  return [town(city)+' · '+guard,...['affected','participations','triggers','effective'].map(k=>pair(sum(a,k),sum(b,k))),...['main','drill','cover'].map(k=>sum(b,k))]
}))
table(['版本','局数','平均月数','战斗场次','战法发动','实际生效'],[old,all].map((g,i)=>{
 const u=i?newUnits:oldUnits
 return [i?'第五版':'第四版',g.length,(sum(g,'month')/g.length).toFixed(1),sum(g,'battles'),sum(u,'triggers'),sum(u,'effective')]
}))
emit('## 逐局记录','')
for(const [label,dir] of [['第四版原有甲组',paths[0]],['第四版原有乙组',paths[1]],['第四版原有丙组',paths[2]],['第五版原有开局','v5-legacy'],['第四版新增开局','v5-old-random'],['第五版新增开局','v5-random']]){
 emit('- '+label+'　[结局]('+dir+'/balance.csv) · [地方兵]('+dir+'/regiments.csv) · [经营活动]('+dir+'/activity.csv)'+(dir.startsWith('v5-')?' · [进程]('+dir+'/map.csv)':''))
}
writeFileSync(path('balance-v5.md'),out.join('\n')+'\n')
writeFileSync(path('v5-legacy/coverage.json'),JSON.stringify(atlas,null,2)+'\n')
console.log(out.slice(5,21).join('\n'))
