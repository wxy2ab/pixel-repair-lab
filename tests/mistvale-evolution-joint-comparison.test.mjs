// Independent checks of the historical approach-window comparison.
// Never invoke a player, train a model or open a development/evaluation panel.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {dir as fit} from '../scripts/mistvale-evolution-joint-fit.mjs'
import {dir,tasks,unpack} from '../scripts/mistvale-evolution-joint-games.mjs'
import {shortlist} from '../scripts/mistvale-evolution-joint-single.mjs'

const edge=(id,parent,depth,score,mode='base')=>Object.freeze({
  id,parent,depth,score,mode,first:mode==='base'?null:id,step:{hash:String(id)},
  get winner(){assert.fail('shortlist read the winner')},
  get result(){assert.fail('shortlist read a terminal label')}
})
test('one-cycle gain uses the unchanged sibling of each round, even across very different scores',()=>{
  const graph={round:8,edges:Object.freeze([
    edge(0,-1,1,110),edge(1,-1,1,114,'wing'),edge(2,-1,1,115,'wall'),
    edge(3,0,2,-97),edge(4,0,2,-85,'hold'),
    {id:5,parent:2,depth:2,first:2,mode:'base',get score(){assert.fail('read changed continuation')}},
    {id:6,parent:2,depth:2,first:2,mode:'focus',get score(){assert.fail('read later change')}}
  ]),get layers(){assert.fail('read beam order')},get results(){assert.fail('read eventual outcome')}}
  assert.deepEqual(shortlist(graph),[
    {id:4,mode:'hold',round:9,step:graph.edges[4].step,gain:12},
    {id:2,mode:'wall',round:8,step:graph.edges[2].step,gain:5}
  ])
  assert.deepEqual(shortlist(graph,1).map(t=>t.id),[4])
  assert.deepEqual(shortlist(graph,10).map(t=>t.id),[4,2,1])
})
test('one-cycle ranking keeps ties deterministic, accepts nonpositive gains and cannot invent an arm',()=>{
  const graph={round:6,edges:[edge(0,-1,1,0),edge(3,-1,1,-1,'wall'),
    edge(2,-1,1,0,'wing'),edge(1,-1,1,0,'hold')]}
  assert.deepEqual(shortlist(graph).map(t=>t.id),[1,2])
  assert.deepEqual(shortlist(graph,3).map(t=>t.gain),[0,0,-1])
  assert.deepEqual(shortlist({round:6,edges:graph.edges.slice(0,1)}),[])
  assert.throws(()=>shortlist({round:6,edges:[edge(0,-1,1,0),edge(1,-1,2,30,'wing')]}))
})

// Importing joint-compare also checks the frozen student model at module load.
test('preferred keeps the control on two defeats or an exact tie and orders wins by rounds then losses',
  {skip:!existsSync(join(fit,'seal.json'))&&'Frozen training model unavailable'},async()=>{
    const {preferred}=await import('../scripts/mistvale-evolution-joint-compare.mjs')
    const a={win:false,get rounds(){assert.fail('ranked a defeat by round')}}
    const b={win:false,get losses(){assert.fail('ranked a defeat by losses')}}
    assert.equal(preferred(a,b),a)
    assert.equal(preferred(b,a),b)
    const fast={win:true,rounds:12,losses:8},slow={win:true,rounds:13,losses:0}
    const fewer={win:true,rounds:12,losses:3}
    for(const [best,worse] of [[fast,a],[fast,slow],[fewer,fast]]){
      assert.equal(preferred(best,worse),best)
      assert.equal(preferred(worse,best),best)
    }
    assert.equal(preferred(fewer,{...fewer}),fewer)
  })

// Enumerate menus along only the unchanged path, without using edge.first,
// beam rank or results. Compare scores in integer units of 0.00001 to
// detect any floating-point tie that changed a selected arm in this book.
function candidates(graph){
  const score=e=>Math.round(e.score*1e5)
  const choices=[]
  let parent=-1,turns=0
  for(let i=0;i<graph.depth;i++){
    const menu=graph.menus.find(m=>m.parent===parent)
    assert.equal(menu.round,graph.round+i)
    const [regular,...changes]=menu.arm
    assert.equal(regular.mode,'base')
    const ref=graph.edges[regular.id]
    for(const arm of changes){
      if(arm.duplicate!==undefined)continue
      const action=graph.edges[arm.id]
      choices.push({action,ref,round:menu.round,delta:score(action)-score(ref)})
    }
    turns++
    if(ref.out)break
    parent=ref.id
  }
  return {turns,choices:choices.sort((a,b)=>b.delta-a.delta||a.action.id-b.action.id)}
}

const approach='f693297d8119bf85c8fb8bf4bdd69a58a8e1614fac12b3abbed954cecf083a3b'
const single='6cb87d6daa0c851e00607e1b00e2c85df8302e67096140bd43b147d4699a106b'
const folder=join(dir,'approach',approach,'single',single)
const archived=name=>read(join(folder,name+'.json'))
test('the sealed training comparison used two distinct finishes per map with identical prefixes and opponent replies through the change',
  {skip:!existsSync(join(folder,'summary.json'))&&'Optional training comparison unavailable'},()=>{
    const db=tasks('approach')
    assert.equal(db.key,approach)
    const rows=archived('rows'),summary=archived('summary'),plan=archived('plan')
    const source=read(join(db.folder,'rows.json'))
    assert.equal(digest(plan),single)
    assert.equal(summary.key,single)
    assert.equal(summary.hash,digest(rows))
    assert.equal(plan.source.plan,approach)
    assert.equal(plan.source.hash,digest(source))
    assert.equal(db.jobs.length,61)
    assert.equal(rows.length,61)
    const wins=[],multiOnly=[],continued=[]
    let turns=0,available=0,attempts=0,overlap=0
    for(const [i,job] of db.jobs.entries()){
      const {value,row}=unpack(job),g=value.graph,{base}=job.record
      const sample=rows[i],{id,seat}=row
      assert.deepEqual(row,source[i])
      assert.equal(sample.id,id)
      const pool=candidates(g)
      turns+=pool.turns
      available+=pool.choices.length
      const expected=pool.choices.slice(0,2)
      const selected=shortlist(g)
      assert.equal(expected.length,2)
      assert.equal(sample.choices.length,2)
      assert.equal(row.choices.length,2)
      assert.equal(sample.attempts,2)
      assert.equal(new Set(sample.choices.map(t=>t.result.hash)).size,2)
      assert.equal(new Set(row.choices.map(t=>t.result.hash)).size,2)
      assert.deepEqual(selected.map(t=>t.id),expected.map(t=>t.action.id))
      const key=digest([single,id,row.link])
      for(const [j,choice] of sample.choices.entries()){
        const {action,ref,round}=expected[j]
        const {link,result,...meta}=choice
        assert.deepEqual(meta,selected[j])
        assert.deepEqual(meta,{id:action.id,mode:action.mode,round,step:action.step,gain:action.score-ref.score})
        const record=packed(join(folder,'games',id+'-'+action.id+'.json.gz'))
        const {data}=record
        assert.equal(link,record.link)
        assert.equal(link,digest([key,action.id,data]))
        assert.deepEqual([data.terrain,data.combat],[base.terrain,base.combat])
        const offset=base.trace.findIndex(([k,r])=>k===seat&&r===round)
        assert.ok(offset>=0)
        assert.equal(data.events[0].offset,offset)
        assert.deepEqual(data.events,action.actions)
        for(const e of data.events){
          assert.equal(e.round,round)
          assert.deepEqual(data.trace[e.offset],[seat,round,e.action])
        }
        assert.deepEqual(data.trace.slice(0,offset),base.trace.slice(0,offset))
        const cycle=data.trace.slice(offset,offset+action.step.commands)
        assert.equal(traceHash(cycle),action.step.hash)
        assert.equal(traceHash(base.trace.slice(offset,offset+ref.step.commands)),ref.step.hash)
        assert.deepEqual(result,terminal(data,seat))
        assert.notEqual(result.hash,base.hash)
        const same=value.results.find(t=>g.edges[t.id].first===action.id)
        if(same){
          const end=offset+cycle.length
          assert.deepEqual(same.data.trace.slice(0,end),data.trace.slice(0,end))
          if(same.script.filter(t=>t!=='base').length===1)assert.equal(same.result.hash,result.hash)
          if(same.result.win&&!result.win)continued.push(id)
        }
        if(row.choices.some(t=>t.result.hash===result.hash))overlap++
        attempts++
      }
      assert.equal(sample.multi,row.choices.some(t=>t.result.win))
      assert.equal(sample.single,sample.choices.some(t=>t.result.win))
      if(sample.single)wins.push(id)
      if(sample.multi&&!sample.single)multiOnly.push(id)
    }
    assert.deepEqual({turns,available,attempts,overlap},{turns:293,available:824,attempts:122,overlap:17})
    assert.equal(summary.attempts,attempts)
    assert.equal(summary.matched,true)
    assert.deepEqual(summary.wins,wins)
    assert.deepEqual(summary.multiOnly,multiOnly)
    assert.deepEqual(wins,['1-65'])
    assert.deepEqual(multiOnly,['1-94','6-55','8-40','8-76'])
    assert.deepEqual(continued,['1-94','6-55'])
  })
