// Compare full campaigns, never count observer replays as independent worlds.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {D} from './core.js'
import {regiments} from './regiment.js'

const path=name=>new URL('./design/'+name,import.meta.url)
const read=name=>readFileSync(path(name),'utf8')
function csv(dir,file='balance'){
  const [keys,...rows]=read(dir+'/'+file+'.csv').trim().split(/\r?\n/)
  const header=keys.split(',')
  return rows.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[header[i],/^\d+$/.test(v)?Number(v):v])))
}
const samples=['baseline-v4','expanded-v4','baseline-holdout-v4','holdout-v4','baseline-final-v4','final-v4']
const games=samples.map(dir=>csv(dir))
const skills=samples.map(dir=>csv(dir,'regiments'))
const key=row=>row.scenario+'/'+row.seed
const chapters={standard:'江汉初起',frontier:'北关争马',delta:'百舸争流'}
const houses=Object.fromEntries(D.factions.filter(f=>f.id.startsWith('F')).map(f=>[f.id,f.zh]))
const routes={military:'军事',politics:'政治',economy:'商贸',welfare:'民生'}
const old=games[0].concat(games[2],games[4]),next=games[1].concat(games[3],games[5])
assert.equal(new Set(next.map(key)).size,360)
assert.deepEqual(old.map(key),next.map(key))
const out=[]
const emit=(...s)=>out.push(...s)
function table(cols,data){
  emit('|'+cols.join('|')+'|','|---|'+'---:|'.repeat(cols.length-1),...data.map(row=>'|'+row.join('|')+'|'),'')
}
const total=(rows,k)=>rows.reduce((a,r)=>a+r[k],0)
const count=(rows,k,v)=>rows.filter(row=>row[k]===v).length
const pct=(n,rows)=>(100*n/rows.length).toFixed(1)+'%'
const result=(rows,k,v)=>count(rows,k,v)+' ('+pct(count(rows,k,v),rows)+')'
emit('# 第四版 · 逐局对照统计','','[调平说明与诊断](12-世界种子与地方战法.md) · 由 balance-report.mjs 从已保存的 CSV 和例证重新生成。','','## 胜者和路线','')
for(const [k,names] of [['winner',houses],['route',routes]]){
  const labels=[...new Set([...Object.keys(names),...old.concat(next).map(r=>r[k])])]
  const title=id=>id.split('+').map(v=>names[v]||({score:'治绩'}[v]??v)).join('＋')
  table([k==='winner'?'势力':'路线','调参旧','调参新','复查旧','复查新','盲测旧','盲测新','合计旧','合计新'],
    labels.map(id=>[title(id),...games.map(g=>count(g,k,id)),result(old,k,id),result(next,k,id)]))
}
emit('每组各含 120 局，旧版与新版各 360 局。双路线同月达标单列，每局只计一次。下表按剧本拆分新版，每行 120 局。','')
table(['剧本',...Object.values(houses),...Object.values(routes),'其他结局'],Object.entries(chapters).map(([id,name])=>{
  const rows=next.filter(g=>g.scenario===id)
  return [name,...Object.keys(houses).map(k=>count(rows,'winner',k)),...Object.keys(routes).map(k=>count(rows,'route',k)),rows.filter(g=>!routes[g.route]).length]
}))
const labels=['调参旧','调参新','复查旧','复查新','盲测旧','盲测新']
table(['样本','局数','平均月数','交战场次','参战城数','发动战法的城数','发动次数','有效次数'],games.map((g,i)=>{
  const rows=skills[i]
  return [labels[i],g.length,(total(g,'month')/g.length).toFixed(1),total(g,'battles'),rows.filter(r=>r.participations).length,rows.filter(r=>r.triggers).length,total(rows,'triggers'),i%2?total(rows,'effective'):'未记录']
}))
emit('## 每城作战记录','','旧 27 指第三版九种子三剧本。旧 360、新 360 使用相同的 360 个剧本与种子组合。参战按场次，发动、有效按单次攻击、反击或破门计。末三列统计至少一次生效的对局数，每组各 120 局。','')
const legacy=csv('archive-v3','regiments')
const tableByCity=D.localities.map(({city,guard})=>{
  const rows=skills.map(t=>t.find(v=>v.city===city))
  const current=[rows[1],rows[3],rows[5]]
  const c=D.cities.find(v=>v.city===city)
  return [c.name+' · '+guard,legacy.find(r=>r.city===city).triggers,rows[0].triggers+rows[2].triggers+rows[4].triggers,
    ...['participations','triggers','effective'].map(k=>total(current,k)),...current.map(r=>r.affected)]
})
table(['城市与乡兵','旧 27 发动','旧 360 发动','新 360 参战','新 360 发动','新 360 有效','调参有效局','复查有效局','盲测有效局'],tableByCity)
emit('## 游戏内的战例','','均取自调参组全自动对局。对比只移除本城战法时的损失和实际损失。防御战法使体力损失下降，攻门战法只看城门耐久。','')
const examples=JSON.parse(read('expanded-v4/examples.json'))
const where=cid=>D.cities.find(c=>c.city===cid).name
table(['起兵城与战法','剧本','种子','月','交战城','轮','无此战法','实战损失'],Object.entries(examples).map(([city,r])=>
  [where(city)+' · '+regiments[city].skill[0],chapters[r.scenario],r.seed,r.month,where(r.battle),r.round,r.base,r.damage]))
writeFileSync(path('balance-v4.md'),out.join('\n')+'\n')
console.log(out.slice(0,38).join('\n'))
