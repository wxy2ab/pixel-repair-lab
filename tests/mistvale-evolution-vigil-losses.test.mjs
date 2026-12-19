import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {dir as home} from '../scripts/mistvale-evolution-duty-games.mjs'
import {bucket,delta,inputs,pair,summarize,timing} from '../scripts/mistvale-evolution-vigil-losses.mjs'

test('clock difference uses own opportunities, strict order uses actual command offsets',()=>{
  const a={clock:5,round:5,offset:70},b={clock:5,round:6,offset:74},c={clock:6,round:6,offset:78}
  assert.equal(timing(a,b),'earlier')
  assert.equal(timing(b,a),'sameCycle')
  assert.equal(timing(c,b),'later')
  assert.equal(timing(undefined,b),'missing')
  assert.equal(timing(a,undefined),'noReference')
  assert.deepEqual([null,-1,0,1,2,3,5,6,10,11].map(bucket),
    ['unknown','before','0','1','2','3-5','3-5','6-10','6-10','11+'])
})
test('a logged first order may match the control before the first actual change',()=>{
  const trace=[[0,1,{kind:'skill'}],[0,1,{kind:'move'}]]
  const a={hash:'a',trace,result:{winner:1}}
  const first={offset:0,stage:'heal'}
  assert.deepEqual(delta(a,{...a,events:[]}),{})
  assert.deepEqual(delta(a,{...a,events:[first]}),{first})
  const b={...a,events:[first],hash:'b',trace:[trace[0],[0,1,{kind:'end'}]]}
  assert.deepEqual(delta(a,b),{first,offset:1})
  assert.throws(()=>delta(a,{...b,events:[]}))
  assert.throws(()=>delta(a,{...b,events:[{...first,offset:2}]}))
})
test('a lord can fall before a seat, while timeout or no intervention is not elimination',()=>{
  const army={hp:64,strongest:100,losses:0}
  const contact={clock:3,offset:18,army,initiated:false}
  const order={clock:2,offset:12,army,stage:'ward'}
  const a={id:'a',base:{result:{winner:1},outAt:8,leader:0,alive:0,cycles:[],hits:[],remnant:4,
    m:{order,contact,change:order,fall:{...contact,cause:'other'},out:{clock:7,offset:30}}}}
  const b={id:'b',base:{result:{winner:null,timeout:true},outAt:null,leader:12,alive:2,cycles:[],m:{},hits:[]}}
  const stats=summarize([a,b],'base')
  assert.equal(stats.eliminated,1)
  assert.equal(stats.remnantActed,1)
  assert.equal(stats.survived,1)
  assert.equal(stats.timeout,1)
  assert.equal(stats.changes.medianUntilFall,1)
  assert.equal(stats.changes.medianUntilOut,5)
  assert.deepEqual(stats.orders.missing,['b'])
  assert.deepEqual(stats.contact.fallSameCycle,['a'])
})
const anchor=join(home,'recovery','9f484b76becd8b6903f449cd97bf5098fae9be7d0b4c9658de26ca973d3ed5e6','summary.json')
test('the stored diagnostic is bound to the exact 46 control and sector archives',
  {skip:!existsSync(anchor)&&'Optional training remainder unavailable'},t=>{
    const {jobs,plan}=inputs()
    assert.equal(jobs.length,46)
    const key=digest(plan),dir=join(home,'vigil-losses',key)
    if(!existsSync(join(dir,'summary.json')))return t.skip('Run the optional diagnostic once')
    const rows=read(join(dir,'rows.json')),summary=read(join(dir,'summary.json'))
    assert.equal(summary.key,key)
    assert.equal(summary.hash,digest(rows))
    assert.deepEqual(rows.map(r=>r.id),jobs.map(t=>t.job.id))
    assert.deepEqual(pair(rows),summary.stats)
    for(const [i,r] of rows.entries())for(const k of ['base','sector']){
      const source=k==='base'?jobs[i].job.base:jobs[i].data
      assert.equal(r[k].result.hash,source.hash)
      for(const m of Object.values(r[k].m)){
        const [actor,round]=source.trace[m.offset]
        assert.equal(m.round,round)
        if(m.actor!=null)assert.equal(m.actor,actor)
      }
    }
  })
