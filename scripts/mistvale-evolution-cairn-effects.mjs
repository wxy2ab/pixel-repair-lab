// Offline reconstruction. The input allowlist is deliberately closed: never
// scan a series directory, append partial results, or read a later dev match.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {isDeepStrictEqual} from 'node:util'

const evo=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const inputs={
  study:[
    [52,54,'2b867f302e7dfd460cf40503c222ff8775c1e316c630dd19db8ed561af8df7c4'],
    [55,63,'99cb2eb73f63b75f9f40d52193df2fde06c44d148f2d86f091fb7df36c1ca8a8']
  ],
  panel:[[14801,14812,'46b4394875d55bb9b330a887e7a9f6d95760e2d10f25bd9847b2a859ed693db5']]
}
const runs=['gather','brace','keep']
const arms=['base',...runs]
const pairs=arms.flatMap((b,i)=>arms.slice(0,i).map(a=>[a,b]))
const why={screen:'补位',blessing:'技能支援',ward:'护卫军令',reserve:'预留补给',rally:'领主鼓舞'}
const labels={base:'原局',gather:'gather集结',brace:'brace加强防守',keep:'keep守城鼓舞'}
const fogName={off:'无雾',partial:'局部雾',all:'全雾'}
const modeName={city:'经营',war:'战争'}
const sha=s=>createHash('sha256').update(s).digest('hex')
const hash=t=>sha(JSON.stringify(t))
const get=(d,k)=>JSON.parse(readFileSync(join(d,k+'.json'),'utf8'))
const count=(g,f)=>g.reduce((n,t)=>n+Number(f(t)),0)
const range=(n,k=0)=>Array.from({length:n},(_,j)=>k+j)
const traceHash=trace=>sha(trace.map(v=>JSON.stringify(v)+'\n').join(''))
const groupCounts=(list,key)=>Object.fromEntries([...Map.groupBy(list,key)].map(([k,v])=>[k,v.length]))
const inspect=(t,seat)=>({
  hash:t.hash,win:t.result.winner===seat,winner:t.result.winner,timeout:t.result.reason==='timeout',
  rounds:t.result.rounds,losses:t.result.losses[seat],actions:t.trace.length
})

function archive(dir,key,map,seat,arm,record){
  const {i,terrain,seats}=map
  const path=join(dir,'games',[i,seat??'all',arm].join('-')+'.json.gz')
  const {one,request,receipt,link}=JSON.parse(gunzipSync(readFileSync(path)))
  assert.equal(request,hash([key,i,terrain,seat,arm]))
  assert.equal(link,hash([request,one,receipt]))
  const {data:d,orders,observations}=one
  const {trace,combat,result}=d
  assert.equal(d.terrain,terrain)
  assert.equal(traceHash(trace),d.hash)
  assert.deepEqual([d.hash,trace.length,d.repairs.length],[receipt.hash,receipt.n,receipt.repairs])
  assert.deepEqual(result.commands,seats.map(s=>count(trace,t=>t[0]===s)))
  const commands=seat===null?[]:orders[seat]
  const events=commands.filter(t=>t.stage==='command/shelter')
  const reasons=new Map()
  for(const t of events){
    assert.ok(Object.hasOwn(why,t.why)&&!reasons.has(t.offset))
    assert.deepEqual(trace[t.offset],[seat,t.round,t.action])
    reasons.set(t.offset,t.why)
  }
  for(const {value,offset} of observations){
    assert.deepEqual(trace[offset].slice(0,2),[seat,value.round])
    assert.equal(value.stage,'shelter')
  }
  assert.deepEqual(record,{i,seat,arm,link,combat,repairs:d.repairs.length,
    counts:groupCounts(commands,t=>t.why??t.stage),
    result:seat===null?seats.map(s=>inspect(d,s)):inspect(d,seat)})
  return {link,d,reasons,observations}
}

export function difference(original,alternative,seat){
  const a=original.d.trace,b=alternative.d.trace
  let offset=0
  while(offset<Math.min(a.length,b.length)&&isDeepStrictEqual(a[offset],b[offset]))offset++
  if(offset===a.length&&offset===b.length)return null
  // With identical maps, streams, and all other controllers, only the target
  // can alter the first action. A prefix cut short is not a valid trial.
  assert.ok(a[offset]&&b[offset],'Truncated branch')
  const [player,round,left]=a[offset],[other,after,right]=b[offset]
  assert.deepEqual([player,other,after],[seat,seat,round])
  assert.ok(round>=4&&round<=24)
  const describe=(a,x)=>({action:a,kind:a.kind,reason:x.reasons.get(offset)??null})
  return {offset,round,before:describe(left,original),after:describe(right,alternative)}
}

// Deduplicate separately for each physical seat and preserve all three labels.
// An exclusive rescue requires both other named executions to lose or time out.
export function coverage(results){
  const base=results.base,groups=Map.groupBy(runs,k=>results[k].hash)
  const wins=runs.filter(k=>results[k].win)
  const routes=[...groups.values()]
  for(const g of Map.groupBy(arms,k=>results[k].hash).values())
    for(const k of g)assert.deepEqual(results[k],results[g[0]],'Conflicting outcomes for the same trace')
  const newPaths=routes.filter(([k])=>results[k].hash!==base.hash)
  return {routes,novel:newPaths.length,winningPaths:count(newPaths,([k])=>results[k].win),
    rescue:!base.win&&wins.length>0,exclusive:!base.win&&wins.length===1?wins[0]:null,
    dropped:base.win&&wins.length===0,winning:wins}
}

function seatRecord(key,map,seat,choices,row){
  const {i,index,players,config:{fog,richness,size,mode,races}}=map
  const results={},links={},self={},events={}
  for(const k of arms){
    const x=choices[k]
    assert.equal(x.d.combat,choices.base.d.combat)
    results[k]=inspect(x.d,seat)
    links[k]=x.link
    self[k]=traceHash(x.d.trace.filter(t=>t[0]===seat))
    events[k]=groupCounts([...x.reasons.values()],t=>t)
  }
  assert.deepEqual(row,{i,index,players,seat,fog,richness,results,links})
  const comparisons=pairs.map(([a,b])=>{
    const change=difference(choices[a],choices[b],seat)
    // Cross-check recorded global hashes against structural action comparison
    // and own-seat commands. Do not count a relabelled policy as new play.
    assert.equal(!!change,results[a].hash!==results[b].hash)
    assert.equal(!!change,self[a]!==self[b])
    return {a,b,change,gain:!results[a].win&&results[b].win,loss:results[a].win&&!results[b].win}
  })
  const earliest=Math.min(...comparisons.filter(t=>t.change).map(t=>t.change.offset))
  // Post-hoc baseline context, using only the common prefix of the two
  // non-rally versions and base. Keep may already have diverged at this time.
  const limit=Math.min(...comparisons.filter(t=>t.change&&t.a==='base'&&t.b!=='keep')
    .map(t=>t.change.offset))
  const prefix=k=>choices[k].observations.filter(t=>t.offset<=limit)
  const observed=prefix('gather')
  assert.deepEqual(observed,prefix('brace'))
  const urgent=observed.find(({value:t})=>t.dead>=.24||t.hit>=.28||t.risk>=.62&&t.hit>=.1)
  const o=urgent?.value
  const pressure=!observed.length?'无观察':!o?'未达阈值':o.dead>=.24?'阵亡预警':
    o.hit>=.28?'受击预警':'威胁预警'
  const early=earliest<(observed[0]?.offset??Infinity)&&Number.isFinite(earliest)
  return {key,i,index,seat,players,mode,size,fog,richness,race:races[seat],pressure,early,
    round:o?.round??null,results,links,events,comparisons,...coverage(results)}
}

export function validateMaps(maps,first,last,dev){
  assert.equal(maps.length,6*(last-first+1))
  assert.deepEqual([...new Set(maps.map(t=>t.index))],range(last-first+1,first))
  for(const group of Map.groupBy(maps,t=>t.index).values())
    assert.deepEqual(group.map(t=>t.players).sort(),[2,2,3,3,4,4])
  for(const {i,index,config,players,seats} of maps){
    assert.equal(Math.floor(i/36),index)
    assert.ok(config.seed>0&&config.seed<0xc0000000&&dev===(config.seed>=0x80000000))
    assert.ok(config.victory==='leaders'&&!config.townLimits?.actions)
    assert.equal(config.sides,players)
    assert.equal(new Set(config.races).size,players)
    assert.deepEqual(seats,range(players))
  }
  for(const f of [t=>t.i,t=>t.terrain,t=>t.config.seed])assert.equal(new Set(maps.map(f)).size,maps.length)
}

function readBlocks(split){
  assert.ok(Object.hasOwn(inputs,split),'Choose study or panel')
  const dev=split==='panel',blocks=[],maps=[],data=[]
  const dirFor=key=>join(evo,'cairn/series',key)
  for(const [first,last,key] of inputs[split]){
    const dir=dirFor(key),plan=get(dir,'plan')
    assert.equal(hash(plan),key)
    assert.equal(plan.split,dev?'dev':'search')
    assert.deepEqual(Object.keys(plan.options),runs)
    assert.equal(hash(get(dir,'model')),plan.model)
    assert.equal(plan.weights,'c37da6a867de7de025992760944b46708aa9171f34f1b43840a475fabf90c05d')
    validateMaps(plan.maps,first,last,dev)
    maps.push(...plan.maps)
    if(!existsSync(join(dir,'summary.json')))return null
    blocks.push({first,last,key,plan,dir})
  }
  const first=dev?14801:52
  validateMaps(maps,first,first+11,dev)
  const sources=[]
  for(const {key,plan,dir} of blocks){
    for(const k of ['revision','engine','source','model','weights','options'])
      assert.deepEqual(plan[k],blocks[0].plan[k])
    const summary=get(dir,'summary'),rows=get(dir,'rows'),games=get(dir,'games')
    assert.deepEqual([summary.key,summary.hash,summary.links],[key,hash(rows),hash(games)])
    assert.equal(summary.repairs,count(games,t=>t.repairs))
    sources.push({key,hash:summary.hash,links:summary.links,model:plan.model,repairs:summary.repairs})
    let next=0,at=0
    for(const map of plan.maps){
      const load=(seat,arm)=>archive(dir,key,map,seat,arm,games[next++])
      const base=load(null,'base')
      for(const seat of map.seats){
        const choices={base}
        for(const arm of runs)choices[arm]=load(seat,arm)
        data.push(seatRecord(key,map,seat,choices,rows[at++]))
      }
    }
    assert.deepEqual([at,next],[rows.length,games.length])
    for(const k of arms){
      const x=summary.all.arms[k]
      assert.deepEqual([x.wins,x.timeouts],[count(rows,t=>t.results[k].win),count(rows,t=>t.results[k].timeout)])
    }
  }
  assert.deepEqual([maps.length,data.length],[72,216])
  return {sources,data}
}

export function summarize(rows){
  const n=f=>count(rows,f)
  const def={
    maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,base:n(t=>t.results.base.win),
    unchanged:n(t=>!t.novel),one:n(t=>t.routes.length===1),two:n(t=>t.routes.length===2),
    three:n(t=>t.routes.length===3),distinct:n(t=>t.routes.length),newPaths:n(t=>t.novel),
    newWins:n(t=>t.winningPaths),rescued:n(t=>t.rescue),allLost:n(t=>t.dropped),
    sharedRescue:n(t=>t.rescue&&!t.exclusive),
    sharedSame:n(t=>t.rescue&&!t.exclusive&&t.winningPaths===1),
    distinctRescueWins:n(t=>t.rescue?t.winningPaths:0),early:n(t=>t.early)
  }
  const versions=Object.fromEntries(runs.map(k=>[k,{
    issued:n(t=>Object.keys(t.events[k]).length>0),
    changed:n(t=>t.results[k].hash!==t.results.base.hash),
    win:n(t=>t.results[k].win),timeout:n(t=>t.results[k].timeout),
    gain:n(t=>t.results[k].win&&!t.results.base.win),
    loss:n(t=>!t.results[k].win&&t.results.base.win),
    exclusive:n(t=>t.exclusive===k)
  }]))
  assert.equal(def.rescued,def.sharedRescue+count(Object.values(versions),t=>t.exclusive))
  assert.equal(def.seats,def.one+def.two+def.three)
  return {...def,versions}
}
function sceneTable(rows){
  const header=['维度','分组','地图数','席数','原胜','三路全同原局','三路仅一条轨迹','三路两条轨迹','三路三条轨迹',
    '三路去重轨迹','去原局后新轨迹','新轨迹中胜局数','至少一路救回席','三路全丢原胜席','多方案共同救回席','其中仅一条真实胜轨席','翻胜不同轨迹数','首次预警观察前分歧席',
    ...runs.flatMap(k=>['发令','改变原局','胜','超时','翻胜','掉胜','独有救回'].map(n=>labels[k]+n+'席'))]
  const table=[header]
  const dimensions={
    汇总:()=>'全部',批次:t=>t.index,人数:t=>t.players,视野:t=>fogName[t.fog],玩法:t=>modeName[t.mode],
    资源:t=>t.richness,尺寸:t=>t.size,种族编号:t=>t.race,
    人数及视野:t=>t.players+'方'+fogName[t.fog],
    人数及玩法:t=>t.players+'方'+modeName[t.mode],
    原局首次预警复盘:t=>t.pressure,预警时段复盘:t=>!t.round?'无预警':t.round<=6?'第4至6回合':t.round<=10?'第7至10回合':'第11至24回合'
  }
  for(const [label,key] of Object.entries(dimensions))for(const [name,g] of Map.groupBy(rows,key)){
    const {versions,...total}=summarize(g)
    table.push([label,name,...Object.values(total),...runs.flatMap(k=>Object.values(versions[k]))])
  }
  return table
}

const location=t=>[t.index,t.i,t.seat,t.players,modeName[t.mode],fogName[t.fog],t.richness,t.size,t.race]
const columns=['批次','图号','席位从0起','人数','玩法','视野','资源','尺寸','种族编号']
const outcome=r=>r.win?'胜':r.timeout?'超时':'负'
function seatTable(rows){
  const header=[...columns,'原局预警复盘','首次预警回合','首次观察前分歧','三路等价组','三路去重数','去原局新轨迹数',
    '获胜方案','翻胜','独有救回','原胜全丢',...arms.flatMap(k=>['终局','回合','损兵','指令摘要','档案链接摘要'].map(n=>labels[k]+n)),
    ...runs.map(k=>labels[k]+'护将发令明细'),'来源批组']
  return [header,...rows.map(t=>[...location(t),t.pressure,t.round,+t.early,
    t.routes.map(g=>g.join('＝')).join(' / '),t.routes.length,t.novel,
    t.winning.join('、'),+t.rescue,t.exclusive,+t.dropped,
    ...arms.flatMap(k=>{const r=t.results[k];return [outcome(r),r.rounds,r.losses,r.hash,t.links[k]]}),
    ...runs.map(k=>Object.entries(t.events[k]).map(([n,c])=>why[n]+'×'+c).join('、')),t.key])]
}
const kind={move:'移动',skill:'技能',recruit:'招募',order:'军令',economy:'经济',attack:'攻击',end:'结束回合',
  use:'使用物品',bond:'结契',hold:'驻守',buy:'购买'}
function action(x){
  if(!x)return ''
  const a=x.action
  return [kind[x.kind]??x.kind,a.op,a.order,a.skill,a.item,a.type].filter(Boolean).join('/')
}
function label(x){
  if(!x)return ''
  return x.reason?why[x.reason]:'原控制器'
}
function comparisons(rows){
  const details=[[...columns,'对照','比较方案','同轨迹','首次分歧全局序号从1起','首次分歧回合',
    '对照类型','比较类型','对照原因','比较原因','对照实际指令','比较实际指令','对照终局','比较终局','翻胜','掉胜','比较方案独有救回原局','来源批组']]
  const totals=[['对照','比较方案','维度','类别','席数','同轨迹','不同轨迹','翻胜','掉胜','净增胜']]
  const pairStats={}
  for(const [j,[a,b]] of pairs.entries()){
    const diffs=rows.map(t=>t.comparisons[j])
    for(const [i,t] of rows.entries()){
      const {change:d,gain,loss}=diffs[i]
      details.push([...location(t),a,b,+!d,d?d.offset+1:null,d?.round,
        action(d?.before),action(d?.after),label(d?.before),label(d?.after),
        JSON.stringify(d?.before.action),JSON.stringify(d?.after.action),
        outcome(t.results[a]),outcome(t.results[b]),+gain,+loss,+(t.exclusive===b),t.key])
    }
    const dimensions={汇总:()=>'全部',首次分歧回合:d=>d.round,
      首次分歧类型:d=>action(d.before)+' → '+action(d.after),
      首次分歧原因:d=>label(d.before)+' → '+label(d.after)}
    for(const [name,key] of Object.entries(dimensions)){
      const group=t=>t.change||name==='汇总'?key(t.change):'同轨迹'
      for(const [item,g] of Map.groupBy(diffs,group)){
        const changed=count(g,t=>!!t.change),gain=count(g,t=>t.gain),loss=count(g,t=>t.loss)
        totals.push([a,b,name,item,g.length,g.length-changed,changed,gain,loss,gain-loss])
        if(name==='汇总')pairStats[b+'Vs'+a[0].toUpperCase()+a.slice(1)]={same:g.length-changed,changed,gain,loss}
      }
    }
  }
  return {details,totals,pairStats}
}
function csv(data){
  const cell=x=>'"'+String(x??'').replaceAll('"','""')+'"'
  return '\ufeff'+data.map(row=>{
    assert.equal(row.length,data[0].length)
    return row.map(cell).join(',')
  }).join('\r\n')+'\r\n'
}
export function run(split,verify=false){
  const block=readBlocks(split)
  if(!block){
    if(verify)throw Error('Missing sealed series')
    console.log(JSON.stringify({split,ready:false}))
    return
  }
  const {sources,data}=block,{details,totals,pairStats}=comparisons(data)
  const files={'场景汇总.csv':csv(sceneTable(data)),'逐席走法.csv':csv(seatTable(data)),
    '首次分歧.csv':csv(details),'分歧统计.csv':csv(totals)}
  const summary={split,sources,all:summarize(data),pairs:pairStats,
    notes:['同图同席各一次。三种护将执行去重后，扣掉与原局完全相同的轨迹，得到新轨迹。原局按席位判胜，超时计未胜。',
      '独有救回要求原局未胜，且三个执行方案中仅该方案赢。多个方案走成同一条胜轨时不计独有救回。',
      '首次分歧按所有玩家的实际指令顺序确定，并用本席指令交叉核对。翻胜和掉胜均相对该行的对照。',
      '预警复盘只用原局、集结和加强防守有相同前缀时的首次预警。守城鼓舞可能更早改走。分组仅供事后诊断，不能当作选路输入。',
      '场景汇总各维度分别划分整组，不能跨维度累加。训练组和开发组使用不同风险模型，须分开报告。'],
    files:Object.fromEntries(Object.entries(files).map(([k,s])=>[k,sha(s)]))}
  const dir=join(evo,'cairn-effects',split)
  if(!verify)mkdirSync(dir,{recursive:true})
  for(const [file,text] of Object.entries({...files,'summary.json':JSON.stringify(summary,null,2)+'\n'})){
    const target=join(dir,file)
    if(verify||existsSync(target))assert.equal(sha(readFileSync(target)),sha(text),'Changed report '+file)
    else writeFileSync(target,text,{flag:'wx'})
  }
  console.log(JSON.stringify({split,verified:verify,all:summary.all,pairs:pairStats}))
  return summary
}
if(import.meta.main){
  assert.ok(process.argv.length===3||process.argv.length===4&&process.argv[3]==='--verify')
  run(process.argv[2],process.argv[3]==='--verify')
}
