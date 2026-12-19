// Summaries are generated only after independently checking the commitments.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {run} from './mistvale-evolution-bastion-order.mjs'
import {home} from './mistvale-evolution-bastion-order-input.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'

const names={pressure:'pressure 优先',flank:'flank 优先',counter:'向高压力方推进',weak:'向低压力方推进',muster:'先增援',prior:'此前最佳固定次序',learned:'学习排序'}
const labels={duel:'双人',trio:'三方',quartet:'四方',trigger:'有方向窗口',noTrigger:'无方向窗口',
  early:'16 轮内结束',later:'超过 16 轮',salvo:'原局有集火',noSalvo:'原局未集火',fog:'有雾',clear:'无雾',timeout:'超时'}
const pct=n=>n.toFixed(2)
function explain({summary:s,rows},through){
  assert.ok(s.forward)
  const f=s.forward,one=f.budgets[1].counts,two=f.budgets[2].counts,all=s.all
  const split=s.batches.map(t=>{
    const d=join(home,'batches',t.seal.key)
    const x=read(join(d,'summary.json'))
    assert.equal(digest(read(join(d,'rows.json'))),t.seal.rows)
    return [t.index,x]
  })
  const baseline=one.prior.wins,ci=f.budgets[1].stats.all.pairs.learnedVsPressure
  const span=through===40?'第 40 批':'第 40 至 '+through+' 批'
  const lessons=rows.filter(t=>t.index>39&&t.scene&&t.b[1].learned.win!==t.b[1].counter.win)
  const lines=['# 首局失利后，重试哪条路线','',
    '从第 39 批开始学习。'+span+'共 '+f.maps+' 张后续训练图、'+f.seats+' 席，原局 '+f.wins+' 胜。允许一次重试时，学习排序累计 '+one.learned.wins+' 胜，此前最佳固定次序累计 '+baseline+' 胜。允许两次重试时分别为 '+two.learned.wins+' 和 '+two.prior.wins+' 胜。这里只衡量离线重复搜索的首胜覆盖，不能据此报告实时单局胜率。','',
    '## 各批次的变化','',
    '批次 | 地图 | 席位 | 原胜 | 原败 | 可以救回 | 学习救回 | 有窗口 | 推进高压力方直接救回 | 增援直接救回',
    '---|---:|---:|---:|---:|---:|---:|---:|---:|---:',
    ...split.map(([k,x])=>{
      const a=x.scenarios.all,t=x.scenarios.trigger
      return [k,x.maps,x.seats,x.wins,x.failures,a.any,a.learned,t.failed,t.byArm.counter.rescued,t.byArm.muster.rescued].join(' | ')
    }),'',
    '「可以救回」取所有存档路线的胜局并集，属于事后上限。第 39 批没有此前样本，冷启动按 pressure、flank、counter、weak、muster 顺序尝试，只作学习起点。后续每批都先锁定全图全席次序，再打开其他路线的存档。','',
    '## '+span+'的等局数上限对照','',
    '每席从同一份 staged 原局开始，获胜即停。列出的总局数和指令数包含原局与实际尝试的重试。','',
    '路线 | 一次重试胜席 | 总局数 | 总指令 | 两次重试胜席 | 总局数 | 总指令',
    '---|---:|---:|---:|---:|---:|---:',
    ...Object.keys(names).map(k=>[names[k],one[k].wins,one[k].attempts,one[k].commands,two[k].wins,two[k].attempts,two[k].commands].join(' | ')),'',
    '固定优先项之后按冷启动顺序补齐。此前最佳固定次序按更早批次枚举 120 个全局排列，先看救回数，再看指令数。若事后在同一批次挑最佳全局排列，一次重试上限为 '+(f.wins+s.fixedForward[1].wins)+' 胜，两次为 '+(f.wins+s.fixedForward[2].wins)+' 胜。此结果只作参照，不参与当前批次的预测。','',
    '只重试一次时，学习排序相对 pressure 优先多救 '+ci.gained+' 席、少救 '+ci.lost+' 席。全席差 '+pct(ci.deltaPP)+' 个百分点，按人数分层、整图重采样一万次的 95% 区间为 ['+ci.ci95PP.map(pct).join(', ')+']。同一地图上的其他席位与该席共同重采样。','',
    '## 从已结束的失败中能看出什么','',
    '下表含第 39 批，分组可以重叠。每行仅统计原局未胜的席位，按真实可用的单一路线统计直接救回数。','',
    '组别 | 失败席 | 任一路线 | pressure | flank | counter | weak | muster',
    '---|---:|---:|---:|---:|---:|---:|---:',
    ...Object.keys(labels).map(k=>{
      const v=all.scenarios[k]
      return [labels[k],v.failed,v.any,...['pressure','flank','counter','weak','muster'].map(a=>v.byArm[a].rescued)].join(' | ')
    }),'',
    '共有 '+all.scenarios.noTrigger.failed+' 个失败席没有早期方向窗口。其 counter、weak 和 muster 在适用人数下均经档案核对，与原局逐令哈希相同。所有排序均跳过这类确定重复的路线，双人还合并 flank 与 pressure、weak 与 counter。计费时，其他事后才发现轨迹相同的实际尝试均照常扣一局。','',
    '后续学习与 counter 优先结果不同的失败席位（地图 / 席位，从零开始）包括 '+(lessons.map(t=>t.i+'/'+t.seat+'（'+t.b[1].learned.used.at(-1)+(t.b[1].learned.win?' 胜':' 未胜')+'）').join('、')||'无')+'。','',
    '## 学习与复核','',
    '使用训练区全席领主战，固定 V13.12 对手。输入包括原局结局类型、己方指令类型和次数、兵损、规则以及从己方公开观察复算的早期压力。当前地图身份和其他席位输赢不进入模型。每张历史失败地图的总权重为 1，按相似度与 pressure 的成对救回差排序，后续位置只参考较早尝试全失败的历史样本。','',
    '这些是已归档训练对局的按时间回测。预测锁定之后才加载本批备选结果，仍不能代替新图复验。每批目录的 predictions.json、commit.json、labels.json 和 next.json 依次记录选择、封存证明、实战标签和下批模型。批次目录摘要见本目录 summary.json 中的 batches。','',
    '    node scripts/mistvale-evolution-bastion-order-report.mjs --through '+through+' --verify',
    '    node --test tests/mistvale-evolution-bastion-order.test.mjs','']
  return lines.join('\n')
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  const through=Number(v.through??40),env=run({through,verify:true})
  store(env.dir,'README.md',explain(env,through),v.verify)
  console.log(join(env.dir,'README.md'))
}
