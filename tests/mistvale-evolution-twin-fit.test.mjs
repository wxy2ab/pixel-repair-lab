import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {live,search,label,assess,dir} from '../scripts/mistvale-evolution-twin-fit.mjs'
import {contrast,validate,shadow,folder} from '../scripts/mistvale-evolution-twin-evaluate.mjs'
import {entryChoice} from '../scripts/mistvale-evolution-entry-policy.mjs'
import {samples} from '../scripts/mistvale-evolution-entry-data.mjs'

const x=Array(64).fill(0)
const tree=(...leaf)=>({trees:[leaf],mean:leaf,n:x.length})
const base={live:null,search:null}
const candidate={live:{models:[tree(.61,.8,.6),tree(.59,.6,.1)],margin:.02,caution:.2},
  search:{models:[tree(.75),tree(.6)]}}
const result=(win,k,seat=0,timeout=false)=>({win,timeout,winner:win?seat:-1,actions:10,hash:digest(k)})
function row(first,now,defer,seat=0){
  return {key:digest(1),i:0,players:2,seat,input:x,round:5,later:6,
    games:[[result(first,0,seat),result(now,1,seat),result(defer,2,seat)]]}
}
test('live maximizes independent net value even when search favors a higher gain and greater risk',()=>{
  assert.equal(live(x,candidate.live),2)
  assert.equal(search(x,candidate.search),1)
  assert.equal(live(x,{...candidate.live,margin:.2}),0)
  assert.equal(live(null,candidate.live),0)
  assert.equal(search(null,candidate.search),0)
  assert.equal(live(x,null),0)
  assert.equal(search(x,null),1)
  assert.equal(live(x,{...candidate.live,caution:0}),1)
  assert.equal(search(x,{models:[tree(.05),tree(.05)]}),1)
})
test('search trains only on additional wins and suffixes are averaged within one seat',()=>{
  const a=row(true,false,true)
  a.games.push(...row(false,true,false).games)
  assert.deepEqual(label(a,1,'search').y,[.5])
  assert.deepEqual(label(a,1,'live').y,[.5,.5,.5])
  assert.deepEqual(label(a,2,'search').y,[0])
  assert.deepEqual(label(a,2,'live').y,[.5,0,0])
  const b=row(true,false,true)
  assert.deepEqual(label(b,1,'search').y,[0])
  assert.ok(label(b,1,'live').y[0]<.1)
})
test('live and search can each improve alone and a timeout veto applies only to live',()=>{
  const proposed={live:candidate.live,search:{models:[tree(.05),tree(.9)]}}
  const better=row(false,true,true)
  const a=assess([better,row(false,true,false)],base,proposed)
  assert.deepEqual(a.accept,{live:true,search:false})
  assert.deepEqual(a.selected,{live:proposed.live,search:null})
  const betterCoverage=row(false,false,true)
  const slower=row(false,false,false)
  slower.games[0][2].timeout=true
  const b=assess([betterCoverage,slower],base,proposed)
  assert.deepEqual(b.accept,{live:false,search:true})
  assert.deepEqual(b.selected,{live:null,search:proposed.search})
  assert.deepEqual(assess([better],base,base).accept,{live:false,search:false})
})
test('same seats and budgets include ineligible games, shifted observations never promote',()=>{
  const a=row(false,true,true)
  a.games.push(...row(true,false,false).games)
  const inactive=row(false,false,false,1)
  inactive.input=null
  inactive.games[0].fill(inactive.games[0][0])
  const {stats}=contrast([a,inactive],base,candidate)
  assert.deepEqual(stats.accept,{live:true,search:false})
  assert.equal(stats.play.all.games,2)
  assert.equal(stats.search.all.games,2)
  assert.deepEqual(stats.use.candidate.budget,{seats:2,allowed:4,baselinePlusAlternatives:3,actions:30})
  assert.deepEqual(stats.use.candidate.sensitivity,{shifted:1,wins:0,extra:0})
  assert.deepEqual(stats.use.incumbent.sensitivity,{shifted:1,wins:1,extra:0})
})
test('training validation rejects overlapping terrain, omitted seats, invented no-ops and invalid labels',()=>{
  const rows=Array.from({length:36},(_,i)=>Array.from({length:2+i%3},(_,seat)=>({
    ...row(false,true,false,seat),players:2+i%3,key:digest(i),i
  }))).flat().map((r,j)=>({...r,j}))
  validate(rows,0,new Set())
  assert.throws(()=>validate(rows,0,new Set([rows[15].key])),/Overlapping/)
  for(const edit of [a=>a[0].seat=1,a=>a.pop(),a=>a[1].games[0][1].win=false,
    a=>a[0].input[0]=NaN,a=>a[0].later=null]){
    const data=structuredClone(rows)
    edit(data)
    assert.throws(()=>validate(data,0,new Set()))
  }
})
test('frozen live function executes standalone and matches both archived picks and the browser adapter',t=>{
  if(!existsSync(join(folder,'summary.json')))return t.skip('Local shadow archive unavailable')
  const choose=runInNewContext('('+live.toString()+')')
  const ranks=runInNewContext('('+search.toString()+')')
  const {gate,key}=shadow()
  assert.match(key,/^[0-9a-f]{64}$/)
  const ss=read(join(folder,'summary.json'))
  const models=['incumbent','candidate'].map(name=>read(join(dir,name+'.json')))
  const decisions=read(join(folder,'rows.json'))
  assert.equal(ss.hash,digest(decisions))
  const {rows}=samples(4)
  for(const [j,r] of rows.entries()){
    for(const [k,model] of models.entries()){
      assert.deepEqual([choose(r.input,model.live),ranks(r.input,model.search)],
        k?decisions[j].after:decisions[j].before)
    }
    assert.equal(choose(r.input,gate),r.input?entryChoice(r.input,gate):0)
    assert.equal(choose(r.input,gate),decisions[j][ss.accept.live?'after':'before'][0])
  }
})
