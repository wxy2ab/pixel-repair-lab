import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-concert-games.mjs'
import {book as alarms,describe} from './mistvale-evolution-concert-alarm.mjs'
const id=t=>t.i+'/'+t.seat
const indexed=rows=>new Map(rows.map(t=>[id(t),t]))
const score=t=>!t?'未试':t.win?'胜':t.timeout?'超时':'负'
export function csv(rows){
  const field=v=>'"'+String(v??'').replaceAll('"','""')+'"'
  return '\uFEFF'+rows.map(row=>row.map(field).join(',')).join('\r\n')+'\r\n'
}
export function run(key,verify=false){
  assert.match(key,/^[a-f0-9]{64}$/)
  const late=join(home,'late',key),plan=get(late,'plan'),summary=get(late,'summary')
  assert.equal(key,digest(plan))
  const rows=get(late,'rows'),second=get(late,'cases')
  assert.equal(digest(rows),summary.hash)
  assert.equal(digest(second),summary.cases)
  const parent=join(home,'catalog',plan.catalog),source=get(parent,'cases')
  assert.equal(digest(get(parent,'plan')),plan.catalog)
  assert.equal(digest(source),get(parent,'summary').cases)
  const data=alarms(),windows=indexed(data.rows),ward=indexed(second)
  const {concert,shelter,repeat,watch}=Object.fromEntries(Object.entries(source).map(([k,a])=>[k,indexed(a)]))
  const results=[['批次','地图','席位（从 0 开始）','人数','城镇行动上限（0 不限）','原局','原局轮数','原局阵亡',
    '原局最后一次结束回合','随后主将受普通攻击次数','攻方连续补移动','集结后协同攻击','集结后交还指挥',
    '常规射程避险','突袭重搜首试','提前一轮重试','自动预警','延后结阵','累计胜法数','最短胜法','最少阵亡胜法']]
  const wins=[['批次','地图','席位（从 0 开始）','人数','策略','获胜轮次','阵亡','累计指令','非支配胜法','轨迹摘要','回放文件']]
  for(const t of rows){
    const k=id(t),a=windows.get(k),w=a.windows.at(-1)
    assert.deepEqual([a.baseline,a.terrain],[t.baseline,t.terrain])
    const by=(m,name)=>score(m.get(k)?.trials[name]?m.get(k).results[name]:null)
    const info=[t.index,t.i,t.seat,t.players]
    results.push([...info,a.town,score(t.baseline),t.baseline.rounds,t.baseline.losses,w.round,w.attacks.length,
      describe(w).burst?'是':'否',by(concert,'form'),by(concert,'pass'),by(shelter,'shelter'),
      by(repeat,'guard'),by(repeat,'escape'),by(watch,'watch'),by(ward,'late'),t.wins.length,t.fastest,t.safest])
    for(const {arm,score:s,witnessed} of t.wins){
      assert.ok(existsSync(join(root,witnessed.path))&&s.win&&!s.timeout)
      wins.push([...info,arm,s.rounds,s.losses,s.actions,t.front.includes(arm)?'是':'否',s.hash,witnessed.path])
    }
  }
  assert.equal(wins.length,summary.witnesses+1)
  const contents={'seats.csv':csv(results),'wins.csv':csv(wins)}
  const manifest={key,revision:version([import.meta.url]),alarm:data.key,
    files:Object.fromEntries(Object.entries(contents).map(([k,v])=>[k,digest(v)]))}
  const dir=join(home,'tables',digest(manifest))
  write(dir,'manifest',manifest,verify)
  for(const [name,text] of Object.entries(contents)){
    const path=join(dir,name)
    if(verify||existsSync(path))assert.equal(readFileSync(path,'utf8'),text)
    else writeFileSync(path,text,{flag:'wx'})
  }
  console.log(dir,results.length-1,wins.length-1)
}
if(import.meta.main)run(process.argv[2],process.argv.includes('--verify'))
