// Fit one conditional strategy edit from archived training paths. Fold
// assignment, sampling and outcome data never enter the browser tree.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {M,empty} from './mistvale-v13-auto-search.mjs'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {packed,root,version} from './mistvale-evolution-jobs.mjs'
import {rng} from './mistvale-v138-maps.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'

const fields=['hall','heroes','shooters','slot','cash','risk','contact','pressure','foes','army','local','promoted']
const limits={coverage:.6,maps:12,gained:2,positiveFolds:2,stableFolds:3}
const round=x=>Math.round(x*1e7)/1e7

// Use the same ordering, direct option and rounded input values as
// games/mistvale/v13-auto-policy.js. Old archives only recorded two plans.
export function strategyMenu(context){
  const x=Object.fromEntries(Object.entries(context).filter(([k])=>!k.startsWith('choice_')&&k!=='parentValue'))
  const w=M.v138Weights
  const plans=M.v138Options(x).map(name=>({
    name,q:name==='reserve'?0:w.trees[name]?M.v138Value(x,w.trees[name])+(w.bias?.[name]??0):-Infinity
  })).filter(p=>Number.isFinite(p.q)).sort((a,b)=>b.q-a.q)
  const options=plans.slice(0,7),reserve=plans.find(t=>t.name==='reserve')
  if(!options.includes(reserve))options.push(reserve)
  assert.equal(options[0].name,M.v138Pick(x,w))
  // JSON archives canonicalize negative zero to zero.
  return options.map(({name,q})=>({name,x:{...x,['choice_'+name]:1,parentValue:Math.round(q*1000)/1000||0}}))
}

function boardsOf(samples){
  const rows=samples.filter(t=>t.kind==='strategy'&&t.rooted===true)
  const boards=[]
  for(const [seed,board] of Map.groupBy(rows,r=>r.seed)){
    // The high-bit namespace belongs to the development and final arenas.
    assert.ok(Number.isSafeInteger(seed)&&seed>0&&seed<0x80000000,'Expected a training seed')
    const seats=[]
    for(const path of Map.groupBy(board,r=>r.seat).values()){
      const nodes=[]
      for(const [at,group] of Map.groupBy(path,r=>r.at)){
        assert.ok(Number.isSafeInteger(at)&&at>=0)
        const options=strategyMenu(group[0].b),seen=new Map()
        for(const r of group){
          assert.equal(r.naturalIndex,0,'Expected the original V13.12 policy')
          assert.deepEqual(options[0].x,r.b,'Baseline strategy differs from reconstructed menu')
          assert.ok(Number.isSafeInteger(r.choice)&&r.choice>0&&options[r.choice],'Unknown strategy index')
          assert.deepEqual(options[r.choice].x,r.a,'Edited strategy differs from reconstructed menu')
          assert.ok(Number.isFinite(r.gain)&&[-1,0,1].includes(r.swing))
          if(seen.has(r.choice))assert.deepEqual(seen.get(r.choice),r,'Contradictory repeated label')
          seen.set(r.choice,r)
        }
        nodes.push({at,options,seen})
      }
      seats.push(nodes.sort((a,b)=>a.at-b.at))
    }
    boards.push({seed,seats})
  }
  return boards.sort((a,b)=>a.seed-b.seed)
}

// One directional rule. An opposing choice has a negative edge after
// v13AutoEdge antisymmetrises the tree. A third action scores zero.
function encode(rule,stage){
  const weights={...empty(),stage,strategyLimit:1}
  if(rule){
    const {from,to,field,cut,low}=rule
    const check=field?['a'+field,cut,+low,+!low]:1
    const tree=['achoice_'+to,0,0,['bchoice_'+from,0,0,check]]
    weights.heads.strategy={trees:[tree],margin:.25}
  }
  return weights
}

function observations(boards,choose){
  return boards.map(({seats})=>{
    let observed=0,missing=0,gain=0,gained=0,lost=0
    for(const nodes of seats)for(const node of nodes){
      const index=choose(node.options)
      if(!index)continue
      const row=node.seen.get(index)
      if(!row)missing++
      else{
        observed++
        gain+=row.gain
        if(row.swing>0)gained++
        if(row.swing<0)lost++
      }
      // An unmeasured earlier change makes every later observation on this
      // path inapplicable. Do not substitute a lower-ranked, tested action.
      break
    }
    return {observed,missing,gained,lost,gain:observed?gain/observed:0}
  })
}
const replay=(boards,model)=>observations(boards,options=>M.v13AutoPick('strategy',options,model))

function evidence(records){
  let observed=0,missing=0,gained=0,lost=0,maps=0,sum=0,square=0
  for(const row of records){
    observed+=row.observed
    missing+=row.missing
    gained+=row.gained
    lost+=row.lost
    if(!row.observed)continue
    maps++
    sum+=row.gain
    square+=row.gain*row.gain
  }
  const switches=observed+missing
  const coverage=switches?observed/switches:0
  // One vote per observed map. This lower score is a training heuristic,
  // not a confidence interval for the strength of the deployed player.
  const spread=maps>1?Math.sqrt(Math.max(0,square*maps-sum*sum)/(maps-1)):0
  const value=round(sum-spread)
  const reason=coverage<limits.coverage?'coverage':maps<limits.maps?'sparse':
    value<=0||gained<=lost?'no-gain':gained<limits.gained?'few-wins':'supported'
  return {boards:records.length,maps,switches,observed,missing,coverage:round(coverage),
    gained,lost,gain:round(sum),value,reason}
}

export function assessSupport(samples,model){
  return evidence(replay(boardsOf(samples),model))
}

// Choose one of the legal alternatives in a public state region. The
// threshold is the training median. No fixed turn, faction or map ID can
// trigger the learned intervention.
function learn(boards){
  const nodes=boards.flatMap(t=>t.seats.flat())
  let best=null,tried=0
  for(const [from,group] of Map.groupBy(nodes,n=>n.options[0].name)){
    const targets=new Set(group.flatMap(t=>t.options.slice(1).map(p=>p.name)))
    const regions=[{}]
    for(const field of fields){
      const values=group.map(t=>t.options[0].x[field]).sort((a,b)=>a-b)
      if(values[0]===values.at(-1))continue
      const median=values[Math.floor((values.length-1)/2)]
      const cut=median===values.at(-1)?values.findLast(v=>v<median):median
      for(const low of [true,false])regions.push({field,cut,low})
    }
    for(const to of targets)for(const region of regions){
      const rule={from,to,...region}
      const stats=evidence(replay(boards,encode(rule,0)))
      tried++
      if(stats.reason!=='supported')continue
      if(!best||stats.value>best.stats.value)best={rule,stats}
    }
  }
  return {tried,rule:best?.rule??null,stats:best?.stats??evidence(replay(boards,empty()))}
}

export function fitSupport(samples,stage=4){
  const boards=boardsOf(samples)
  const order=rng(['strategy-support',stage]).shuffle(boards)
  const folds=[],held=[]
  for(let k=0;k<4;k++){
    const train=order.filter((_,i)=>i%4!==k),test=order.filter((_,i)=>i%4===k)
    const fitted=learn(train),records=replay(test,encode(fitted.rule,stage))
    held.push(...records)
    folds.push({...fitted,held:evidence(records)})
  }
  const final=learn(boards),validation=evidence(held)
  const positive=folds.filter(t=>t.held.gain>0).length
  // A continuous threshold may shift across folds, but the same public
  // feature and direction must support the same pair of actions.
  const stable=folds.filter(({rule})=>rule&&final.rule&&
    ['from','to','field','low'].every(key=>rule[key]===final.rule[key])).length
  const reason=!final.rule?'no-rule':validation.reason!=='supported'?validation.reason:
    positive<limits.positiveFolds?'few-folds':stable<limits.stableFolds?'unstable':'supported'
  const accepted=reason==='supported'
  const model=encode(accepted?final.rule:null,stage)
  const stats={limits,boards:boards.length,nodes:boards.flatMap(b=>b.seats.flat()).length,
    folds,final,validation,positive,stable,reason,accepted}
  return {model,stats}
}

export const supportDir=join(root,'training/mistvale/evolution/support')
export function support(verify=false){
  const input=join(root,'training/mistvale/evolution/warmup')
  const history=read(join(input,'summary.json')),batches=packed(join(input,'examples.json.gz'))
  assert.equal(history.origin,'q-v13-auto/main')
  assert.deepEqual(history.sources.map(t=>t.stage),[1,2,3,4])
  assert.equal(batches.length,history.sources.length)
  assert.equal(digest(batches),history.hashes.examples)
  const samples=batches.flat(),prior=read(join(input,'model.json'))
  assert.equal(digest(prior),history.hashes.model)
  const {model,stats}=fitSupport(samples)
  const summary={source:'../warmup/examples.json.gz',warmup:assessSupport(samples,prior),...stats,
    hashes:{examples:digest(batches),model:digest(model),algorithm:version([
      'mistvale-evolution-support.mjs','mistvale-v138-maps.mjs','../games/mistvale/v138-policy.js',
      '../games/mistvale/v138-weights.js','../games/mistvale/v13-auto-policy.js'])}}
  const output=(name,data,load=read)=>{
    const file=join(supportDir,name)
    if(verify||existsSync(file))assert.equal(digest(load(file)),digest(data),'Changed artifact '+name)
    else save(file,data)
  }
  output('model.json',model)
  const table=(name,t)=>`| ${name} | ${t.switches} | ${t.observed} | ${t.missing} | ${t.gained} | ${t.lost} |`
  const report=`# 战略改动的证据 / Evidence for strategy changes

使用前四阶段的训练记录，恢复 ${stats.boards} 张图上 ${stats.nodes} 个已记录决策的完整菜单。每局只检查首次改动，没试过的选择列为缺失。未记录的决策无法复原。旧模型一行只作训练集诊断。新策略按地图分四折，单独留出各折用于检验。

The first four stages provide ${stats.nodes} recorded decisions on ${stats.boards} training maps. Each reconstructed menu includes all legal options. Only the first change per game counts. Untested choices are missing. Unrecorded decisions cannot be recovered. The old model is an in-sample diagnostic. The new strategy uses four held-out folds grouped by map.

| 策略 / Policy | 改动 / Edits | 有记录 / Measured | 缺失 / Missing | 转胜 / Gained | 丢胜 / Lost |
| --- | ---: | ---: | ---: | ---: | ---: |
${table('旧模型 / Refit 4',summary.warmup)}
${table('折外 / Held out',stats.validation)}

${stats.accepted?'候选只允许一次战略改动，还需独立整局评测。 / The candidate permits one strategy edit and needs independent full games.':'证据不足，保留原策略。 / Evidence is insufficient. The original policy is retained.'}

[模型 / Model](model.json) · [各折与筛选依据 / Folds and selection](summary.json)

项目根目录复核命令 / Verify from the project root

\`\`\`sh
node scripts/mistvale-evolution-support.mjs --verify
\`\`\`
`
  output('README.md',report,file=>readFileSync(file,'utf8').replaceAll('\r\n','\n'))
  output('summary.json',summary)
  return summary
}

if(import.meta.main){
  const {values:{verify}}=parseArgs({options:{verify:{type:'boolean'}}})
  const unlock=verify?()=>{}:lock(supportDir)
  try{
    const {warmup,validation,reason,final}=support(verify)
    console.log(verify?'Verified':'Saved',{warmup,validation,reason,final})
  }finally{unlock()}
}
