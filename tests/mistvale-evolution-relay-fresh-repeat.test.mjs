import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {better} from '../scripts/mistvale-evolution-relay-learn.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {features} from '../scripts/mistvale-evolution-relay-fresh-rank.mjs'
import {upstream,polish,setup,sealed} from '../scripts/mistvale-evolution-relay-fresh-repeat-input.mjs'
import {choose,corpus,selectors,freeze} from '../scripts/mistvale-evolution-relay-fresh-repeat-policy.mjs'
import {dir,key,pickWinner} from '../scripts/mistvale-evolution-relay-fresh-repeat.mjs'

test('No training row from the pending map, and no repeated trace even under another name',()=>{
  const samples=[{id:'9-1',hash:'a'},{id:'9-2',hash:'b'},{id:'9-3',hash:'b'},{id:'9-1',hash:'c'}]
  assert.deepEqual(corpus(samples,'9-1'),[samples[1]])
  assert.equal(samples.length,4)
})

test('Four selectors use only the route plan, with original order as the tie breaker',()=>{
  const options=[[4,1,.2],[2,2,.2],[2,8,.3],[5,5,.4]].map(([flips,first,chance])=>({
    proposal:{flips,first},chance,get result(){throw Error('Unknown future result')}
  }))
  assert.deepEqual(choose(options),{original:0,few:1,late:2,learned:3})
  assert.deepEqual(choose(options.slice(0,1)),{original:0,few:0,late:0,learned:0})
  assert.equal(choose([]),null)
})

test('A second improvement must beat the first verified improvement outright',()=>{
  const old={win:true,rounds:24,losses:11,actions:1052}
  const first={...old,rounds:22,losses:10}
  const equal={...first},fake={...first,win:false,rounds:12}
  assert.equal(pickWinner(first,[old,equal,fake]),first)
  const a={...first,actions:1048},b={...first,losses:9,actions:1251}
  assert.equal(pickWinner(first,[a,b]),b)
})

const json=(folder,name)=>read(join(folder,name+'.json'))
test('Every completed comparison matches a precommitted panel on a promoted parent',
  {skip:!existsSync(join(dir,'progress.json'))},()=>{
    const progress=json(dir,'progress'),input=json(upstream,'plan')
    assert.equal(digest(input),polish)
    assert.equal(digest(json(dir,'protocol')),key)
    let chain=key,improved=0,novel=0,plays=0
    const names=new Set()
    for(let n=1;n<=progress.done;n++){
      const panel=json(dir,'panel-'+n),folder=join(dir,panel.id)
      const route=json(folder,'route'),visit=json(upstream,'visit-'+panel.cursor)
      assert.equal(panel.chain,chain)
      assert.equal(route.chain,chain)
      assert.equal(digest(route),panel.request)
      assert.equal(route.upstream,digest(visit))
      assert.ok(visit.accepted&&!names.has(panel.id))
      names.add(panel.id)
      assert.deepEqual(route.previous,visit.winner)
      assert.deepEqual(route.task,input.tasks[panel.cursor-1])
      assert.deepEqual(route.selected,choose(route.options))
      assert.deepEqual(panel.selected,route.selected)
      assert.deepEqual(panel.results.map(t=>t.position),[...new Set(Object.values(route.selected??{}))])
      if(route.selected)assert.deepEqual(Object.keys(route.selected),selectors)
      for(const t of panel.results){
        const {request,link,job,data}=packed(join(folder,'option-'+t.position+'.json.gz'))
        assert.equal(request,panel.request)
        assert.equal(link,digest([job,data]))
        assert.equal(t.link,link)
        assert.equal(job.stream,0)
        assert.equal(job.task.stage+'-'+job.task.i,panel.id)
        assert.deepEqual(job.program,route.options[t.position].proposal.program)
        assert.deepEqual(json(folder,'check-'+t.position),{request,item:t})
        const result=terminal(data,visit.winner.winner)
        for(const [k,v] of Object.entries(result))assert.equal(t[k],v)
        assert.equal(t.improved,t.win&&better(t,route.previous))
      }
      assert.deepEqual(pickWinner(route.previous,panel.results),panel.best)
      assert.equal(panel.accepted,better(panel.best,route.previous))
      improved+=Number(panel.accepted)
      novel+=new Set(panel.results.filter(t=>!t.known).map(t=>t.hash)).size
      plays+=panel.results.length
      chain=digest(panel)
    }
    assert.deepEqual([chain,improved,novel,plays],[progress.chain,progress.improved,progress.novel,progress.plays])
  })

test('The first two live models and their picks can be recovered before reading each outcome',
  {skip:!existsSync(join(dir,'panel-2.json'))},()=>{
    const {samples,plan,recover}=setup()
    let n=0
    for(const visit of sealed(plan)){
      const input=recover(visit)
      if(visit.accepted){
        const {history,proof,parent,step,model}=input
        const plan=freeze(samples,visit.task,history,model,proof.row.config,step)
        const recorded=json(join(dir,visit.task.id),'route')
        for(const k of Object.keys(plan))assert.deepEqual(recorded[k],plan[k])
        const panel=json(dir,'panel-'+(++n))
        const seen=new Set()
        for(const t of panel.results){
          if(t.known||seen.has(t.hash))continue
          seen.add(t.hash)
          const x=features(parent.events,plan.options[t.position].proposal,proof.row.config)
          samples.push({id:visit.task.id,hash:t.hash,from:'repeat',x,y:t.improved})
        }
        if(n===2)break
      }
      samples.push(...input.feedback)
    }
    assert.equal(n,2)
  })
