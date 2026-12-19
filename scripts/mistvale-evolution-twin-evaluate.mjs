// Shadow adjudication of one forward training batch. It cannot gather
// games, select another panel or publish a browser/controller update.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {samples} from './mistvale-evolution-entry-data.mjs'
import {entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {dir,freeze,assess,live,incoming} from './mistvale-evolution-twin-fit.mjs'

const revision=version([import.meta.url,...['twin-fit','campaign-stats','entry-data','entry-policy',
  'rendezvous-zones'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const expected={plan:'2726797db663e218f4a00a3fba83542062ffd9a11b665a4f3eec2e2ca4432f71',
  stamp:{at:'2026-12-16T19:49:01.359Z',incomingExists:false}}
export const folder=join(dir,'forward',revision)
const count=(rows,f)=>rows.filter(f).length

export function validate(rows,index,seen){
  assert.equal(rows.length,108)
  const maps=Map.groupBy(rows,r=>r.i)
  assert.equal(maps.size,36)
  const counts=[0,0,0]
  for(const [i,xs] of maps){
    const {key,players}=xs[0]
    assert.match(key,/^[0-9a-f]{64}$/)
    assert.ok(Number.isSafeInteger(i)&&Math.floor(i/36)===index)
    assert.ok([2,3,4].includes(players))
    assert.ok(!seen.has(key),'Overlapping training terrain')
    seen.add(key)
    counts[players-2]++
    assert.deepEqual(xs.map(t=>t.seat).sort(),Array.from({length:players},(_,j)=>j))
    assert.ok(xs.every(t=>t.key===key&&t.players===players))
  }
  assert.deepEqual(counts,[12,12,12])
  for(const [j,t] of rows.entries()){
    assert.equal(t.j,j)
    assert.ok(t.input===null||Array.isArray(t.input)&&t.input.length===64&&t.input.every(Number.isFinite))
    assert.equal(!!t.input,t.round!==null)
    assert.ok(t.later===null||t.input&&t.later>t.round)
    assert.ok(t.games.length===1||t.games.length===2&&t.input)
    for(const g of t.games){
      assert.equal(g.length,3)
      const traces=new Map()
      for(const a of g){
        assert.match(a.hash,/^[0-9a-f]{64}$/)
        assert.ok(typeof a.timeout==='boolean'&&!(a.win&&a.timeout))
        assert.equal(a.win,a.winner===t.seat)
        assert.ok(Number.isSafeInteger(a.actions)&&a.actions>0)
        if(traces.has(a.hash))assert.deepEqual(a,traces.get(a.hash))
        traces.set(a.hash,a)
      }
    }
    const [keep,now,defer]=t.games[0]
    if(!t.input)assert.deepEqual(keep,now)
    if(t.later===null)assert.deepEqual(keep,defer)
  }
}

function panel(i,seen){
  const {rows,summary,plan}=samples(i)
  validate(rows,i,seen)
  assert.deepEqual(summary,{hash:digest(rows),plan:digest(plan),count:rows.length,
    active:count(rows,t=>t.input),deferred:count(rows,t=>t.later),shifted:count(rows,t=>t.games.length>1),
    wins:[0,1,2].map(k=>count(rows,t=>t.games[0][k].win))})
  return {rows,summary}
}

// Always use the original first-window decision on the extra suffix.
// Results on the extra suffix never enter model admission.
export function contrast(rows,old,candidate){
  const {left,right,accept,selected}=assess(rows,old,candidate)
  const details=rows.map((r,j)=>{
    const g=r.games[0],before=left.picks[j],after=right.picks[j]
    const {i,seat,key,players}=r
    for(const [model,picks] of [[old,before],[candidate,after]]){
      if(model.live&&r.input)assert.equal(entryChoice(r.input,model.live),picks[0])
      assert.equal(live(r.input,model.live),picks[0])
    }
    const results={keep:g[0],now:g[1],defer:g[2],incumbent:g[before[0]],candidate:g[after[0]]}
    const book=k=>!g[0].win&&g[k].win?g[k]:g[0]
    const coverage={keep:g[0],now:book(1),defer:book(2),incumbent:book(before[1]),candidate:book(after[1])}
    return {i,seat,key,players,before,after,results,coverage}
  })
  const arms=['keep','now','defer','incumbent','candidate']
  const play=report(details,arms)
  const search=report(details.map(t=>({...t,results:t.coverage})),arms)
  function describe(picks){
    let active=0,actions=0,shifted=0,wins=0,extra=0
    for(const [j,r] of rows.entries()){
      const [a,b]=picks[j],g=r.games[0]
      active+=+(b!==0)
      actions+=g[0].actions+(b?g[b].actions:0)
      for(const t of r.games.slice(1)){
        shifted++
        wins+=+t[a].win
        extra+=+(!t[0].win&&t[b].win)
      }
    }
    const choices=k=>[0,1,2].map(x=>count(picks,p=>p[k]===x))
    return {live:choices(0),search:choices(1),budget:{seats:rows.length,allowed:2*rows.length,
      baselinePlusAlternatives:rows.length+active,actions},sensitivity:{shifted,wins,extra}}
  }
  const use={incumbent:describe(left.picks),candidate:describe(right.picks)}
  assert.equal(use.incumbent.budget.baselinePlusAlternatives,use.candidate.budget.baselinePlusAlternatives)
  for(const [k,score] of [['incumbent',left],['candidate',right]]){
    assert.equal(play.all.arms[k].wins,score.wins)
    assert.equal(play.all.arms[k].timeouts,score.timeouts)
    assert.equal(search.all.arms[k].wins,score.extra+play.all.arms.keep.wins)
  }
  const withoutPicks=({picks,...score})=>score
  return {selected,details,stats:{old:withoutPicks(left),candidate:withoutPicks(right),accept,use,play,search}}
}
export function evaluate({verify=false}={}){
  // Refit and match the locked training archive before opening search-4.
  const {plan,seal,old,candidate}=freeze(true)
  assert.deepEqual(seal,expected)
  const seen=new Set()
  for(let i=0;i<4;i++)assert.deepEqual(panel(i,seen).summary,plan.sources[i])
  assert.deepEqual([...seen],plan.maps)
  assert.ok(existsSync(incoming),'Awaiting the external search-4 producer')
  const data=panel(4,seen)
  const {selected,details,stats}=contrast(data.rows,old,candidate)
  const refs={revision,seal,source:data.summary,method:[
    'Rehearsal 1-3; one forward training block 4. No development, final or human rating claim.',
    'Live compares the two commands independently with keep, requiring strictly more wins and no extra timeout.',
    'Search ranks additional wins, retaining the shared game and one proposal on each eligible seat. Coverage gain alone admits a search update. Ties retain the incumbent.',
    'For coverage the retained result is the first game unless a second game converts a loss. Action costs include the selected second attempt even on original wins.',
    'Only original streams enter the full-seat map bootstrap and selection. Shifted suffixes are a sensitivity check.'
  ]}
  const summary={refs,hash:digest(details),selected:digest(selected),...stats}
  write(folder,'rows',details,verify)
  write(folder,'selected',selected,verify)
  write(folder,'summary',summary,verify)
  return {folder,summary,selected}
}

// Small direct adapter for entry-export.exportTrial. No training needed.
export function shadow(){
  const summary=read(join(folder,'summary.json')),selected=read(join(folder,'selected.json'))
  assert.deepEqual(summary.refs.seal,expected)
  assert.equal(summary.refs.revision,revision)
  assert.equal(summary.selected,digest(selected))
  const gate=selected.live
  const from=read(join(dir,summary.accept.live?'candidate.json':'incumbent.json'))
  const plan=read(join(dir,'plan.json'))
  assert.equal(digest(plan),expected.plan)
  assert.equal(digest(from),summary.accept.live?plan.candidate:plan.incumbent)
  assert.deepEqual(gate,from.live)
  return {gate,key:digest({revision,gate})}
}
if(import.meta.main){
  const {folder,summary:s}=evaluate(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log(folder)
  console.log(JSON.stringify({old:s.old,candidate:s.candidate,accept:s.accept,use:s.use,
    live:s.play.all.pairs.candidateVsIncumbent,extra:s.search.all.pairs.candidateVsIncumbent,key:shadow().key}))
}
