// Fixed development ledgers only. No game creation, no player runtime,
// no final-panel directory, and no discovery of new result directories.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync,existsSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const repo=fileURLToPath(new URL('../',import.meta.url))
const base=join(repo,'training/mistvale/evolution')
const read=(...f)=>JSON.parse(readFileSync(join(base,...f),'utf8'))
const text=f=>readFileSync(f,'utf8').replaceAll('\r\n','\n')
const digest=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex')
const shared='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
const intent='1b7d10543e9adc75ce767fc7915275a89e34bffce6a6f3dbdf9e91e743f52c5e'
const guarded='ccee9085e0fb1abbafb523d2cb436e338434d0c914dd83cea60668d339d4cdfb'
const browser='9b87d2ad455b2c188a33a7107021203192afa9367be2fe8dd741ed591df5cb84'
const receipt='7c0111d04544839e547c427adc525ffdfb700b2aa909e36c3122c542598b0e28'
const archives=[
  'maneuver-arena',
  'council-arena/candidate/a1ebc5bd5657cb0cd987c31b3643fa67d889e2292fdaadd8415146ac7b4345ef',
  'circuit-arena/candidate/3b398853d8014ce2087313f47700a898f6df0a1d81833a4708fc6383eae2ba3d',
  'compass-arena/candidate/ce4f22a691b07eee87fa36a964143fad6d2909c7bc2eeb0b50b2ae0a5338b0cf',
  'beacon-arena/orders-candidate/8aa8e3bb34303d03f4f61b260b661cfd2833e3d52dfaa9be246b47de436abb06'
]

export function verifyMaps(rows,teams,anchor,known=new Set()){
  const groups=Map.groupBy(rows,t=>t.i)
  for(const [i,list] of groups){
    const {terrain,players}=list[0]
    assert.match(terrain,/^[a-f0-9]{64}$/)
    assert.ok(!known.has(terrain),'Duplicate terrain')
    known.add(terrain)
    assert.ok(list.every(t=>t.terrain===terrain&&t.players===players&&Math.floor(i/36)===t.index))
    assert.deepEqual(list.map(t=>t.seat).sort((a,b)=>a-b),Array.from({length:players},(_,s)=>s))
    assert.equal(new Set(list.map(t=>t.results[anchor].hash)).size,1,'Anchor varies across seats')
    assert.ok(list.filter(t=>t.results[anchor].win).length<=1)
  }
  assert.equal(groups.size,teams.length*36)
  for(const k of teams)for(const p of [2,3,4]){
    assert.equal(rows.filter(t=>t.index===k&&t.players===p).length,p*12)
  }
  return known
}

function compare(rows,a,b){
  const score=report(rows,[a,b]),key=b+'Vs'+a[0].toUpperCase()+a.slice(1)
  function group(s,rs){
    const totals={plus:0,tie:0,minus:0}
    for(const list of Map.groupBy(rs,t=>t.i).values()){
      const net=list.reduce((v,r)=>v+Number(r.results[b].win)-Number(r.results[a].win),0)
      totals[net>0?'plus':net<0?'minus':'tie']++
    }
    return {maps:s.maps,seats:s.games,onMaps:totals,baseline:s.arms[a],candidate:s.arms[b],...s.pairs[key]}
  }
  return {a,b,all:group(score.all,rows),byPlayers:Object.fromEntries([2,3,4].map(p=>[
    p,group(score.byPlayers[p],rows.filter(t=>t.players===p))]))}
}

function routing(known){
  const rows=[],sources=[]
  const duel={shared:0,v1312:0,timeout:0,draw:0}
  const indices=Array.from({length:25},(_,k)=>k+1)
  for(const index of indices){
    const path='routing/dev/batch-'+index,config=read(path,'config.json'),book=read(path,'outcomes.json')
    assert.deepEqual([config.index,config.split,digest(config.policy)],[index,'dev',shared])
    assert.equal(config.revision,'09cbeda2bd4eef92366ec363eb190a0511fcf6fc387c0c788c15fab948b106e3')
    assert.equal(digest(config),book.key)
    assert.equal(book.hash,digest(book.rows))
    assert.deepEqual(book.rows.map(({i,players,seat})=>({i,players,seat})),config.tasks)
    sources.push({index,key:book.key,hash:book.hash})
    for(const [j,r] of book.rows.entries()){
      const {i,seat,players,terrain}=r
      assert.equal(r.group,'dev-'+index)
      rows.push({index,i,seat,players,terrain,results:{base:r.base,shared:r.shared}})
      // Only actual two-player terminals can count direct opponent wins.
      // Re-read all 600 raw duel records to separate draws from timeouts.
      if(players!==2)continue
      const zip=readFileSync(join(base,path,'games',i+'-'+seat+'.json.gz'))
      const {data,link}=JSON.parse(gunzipSync(zip))
      assert.equal(link,digest([book.key,config.tasks[j],data]))
      assert.equal(link,r.link)
      const active=data.shared??data.base
      assert.equal(active.combat,data.base.combat)
      for(const [record,result] of [[data.base,r.base],[active,r.shared]]){
        assert.equal(record.hash,digest(record.trace.map(a=>JSON.stringify(a)+'\n').join('')))
        assert.deepEqual([record.terrain,record.hash,record.result.winner===seat,record.result.reason==='timeout'],
          [terrain,result.hash,result.win,result.timeout])
      }
      const {reason,winner}=active.result
      if(winner===null){assert.ok(['draw','timeout'].includes(reason));duel[reason]++}
      else{assert.ok([0,1].includes(winner));duel[winner===seat?'shared':'v1312']++}
    }
  }
  verifyMaps(rows,indices,'base',known)
  const scores=compare(rows,'base','shared')
  assert.equal(duel.shared,scores.byPlayers[2].candidate.wins)
  return {sources,duel,scores}
}

function arena(known){
  const past=[],panels=[]
  let focus
  for(const [k,path] of archives.entries()){
    const block=path.split('/')[0],schedule=read(block,'manifest.json')
    const indices=[33+2*k,34+2*k]
    const rows=read(path,'rows.json'),summary=read(path,'summary.json'),verified=read(path,'verified.json')
    assert.equal(digest(rows),summary.hash)
    assert.equal(digest(summary),k?verified.hash:verified.summary)
    const prefix=k===4?block+'/orders/'+guarded:block
    let model=null
    if(k){
      const plan=read(path,'plan.json')
      assert.equal(digest(plan),basename(path))
      assert.equal(summary.key,digest(plan))
      assert.equal(plan.manifest,digest(schedule))
      assert.equal(verified.key,summary.key)
      const p=plan.menu?read(prefix,'branches',plan.menu,'plan.json'):plan
      if(plan.menu){assert.equal(digest(p),plan.menu);assert.equal(p.intent,intent)}
      const ref=read(prefix,'reference',p.reference,'plan.json')
      assert.equal(digest(ref),p.reference)
      assert.equal(ref.model.key,intent)
      if(k===1)assert.deepEqual([ref.adopt,ref.alert],[true,false])
      else assert.equal(ref.mode,'both')
      if(k===4){
        assert.equal(ref.protocol,guarded)
        assert.deepEqual(plan.primary,['staged','beacon'])
        assert.equal(plan.model,digest(read(path,'model.json')))
        model={candidate:plan.source,hash:plan.model}
      }
    }else{
      assert.equal(schedule.candidate.model.key,intent)
      assert.equal(schedule.candidate.name,'both')
    }
    for(const [j,index] of indices.entries()){
      const env=read(block,'dev-'+index,'shared','plan.json')
      assert.equal(digest(env),schedule.keys[j])
      assert.deepEqual([env.split,env.index,env.stream,env.opponent,env.control],['dev',index,0,shared,shared])
    }
    const table=rows.map(t=>{
      const {i,players,seat,terrain}=t,index=t.index??Math.floor(i/36)
      assert.ok(schedule.maps.some(m=>m.i===i&&m.index===index&&m.terrain===terrain))
      return {index,i,players,seat,terrain,results:{...t.results,staged:k?t.results.staged:t.results.intent}}
    })
    verifyMaps(table,indices,'shared',known)
    const stage=compare(table,'shared','staged')
    panels.push({indices,path,manifest:digest(schedule),rows:summary.hash,verification:digest(verified),stage})
    if(k!==4){past.push(...table);continue}
    const primary=compare(table,'staged','beacon'),secondary=compare(table,'shared','beacon')
    assert.equal(primary.all.changed,summary.counts.muster)
    assert.equal(primary.all.net,summary.all.all.pairs.beaconVsStaged.net)
    assert.equal(secondary.all.net,summary.all.all.pairs.beaconVsShared.net)
    focus={model,primary,secondary,counts:summary.counts,verified:verified.n,controls:verified.controls}
  }
  return {panels,prior:compare(past,'shared','staged'),focus}
}

function deployment(model){
  const menu=text(join(repo,'games/mistvale/game.js')),index=text(join(repo,'games/mistvale/index.html'))
  const official=text(join(repo,'release/Mistvale.html'))
  assert.ok(index.includes('v1312-policy.js')&&index.includes('<!-- mistvale-v13-auto-model -->'))
  assert.ok(menu.includes('const largeMapTrial=11')&&menu.includes('const largeMapModels=[1312,'))
  assert.ok(menu.includes('planned??M.ai(s,pilot&&!s.side?pilotOptions():undefined)'))
  assert.ok(official.includes('<!-- mistvale-v13-auto-model -->')&&!/(?:M|MV)\.v1313Model\s*=/.test(official))
  const river=text(join(repo,'release/Mistvale-Evolution-river.html'))
  const installed=JSON.parse(river.match(/MV\.v1313Model=(\{.*?\})<\/script>/)[1])
  assert.deepEqual(installed.weights,{schema:1,stage:0,heads:{}})
  const gate='campaign/gate',spec=read(gate,'shared-model.json'),card=read(gate,'shared-portable.json')
  assert.equal(spec.gate,true)
  assert.equal(digest(spec.shared),shared)
  assert.equal(digest(spec),card.model)
  assert.equal(digest(text(join(base,gate,'Mistvale-Shared.html'))),card.html)
  const folder=join('beacon-browser',browser),bundle=read(folder,'beacon-portable.json')
  assert.equal(digest(bundle),browser)
  assert.deepEqual([bundle.shared,bundle.candidate,bundle.model],[shared,model.candidate,model.hash])
  const parity=read(folder,'browser-'+receipt+'.json')
  assert.deepEqual(bundle,parity.receipt)
  assert.equal(parity.revision,receipt)
  assert.deepEqual(parity.runs[0].rows,parity.runs[1].rows)
  for(const [j,name] of ['Mistvale-Beacon.html','Mistvale-Beacon-FFA.html'].entries()){
    const html=text(join(base,folder,name))
    assert.equal(parity.runs[j].name,name)
    assert.equal(digest(html),j?bundle.ffa:bundle.html)
    assert.ok(html.includes('checked(M,ctx,beacon('))
  }
  return {official:digest(official),river:digest(river),installed,shared:card,beacon:bundle,
    browser,receipt,examples:parity.runs[0].rows.map(({i,seat,fog,orders,route,scope})=>({i,seat,fog,orders,route,scope}))}
}
function study(){
  const decisions={},updates=[],summaries=[]
  let latest
  for(let stage=1;stage<=29;stage++){
    const path='river/stage-'+String(stage).padStart(6,'0')
    const t=read(path,'summary.json')
    assert.deepEqual([t.stage,t.champion,t.promote],[stage,0,false])
    assert.equal(t.hashes.model,digest(read(path,'model.json')))
    decisions[t.reason]=(decisions[t.reason]??0)+1
    if(t.planner?.test?.promote)updates.push(stage)
    summaries.push(digest(t))
    latest={stage,wins:t.wins,timeouts:t.timeouts,reason:t.reason,searchBefore:t.originalWins,
      searchAfter:t.revisedWins,maps:t.maps,evalMaps:t.evalMaps,planner:t.planner.active}
  }
  return {decisions,updates,summaries,latest}
}
export function audit(){
  const known=new Set()
  const first=routing(known),next=arena(known),release=deployment(next.focus.model),river=study()
  const code=[fileURLToPath(import.meta.url),join(repo,'scripts/mistvale-evolution-campaign-stats.mjs')]
  return {source:digest(code.map(f=>digest(text(f)))),maps:known.size,first,next,release,river}
}

const pct=x=>x.toFixed(2)
function table({a,b,all,byPlayers},names){
  const rows=[['合计',all],...Object.entries(byPlayers).map(([k,r])=>[k+' 人',r])]
  return [
    '|人数|地图 / 席|'+names[a]+' 胜|'+names[b]+' 胜|增胜 / 退胜|净增百分点（95% 区间）|超时局数（前 / 后）|地图净增 / 净减|',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
    ...rows.map(([name,r])=>'|'+[name,r.maps+' / '+r.seats,r.baseline.wins,r.candidate.wins,r.gained+' / '+r.lost,
      pct(r.deltaPP)+' ['+r.ci95PP.map(pct).join(', ')+']',r.baseline.timeouts+' / '+r.candidate.timeouts,
      r.onMaps.plus+' / '+r.onMaps.minus].join('|')+'|')
  ].join('\n')
}
export function brief({first,next,river,release}){
  const names={base:'空头控制',shared:'Shared',staged:'分阶段',beacon:'Beacon'}
  const t=river.latest,v=first.duel
  return [
    '# 雾河战记 · 冻结对手与实战基准',
    '**结论**　建议保留 V13.12 作为公开版本锚点，同时以 Shared 和带军令复查的分阶段策略作为强对手。Beacon 第 3 轮是优先复验的候选。现有证据不能把它定为所有人数、规则和对手下的最强 AI。',
    '## 游戏里实际调用了谁',
    '普通敌方回合调用引擎标准 AI。玩家开启超级托管、均衡风格、未指定目标且英雄为辅助模式时，才可能启用大图研究模型。开启大图默认选 V11，发行页可手选到 V13.12。回合工厂不可用时按版本回退，再尝试团队托管。没有计划动作时进入 M.ai。浏览器还会在超过步数上限或指令被拒后尝试结束回合，竞技场遇到非法动作会报错。',
    '实现见 [游戏入口](../../../../../games/mistvale/game.js#L753)、[自动选版](../../../../../games/mistvale/game.js#L1711) 和 [标准 AI](../../../../../games/mistvale/engine.js#L1082)。发行页保留空模型槽。River 单独页面的 V13.auto 权重为阶段 0、空决策头。V13.13 是可接入学习策略的运行入口，沿用 V13.12 的增益估值；单凭版本号无法判断提升。',
    '[Shared 实验页](../../campaign/gate/Mistvale-Shared.html)采用始终启用的共享菜单策略。分阶段策略在部署和接触窗口发令，其余交回 Shared。[Beacon 实验页](../../beacon-browser/'+browser+'/Mistvale-Beacon.html)与[多人版](../../beacon-browser/'+browser+'/Mistvale-Beacon-FFA.html)在首次集结机会做一次全局取舍。否决仍保留分阶段部署。两页已核对模型、文件摘要和既有 '+release.examples.length+' 席浏览器一致性记录。雾图仅比对交还 Shared 前的自定义指令。它们均为单独实验页。',
    '## 开发 1–25　固定其余席位为 V13.12',
    table(first.scores,names),
    '表中先后两列只更换被测席位。空头控制使用 V13.13 的阶段 0 和自然选择。900 张图在全部轮换下，空头控制组逐图命令哈希一致。这是该批次的经验等价，未证明所有局面等价。600 个双人档案的真实终局为 Shared 胜 '+v.shared+'、V13.12 胜 '+v.v1312+'、超时 '+v.timeout+'、平局 '+v.draw+'。另两组是单个 Shared 与多个同版本对手的混合赛，不能把总胜率与双人赛直接比较。',
    '## 开发 33–40　固定其余席位为 Shared',
    table(next.prior,names),
    '四组历史复核分别净增 '+next.panels.slice(0,4).map(p=>p.stage.all.net).join('、')+' 胜。这里沿用共同的分阶段意图参数。第 35–36 批用 Council 包装，始终接受原部署、关闭额外警报。旧组没有统一的新军令复核层，所以不与第 41–42 批合并。新对手应在各席位同时启用同一规则。',
    '## 开发 41–42　固定其余席位为 Shared，统一军令复查',
    table(next.focus.primary,names),
    '主比较中，'+next.focus.counts.none+' 席没有机会，'+next.focus.counts.keep+' 席否决，'+next.focus.counts.muster+' 席真实改令。原生复验清单含 '+next.focus.verified+' 项，其中 '+next.focus.controls+' 项是 Shared 同图控制。下表使用同样的席位，只更换比较基准，不能当成另一批独立样本。',
    table(next.focus.secondary,names),
    '以上按席位统计，所有超时与平局均记为未胜。每种人数内按整张地图带回全部席位，重复抽样 10,000 次。区间是逐比较的 95% 百分位区间，没有对多候选探索做校正。地图净增 / 净减按各图所有席位胜差的正负计数，持平不计入这两列。多人对手可能互相消耗，基准自战与单席替换不能证明逆向阵容或混合对手也成立。',
    '## 主训练进度与验收边界',
    'River 第 1–29 阶段实战模型共 0 次晋级。未通过原因有不确定 '+river.decisions.uncertain+' 次、超时增加 '+river.decisions['more-timeouts']+' 次、进攻变慢 '+river.decisions['slower-attacks']+' 次。搜索器在第 '+river.updates.join('、')+' 阶段晋级。第 29 阶段在 '+t.maps+' 张训练图的搜索中从 '+t.searchBefore+' 胜提高到 '+t.searchAfter+' 胜，同期 '+t.evalMaps+' 张阶段评测却从 '+t.wins[0]+' 胜降到 '+t.wins[1]+' 胜，超时从 '+t.timeouts[0]+' 增至 '+t.timeouts[1]+'。多次试走找出的解法不能直接计作单次实战胜利。',
    '后续建议先在新开发图做交叉赛。冻结每个模型和引擎版本，分别以 V13.12、Shared、复查版分阶段策略填其余席位，再轮换被测方。补充反向阵容和混合阵容。双方使用同样公开视野、合法性校验、战斗随机流、主将阵亡规则、时间与计算预算。按人数分别报超时、配对增退、区间、耗时和行动量。首要比较、允许的超时回退与多重比较规则要预先登记。',
    '开发图使用高两位 10 的种子区，正式留出图使用 11。已有开发图可以复查和诊断，不能作为最终盲验。第 43–46 批独立重测的成绩不在本审计内。其对手仍是 Shared，主比较是 Beacon 与分阶段策略。正式留出应先用新的多控制器运行器承接 [完整分区日程](../../../../../scripts/mistvale-evolution-arena.mjs#L23) 及 [一次性登记](../../../../../scripts/mistvale-evolution-seal.mjs#L8)，在启动前绑定对手组、候选、评测规则和版本。旧 arena 的权重接口不会直接执行 Beacon 或 Shared。未接入等水平人类的同规则盲赛，无法判断是否达到人类高手水平。',
    '本审计只核对既有归档和浏览器文件。全量原始轨迹核对限开发 1–25 的双人局，其余核对保存的逐席账本、地图清单和摘要。详细文件键见 [summary.json](summary.json)。'
  ].join('\n\n')+'\n'
}
export function run(verify=false){
  const result=audit()
  const dir=join(base,'sentry-rivals',digest(result))
  if(!verify)mkdirSync(dir,{recursive:true})
  for(const [name,body] of [['summary.json',JSON.stringify(result,null,2)+'\n'],['对手审计.md',brief(result)]]){
    const f=join(dir,name)
    if(!verify&&!existsSync(f))writeFileSync(f,body,{encoding:'utf8',flag:'wx'})
    assert.equal(text(f),body)
  }
  return {dir,maps:result.maps,duel:result.first.duel}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(run(v.verify)))
}
