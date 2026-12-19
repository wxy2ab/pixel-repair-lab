// Read only the existing training search graph. Reconstruct the beam,
// recover score inputs on saved trajectories, and explicitly distinguish
// an observed continuation from a path whose suffix is unknown.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {tasks,unpack,totals} from './mistvale-evolution-joint-games.mjs'
import {alternatives,tactical,utility} from './mistvale-evolution-joint-search.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const active='5cf58c30e0b169caf4e0c5757d105625aaef2d0f57002288fad6ba3d7ee6b17b'
const revision=version([import.meta.url,'mistvale-evolution-joint-games.mjs',
  'mistvale-evolution-joint-search.mjs','mistvale-evolution-rescue.mjs','mistvale-evolution-fork-play.mjs'])
const count=(xs,f)=>xs.filter(f).length
const sum=(xs,f)=>xs.reduce((s,t)=>s+f(t),0)
const hist=(xs,f)=>Object.fromEntries(Object.entries(Object.groupBy(xs,f)).map(([k,v])=>[k,v.length]))
const sorted=xs=>xs.slice().sort((a,b)=>b.score-a.score||a.id-b.id)
const roundScore=x=>Math.round(x*1e5)/1e5
const brief=e=>({id:e.id,mode:e.mode,score:e.score})
const chain=(edges,id)=>{
  const path=[]
  while(id!==-1){path.unshift(id);id=edges[id].parent}
  return path
}
export function choose(edges,width){
  const all=sorted(edges),family=new Map()
  for(const e of all)if(!family.has(e.first))family.set(e.first,e)
  const leaders=[...family.values()]
  return leaders.concat(all.filter(e=>family.get(e.first)!==e)).slice(0,width).map(e=>e.id)
}

// Pruned edges lack city and survivor counts. The omitted power terms
// are integers. After removing the tactical component and multiplying
// by 20 times the number of opponents, the remainder must be integral.
// This is a necessary condition, never an exact re-evaluation.
export function admissible(e,seat,leaders,turn){
  assert.ok(Number.isFinite(e.score)&&e.score===roundScore(e.score))
  const n=e.hp.length
  assert.ok(n>=2&&n<=4&&seat>=0&&seat<n&&e.chief.length===n)
  for(const [i,hp] of e.hp.entries()){
    assert.ok(Number.isSafeInteger(hp)&&hp>=0)
    assert.ok(Number.isSafeInteger(e.chief[i])&&e.chief[i]>=0&&e.chief[i]<=hp)
  }
  if(e.winner!==null)assert.ok(e.out&&Number.isInteger(e.winner)&&e.winner>=0&&e.winner<n)
  if(e.out){
    assert.equal(e.assessment,null)
    if(e.winner===seat){assert.ok(Number.isInteger(e.score)&&e.score<=1e6-100*turn&&e.score>5e5);return}
    if(e.winner!=null||e.score< -5e5){
      assert.ok(Number.isInteger(e.score)&&e.score<=-1e6+100*(turn+1)&&e.score< -5e5)
      return
    }
  }else{
    for(const k of ['offense','danger','chiefHit','chiefRisk']){
      const x=e.assessment[k]
      assert.ok(Number.isFinite(x)&&x>=0&&x===roundScore(x))
      if(k.startsWith('chief'))assert.ok(x<=60)
    }
  }
  const {offense=0,danger=0,chiefHit=0,chiefRisk=0}=e.assessment??{}
  const scale=[0,0,1,40,20][n]
  const power=(e.score-.44*offense+.26*danger-(leaders?3:1.5)*(chiefHit-chiefRisk))*scale
  assert.ok(Math.abs(power-Math.round(power))<=scale*5.001e-6,'Score inconsistent with integer totals')
}

export function inspectGraph(graph,seat,start){
  const {layers,menus,edges,width}=graph
  let cursor=0,next=0,skips=0,commands=0,duplicates=0
  const root={id:-1,first:null,depth:0},end={'-1':start}
  assert.ok(layers.length>=1&&layers.length<=graph.depth)
  let parents=[root]
  const index=new Map(),layerRanks=new Map()
  for(const [i,layer] of layers.entries()){
    const depth=i+1,pool=[]
    for(const p of parents){
      if(p.out){pool.push(p);continue}
      const menu=menus[cursor++]
      assert.deepEqual([menu.depth,menu.parent,menu.round,menu.x.time],[depth,p.id,graph.round+i,graph.round+i])
      const legal=alternatives(menu.x)
      assert.deepEqual(menu.arm.map(t=>t.mode),legal.filter(k=>menu.arm.some(t=>t.mode===k)))
      assert.equal(menu.arm[0].mode,'base')
      skips+=legal.length-menu.arm.length
      const ids=new Set(),hashes=new Set(),alias=[]
      for(const a of menu.arm){
        if(Object.hasOwn(a,'duplicate')){
          assert.ok(a.mode!=='base'&&!Object.hasOwn(a,'id')&&ids.has(a.duplicate))
          alias.push(a)
          commands+=edges[a.duplicate].step.commands
          duplicates++
          continue
        }
        const e=edges[next]
        assert.deepEqual([a.id,e.id,e.mode,e.parent,e.depth,e.first],
          [next,next,a.mode,p.id,depth,p.first??(a.mode==='base'?null:next)])
        next++
        assert.equal(e.hp.length,menu.x.players)
        admissible(e,seat,menu.x.leaders,menu.round)
        assert.ok(Number.isSafeInteger(e.step.commands)&&Number.isSafeInteger(e.step.ours)&&
          e.step.commands>=e.step.ours&&e.step.ours>=1&&e.step.orders===e.actions.length)
        assert.equal(e.actions.length===0,e.mode==='base')
        assert.match(e.step.hash,/^[0-9a-f]{64}$/)
        assert.ok(!hashes.has(e.step.hash))
        hashes.add(e.step.hash)
        ids.add(e.id)
        end[e.id]=end[p.id]+e.step.commands
        let prev=end[p.id]-1
        for(const event of e.actions){
          assert.ok(event.offset>prev&&event.offset<end[p.id]+e.step.ours)
          assert.equal(event.round,menu.round)
          assert.ok(event.stage&&event.action.kind)
          prev=event.offset
        }
        commands+=e.step.commands
        pool.push(e)
      }
      index.set(p.id,{menu,alias,ranked:sorted([...ids].map(id=>edges[id]))})
    }
    const base=pool.filter(t=>t.first===null)
    assert.deepEqual(base.map(t=>t.id),[layer.base])
    const contenders=sorted(pool.filter(e=>e.first!==null))
    contenders.forEach((e,i)=>{
      if(e.depth===depth)layerRanks.set(e.id,{rank:i+1,gap:roundScore(contenders[0].score-e.score)})
    })
    assert.deepEqual(choose(contenders,width),layer.selected)
    parents=[base[0],...layer.selected.map(id=>edges[id])]
    const stop=parents.every(t=>t.out)||parents[1]?.winner===seat||depth===graph.depth
    assert.equal(stop,depth===layers.length)
  }
  assert.equal(next,edges.length)
  assert.equal(cursor,menus.length)
  assert.equal(skips,graph.counters.skips)
  return {end,index,commands,duplicates,skips,layerRanks}
}

export function outcome(data,seat){
  const t=terminal(data,seat),{outAt,hp}=data.result
  const out=outAt[seat]
  return {...t,out,ahead:count(outAt,k=>k!=null&&(out==null||k<out)),remaining:hp[seat]}
}
export function compare(a,b){
  if(a.win!==b.win)return a.win?'firstWin':'secondWin'
  if(a.win)return 'bothWin'
  if(a.ahead!==b.ahead)return a.ahead>b.ahead?'firstRank':'secondRank'
  return 'sameRank'
}

function label(value,job,{index,end,layerRanks},start){
  const {graph:g,results}=value,{edges:es}=g,{record,round:begin}=job
  const seat=record.proof.row.seat
  const paths=[{id:g.layers.at(-1).base,data:record.base},...results].map(({id,data},k)=>{
    const path=chain(es,id)
    const e=es[id]
    if(k){
      assert.equal(e.score,results[k-1].score)
      assert.equal(e.first,path.find(i=>es[i].mode!=='base'))
      assert.equal(traceHash(data.trace.slice(0,start)),traceHash(record.base.trace.slice(0,start)))
    }
    for(const i of path){
      const edge=es[i],cycle=data.trace.slice(end[edge.parent],end[i])
      assert.equal(cycle.length,edge.step.commands)
      assert.equal(traceHash(cycle),edge.step.hash)
      for(const [j,[actor,round]] of cycle.entries()){
        assert.equal(actor===seat,j<edge.step.ours)
        if(actor===seat)assert.equal(round,begin+edge.depth-1)
      }
    }
    return {id,path,score:e.score,final:outcome(data,seat)}
  })
  const decisions=[...index.values()].map(({menu,alias,ranked})=>{
    const {parent,round,depth}=menu
    const arms=ranked.map((e,j)=>{
      const known=paths.filter(t=>t.path.includes(e.id))
      const cut=known.find(t=>t.path.slice(depth).every(id=>es[id].mode==='base'))
      return {...brief(e),rank:j+1,tiedBest:e.score===ranked[0].score,
        base:e.mode==='base',kept:e.first===null||g.layers[depth-1].selected.includes(e.id),
        descendants:known.map(t=>t.id),stopHere:cut?.id??null}
    })
    const regular=arms.find(t=>t.base)
    const exact=arms.filter(t=>t.stopHere!=null)
    assert.ok(exact.length<=g.finish+1)
    const top=arms[0],bestChange=arms.find(t=>!t.base)
    const selected=paths.slice(1).filter(t=>t.path.includes(top.id))
    return {parent,depth,round,original:parent<0||es[parent].first===null,arms,alias,
      top:top.id,topChanged:bestChange?.id??null,regular:regular.id,
      topFinal:selected.map(t=>t.id),gap:roundScore(top.score-regular.score)}
  })
  const finished=paths.slice(1).map((t,k)=>{
    const e=es[es[t.id].first]
    const decision=decisions.find(m=>m.parent===e.parent)
    assert.ok(decision.original)
    const entry=decision.arms.find(a=>a.id===e.id)
    const top=decision.arms[0],base=decision.arms.find(a=>a.base)
    const script=t.path.map(id=>es[id].mode)
    const actual=results[k].data.trace,initial=record.base.trace
    const offset=actual.findIndex((a,i)=>i>=end[e.parent]&&JSON.stringify(a)!==JSON.stringify(initial[i]))
    assert.ok(offset>=end[e.parent]&&offset<end[e.id])
    assert.equal(actual[offset][0],seat)
    const difference={offset,planned:actual[offset],reference:initial[offset]??null}
    const ops=script.filter(mode=>mode!=='base').length
    return {...t,script,ops,first:{...brief(e),depth:e.depth,round:begin+e.depth-1,
      difference,layer:layerRanks.get(e.id),rank:entry.rank,localBest:top.id,tiedBest:entry.tiedBest,
      bestChange:e.id===decision.topChanged,tiedBestChange:e.score===es[decision.topChanged].score,gapToTop:roundScore(top.score-e.score),
      gapToBase:roundScore(e.score-base.score),selectedRank:g.layers[e.depth-1].selected.indexOf(e.id)+1},
      vsControl:compare(t.final,paths[0].final)}
  })
  return {control:paths[0],finished,decisions,pair:finished.length===2?
    compare(finished[0].final,finished[1].final):null}
}

// Execute archived commands only. No player, policy, inference or new
// opponent response is invoked. A shared edge must reproduce identically
// from the start of every recorded game passing through it.
export function replay(M,job,value,labels,end){
  const {seat,config}=job.record.proof.row
  const checks=new Map(),{edges}=value.graph
  let commands=0
  function verify(data,{path}){
    const g=open(config)
    try{
      assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
      assert.equal(digest(M.mapOf(g.view()).tiles),data.terrain)
      let orphan=false,level=0
      const seen=new Set()
      for(const [i,[k,r,a]] of data.trace.entries()){
        assert.equal(g.side,k)
        assert.equal(g.s.round,r)
        assert.equal(g.s.phase,'playing')
        // wild.js caches guardian species on the first lookup per
        // seat-relative map. The original players see a masked seed.
        // Preserve this first public read before applying their orders.
        if(!seen.has(k)){
          const v=g.view()
          v.config.seed=0
          M.wildUnits(v)
          seen.add(k)
        }
        if(!orphan&&!g.s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader')){
          orphan=true
          g.remnantTurns[k]++
        }
        g.act(a)
        commands++
        if(a.kind==='end'||k!==g.side)orphan=false
        if(level>=path.length||end[path[level]]!==i+1)continue
        const e=edges[path[level++]],info=g.result()
        const out=info.outAt[seat]!=null||g.s.phase!=='playing'
        assert.equal(e.out,out)
        assert.deepEqual([e.hp,e.chief,e.winner],[info.hp,info.lordHP,info.winner])
        let assessment=null
        if(!out){
          assert.equal(g.side,seat)
          assert.equal(g.s.round,job.round+e.depth)
          const v=g.view()
          v.config.seed=0
          assessment=tactical(M,v)
        }
        assert.equal(digest(assessment),digest(e.assessment),'Tactical inputs changed at edge '+e.id)
        const score=utility(info,seat,config.victory==='leaders',assessment)
        assert.ok(score===e.score,'Utility changed at edge '+e.id)
        const hash=digest([info,assessment,score])
        if(checks.has(e.id))assert.equal(hash,checks.get(e.id))
        checks.set(e.id,hash)
      }
      assert.equal(level,path.length)
      assert.notEqual(g.s.phase,'playing')
      assert.deepEqual(g.result(),data.result)
    }finally{g.dispose()}
  }
  verify(job.record.base,labels.control)
  value.results.forEach(({data},i)=>verify(data,labels.finished[i]))
  return {commands,checked:[...checks.keys()].sort((a,b)=>a-b),hash:digest([...checks])}
}

export function inspect(job,{row,value},M){
  const {seat,round,id,link}=row,{graph:g,results}=value
  const start=job.record.base.trace.findIndex(([k,r])=>k===seat&&r===round)
  assert.ok(start>=0)
  for(const {x} of g.menus)assert.equal(!!x.leaders,job.record.proof.row.config.victory==='leaders')
  const audit=inspectGraph(g,seat,start)
  const labels=label(value,job,audit,start)
  const tails=sum(results,t=>t.data.trace.length-audit.end[t.id])
  assert.equal(start+audit.commands+tails,g.counters.commands)
  assert.equal(labels.control.final.win,false)
  const runs=M?replay(M,job,value,labels,audit.end):null
  return {id,seat,round,link,start,levels:g.layers.length,edges:g.edges.length,
    skipped:audit.skips,duplicates:audit.duplicates,runs,...labels}
}

// First and second refer to beam order, after preserving distinct first
// interventions. Rank losses by rivals eliminated strictly earlier.
// Never replace a missing terminal with its ancestor's one-cycle score.
function ranking(rows,unique=false){
  const all=rows.map(t=>t.first)
  return {paths:all.length,oneCycleRank:hist(all,t=>t.rank),
    notTop:count(all,t=>t.rank>1),strictlyBelow:count(all,t=>!t.tiedBest),
    notTopChange:count(all,t=>!t.bestChange),strictlyBelowChange:count(all,t=>!t.tiedBestChange),
    belowControl:count(all,t=>t.gapToBase<0),tiedControl:count(all,t=>t.gapToBase===0),
    notLayerTop:count(all,t=>t.layer.rank>1),strictlyBelowLayer:count(all,t=>t.layer.gap>0),
    selectedSecond:count(all,t=>t.selectedRank>1),vsControl:unique?null:hist(rows,t=>t.vsControl)}
}
function menus(rows){
  const changed=rows.filter(m=>m.topChanged!=null)
  const arms=changed.flatMap(m=>m.arms)
  const best=changed.map(m=>m.arms.find(a=>a.id===m.topChanged))
  return {menus:rows.length,changed:changed.length,
    bestIsBase:count(changed,m=>m.top===m.regular),
    bestTie:count(changed,m=>m.arms[1].tiedBest),
    bestChangeKept:count(best,a=>a.kept),
    bestChangeReachedFinal:count(best,a=>a.descendants.length),
    bestChangeKnownIfStopped:count(best,a=>a.stopHere!=null),
    bestChangeCutUnknown:count(best,a=>!a.kept&&a.stopHere==null),
    unknownIfStopped:count(arms,a=>a.stopHere==null),arms:arms.length}
}

function divergence(row,a,b){
  const i=a.path.findIndex((id,k)=>id!==b.path[k])
  assert.ok(i>=0&&i<b.path.length)
  const menu=row.decisions.find(m=>m.parent===(a.path[i-1]??-1))
  const aa=menu.arms.find(t=>t.id===a.path[i]),bb=menu.arms.find(t=>t.id===b.path[i])
  return {depth:i+1,oneCycle:Math.sign(aa.score-bb.score),horizon:Math.sign(a.score-b.score),
    terminal:compare(a.final,b.final),sameAfter:[a,b].every(t=>!t.script||t.script.slice(i+1).every(s=>s==='base'))}
}
const signed=({oneCycle:k})=>k>0?'firstAhead':k<0?'secondAhead':'tie'
const groups=rows=>Object.fromEntries(Object.entries(Object.groupBy(rows,signed)).map(([k,v])=>
  [k,hist(v,t=>t.terminal)]))
export function summarize(rows){
  const all=rows.flatMap(t=>t.finished),wins=all.filter(t=>t.final.win)
  const menusAll=rows.flatMap(t=>t.decisions)
  const pairs=rows.filter(t=>t.pair).map(t=>divergence(t,...t.finished))
  const versus=rows.flatMap(t=>t.finished.map(a=>divergence(t,a,t.control)))
  return {maps:rows.length,levels:hist(rows,r=>r.levels),edges:sum(rows,r=>r.edges),
    duplicates:sum(rows,r=>r.duplicates),skipped:sum(rows,r=>r.skipped),
    scoresWithResult:sum(rows,r=>r.runs?.checked.length??0),
    commandsReplayed:sum(rows,r=>r.runs?.commands??0),
    menus:menus(menusAll),original:menus(menusAll.filter(m=>m.original)),
    changes:ranking(all),first:ranking(rows.flatMap(t=>t.finished.slice(0,1))),
    uniqueFirst:ranking(rows.flatMap(t=>t.finished.filter((r,i,a)=>a.findIndex(s=>s.first.id===r.first.id)===i)),true),
    winningChanges:ranking(wins),interventions:hist(all,t=>t.ops),
    wins:rows.flatMap(t=>t.finished.flatMap((r,i)=>r.final.win?[{id:t.id,k:i+1,
      round:r.first.round,rank:r.first.rank,layer:r.first.layer.rank,gap:r.first.gapToBase,
      script:r.script}]:[])),
    pairs:{count:pairs.length,terminal:hist(pairs,t=>t.terminal),oneCycle:groups(pairs),
      horizon:groups(pairs.map(t=>({...t,oneCycle:t.horizon}))),
      noLaterChanges:groups(pairs.filter(t=>t.sameAfter))},
    versus:{oneCycle:groups(versus),noLaterChanges:groups(versus.filter(t=>t.sameAfter))}}
}

export function audit(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=tasks('approach')
  assert.equal(db.plan.revision,active)
  assert.equal(db.jobs.length,61)
  const source=name=>read(join(db.folder,name+'.json'))
  assert.deepEqual(db.plan,source('plan'))
  const book=source('rows'),summary=source('summary')
  assert.equal(book.length,db.jobs.length)
  assert.deepEqual(summary,{plan:db.key,hash:digest(book),stats:totals(book)})
  const plan={revision,source:db.key,book:digest(summary)}
  const key=digest(plan),dir=join(home,'joint-horizon',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=db.jobs.map((job,j)=>{
      try{
        const item=unpack(job)
        assert.deepEqual(item.row,book[j])
        return inspect(job,item,M)
      }catch(e){console.error('Failure at '+job.record.id);throw e}
    })
    const stats=summarize(rows)
    const result={plan,key,hash:digest(rows),stats,method:{
      scope:'Historical approach windows on selected training failures only. No evidence of generalization or improvement over a separately run one-step player.',
      horizon:'A layer is one own turn plus all live opponent replies, up to five layers. Control and recorded survivors reach the real end even after elimination.',
      oneCycle:'Menu ranks include base, with ties broken by first proposal. Layer ranks exclude the untouched control. Selection preserves distinct first changes before filling remaining places.',
      stopHere:'Outcome id for this exact prefix followed by default policy. Null is unknown. Descendants can include further interventions. Aliases link to an earlier arm, with no independent memory or suffix assumed.',
      direction:'In pairs the first is the leading beam survivor, the second the other. In vsControl and versus, the first is the changed survivor, the second is control.',
      ordering:'Wins outrank losses. Otherwise count rivals eliminated strictly earlier. Equality includes simultaneous elimination by round and gives no credit for mere delay.',
      verification:'Replay only recorded commands. Recompute all covered health, tactical scores, utility and final results. Other scores are checked for numerical feasibility and used to reconstruct each selection. Unrecorded actions, skipped candidates and duplicate hashes cannot independently be regenerated.'
    }}
    write(dir,'rows',rows,verify)
    write(dir,'summary',result,verify)
    console.log(dir)
    console.log(JSON.stringify(stats))
    return {dir,result,rows}
  }finally{restore()}
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)


