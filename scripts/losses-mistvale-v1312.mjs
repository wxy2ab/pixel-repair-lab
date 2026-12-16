// Reconstruct the frozen V13.11 held-out decisions. No V13.12 training
// code or weights are involved. Run --full --verify for a full engine replay.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v1311-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {trial} from './learn-mistvale-v1311.mjs'
import {panel,json} from './mistvale-v1311-data.mjs'
import {batch,output,sha,src} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url)
const path=k=>new URL('../training/mistvale/q-v1312/losses.'+k,file)
const identity='v1312-losses'
const round=n=>Math.round(n*1e4)/1e4
const sum=(arr,f)=>arr.reduce((n,x)=>n+f(x),0)
const mean=(arr,f)=>round(sum(arr,f)/arr.length)
const count=(arr,f)=>arr.filter(f).length
function choices(t){
  const frames=[]
  for(const {round,seat,slots} of t.turns){
    for(const [slot,{rows,draws}] of slots.entries()){
      const [base,...plans]=rows,pair=M.v1311Pick(plans)
      if(pair===-1)continue
      frames.push({round,seat,slot,plans,draws,base,pair})
      break
    }
  }
  return frames
}

// Record HP, SP and the living roster before every action. Looking up the
// original unit IDs after a rout is critical when an army leaves the board.
const snapshot=s=>new Map(s.units.map(u=>[u.id,{hp:u.hp,sp:M.skillPoints(u),lord:u.type==='leader',enemy:!!u.side,
  type:u.type,branch:u.branch??0,x:u.x,y:u.y}]))
function record(game,f,pair,j){
  const rows=[],probe=Object.create(game)
  probe.act=a=>{
    const before=snapshot(game.s),events=game.act(a)
    rows.push({a,before,events})
    return events
  }
  const actual=trial(probe,f,pair,f.draws[j])
  assert.deepEqual(actual,(pair<0?f.base:f.plans[pair]).results[j])
  for(const [i,r] of rows.entries())r.after=rows[i+1]?.before??snapshot(game.s)
  return rows
}
function score(start,end){
  let hp=0,kills=0,lost=0,lords=0,sp=0
  for(const [id,u] of start){
    const v=end.get(id)
    hp+=(u.enemy?1:-1)*(u.hp-(v?.hp??0))
    if(!v){
      if(u.enemy)kills++
      else lost++
      if(u.lord)lords+=u.enemy?1:-1
    }else if(!u.enemy)sp+=Math.max(0,u.sp-v.sp)
  }
  return round(hp+13*kills-16*lost+45*lords-.55*sp)
}
// Use the original scoring reference for every prefix. Incremental terms
// therefore telescope even for a death, revival or SP refund later on.
function evidence(rows,plan,assisted,expected){
  const {cast,attack}=plan
  const start=rows[0].before,hit=assisted?1:0
  assert.deepEqual(rows[hit].a,attack)
  if(assisted)assert.deepEqual(rows[0].a,cast)
  const out={first:score(start,rows[hit].after),caster:0,other:0,
    moved:0,fired:0,moveFire:0,aimedElsewhere:0,casterHealed:0,casterKilled:0,casterFell:0,
    healing:0,promotion:0,otherHP:0}
  let before=out.first
  for(const {a,events,after,before:units} of rows.slice(hit+1)){
    const next=score(start,after),self=a.id===cast.id
    out[self?'caster':'other']+=next-before
    before=next
    if(self){
      if(['move','travel'].includes(a.kind))out.moved++
      if(M.v1311Strike(a)){
        out.fired++
        if(out.moved)out.moveFire++
        if(a.target!==attack.target)out.aimedElsewhere++
        out.casterKilled+=count(events,e=>e.kind==='death'&&e.id!==a.id)
        out.casterFell+=count(events,e=>e.kind==='death'&&e.id===a.id)
      }
    }
    // Positive changes are not automatically healing. Separate explicit
    // heals, full recovery on promotion and everything else (e.g. upgrades).
    for(const [id,u] of units){
      if(!start.has(id)||start.get(id).enemy)continue
      const gained=(after.get(id)?.hp??0)-u.hp
      if(gained<=0)continue
      if(a.kind==='promote')out.promotion+=gained
      else if(events.some(e=>(e.kind==='heal'&&e.id===id||e.kind==='skill'&&e.target===id)&&e.amount>0)){
        out.healing+=gained
        if(self)out.casterHealed+=gained
      }else out.otherHP+=gained
    }
  }
  assert.equal(round(out.first+out.caster+out.other),expected.score)
  out.caster=round(out.caster)
  out.other=round(out.other)
  return out
}
function replay(t){
  const frames=choices(t)
  if(!frames.length)return []
  const game=open(t.config),mem=game.s.gold.map(()=>({}))
  try{
    play(game,mem.map((memory,seat)=>v=>{
      const f=frames.find(r=>r.seat===seat&&v.round===r.round)
      if(f)Object.assign(f,{memory:structuredClone(memory),point:game.snapshot()})
      return M.v1310Turn(v,{...M.v1310Model,memory})
    }))
    return frames.map(f=>{
      const plan=f.plans[f.pair]
      let actors
      const pairs=f.draws.map((_,j)=>{
        const a=record(game,f,-1,j),b=record(game,f,f.pair,j)
        const k=a.findIndex(({a},i)=>JSON.stringify(a)!==JSON.stringify(b[i]?.a))
        assert.ok(k>=0)
        assert.deepEqual(a[k].before,b[k].before)
        actors??=[plan.cast.id,plan.attack.id,plan.attack.target].map(id=>({id,...a[k].before.get(id)}))
        return {base:evidence(a.slice(k),plan,false,f.base.results[j]),
          assist:evidence(b.slice(k),plan,true,plan.results[j])}
      })
      return {actors,pairs}
    })
  }finally{game.dispose()}
}
const difference=(b,a,fields)=>Object.fromEntries(fields.map(k=>[k,round(b[k]-a[k])]))
const sumBy=(a,k)=>sum(a,r=>r[k])
const means=(rows,keys)=>Object.fromEntries(keys.map(k=>[k,mean(rows,r=>r[k])]))
const parts=['first','caster','other']
const stats=['hit','taken','kills','lost','lords','spent','noise','score']
const shots=['attacks','same','actions','damage','taken']
const impacts=['first','caster','other','healing','promotion','otherHP']
const baseActions=['moved','fired','moveFire','aimedElsewhere','casterHealed','casterKilled','casterFell']
function survey(t,f,strike,logs){
  const {round:turn,seat,slot,base,pair,plans,draws}=f
  const plan=plans[pair],{attack,cast,kind,x}=plan
  assert.equal(draws.length,10)
  assert.equal(logs.pairs.length,10)
  assert.equal(strike.samples.length,10)
  assert.deepEqual(strike.attack,attack)
  assert.deepEqual(strike.cast,cast)
  assert.deepEqual(logs.actors.map(u=>u.id),[cast.id,attack.id,attack.target])
  const trials=logs.pairs.map((z,i)=>{
    const sample=strike.samples[i],direct=base.results[i],support=plan.results[i]
    const d=difference(support,direct,stats),exchange=difference(sample.assist,sample.base,shots)
    const terms=difference(z.assist,z.base,impacts)
    assert.equal(round(sum(parts,k=>terms[k])),d.score)
    assert.equal(round(d.hit-d.taken+13*d.kills-16*d.lost+45*d.lords-.55*d.spent),d.score)
    return {...d,...terms,attacks:exchange.attacks,same:exchange.same,actions:exchange.actions,
      extraDamage:exchange.damage,lessCounter:-exchange.taken,
      immediate:exchange.damage-exchange.taken,
      remaining:d.hit-d.taken-(exchange.damage-exchange.taken),
      adjusted:round(d.score-d.noise)}
  })
  const delta=means(trials,Object.keys(trials[0]))
  const actions=Object.fromEntries(baseActions.map(k=>[k,sum(logs.pairs,z=>z.base[k])]))
  actions.attackTrials=count(logs.pairs,z=>z.base.fired>0)
  actions.moveFireTrials=count(logs.pairs,z=>z.base.moveFire>0)
  const strongest=parts.reduce((p,k)=>delta[k]<delta[p]?k:p)
  const candidates=t.turns.find(u=>u.seat===seat&&u.round===turn).slots.slice(slot)
  const alternatives=candidates.map(({rows:[no,...rest]},n)=>
    rest.filter((_,j)=>n||j!==pair).map(p=>({
      slot:n+slot,cast:p.cast,attack:p.attack,
      gain:round(mean(p.results,u=>u.score)-mean(no.results,u=>u.score))
    })).sort((a,b)=>b.gain-a.gain)[0])
  const scores=trials.map(r=>r.score),min=Math.min(...scores)
  return {i:t.i,map:t.config.seed,seat,turn,slot,kind,cast,attack,skill:cast.skill,attempts:draws.length,
    casterType:logs.actors[0].type,attackerType:logs.actors[1].type,targetType:logs.actors[2].type,
    predicted:round(M.v1311Q(x)),estimated:x.net,exposure:x.loss,mp:x.mp,direct:x.direct,
    alternative:alternatives[0]??null,later:alternatives.slice(1).filter(Boolean).sort((a,b)=>b.gain-a.gain)[0]??null,
    strongest,delta,actions,
    dispersion:{scores,lower:count(trials,v=>v.score<0),higher:count(trials,v=>v.score>0),
      min,max:Math.max(...scores),dropWorst:round((sumBy(trials,'score')-min)/(draws.length-1))}}
}
function summary(records){
  if(!records.length)return {cases:0}
  const n=f=>count(records,f),deltas=records.map(t=>t.delta)
  return {cases:records.length,boards:new Set(records.map(t=>t.map)).size,
    avg:means(deltas,Object.keys(deltas[0])),
    immediateUp:n(t=>t.delta.immediate>0),immediateDown:n(t=>t.delta.immediate<0),
    firstUp:n(t=>t.delta.first>0),remainingHPDown:n(t=>t.delta.remaining<0),
    killsDown:n(t=>t.delta.kills<0),lostUp:n(t=>t.delta.lost>0),
    damageDown:n(t=>t.delta.hit<0),attacksDown:n(t=>t.delta.attacks<0),
    fewerActions:n(t=>t.delta.actions<0),lessHealing:n(t=>t.delta.healing<0),
    smallerPromotion:n(t=>t.delta.promotion<0),morePromotion:n(t=>t.delta.promotion>0),
    firstBelow:n(t=>t.delta.first<0),casterBelow:n(t=>t.delta.caster<0),otherBelow:n(t=>t.delta.other<0),
    main:Object.fromEntries(parts.map(k=>[k,n(t=>t.strongest===k)])),
    baseFires:n(t=>t.actions.fired>0),moveFire:n(t=>t.actions.moveFire>0),
    oftenMoves:n(t=>t.actions.moveFireTrials>=7),
    casterFalls:n(t=>t.actions.casterFell>0),casterKills:n(t=>t.actions.casterKilled>0),
    baseFiresTotal:sum(records,t=>t.actions.fired),baseDeaths:sum(records,t=>t.actions.casterFell),baseKills:sum(records,t=>t.actions.casterKilled),
    moreRecovery:n(t=>t.delta.healing+t.delta.promotion+t.delta.otherHP>0),
    lessRecovery:n(t=>t.delta.healing+t.delta.promotion+t.delta.otherHP<0),
    indirect:n(t=>t.actions.moveFire>0&&t.direct===0),
    positiveCaster:n(t=>t.delta.caster>0),negativeCaster:n(t=>t.delta.caster<0),
    atLeast7:n(t=>t.dispersion.lower>=7),all10:n(t=>t.dispersion.lower===10),
    removeWorstPositive:n(t=>t.dispersion.dropWorst>0),adjustedNegative:n(t=>t.delta.adjusted<0),
    adjustedPositive:n(t=>t.delta.adjusted>0),
    sameSlotPositive:n(t=>t.alternative?.gain>0),laterPositive:n(t=>t.later?.gain>0),
    alternativePositive:n(t=>t.alternative?.gain>0||t.later?.gain>0),
    exposure:mean(records,t=>t.exposure),mp:mean(records,t=>t.mp),
    estimated:mean(records,t=>t.estimated),predicted:mean(records,t=>t.predicted)}
}
function analyze(holdout,strikes,evidence){
  assert.equal(holdout.length,evidence.length)
  assert.equal(holdout.length,strikes.length)
  const records=holdout.flatMap((t,i)=>{
    assert.equal(i,t.i)
    assert.deepEqual(t.config,strikes[i].config)
    const turns=choices(t)
    assert.equal(evidence[i].length,turns.length)
    assert.equal(strikes[i].turns.length,turns.length)
    return turns.map((f,j)=>{
      const strike=strikes[i].turns[j]
      assert.deepEqual([f.seat,f.round],[strike.seat,strike.round])
      return survey(t,f,strike,evidence[i][j])
    })
  })
  const losses=records.filter(r=>r.delta.score<0).sort((a,b)=>a.delta.score-b.delta.score)
  const gains=records.filter(r=>r.delta.score>0)
  assert.deepEqual([records.length,losses.length,gains.length],[115,39,76])
  const family=list=>Object.fromEntries(['all','buff','debuff'].map(k=>
    [k,summary(list.filter(t=>k==='all'||t.kind===k))]))
  const bySkill=Object.entries(Object.groupBy(records,t=>t.skill)).map(([skill,list])=>({
    skill,played:list.length,lost:count(list,r=>r.delta.score<0),avg:mean(list,r=>r.delta.score),
    avgLoss:mean(list.filter(r=>r.delta.score<0),r=>r.delta.score)||null
  })).sort((a,b)=>b.lost-a.lost||b.played-a.played)
  return {version:'13.11',inputs:{holdout:json('holdout').sha,strikes:json('strikes').sha,fit:json('fit').sha},
    summary:{losses:family(losses),gains:family(gains),bySkill},losses,
    evidenceHash:sha(JSON.stringify(evidence)),evidence}
}
const pretty=n=>(n>0?'+':'')+n.toFixed(2).replace('-','−')
const plain=n=>n.toFixed(2)
const pct=n=>(n*100).toFixed(1)+'%'
const skill=id=>M.skills[id].name.zh
const role={first:'首击阶段',caster:'施法者后续',other:'其余行动'}
const cell=(...values)=>values.map(pretty).join(' / ')
const id=i=>String(i+1).padStart(2,'0')
function table(cols,data){
  return [cols,cols.map(()=>'---'),...data].map(line=>'| '+line.join(' | ')+' |').join('\n')
}
function markdown(data){
  const {losses,summary:{losses:bad,gains:good,bySkill}}=data
  const b=bad.all
  const ref=t=>t.map+' / '+t.turn+' / '+(t.seat+1)
  const trial=t=>t.dispersion
  const aim=bySkill.find(t=>t.skill==='aim')
  const lesson=[
    ['增益失分',bad.buff],['增益得分',good.buff],
    ['减益失分',bad.debuff],['减益得分',good.debuff]
  ]
  const ordered=losses.map((t,i)=>({...t,id:id(i)}))
  const high=ordered.filter(t=>t.delta.caster<0).sort((a,b)=>a.delta.caster-b.delta.caster)[0]
  const swing=ordered.filter(t=>t.dispersion.dropWorst>0)[0]
  const weakest=ordered.filter(t=>t.strongest==='first')[0]
  const cases=[high,ordered.find(t=>t.strongest==='other'),weakest,swing].filter(Boolean)
  const lines=[
    '# V13.11 单回合配合失分复盘',
    '对同一局面的同一次攻击，分别试走直接出手和队友先施法两条路线。每对试走共享随机起点，两边都走到当前己方回合结束前。每个局面试十对，全部 '+(b.cases+good.all.cases)+' 个局面中有 '+b.cases+' 个平均分下降，散布在 '+b.boards+' 张地图上。下文所有分差均为先施法减直接出手。',
    '## 失分发生在哪里',
    '- 原定一击的实际净伤害在 '+b.immediateUp+' 例提高，'+(b.cases-b.immediateDown-b.immediateUp)+' 例持平，'+b.immediateDown+' 例下降。算入技能点、当场击杀和阵亡后，首击阶段仍有 '+b.firstUp+' 例得分提高。整回合少击杀的有 '+b.killsDown+' 例，己方多阵亡的有 '+b.lostUp+' 例。',
    '- 将每例的分差拆成首击阶段、施法者后续行动和其余行动，按最负的一项归类，分别为 '+b.main.first+'、'+b.main.caster+'、'+b.main.other+' 例。每项是对应行动发生时的分数变化，不能据此断言它是唯一成因。',
    '- '+b.moveFire+' 例在至少一次直接出手路线中，原施法者后来移动并发动攻击。其中 '+b.indirect+' 例在出手时的原地攻击最高收益为零。'+b.oftenMoves+' 例有至少七次这样的移动攻击。施法者是否值得保留行动，还要结合移动攻击的反击风险、击杀概率和队友能否接手判断。',
    '- 施法后有 '+b.smallerPromotion+' 例在原定一击后少拿晋升回血，平均到整个失分组为 '+plain(-b.avg.promotion)+' HP。增益失分的 '+bad.buff.cases+' 例中有 '+bad.buff.smallerPromotion+' 例少拿，组内平均少 '+plain(-bad.buff.avg.promotion)+' HP。晋升通常伴随攻击和击杀，这笔差额已在净失血与分步得分中体现。',
    '- 施法者保留攻击也可能被反杀。在直接出手路线中，失分组施法者后续发起 '+b.baseFiresTotal+' 次攻击，其中 '+b.baseDeaths+' 次被反杀。得分组的对应数字为 '+good.all.baseFiresTotal+' 次攻击和 '+good.all.baseDeaths+' 次被反杀。估计施法代价时，可检查移动后的可用攻击、反击风险、距离晋升还差的经验与晋升能恢复的生命。',
    '- 原地攻击不足以解释所有失误。失分组中，有 '+b.sameSlotPositive+' 例在同一击前有别的支援动作取得正均分，'+b.laterPositive+' 例在同回合更晚的攻击前有正均分机会，去重后共 '+b.alternativePositive+' 例。这些是事后比较，后续时机有各自的分支起点，不能把分差累加。',
    '- '+b.atLeast7+' 例至少七次亏分，其中 '+b.all10+' 例十次都亏。去掉最差一次后 '+b.removeWorstPositive+' 例转正。按旧版训练流程扣除单次交换相对引擎预期的误差后，仍有 '+b.adjustedNegative+' 例均分为负。这两项检查可能重叠，十对试走也不足以精确估计罕见事件的概率。',
    '## 增益与减益',
    table(['组别','例数','回合分差','首击阶段','施法者后续','其余行动','原攻击者阵亡预估','施法者剩余移动'],lesson.map(([label,t])=>[label,t.cases,...[t.avg.score,t.avg.first,t.avg.caster,t.avg.other].map(pretty),pct(t.exposure),plain(t.mp)])),
    table(['组别','至少一次移动攻击','原地攻击收益为零但后来移动攻击','施法者击杀','施法者被反杀','少击杀局面','多阵亡局面'],lesson.map(([label,t])=>[label,t.moveFire,t.indirect,t.baseKills,t.baseDeaths,t.killsDown,t.lostUp])),
    '表中移动攻击和原地攻击两列按局面统计。施法者击杀与被反杀按直接出手路线的十次试走累加，只看施法者后来自己发起攻击时的结果。少击杀和多阵亡按两条路线的平均值比较。移除的单位按旧版计分规则处理，可能包括随领主阵亡而溃散的单位。',
    skill('aim')+'在 '+aim.played+' 个局面中有 '+aim.lost+' 例失分。增益失分组中，原攻击者阵亡的预估概率平均为 '+pct(bad.buff.exposure)+'，增益得分组为 '+pct(good.buff.exposure)+'。对一击前施法的判断，应先检查能否提高击杀率或减少致命反击，再核对施法者放弃的移动攻击和治疗。两组按结果划分，均值差只能提供待验证的线索。',
    table(['技能','施法局面','失分局面','全组均分差','失分组均分差'],bySkill.map(s=>[skill(s.skill),s.played,s.lost,pretty(s.avg),s.lost?pretty(s.avgLoss):'—'])),
    '## 分步示例',
    '案 02 的砦弩卫剩 7 HP。若不施法，它在十次试走中都先移动再攻击另一名敌人，六次击杀、四次被反杀。先施法的路线平均少阵亡 0.40 个单位，却平均少拿 25.20 HP 的晋升恢复。两边攻击与施法总数相同，行动如何分配影响了最终收益。',
    ...[...new Set(cases)].map(t=>'**案 '+t.id+' · '+skill(t.skill)+'**　'+
      '当击净伤害 '+pretty(t.delta.immediate)+'，首击阶段 '+pretty(t.delta.first)+' 分。'+
      '直接出手路线中，原施法者有 '+t.actions.moveFireTrials+' 次试走移动后进攻，'+
      '其后续行动分差 '+pretty(t.delta.caster)+'，其余行动分差 '+pretty(t.delta.other)+'。'+
      '最终均分差 '+pretty(t.delta.score)+'，最低单次 '+pretty(t.dispersion.min)+'，剔除最低后 '+pretty(t.dispersion.dropWorst)+'。'),
    '## 逐例计分',
    '按均分差升序排列。定位列依次为地图种子、回合、席位，席位从 1 开始。首击阶段包含可选施法与原定攻击。施法者后续只计其在原定一击后的本人指令。其余行动包括其他单位的攻击、治疗和晋升等。三列分差相加等于回合分差。',
    table(['案','种子 / 回合 / 席位','技能','首击阶段','施法者后续','其余行动','回合分差','最大失分环节'],ordered.map(t=>[t.id,ref(t),skill(t.skill),...parts.map(k=>pretty(t.delta[k])),pretty(t.delta.score),role[t.strongest]])),
    '## 进攻、兵损和恢复',
    '首击净伤列为原定一击的实际伤害减反击伤害之差。移动攻击列为十次直接出手中原施法者移动并攻击的次数，每次试走最多计一次。后续各列是十对试走的平均变化。敌我净失血含恢复与晋升，负值表示该方少失血。治疗只计原定一击后己方已有单位在治疗或吸血事件中的净生命增加，晋升回血单列。未列入治疗的其他回复和属性变化另存于 JSON。',
    table(['案','首击净伤','移动攻击','攻击次数差','敌 / 我净失血差','击杀 / 阵亡差','治疗 / 晋升回血差','技能消耗差'],ordered.map(t=>{
      const v=t.delta
      return [t.id,pretty(v.immediate),t.actions.moveFireTrials,pretty(v.attacks),cell(v.hit,v.taken),cell(v.kills,v.lost),cell(v.healing,v.promotion),pretty(v.spent)]
    })),
    '## 波动检查',
    '首对使用原局随机状态，后九对改变攻击随机起点。分支下的行动顺序和技能施放次数可能变化，相同起点无法保证后续掷骰完全相同。去掉最差一次和扣除交换噪声只用于诊断，所有失分记录都保留在上表。',
    table(['案','亏分次数','最差 / 最好','去掉最差后','扣除交换噪声后','同击其他支援最高分差','稍后时机最高分差'],ordered.map(t=>[
      t.id,trial(t).lower,cell(trial(t).min,trial(t).max),pretty(trial(t).dropWorst),pretty(t.delta.adjusted),
      t.alternative?pretty(t.alternative.gain):'—',t.later?pretty(t.later.gain):'—'
    ])),
    '## 复现',
    '相邻的 [losses.json](losses.json) 中，losses 数组与上述案号顺序一致。evidence 按原始地图次序和该图入选配合次序保存两条路线的分步记录。使用 q-v1311 的 strikes.jsonl 可还原其对应的回合与席位。',
    '使用冻结的 V13.11 权重和 q-v1311 目录中的 holdout、strikes 归档。计分为敌方净失血减己方净失血，击杀加 13、阵亡扣 16、领主额外加减 45，每点净技能消耗扣 0.55。只对分支起始时已有的单位计分。已逐条校验两条路线的指令摘要、分数和掷骰误差。所有结果只用于诊断旧模型。',
    '在项目或训练包根目录运行 `node scripts/losses-mistvale-v1312.mjs --verify` 核对归档、分解和报告。运行 `node scripts/losses-mistvale-v1312.mjs --full --verify` 重新执行全部引擎回放。用 `--write` 重新生成资料。'
  ]
  return lines.join('\n\n')+'\n'
}
function finish(holdout,strikes,evidence){
  const data=analyze(holdout,strikes,evidence)
  const report=markdown(data)
  output(path('json'),JSON.stringify(data)+'\n')
  output(path('md'),report)
  const {all}=data.summary.losses
  console.log('V13.11 losses',all.cases,'boards',all.boards,'replays per intervention',10,'file',data.evidenceHash)
}
if(import.meta.main||workerData===identity){
  const holdout=panel('holdout'),strikes=panel('strikes')
  const mode=process.argv.at(-1)
  const full=mode==='--write'||process.argv.includes('--full')
  const data=workerData===identity||full?await batch(file,identity,holdout,replay,2):JSON.parse(src(path('json'))).evidence
  if(data)finish(holdout,strikes,data)
}
