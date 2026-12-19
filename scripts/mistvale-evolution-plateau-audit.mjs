// Independent, read-only reconstruction of paired results. No simulator,
// sampler, model or training-time code is imported.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {parseArgs} from 'node:util'

const home=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const db='def7d7744ab102a67d7bb8606c6a2903ae133f0fda0d9287784ba8ba4d69b45b'
const folder=join(home,'plateau',db)
const hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
const trace=list=>hash(list.map(e=>JSON.stringify(e)+'\n').join(''))
const json=key=>JSON.parse(readFileSync(join(folder,key+'.json'),'utf8'))
const zipped=file=>JSON.parse(gunzipSync(readFileSync(file)))
const rowsum=(a,f)=>a.reduce((n,x)=>n+Number(f(x)),0)
const selector=({i,config,seat,terrain,rival,root,rootCost,trials})=>({config,i,seat,rival,terrain,root,rootCost,prefix:trials.slice(0,3)})
const terminal=(o,seat)=>{
  assert.equal(o.win,o.winner===seat)
  assert.equal(o.score>0.7,o.win)
  return {win:o.win,timeout:o.timeout,turns:o.turns,rounds:o.rounds,losses:o.losses[seat],score:o.score,hash:o.hash}
}
function restore(path,old){
  assert.equal(trace(path.slice(0,old.offset)),old.prefix)
  const continuation=path.slice(0,old.offset).concat(old.suffix)
  assert.equal(continuation.length-old.replayFrom,old.cost.actions)
  assert.equal(trace(continuation),old.after.hash)
  return continuation
}

export function reconstruct(task){
  const {stage,i}=task
  assert.ok([21,23].includes(stage)&&Number.isSafeInteger(i)&&i>=0&&i<128)
  const {row:r,hash:original}=zipped(join(home,'river','stage-0000'+stage,'search',i+'.json.gz'))
  assert.equal(original,hash(r))
  const {seat,root,prefix}=selector(r)
  assert.equal(task.prefix,hash(selector(r)))
  assert.equal(root.score,-.85)
  assert.equal(trace(r.trace),root.hash)
  assert.ok(prefix.every(t=>!t.accepted&&t.parent===-1&&t.after.score===root.score))
  const parent=prefix.findIndex(t=>t.after.turns===Math.max(...prefix.map(q=>q.after.turns)))
  assert.equal(parent,task.anchor)
  const kept=prefix[parent]
  assert.ok(kept.after.turns>root.turns&&kept.after.hash!==root.hash)
  for(const t of r.trials){
    assert.equal(t.parent,-1)
    restore(r.trace,t)
  }
  const id=stage+'-'+i,{game,link}=zipped(join(folder,'games',id+'.json.gz'))
  assert.equal(link,hash([task,game]))
  const path=restore(r.trace,kept)
  assert.equal(parent,game.parent)
  assert.deepEqual(path.slice(0,game.split),r.trace.slice(0,game.split))
  assert.notDeepEqual(path[game.split],r.trace[game.split])
  const old=r.trials[3],edit=game.edit
  if(edit){
    assert.ok(edit.offset>game.split&&edit.at>kept.at)
    const next=restore(path,edit)
    assert.deepEqual(next.slice(0,game.split+1),path.slice(0,game.split+1))
  }
  const move=t=>({round:t.round,at:t.at,kind:t.kind,from:t.natural.name,to:(t.option??t.a).name,
    actions:t.cost.actions,...terminal(t.after,seat)})
  const base=move(old),trial=move(edit??old)
  const common=rowsum(prefix,t=>t.cost.actions),cap=3*r.rootCost.actions
  return {id,seat,sides:r.config.sides,rival:r.rival,parent:1+parent,changed:!!edit,link,
    common,cap,root:terminal(root,seat),kept:move(kept),base,trial,
    distinct:!!edit&&![...prefix.map(t=>t.after.hash),root.hash].includes(trial.hash),
    identical:base.hash===trial.hash,net:Number(trial.win)-Number(base.win),
    capped:[base,trial].map(t=>common+t.actions<=cap&&t.win)}
}
export function count(all){
  const sum=f=>rowsum(all,f)
  const pairs=f=>['base','trial'].map(k=>sum(t=>f(t[k])))
  return {n:all.length,changed:sum(t=>t.changed),distinct:sum(t=>t.distinct),identical:sum(t=>t.identical),
    wins:pairs(t=>t.win),gained:sum(t=>t.net===1),lost:sum(t=>t.net===-1),
    turns:pairs(t=>t.turns),root:sum(t=>t.root.turns),kept:sum(t=>t.kept.turns),
    longer:sum(t=>t.trial.turns>t.base.turns),shorter:sum(t=>t.trial.turns<t.base.turns),
    flat:pairs(t=>t.score===-.85),timeout:pairs(t=>t.timeout),actions:pairs(t=>t.actions),
    prefix:sum(t=>t.common),capped:[0,1].map(i=>sum(t=>t.capped[i]))}
}
function check(all){
  const summary=json('summary'),rows=json('rows')
  assert.equal(summary.key,db)
  assert.equal(summary.hash,hash(rows))
  const map=new Map(rows.map(t=>[t.id,t]))
  assert.equal(map.size,256)
  for(const t of all){
    const pair=map.get(t.id)
    assert.equal(pair.link,t.link)
    assert.equal(pair.trial.win,t.trial.win)
    assert.equal(pair.greedy.win,t.base.win)
    assert.deepEqual(pair.capped,t.capped)
    assert.deepEqual(pair.cost,[t.common+t.base.actions,t.common+t.trial.actions])
  }
  const c=count(all)
  assert.equal(summary.total.added,c.gained)
  assert.equal(summary.total.lost,c.lost)
  assert.equal(summary.total.trial-summary.total.greedy,c.gained-c.lost)
  const proof=json('repeat')
  assert.equal(proof.key,db)
  assert.equal(proof.source,summary.hash)
  assert.deepEqual(proof.proof.map(t=>t.link),all.filter(t=>t.changed&&t.trial.win).map(t=>t.link))
  return summary
}
function olderWins(t){
  const [stage]=t.id.split('-')
  const load=key=>JSON.parse(readFileSync(join(home,'relay',key,'river-'+stage,'round-9.json'),'utf8'))
  const data=load('focus'),proof=load('confirmed/focus')
  assert.equal(hash(data),proof.key)
  return (data.games.find(g=>g.id===t.id)?.history??[]).filter(g=>g.win&&
    proof.games.some(v=>v.hash===g.hash&&v.link===g.link&&v.rounds===g.rounds&&v.losses===g.losses))
}
function note(all,summary){
  const s=count(all),g=summary.total
  const lines=[
    '# 同分败局是否值得再试一次？',
    '',
    '只看训练阶段 21、23 的 256 个起点。每局两种方法各给四次尝试，共用前三次。保留原始版本和全部候选，胜局不会从历史记录中删除。',
    '',
    '| 比较范围 | 原贪心 | 第四次沿用同分分支 |',
    '|---|---:|---:|',
    '| 256 局中获胜 | '+g.greedy+' | '+g.trial+' |',
    '| 另按共同指令上限获胜 | '+g.equalActionCap.join(' | ')+' |',
    '| 四次尝试的指令总量 | '+g.actions.join(' | ')+' |',
    '| 符合条件的 '+s.n+' 局中获胜 | '+s.wins.join(' | ')+' |',
    '| 这些局第四次试完仍为 −0.85 | '+s.flat.join(' | ')+' |',
    '| 这些局第四次试完超时 | '+s.timeout.join(' | ')+' |',
    '| 这些局第四次试跑的己方行动回合合计 | '+s.turns.join(' | ')+' |',
    '| 这些局第四次搜索的续跑指令合计 | '+s.actions.join(' | ')+' |',
    '',
    '原局与前三次尝试均为 −0.85 分，且出现指令改变、己方行动回合增加的轨迹，才启用这条规则。按己方行动回合择长，同回合取最早一次。行动回合计入领主阵亡后的残兵。这个指标只决定复试位置，不改变终局评分。',
    '',
    '共 '+s.changed+' 局能在首次不同指令之后再作决定，其中 '+s.distinct+' 局产生了前三次及原局未见的轨迹。其余起点沿用第四次原尝试。搜索器固定为第 9 阶段的版本，沿用原战略、回合开场和支援菜单，没有额外添加换兵或换位候选。',
    '',
    '与原贪心逐局比较，新增 '+s.gained+' 胜，丢失 '+s.lost+' 胜。'+s.longer+' 局己方行动回合增加，'+s.shorter+' 局减少。若合并两种方法各自找到的胜局，共 '+g.union+' 局有解，这个并集使用了额外尝试。',
    '',
    '这些局的原始轨迹合计有 '+s.root+' 个己方行动回合。按存活时间筛出的父节点在再试之前已有 '+s.kept+' 个，接着搜索后为 '+s.turns[1]+' 个。因此不能把相对原贪心的回合差都归因于最后一次编辑。',
    '',
    ...all.filter(t=>t.net===1).flatMap(t=>{
      const wins=olderWins(t)
      return [t.id+' 第 '+(t.seat+1)+' 席，第 '+t.kept.round+' 回合将 '+t.kept.from+' 改为 '+t.kept.to+
        '，保留这次调整，再于第 '+t.trial.round+' 回合将 '+t.trial.from+' 改为 '+t.trial.to+
        '，最终第 '+t.trial.rounds+' 回合获胜，损失 '+t.trial.losses+' 个单位。'+
        (wins.length?'另一路 relay 第 '+wins[0].generation+' 次探索已有复验胜局，用时 '+wins[0].rounds+
          ' 回合、损失 '+wins[0].losses+' 个单位。本例只算相对原贪心新增。':'本例只与原贪心进行对照。'),'']
    }),
    '指令开销按每次回到该回合起点至对局结束的实付指令计算，含所有席位。比较相同指令上限时，每个起点给未编辑全场指令数的三倍，首次超额即截断。这里只统计训练搜索，不代表模型实战胜率。试验只测最后一次续搜，无法断言其他位置的多次探索是否有效。',
    '',
    '## 逐局核验',
    '',
    '编号沿用阶段与图号，括号内席位从 1 开始。表格中的数字为己方行动回合，胜负为整局结局。每行链接为所存档的第四次尝试与同分父节点索引。',
    '',
    '| 阶段与图号（席位） | 原局 | 保留第几次 | 保留后 | 原第四次 | 新第四次 | 保留后在哪里改 |',
    '|---|---:|---:|---:|---:|---:|---|'
  ]
  const outcome=t=>(t.win?'胜':t.timeout?'超时':'负')+' '+t.turns
  for(const t of all)lines.push('| ['+t.id+'（'+(t.seat+1)+'）](games/'+t.id+'.json.gz) | '+outcome(t.root)+
    ' | '+t.parent+' | '+outcome(t.kept)+' | '+outcome(t.base)+' | '+(t.changed?outcome(t.trial):'沿用')+
    ' | '+(t.changed?'第 '+t.trial.round+' 回合'+({strategy:'战略',opening:'开场',assist:'支援'})[t.trial.kind]:'—')+' |')
  return [...lines,'','## 核验命令','','从仓库根目录执行。最后一条仅重算新分支胜局，不使用加速。','',
    '    node scripts/mistvale-evolution-plateau-games.mjs --verify',
    '    node scripts/mistvale-evolution-plateau-audit.mjs --verify',
    '    node scripts/mistvale-evolution-plateau-games.mjs --repeat',''].join('\n')
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{status:{type:'boolean'},verify:{type:'boolean'}}})
  assert.ok(!v.status||!v.verify)
  const plan=json('plan')
  assert.equal(hash(plan),db)
  const all=plan.tasks.filter(t=>!v.status||existsSync(join(folder,'games',t.stage+'-'+t.i+'.json.gz'))).map(reconstruct)
  if(!v.status){
    const summary=check(all)
    for(const [name,text] of [['comparison.json',JSON.stringify(all)+'\n'],['review.md',note(all,summary)]]){
      const path=join(folder,name)
      if(v.verify||existsSync(path))assert.equal(readFileSync(path,'utf8').replaceAll('\r\n','\n'),text)
      else writeFileSync(path,text,{flag:'wx'})
    }
  }
  console.log(JSON.stringify(count(all)))
}
