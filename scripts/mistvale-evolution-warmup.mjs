// Offline experiment. Refit on the first four completed training searches
// without simulating a game or reading any individual arena outcome.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {compress,packed,root,version} from './mistvale-evolution-jobs.mjs'
import {history} from './mistvale-evolution-pilot.mjs'
import {examples,fit} from './mistvale-evolution-fit.mjs'

export const warmupDir=join(root,'training/mistvale/evolution/warmup')
const stages=[1,2,3,4],profile='balanced'
const metrics=()=>({count:0,zero:0,positive:0,negative:0,gained:0,lost:0,totalGain:0})
const counters=()=>({maps:0,rewound:0,replaced:0,signChanges:0,swingChanges:0,
  raw:metrics(),corrected:metrics(),unique:metrics()})
function count(t,gain,swing){
  t.count++
  t[gain>0?'positive':gain<0?'negative':'zero']++
  if(swing>0)t.gained++
  if(swing<0)t.lost++
  t.totalGain=Math.round((t.totalGain+gain)*1e7)/1e7
}

function diagnose(rows,totals){
  const paths=rows.flatMap(t=>t.probe?[t,t.probe]:[t])
  const samples=examples(paths),stage=counters()
  for(const info of [stage,totals]){
    info.maps+=rows.length
    for(const r of samples)count(info.unique,r.gain,r.swing)
  }
  for(const path of paths){
    // A single V13 search never retries an edit. Two searchers may have
    // tested the same edit, so diagnose their raw labels before merging.
    const local=examples([path])
    assert.equal(local.length,path.trials.length)
    for(const [i,r] of path.trials.entries()){
      const prev=path.trials[r.parent],before=prev?.after??path.root
      const swing=Number(r.after.win)-Number(before.win)
      for(const info of [stage,totals]){
        if(prev&&r.at<prev.at)info.rewound++
        if(prev&&r.at===prev.at)info.replaced++
        if(Math.sign(r.gain)!==Math.sign(local[i].gain))info.signChanges++
        if(swing!==local[i].swing)info.swingChanges++
        count(info.raw,r.gain,swing)
        count(info.corrected,local[i].gain,local[i].swing)
      }
    }
  }
  return {stage,samples}
}

function report({totals:t,stats}){
  const names={strategy:'战略 / Strategy',opening:'开局 / Opening',assist:'支援 / Assist'}
  const heads=Object.entries(stats).map(([kind,s])=>{
    const point=s.curve.find(p=>p.family===s.family&&p.margin===s.selected)
    return point?`| ${names[kind]} | ${s.family} | ${point.margin} | ${point.picks} | ${point.wins} |`:
      `| ${names[kind]} | 保留原策略 / Unchanged | — | — | — |`
  })
  const dropped=t.raw.count-t.unique.count
  return `# 雾河战记策略复训 / Mistvale policy refit

使用第 1 至 4 阶段的 ${t.maps} 张训练图。每次换招都与保留相同前缀、随后按原策略走完的结果比较。${t.raw.count} 次试走中，${t.rewound} 次回到更早的决策，${t.replaced} 次重新选择同一决策。修正后，${t.signChanges} 条收益的正负或零值发生变化，${t.swingChanges} 条胜负变化标签得到修正。去掉 ${dropped} 条重复记录后保留 ${t.unique.count} 条样本。

The refit uses ${t.maps} training maps from stages 1–4. Each edit is compared with the original policy continuing from the same prefix. Of ${t.raw.count} trials, ${t.rewound} rewound to an earlier decision and ${t.replaced} revisited the same decision. Correcting the reference changed ${t.signChanges} gain signs, including changes to or from zero, and ${t.swingChanges} win labels. Removing ${dropped} duplicates left ${t.unique.count} examples.

| 决策 / Decision | 模型 / Model | 阈值 / Margin | 改动地图 / Maps changed | 净增胜场 / Net wins |
| --- | --- | ---: | ---: | ---: |
${heads.join('\n')}

按地图分四折，每类决策只统计每张图上首次有记录的改动。各行可能覆盖相同地图，不能相加。整局表现仍需在新地图上评测。

Four folds hold out entire maps. Each decision type counts only its first measured change per map. Rows can overlap and cannot be added. Full games on new maps still need evaluation.

[模型 / Model](model.json) · [训练样本 / Samples](examples.json.gz) · [诊断 / Diagnostics](summary.json)

从项目根目录复核 / Verify from the project root

\`\`\`sh
node scripts/mistvale-evolution-warmup.mjs --verify
\`\`\`
`
}

export function warmup(verify=false){
  const batches=[],sources=[],totals=counters(),seeds=new Set()
  for(const k of stages){
    const rows=history(k)
    for(const {config:{seed}} of rows){
      assert.ok(!seeds.has(seed),'Repeated training map')
      seeds.add(seed)
    }
    const {stage,samples}=diagnose(rows,totals)
    batches.push(samples)
    sources.push({stage:k,search:digest(rows),...stage})
  }
  const {model,stats,examples:n}=fit(4,batches,empty(),profile)
  assert.equal(n,totals.unique.count)
  const summary={profile,baseline:'V13.12',origin:'q-v13-auto/main',sources,totals,stats,
    hashes:{model:digest(model),examples:digest(batches),algorithm:version([
      'mistvale-evolution-warmup.mjs','mistvale-evolution-fit.mjs',
      'mistvale-v138-maps.mjs','../games/mistvale/v13-auto-policy.js'])}}
  const output=(name,data,load=read,write=save)=>{
    const file=join(warmupDir,name)
    if(verify||existsSync(file))assert.equal(digest(load(file)),digest(data),'Changed artifact '+name)
    else write(file,data)
  }
  output('examples.json.gz',batches,packed,compress)
  output('model.json',model)
  output('README.md',report(summary),file=>readFileSync(file,'utf8').replaceAll('\r\n','\n'))
  output('summary.json',summary)
  return summary
}

if(import.meta.main){
  const {values:{verify}}=parseArgs({options:{verify:{type:'boolean'}}})
  const unlock=verify?()=>{}:lock(warmupDir)
  try{
    const {totals,hashes}=warmup(verify)
    console.log(verify?'Verified':'Saved',totals,hashes)
  }finally{unlock()}
}
