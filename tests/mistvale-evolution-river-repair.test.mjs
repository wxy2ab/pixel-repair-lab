import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {strategyMenu} from '../scripts/mistvale-evolution-support.mjs'
import {classify,retained,validateCandidate,scan,summarize,repair} from '../scripts/mistvale-evolution-river-repair.mjs'

const weights={schema:1,stage:19,strategyLimit:1,heads:{
  strategy:{trees:[['achoice_battery',0,0,['bchoice_levy',0,0,['arisk',0,1,0]]]],margin:.25}
}}
const options=strategyMenu({round:5,left:29,slot:6,troops:4,threats:0,heroes:0,shooters:2,hall:0,
  contact:0,risk:0,pressure:0,foes:1,army:1,local:.5,promoted:0,eliminate:1,cash:.4})
const choice=options.findIndex(p=>p.name==='battery')
const actual={at:1,round:5,offset:1,prefix:'original',options,choice}
const board=(at,entries)=>({nodes:[{at,options,tested:new Map(entries)}]})

test('A full-game first trigger distinguishes a missing menu, label and later change',()=>{
  assert.ok(choice>0)
  const compare=b=>classify(b,[actual],weights)
  assert.equal(classify({nodes:[]},[],weights).status,'noTrigger')
  assert.equal(compare({nodes:[]}).status,'noMenu')
  assert.equal(compare(board(1,[])).status,'untested')
  assert.equal(compare(board(1,[[choice,0]])).status,'covered')
  const late=compare(board(6,[[choice,1]]))
  assert.equal(late.status,'laterSwitch')
  assert.equal(late.sampled.swing,1)
  assert.equal(late.trigger.at,1)
  assert.throws(()=>compare(board(0,[])),/preceded real trigger/)
  assert.throws(()=>classify(board(1,[]),[],weights),/preceded real trigger/)
})

test('Reuse only a signed root continuation with the exact menu, choice and prefix',()=>{
  const trace=[[0,4,{kind:'end'}],[1,5,{kind:'end'}]],suffix=[[1,5,{kind:'end'}]]
  const hash=createHash('sha256').update(trace.map(t=>JSON.stringify(t)+'\n').join('')).digest('hex')
  const root={hash,win:true}
  const trial={...actual,parent:-1,kind:'strategy',a:options[choice],natural:options[0],
    naturalIndex:0,baseline:root,suffix,after:root}
  const row={trace,root,trials:[],probe:{trials:[trial]}}
  assert.equal(retained(row,actual).arm,'probe')
  assert.equal(retained(row,null),null)
  assert.equal(retained(row,{...actual,at:2}),null)
  assert.equal(retained(row,{...actual,choice:1+choice}),null)
  assert.throws(()=>retained(row,{...actual,prefix:'other'}))
  const chain=at=>({...row,probe:null,trials:[{at,parent:-1},{...trial,parent:0}]})
  assert.equal(retained(chain(0),actual),null)
  assert.equal(retained(chain(1),actual).trial,1)
  assert.equal(retained(chain(8),actual).trial,1)
  assert.throws(()=>retained({...row,trials:[{...trial,suffix:[]}]},actual),/suffix/)
})

test('The change in net wins accounts separately for missed losses and off-policy gains',()=>{
  const rows=[
    {status:'covered',trigger:actual,win:false,candidate:true,sampled:{swing:1},changed:true},
    {status:'noTrigger',trigger:null,win:true,candidate:true,sampled:null},
    {status:'laterSwitch',trigger:actual,win:false,candidate:false,sampled:{swing:1}},
    {status:'untested',trigger:actual,win:true,candidate:false,sampled:{swing:null},changed:true},
    {status:'noMenu',trigger:actual,win:true,candidate:false,sampled:null,changed:true}
  ]
  const s=summarize(rows)
  assert.deepEqual([s.all.maps,s.all.triggers,s.all.sampledLabels,s.all.originalWins,s.all.candidateWins],
    [5,4,2,3,2])
  assert.deepEqual([s.all.sampledNet,s.all.net,s.all.correction],[2,-1,-3])
  assert.equal(s.originalWins.lost,2)
  assert.equal(s.originalLosses.gained,1)
  assert.equal(s.byStatus.laterSwitch.correction,-1)
  assert.equal(Object.values(s.byStatus).reduce((n,k)=>n+k.correction,0),s.all.correction)
})

test('Reject disabled, repeated or additional interventions, invalid training namespace and concurrency',async()=>{
  assert.equal(validateCandidate(weights),weights)
  for(const patch of [{strategyLimit:0},{strategyLimit:2},{strategyTurns:1},{scout:{radius:8}}])
    assert.throws(()=>validateCandidate({...weights,...patch}))
  for(const seed of [0,-1,0x80000000,0xc0000001])
    assert.throws(()=>scan({config:{seed}},weights),/training seed/)
  assert.throws(()=>scan({config:{seed:14},root:{hash:'damaged'},trace:[]},weights),/Damaged/)
  for(const threads of [0,3,1.5])await assert.rejects(repair({threads}))
  await assert.rejects(repair({stage:-1}))
})

test('A real retained river trial authenticates the full original prefix and game commands',t=>{
  const path=new URL('../training/mistvale/evolution/river/stage-000019/search/0.json.gz',import.meta.url)
  if(!existsSync(path))return t.skip('Optional river search archive')
  const {row}=packed(path),r=row.trials[0]
  const nodes=scan(row,weights),node=nodes.at(-1)
  assert.equal(nodes.filter(t=>t.choice!==0).length,1)
  assert.deepEqual(node.options,strategyMenu(r.natural.x))
  assert.deepEqual([node.offset,node.at,node.choice,node.prefix],[r.offset,r.at,r.choice,r.prefix])
  const hit=retained(row,node)
  assert.equal(node.options[r.choice].name,'battery')
  assert.equal(node.round,5)
  assert.equal(hit.arm,'search')
  assert.deepEqual(hit.trace.slice(0,node.offset),row.trace.slice(0,node.offset))
  assert.equal(hit.outcome.hash,r.after.hash)
})
