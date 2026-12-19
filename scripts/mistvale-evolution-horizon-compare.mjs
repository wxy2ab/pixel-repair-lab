// Training archives only. No game construction, search jobs, model fitting
// or fallback to an incomplete rotation. Compare coverage, not equal budgets.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {home as routing} from './mistvale-evolution-routing-games.mjs'
import {home as forks} from './mistvale-evolution-fork-panel.mjs'
import {terminal,validate as checkFork} from './mistvale-evolution-fork-play.mjs'
import {dir as source} from './mistvale-evolution-observe-search.mjs'
import {frozenAction} from './mistvale-evolution-observe-action-fit.mjs'
import {dir as feedback,schedule,afterMiss} from './mistvale-evolution-observe-feedback.mjs'
import {home,arms,block,setup,validate as checkHorizon} from './mistvale-evolution-horizon-games.mjs'

const json=(dir,name)=>read(join(dir,name+'.json'))
const batch=(group,n)=>json(join(source,'input'),group+'-'+n)
const id=t=>t.offset+'/'+t.arm
const assignment=({i,players,seat})=>({i,players,seat})
const game=(dir,input,link)=>{
  const file=packed(join(dir,'games',input+'.json.gz'))
  assert.equal(file.link,link)
  assert.equal(digest([input,file.data]),link)
  return file.data
}

function archive(){
  // Worker mode builds manifests without opening any boards. Never call
  // env.get(), which would regenerate a training map for each control.
  const env=setup(true)
  assert.deepEqual(json(home,'plan'),env.plan)
  let last
  return {env,read(j){
    assert.ok(Number.isSafeInteger(j)&&j>=0&&j<24,'Expected a horizon block 0..23')
    const n=Math.floor(j/3)
    if(last?.n!==n)last=rotation(env,n)
    return last
  }}
}

function rotation(env,n){
  const index=Math.floor(n/4),group='search-'+index,k=n%4
  const dir=join(forks,group),control=join(routing,'search','batch-'+index)
  const cfg=json(dir,'config'),book=json(dir,'block-'+k),data=batch(group,k)
  const ref=json(control,'config'),out=json(control,'outcomes')
  assert.equal(ref.split,'search')
  assert.equal(ref.index,index)
  assert.equal(out.key,digest(ref))
  assert.equal(out.hash,digest(out.rows))
  assert.deepEqual(out.rows.map(assignment),ref.tasks)
  assert.equal(cfg.group,group)
  assert.equal(cfg.input,env.plan.sources[index])
  assert.deepEqual(cfg.tasks,ref.tasks)
  assert.deepEqual(cfg.tasks,env.plan.tasks.slice(index*108,(index+1)*108))
  assert.equal(data.group,group)
  assert.equal(data.block,k)
  assert.equal(data.key,digest(cfg))
  assert.equal(book.key,data.key)
  assert.equal(book.block,k)
  assert.equal(book.hash,digest(book.rows))
  assert.equal(data.hash,book.hash)
  const assignments=cfg.tasks.slice(27*k,27*k+27)
  assert.deepEqual(data.rows.map(assignment),assignments)
  assert.deepEqual(book.rows.map(assignment),assignments)

  const before=json(source,'before-'+n),audit=json(source,'through-'+n)
  const pair=json(feedback,'before-'+n),entry=json(feedback,'through-'+n)
  const {model:{gate},summary}=frozenAction(n)
  assert.equal(before.hash,digest(before.model))
  assert.equal(before.training.length,4+n)
  const prior=[]
  for(const [i,item] of before.training.entries()){
    const name=i<4?'7':'search-'+Math.floor((i-4)/4)
    assert.deepEqual([item.group,item.block],[name,i%4])
    const {rows,...meta}=batch(name,i%4)
    assert.deepEqual({...meta,features:digest(rows)},item)
    prior.push(...rows)
  }
  const terrains=new Set(prior.map(r=>r.terrain))
  assert.deepEqual([...terrains],summary.terrains)
  assert.ok(data.rows.every(t=>!terrains.has(t.terrain)))
  assert.equal(pair.j,n)
  assert.equal(pair.source,digest(before.training))
  assert.equal(summary.source,pair.source)
  assert.equal(pair.policy,summary.model)
  assert.equal(pair.search,before.hash)
  assert.deepEqual(pair.adjust,afterMiss(prior))
  assert.equal(audit.model,before.hash)
  assert.equal(audit.input,digest(data))
  assert.equal(entry.audit,digest(audit))
  assert.equal(entry.pair,digest(pair))
  assert.equal(entry.trials.length,27)

  return {n,at(row,j){
    const {i,seat,players,terrain,original}=row
    const p=assignments.findIndex(t=>t.i===i&&t.seat===seat)
    assert.equal(Math.floor(p/9),j%3,'Seat outside requested training block')
    const task=assignments[p],old=data.rows[p],trial=entry.trials[p],fork=book.rows[p]
    assert.deepEqual(assignment(row),task)
    assert.equal(row.id,'train-'+i)
    assert.equal(old.id,group+'-'+i)
    assert.equal(terrain,old.terrain)
    assert.deepEqual(original,old.original)
    assert.deepEqual(fork.original,original)
    assert.equal(fork.rival,'v1312')
    assert.deepEqual(fork.cases,old.cases.map(({point,results})=>({point,results})))
    assert.deepEqual([trial.id,trial.seat,trial.players,trial.base],[old.id,seat,players,original.win])

    // Pass only public, pre-fork frames to the frozen policy. No branch
    // outcome, trace length, completion flag or ID is a ranking input.
    const frames=old.cases.map(({point,x})=>({point,x}))
    const plan=original.win?[]:schedule(before.model,gate,pair.adjust,frames)
    assert.deepEqual(plan,trial.plan)

    const stored=packed(join(control,'games',i+'-'+seat+'.json.gz'))
    const base=stored.data.base,baseline=out.rows[27*k+p]
    assert.equal(baseline.id,old.id)
    assert.equal(stored.link,baseline.link)
    assert.equal(stored.link,digest([out.key,task,stored.data]))
    assert.equal(terrain,baseline.terrain)
    assert.equal(terrain,base.terrain)
    assert.equal(base.result.commands.length,players)
    assert.deepEqual(original,terminal(base,seat))
    const {winner,...rest}=original
    assert.deepEqual(baseline.base,rest)
    const all=[],lookup=new Map()
    for(const {point,results} of old.cases){
      assert.deepEqual(results.original,original)
      for(const [arm,orders] of Object.entries(point.options)){
        const {input,link,...stats}=results[arm]
        assert.equal(input,digest([book.key,task,base.hash,point,arm]))
        const play=game(dir,input,link)
        assert.deepEqual(checkFork(base,seat,point,arm,play),stats)
        const t={arm,offset:point.offset,planned:orders.length,input,link,...stats}
        assert.ok(!lookup.has(id(t)))
        lookup.set(id(t),t)
        all.push({...t,first:orders[0]})
      }
    }
    if(!original.win)assert.deepEqual(plan.map(id).sort(),[...lookup.keys()].sort())
    const ranked=plan.map(t=>({...t,...lookup.get(id(t))}))
    const first=ranked.findIndex(t=>t.win)
    assert.equal(trial.first,first<0?null:first+1)
    return {task,base,ranked,all}
  }}
}

let cached
// j is the zero-based 9-seat block. Forecast order is fixed even beyond
// first success. A caller using a budget should stop when it gets a win.
export function oldTrials(row,j){
  cached??=archive()
  return cached.read(j).at(row,j).ranked
}

function current(env,row,{task,base}){
  const {seat,original,results,first}=row
  assert.deepEqual(Object.keys(results).sort(),[...arms].sort())
  if(first)assert.deepEqual(base.trace[first.offset],[seat,first.round,first.original])
  const trials=[]
  for(const arm of arms){
    const {input,link,...stats}=results[arm]
    if(!stats.changes.length){
      assert.deepEqual(results[arm],{...original,changes:[]})
      continue
    }
    assert.equal(input,digest([env.key,task,base.hash,arm]))
    const play=game(home,input,link)
    const {kind,arm:name,...offer}=stats.changes[0]
    assert.ok(first&&offer.offset>=first.offset&&name===arm&&kind==='edit')
    const observed={first,offers:{[arm]:offer}}
    assert.deepEqual(checkHorizon(base,seat,arm,observed,play),stats)
    assert.notEqual(stats.hash,original.hash)
    trials.push({arm,offset:offer.offset,first:offer.action,...stats})
  }
  return trials
}

// One unit of recovery is a previously lost physical seat. Several wins
// on that seat still count once. "Only" never includes inherited wins.
export function coverage(rows){
  const failed=rows.filter(r=>!r.original.win)
  const wins=list=>list.some(t=>t.win)
  const n=fn=>failed.filter(fn).length
  return {seats:rows.length,failed:failed.length,
    oldOffered:n(r=>r.old.length),horizonOffered:n(r=>r.horizon.length),
    old:n(r=>wins(r.old)),horizon:n(r=>wins(r.horizon)),
    both:n(r=>wins(r.old)&&wins(r.horizon)),
    oldOnly:n(r=>wins(r.old)&&!wins(r.horizon)),
    horizonOnly:n(r=>!wins(r.old)&&wins(r.horizon)),
    afterOldMiss:n(r=>r.old.length&&!wins(r.old)&&wins(r.horizon)),
    withoutOldOption:n(r=>!r.old.length&&wins(r.horizon)),
    twoOrMoreEdits:n(r=>r.horizon.some(t=>t.win&&t.changes.length>=2)),
    multiExclusive:n(r=>!wins(r.old)&&wins(r.horizon)&&
      !r.horizon.some(t=>t.win&&t.changes.length===1)),
    neither:n(r=>!wins(r.old)&&!wins(r.horizon))}
}

// Count actual simulations (including on original wins), never programs
// that inherited the control. Compare first edits and entire logs separately.
function volume(rows,name){
  const kinds=name==='old'?['duo','trio','hero','formation']:arms
  const byArm=Object.fromEntries(kinds.map(k=>[k,{games:0,failed:0,gained:0,lost:0,edits:0}]))
  const totals={games:0,commands:0,repeatedFirst:0,repeatedTrace:0,repeatedCommands:0,
    edits:{1:0,2:0,3:0},byArm}
  const starts=t=>digest([t.offset,t.first])
  const overlap={sameFirst:0,sameTrace:0,sameCommands:0}
  for(const r of rows){
    const traces=new Set(),firsts=new Set()
    for(const t of r[name]){
      const edit=name==='old'?t.issued:t.changes.length
      const stats=byArm[t.arm],key=starts(t)
      stats.games++
      stats.edits+=edit
      if(!r.original.win)stats.failed++
      if(t.win&&!r.original.win)stats.gained++
      if(!t.win&&r.original.win)stats.lost++
      totals.games++
      totals.commands+=t.actions
      totals.edits[edit]++
      if(firsts.has(key))totals.repeatedFirst++
      if(traces.has(t.hash)){
        totals.repeatedTrace++
        totals.repeatedCommands+=t.actions
      }
      if(name==='horizon'){
        if(r.old.some(u=>starts(u)===key))overlap.sameFirst++
        if(r.old.some(u=>u.hash===t.hash)){
          overlap.sameTrace++
          overlap.sameCommands+=t.actions
        }
      }
      firsts.add(key)
      traces.add(t.hash)
    }
  }
  if(name==='horizon')totals.overlapWithOld=overlap
  return totals
}

export function compare(count=1){
  assert.ok(Number.isSafeInteger(count)&&count>=1&&count<=24,'Expected 1..24 finished blocks')
  const db=archive(),rows=[],terrains=new Set()
  for(let j=0;j<count;j++){
    const book=block(j,db.env),past=db.read(j)
    for(const group of Map.groupBy(book.rows,r=>r.i).values()){
      const {terrain,players}=group[0]
      assert.equal(group.length,players)
      assert.ok(group.every((r,k)=>r.terrain===terrain&&r.seat===k))
      assert.ok(!terrains.has(terrain))
      terrains.add(terrain)
    }
    for(const row of book.rows){
      const earlier=past.at(row,j)
      const horizon=current(db.env,row,earlier)
      rows.push({players:row.players,original:row.original,old:earlier.all,horizon})
    }
  }
  assert.equal(terrains.size,3*count)
  const players=Object.fromEntries([2,3,4].map(k=>[k,coverage(rows.filter(r=>r.players===k))]))
  return {count,maps:terrains.size,coverage:coverage(rows),players,
    old:volume(rows,'old'),horizon:volume(rows,'horizon')}
}

if(import.meta.main){
  const {values}=parseArgs({options:{count:{type:'string'}}})
  console.log(JSON.stringify(compare(Number(values.count??1))))
}
