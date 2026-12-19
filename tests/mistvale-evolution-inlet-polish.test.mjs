// Synthetic summaries only. These tests neither open a game nor write to
// training archives, so they are safe while the background search is active.
import test from 'node:test'
import assert from 'node:assert/strict'
import {schedule,suggest,update} from '../scripts/mistvale-evolution-inlet-polish-rank.mjs'
import {improves,amend} from '../scripts/mistvale-evolution-inlet-revisit-rank.mjs'

const group='leaders/limited/3'
const win=(hash,rounds=17,losses=5)=>({win:true,hash,rounds,losses,actions:1000})
const lose=hash=>({...win(hash,1,0),win:false})
const point=(round,loss=0)=>({round,loss,x:{urgent:0,pairs:1,lord:false}})
const options=(round,...methods)=>({...point(round,1),
  choices:methods.map(method=>({method,action:{kind:'move',id:round}}))})
const row=(i,seat,g,results)=>({i,seat,group:g,results,
  links:Object.fromEntries(Object.keys(results).map(k=>[k,'proof-'+i+'-'+k]))})

test('only distinct victories on one seat become jobs, including a zero-loss victory',()=>{
  const input=[{index:184,rows:[
    row(1,0,group,{base:win('a'),alias:win('a'),other:win('b',8,0),lost:lose('c')}),
    row(1,1,group,{base:lose('a'),other:win('d')}),
    row(1,2,group,{base:lose('a')})
  ]}]
  const original=structuredClone(input)
  const {jobs,seats}=schedule(input)
  assert.equal(seats,2)
  assert.deepEqual(jobs.map(t=>[t.j,t.seat,t.arm,t.y.hash]),
    [[0,0,'base','a'],[1,1,'other','d'],[0,0,'other','b']])
  assert.equal(jobs[0].link,'proof-1-base')
  assert.deepEqual(input,original)
  assert.deepEqual(schedule([]),{jobs:[],seats:0})
})

test('rotation across rule groups and batches survives a short or empty queue',()=>{
  const rival='eliminate/open/4'
  const inputs=[
    {index:184,rows:[row(2,0,group,{base:win('a'),other:win('b')}),row(3,0,rival,{base:win('c')})]},
    {index:185,rows:[row(4,0,group,{base:win('d')}),row(5,0,rival,{base:lose('e')})]}
  ]
  const {jobs}=schedule(inputs)
  assert.deepEqual(jobs.map(t=>[t.index,t.i,t.arm]),[
    [184,2,'base'],[184,3,'base'],[185,4,'base'],[184,2,'other']])
})

test('a win must strictly reduce at least one objective without worsening the other',()=>{
  const before=win('start')
  for(const after of [win('earlier',16,5),win('safer',17,4),win('both',16,4)])assert.ok(improves(before,after))
  for(const after of [lose('defeat'),{...lose('draw'),timeout:true},win('tie'),
    win('slower',18,4),win('riskier',16,6),win('worse',18,6)])assert.equal(improves(before,after),false)
  assert.equal(improves(win('bound',1,0),win('same',1,0)),false)
})

test('an earlier successful edit preserves previous rounds and cannot reuse a locked round',()=>{
  const first=Object.freeze([Object.freeze({round:10,method:'finish'})])
  const next=amend(first,{round:6,method:'cover'})
  assert.deepEqual(next,[{round:6,method:'cover'},{round:10,method:'finish'}])
  assert.deepEqual(first,[{round:10,method:'finish'}])
  assert.throws(()=>amend(next,{round:10,method:'rotate'}))
})

test('exhaust only the current winning trace, and reconsider a failed action after a genuine improvement',()=>{
  const original=win('parent'),best=win('improved',16,4)
  const points=[options(7,'finish','rotate')]
  const tried=[{before:original,method:'finish',point:point(7),accepted:false}]
  assert.equal(suggest({},group,original,points,tried).method,'rotate')
  tried.push({before:original,method:'rotate',point:point(7),accepted:false})
  assert.equal(suggest({},group,original,points,tried),undefined)
  const next=suggest({},group,best,points,tried)
  assert.ok(next.stalled)
  assert.equal(next.point.round,7)
  assert.equal(suggest({},group,best,[],tried),undefined)
})

test('two accepted steps telescope to the final gain, and replaying sealed labels restores the next suggestion',()=>{
  const initial=win('a'),b=win('b',17,4),c=win('c',15,4)
  const rows=[
    {method:'cover',point:point(9,1),accepted:true,before:initial,after:b},
    {method:'rotate',point:point(11),accepted:false,before:b,after:lose('lost')},
    {method:'cover',point:point(6,1),accepted:true,before:b,after:c},
    {method:'cover',point:point(8,1),accepted:false,before:c,after:win('tie',15,4)}
  ]
  const model={}
  for(const t of rows)update(model,group,t)
  assert.deepEqual(model.cover,{n:3,hits:2,lost:0,saved:initial.losses-c.losses,faster:initial.rounds-c.rounds})
  assert.deepEqual(model['cover/leaders/0/1'],model.cover)
  assert.deepEqual(model.rotate,{n:1,hits:0,lost:1,saved:0,faster:0})
  const saved=JSON.parse(JSON.stringify(rows)),restored={}
  for(const t of saved)update(restored,group,t)
  assert.deepEqual(restored,model)
  const points=[options(8,'cover','rotate'),options(11,'finish','rotate')]
  assert.deepEqual(suggest(model,group,c,points,rows),suggest(restored,group,c,points,saved))
})
