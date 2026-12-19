// Read only the 2-68 records. Never call a controller, run a new game or
// alter either source archive. Original commands are applied verbatim.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {setup as original,jobsFor,inspect} from './mistvale-evolution-frontier-games.mjs'
import {setup as variations} from './mistvale-evolution-frontier-sensitivity.mjs'
import {formation} from './mistvale-evolution-frontier-policy.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['frontier-games','frontier-sensitivity','frontier-policy','known-forts','runtime',
    'lineup-games','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id='2-68'
const label={base:'原局',regroup:'regroup',reserve:'reserve',one:'one',three:'three',four:'four',
  six:'six',late:'late',narrow:'narrow',wide:'wide',all:'all',few:'few',static:'static'}
const coords=p=>'('+p.x+','+p.y+')'
const firstDifference=(a,b)=>{
  let i=0
  while(i<a.length&&i<b.length&&JSON.stringify(a[i])===JSON.stringify(b[i]))i++
  return i===a.length&&i===b.length?null:i
}
function loadSource(db,tasks){
  assert.deepEqual(read(join(db.dir,'plan.json')),db.plan)
  const rows=read(join(db.dir,'rows.json')),summary=read(join(db.dir,'summary.json'))
  assert.equal(db.key,summary.key)
  assert.equal(digest(rows),summary.hash)
  const relevant=rows.filter(r=>r.id===id)
  assert.equal(relevant.length,tasks.length)
  const games={}
  for(const t of tasks){
    const row=inspect(t),a=row.arm
    assert.deepEqual(row,relevant.find(g=>g.arm===a))
    assert.ok(!games[a])
    games[a]={...packed(t.file),row}
  }
  return {games,hash:summary.hash}
}

function snapshot(M,g,seat){
  const units=g.s.units.filter(u=>u.hp>0&&!u.guard&&!u.side)
  const home=M.mapOf(g.s).spawns.find(t=>!t.side&&t.type==='leader')
  const positions=Object.fromEntries(units.map(u=>[u.id,{x:u.x,y:u.y,hp:u.hp,name:M.stats(u).name.zh}]))
  return {home:coords(home),seat,total:units.length,close:units.filter(u=>M.distance(u,home)<=6).length,positions}
}
function replay(M,job,data){
  const {config,seat}=job.proof.row,g=open(config),s=g.s
  const snapshots={},deaths=[],scouts=[],seen=new Set()
  const ids=()=>s.units.filter(u=>u.hp>0&&!u.guard&&(u.side+g.side)%config.races.length===seat).map(u=>u.id)
  let orphan=false,last=null
  try{
    assert.equal(data.combat,s.rng>>>0)
    assert.equal(data.terrain,digest(M.mapOf(g.view()).tiles))
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(s.round,r)
      assert.equal(s.phase,'playing')
      if(!seen.has(k)){
        const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)
      }
      if(!orphan&&!s.units.some(t=>!t.side&&t.type==='leader')){
        orphan=true
        g.remnantTurns[k]++
      }
      if(k===seat&&r!==last&&r>=8&&r<=13){
        last=r
        const v=g.view()
        v.config.seed=0
        const group=formation(M,v)
        if(group)scouts.push([r,group.members.filter(t=>t.role==='scout').length])
      }
      if(k===seat&&[12,13].includes(r)&&a.kind==='end')snapshots[r]=snapshot(M,g,seat)
      const pre=r>=12&&r<=16?ids():[]
      g.act(a)
      if(pre.length){
        const after=new Set(ids())
        for(const unit of pre)if(!after.has(unit))deaths.push({unit,k,r,a,offset})
      }
      if(a.kind==='end'||g.side!==k)orphan=false
    }
    assert.deepEqual(g.result(),data.result)
    return {snapshots,deaths,scouts}
  }finally{g.dispose()}
}

function actions(data,seat,round){
  const a=data.trace.filter(([k,r])=>k===seat&&r===round).map(t=>t[2])
  return {n:a.length,moves:a.filter(t=>t.kind==='move'),attacks:a.filter(t=>t.kind==='attack')}
}
function table(rows){return rows.map(t=>'| '+t.join(' | ')+' |').join('\n')}
function compare(games,job,observations){
  const seat=job.proof.row.seat,ref=games.reserve.data.trace
  const rows=[]
  for(const [name,{data,row}] of Object.entries(games)){
    assert.equal(traceHash(data.trace),data.hash)
    assert.deepEqual(outcome(data,seat),row.actual)
    const {result,out,rank}=row.actual
    const {losses,survivors,winner}=data.result
    const diff=firstDifference(data.trace,ref)
    assert.equal(diff===null,data.hash===games.reserve.data.hash)
    rows.push([label[name],row.start?row.start+'–'+row.stop:'—',diff??'相同',rank,winner,
      out??'胜',result.rounds,losses[seat],survivors[seat],data.hash.slice(0,10)])
  }
  assert.deepEqual(games.reserve.data,games.static.data)
  assert.deepEqual(games.reserve.log,games.static.log)
  assert.deepEqual(observations.reserve.scouts.slice(0,5),[8,9,10,11,12].map(r=>[r,0]))
  assert.equal(new Set(rows.map(r=>r.at(-1))).size,12)
  assert.equal(firstDifference(games.four.data.trace,ref),1385)
  assert.equal(firstDifference(games.six.data.trace,ref),1614)
  const six=games.six.data.trace,four=games.four.data.trace
  for(const [offset,r,original,changed] of [[1385,12,four,ref],[1614,13,ref,six]]){
    const e=(r===12?games.reserve:games.six).data.events.at(-1)
    assert.equal(e.offset,offset)
    assert.deepEqual(original[offset],[seat,r,e.original])
    assert.deepEqual(changed[offset],[seat,r,e.action])
    assert.deepEqual(e.original,{kind:'move',id:22,x:36,y:11,z:0})
  }
  assert.equal(ref.findIndex(([k,r])=>k===seat&&r===13),1591)
  assert.deepEqual(ref[1385][2],{kind:'move',id:70,x:40,y:5,z:0})
  assert.deepEqual(six[1614][2],{kind:'move',id:22,x:39,y:6,z:0})
  const shared=ref.slice(1614,1629).map(([,r,a],j)=>{
    const [k,t,b]=six[1614+j]
    assert.deepEqual([k,t,r,a.kind,b.kind,a.id],[seat,13,13,'move','move',b.id])
    return [a.id,coords(a),coords(b),coords(a)===coords(b)?'相同':'改变']
  })
  assert.equal(shared.filter(r=>r[3]==='改变').length,12)
  assert.deepEqual(ref.slice(1629,1633).map(t=>t[2].kind),['move','skill','order','end'])
  assert.deepEqual(six.slice(1629,1631).map(t=>t[2]),ref.slice(1631,1633).map(t=>t[2]))
  const detail=[]
  for(const arm of ['four','reserve','six']){
    const {snapshots}=observations[arm]
    for(const r of [12,13]){
      const p=snapshots[r],t=actions(games[arm].data,seat,r)
      assert.equal(p.home,'(38,2)')
      detail.push([arm,r,t.n,t.moves.length,t.attacks.length,p.close+'/'+p.total,
        ...[22,70].map(id=>p.positions[id]?coords(p.positions[id]):'已阵亡')])
    }
  }
  assert.deepEqual(detail.map(t=>t[5]),['7/18','9/22','16/19','12/23','16/19','18/23'])
  const loss=id=>observations.four.deaths.find(t=>t.unit===id)
  assert.deepEqual([loss(70).r,loss(70).a.id,loss(70).a.target],[12,70,54])
  assert.deepEqual([loss(22).r,loss(22).k],[13,0])
  assert.equal(observations.reserve.snapshots[12].positions[22].name,'雾歌海妖')
  assert.deepEqual(observations.reserve.snapshots[12],observations.six.snapshots[12])
  return {rows,detail,shared}
}
function render({rows,detail,shared},plan){
  const first='../../frontier-games/'+plan.controls+'/'
  const menu='../../frontier-sensitivity/'+plan.variations+'/'
  return [
    '# 2-68 的第 13 回合究竟改了什么',
    '',
    '**在这张四方全灭图，保留第 12 回合的部署限制已经能赢。再多管第 13 回合，同样获胜，己方累计战损从 70 降为 35，胜利从第 29 回合提前到第 25 回合。** 两局终局都剩 23 个单位。少管一回合的 four 则在第 24 回合被淘汰，但它从第 12 回合就出现一连串不同命令，不能据此断言只少走一步就会输。',
    '',
    '## 第 13 回合',
    '',
    '[reserve](%sreserve/2-68.json.gz) 与 [six](%msix/2-68.json.gz) 的前 1614 条指令逐条一致。第 13 回合本方从偏移 1591 开始，前 23 条包括雇用英雄、三次招募、训练、一次攻击和 46 号移动，全部相同。按整局从 0 计数的偏移 1614，即本回合第 24 条指令，22 号雾歌海妖原准备从 (38,6) 前往 (36,11)，six 触发重新规划后改去 (39,6)。',
    '',
    '这是首次分歧。第六次保护时，突击单位的留守半径已经从四格放宽到五格。随后相同次序的 15 个移动中，有 12 个落点改变。reserve 还让 21 号移动至 (31,2)，随后对 48 号使用 tide。six 跳过这两条。两组最后都由 46 号发出 ward 后结束回合。两条路线只相差一次移动的总数，实际布阵、技能和后续交手均已变化。不能把 35 个单位的战损差单独算给 22 号。',
    '',
    '| 单位 | reserve 落点 | six 落点 | 对照 |',
    '| --- | --- | --- | --- |',
    table(shared),
    '',
    '## 少管一回合，差别出现在第 12 回合',
    '',
    '[four](%mfour/2-68.json.gz) 与 reserve 共用前 1385 条指令。第 12 回合偏移 1385，four 让 22 号去 (36,11)。reserve 拒绝此项，重新规划后先让 70 号去 (40,5)。双方后来都用到风行香。four 的 70 号在攻击 54 号时阵亡，22 号第二次移动后到 (39,15)，在第 13 回合物理席 0 的阶段阵亡，未活到本方行动。reserve 则把 22 号留在 (38,6)，直到第 13 回合才让它去 (36,11)。',
    '',
    '下表按己方回合结束前的真实位置统计。近家指距公开出生点 (38,2) 不超过六个六角格的存活己方单位，排除中立守卫。六格用于统一比较，策略实际限制还会随职责、时长和可反击目标变化。次数按实际 move、attack 命令计，不含技能。',
    '',
    '| 方案 | 回合 | 总指令 | 移动 | 普攻 | 近家 / 全部 | 22 号 | 70 号 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |',
    table(detail),
    '',
    '## 侦察兵开关没有改变本局',
    '',
    '[static](%mstatic/2-68.json.gz) 只关闭了侦察兵免于留守的例外。第 8 至 12 回合开始时，按策略实际分类规则计为侦察兵的单位数均为 0。static 和 reserve 的完整 4785 条指令、事件、日志及全部终局字段均相同，不能作为第二条独立胜局，也无法检验有侦察兵时哪种设定更好。',
    '',
    '## 全部 13 条记录',
    '',
    '四人、部分迷雾，己方物理席号为 3，物理席号从 0 开始。第几名按训练系统的出局回合口径，若同回合有多人出局，名次可能并列。淘汰列为己方出局回合，终局列为整局结束回合。战损为己方整局累计损失单位数，不能用终局存活数直接相减。首次差异按全场指令流与 reserve 比较，哈希展示前 10 位。',
    '',
    '| 方案 | 保护回合 | 首次差异 | 名次 | 获胜席号 | 淘汰 | 终局 | 己方战损 | 己方剩余 | 指令哈希 |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
    table(rows),
    '',
    '原局和其余十二个方案合计三条胜局记录，去重后两条。没有出现全程相同指令却得出不同结果的情况。10 个敏感性变体内部各不相同，跨入原先的 reserve 对照后才出现 static 重复。',
    '',
    '## 来源与只读复核',
    '',
    '[初始两组](%srows.json) · [敏感性参数](%mplan.json) · [敏感性逐局记录](%mrows.json) · [部署规则](../../../../../scripts/mistvale-evolution-frontier-policy.mjs)',
    '',
    '复核时校验两个来源的计划和结果摘要、2-68 每条命令哈希及原始前缀。仅向原引擎逐条提交已有命令，核对终局并在指定回合提取位置，不再调用策略决策，不进行新对战。只对这张固定训练图做回顾性比较，不能推断独立地图的胜率。',
    '',
    '    node scripts/mistvale-evolution-frontier-contrast.mjs --verify',
    ''
  ].join('\n').replaceAll('%s',first).replaceAll('%m',menu)
}

export function run(verify=false){
  const a=original(),b=variations(),job=b.records[0]
  const {seat,config}=job.proof.row
  assert.deepEqual([job.id,seat,config.races.length,config.fog,config.victory],[id,3,4,'partial','eliminate'])
  assert.equal(b.plan.parent,a.key)
  const primary=loadSource(a,jobsFor(a).filter(t=>t.task.id===id))
  const variants=loadSource(b,b.all)
  assert.equal(primary.games.reserve.link,b.plan.control)
  const games={base:{data:job.base,row:{actual:outcome(job.base,seat)}},...primary.games,...variants.games}
  assert.deepEqual(Object.keys(games),Object.keys(label))
  assert.equal(games.reserve.data.trace.length,4785)
  const plan={revision,controls:a.key,variations:b.key,controlRows:primary.hash,variationRows:variants.hash,
    proof:digest(job.proof),base:job.base.hash}
  const M=runtime(),undo=installKnownForts(M),cache=new Map(),observations={}
  try{
    for(const [arm,{data}] of Object.entries(games)){
      assert.equal(traceHash(data.trace),data.hash)
      if(!cache.has(data.hash))cache.set(data.hash,replay(M,job,data))
      observations[arm]=cache.get(data.hash)
    }
  }finally{undo()}
  assert.equal(cache.size,12)
  const report=compare(games,job,observations)
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/frontier-contrast',key)
  const file=join(dir,'README.md'),text=render(report,plan)
  if(!verify&&!existsSync(file)){
    mkdirSync(dir,{recursive:true})
    writeFileSync(file,text,{flag:'wx'})
  }
  assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),text)
  for(const [,path] of text.matchAll(/\]\(([^)]+)\)/g))assert.ok(existsSync(join(dir,path)),path)
  console.log(JSON.stringify({dir,records:report.rows.length,unique:cache.size,hash:digest(text)}))
  return {dir,plan,report}
}
if(import.meta.main)run(process.argv.includes('--verify'))
