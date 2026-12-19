import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {home,get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {modes,state,policy,feedback,pool,complete} from '../scripts/mistvale-evolution-inlet-lance-pool.mjs'
import {group,assess} from '../scripts/mistvale-evolution-inlet-lance-pool-study.mjs'

const eq=assert.deepEqual
const terminal=(fields={})=>({actions:10,rounds:30,losses:10,win:false,timeout:false,...fields})
const victory=(rounds,losses)=>terminal({win:true,rounds,losses})
const options=['line','guild','caravan','foundry']
const panel=(n=2)=>Array.from({length:n},(_,seat)=>({
  seat,incumbent:'base',b:terminal({actions:100+seat,win:seat===0}),
  ranking:options.map((arm,i)=>({arm,value:(seat+1)*.15/(1+i)}))
}))

function auditBill(inputs,run){
  const cap=inputs.reduce((n,t)=>n+2*t.b.actions,0)
  const seen=inputs.map(t=>new Set([t.incumbent]))
  let paid=0
  for(const call of run.calls){
    const {seat,arm}=call
    const used=seen[seat]
    assert.ok(!used.has(arm))
    eq(arm,inputs[seat].ranking[used.size-1].arm)
    used.add(arm)
    assert.ok(Number.isSafeInteger(call.paid)&&call.paid>0)
    paid+=call.paid
    assert.ok(paid<=cap)
    if(!call.complete){
      eq(call,run.calls.at(-1))
      eq(paid,cap)
      assert.ok(!Object.hasOwn(call,'improved'))
    }
  }
  eq([run.cap,run.spent],[cap,paid])
  if(paid<cap)assert.ok(seen.every(s=>s.size===5))
}

test('all allocators share the sum of seat budgets even when parent lengths differ',()=>{
  eq(new Set(modes),new Set(['even','relay','value','rescue']))
  for(const n of [2,3,4]){
    const inputs=panel(n),snapshot=structuredClone(inputs)
    const cap=inputs.reduce((s,t)=>s+2*t.b.actions,0)
    for(const mode of modes){
      let charged=0
      const run=pool(inputs,mode,(seat,arm,left)=>{
        eq(left,cap-charged)
        const actions=75+seat+options.indexOf(arm)
        charged+=Math.min(left,actions)
        return complete(terminal({actions}),left)
      })
      auditBill(inputs,run)
      eq([run.cap,run.spent,charged],[cap,cap,cap])
      eq(inputs,snapshot)
    }
  }
})

test('truncated trajectories expose actions only, consume the remainder and never count as hits',()=>{
  for(const mode of modes){
    const inputs=panel()
    let attempts=0
    const run=pool(inputs,mode,(_seat,_arm,left)=>{
      attempts++
      const hidden=new Proxy({actions:left+1},{
        get(t,k){eq(k,'actions');return t.actions},
        ownKeys(){assert.fail('truncated terminal enumerated')}
      })
      return complete(hidden,left)
    })
    eq([attempts,run.calls.length,run.calls[0].complete,run.hit,run.wins],[1,1,false,0,1])
    auditBill(inputs,run)
    eq(run.rows.map(t=>t.best),inputs.map(t=>t.b))
  }
})

test('a final affordable command may win and an extra command cannot',()=>{
  const inputs=panel()
  for(const mode of modes){
    for(const excess of [0,1]){
      const run=pool(inputs,mode,(_seat,_arm,left)=>complete({...victory(18,4),actions:left+excess},left))
      eq([run.calls.length,run.hit,run.calls[0].complete],[1,1-excess,!excess])
      auditBill(inputs,run)
    }
    assert.throws(()=>pool(inputs,mode,(_s,_a,left)=>terminal({actions:left+1})))
  }
})

test('each new win must dominate the best already kept, even after a rescue',()=>{
  const table=[
    [victory(29,11),victory(28,9),victory(27,10),victory(28,8)],
    [victory(24,20),victory(30,16),victory(23,17),terminal({rounds:1,losses:0})]
  ]
  for(const mode of modes){
    const inputs=panel(),r=pool(inputs,mode,(s,a)=>table[s][options.indexOf(a)])
    auditBill(inputs,r)
    eq([r.hit,r.rescue,r.polish,r.again,r.wins,r.calls.length],[2,1,1,2,2,8])
    eq(r.rows.map(t=>[t.steps,t.bestArm,t.best]),[[2,'foundry',table[0][3]],[2,'caravan',table[1][2]]])
    eq(r.calls.filter(t=>t.seat===0).map(t=>t.improved),[false,true,false,true])
    eq(r.calls.filter(t=>t.seat===1).map(t=>t.improved),[true,false,true,false])
  }
})

test('a tie, a tradeoff or losing faster never replaces the original victory',()=>{
  const input=panel()
  const r=pool(input,'relay',(s,a)=>s?terminal():({
    line:victory(30,10),guild:victory(31,9),caravan:victory(29,11),foundry:terminal({rounds:12,losses:2})
  })[a])
  eq([r.wins,r.hit,r.rows[0].bestArm],[1,0,'base'])
  eq(r.rows[0].best,input[0].b)
})

test('an allocator never starts malformed or duplicate menus',()=>{
  for(const bad of ['line','base','unknown']){
    const inputs=panel()
    inputs[1].ranking[1].arm=bad
    let paid=false
    assert.throws(()=>pool(inputs,'value',()=>{paid=true;return terminal()}))
    eq(paid,false)
  }
  const q=panel()
  q[1].ranking[0].value=NaN
  assert.throws(()=>pool(q,'even',()=>terminal()))
  assert.throws(()=>pool(panel().reverse(),'relay',()=>terminal()))
  assert.throws(()=>pool(panel(),'oracle',()=>terminal()))
})

test('reject malformed parents and completed candidates before awarding a victory',()=>{
  for(const bad of [{win:1},{timeout:undefined},{timeout:true,win:true},
    {rounds:undefined},{rounds:0},{rounds:1.5},{losses:-1},{losses:Infinity},{losses:1.5},
    {losses:undefined},{actions:0},{actions:3.5}]){
    const invalid=terminal({win:true,...bad}),parents=panel()
    parents[1].b=invalid
    let paid=false
    assert.throws(()=>pool(parents,'even',()=>{paid=true;return terminal()}),JSON.stringify(bad))
    eq(paid,false)
    assert.throws(()=>pool(panel(),'rescue',()=>invalid),JSON.stringify(bad))
  }
  assert.throws(()=>complete({actions:0},20))
})

test('even, relay, value and rescue allocate in distinct orders without changing a seat ranking',()=>{
  const input=panel(3)
  input[2].b.win=true
  const starts={}
  for(const mode of modes){
    const r=pool(input,mode,(s,a)=>s===0&&a==='line'?victory(18,2):terminal())
    starts[mode]=r.calls.map(t=>t.seat)
    auditBill(input,r)
  }
  eq(starts.even.slice(0,4),[0,1,2,0])
  eq(starts.relay.slice(0,4),[0,1,2,1])
  eq(starts.value[0],2)
  eq(starts.rescue[0],1)
})

test('the chosen allocator is committed before observing this map and uses only prior credits',()=>{
  const s=state(),key=group({goal:'leaders',n:4,slots:3})
  eq(key,group({goal:'leaders',n:4,slots:2}))
  assert.notEqual(key,group({goal:'leaders',n:4,slots:1}))
  const selected=policy(s,key)
  eq(s,state())
  const runs=Object.fromEntries(modes.map(k=>[k,{hit:1,rescue:+(k==='rescue'),again:+(k==='value')}]))
  feedback(s,key,runs)
  eq([selected,policy(s,key),s.maps,s.groups[key].n],['relay','rescue',1,1])
  eq([s.global.rescue,s.global.value],[1.1,1.02])
  eq(policy(JSON.parse(JSON.stringify(s)),key),'rescue')
})

// Fixed SEARCH receipts predate the stricter terminal guards. They must
// still reproduce exactly on valid input. No game engine or training run.
const archived=join(home,'lance-pool-study','0dc7bdb72f0d0c52f11944287f0c64a99cccc45a7547ad91e94b1da67084bb2c')
const grid=join(home,'shoal-study','a392b82ffb297232c528fb5c5c9bfb9c08d8a5bf77d1a4eba58f6439336d73ff')
const series=join(home,'shoal-forecast','603df8fe5c8755b03a32ba6ea47863ca68b2feb16cc8a2ddba0ad2b01c5cd84d')

test('audit 360 sealed SEARCH maps, every paid prefix, chronological choices and paired summaries',()=>{
  for(const dir of [archived,grid,series])eq(get(dir,'plan').split,'search')
  const summary=get(archived,'summary'),credits=get(archived,'weights')
  eq(digest(summary),'abba54dcf035974aabc7d32b9b0d6648e8c508d24af32d15c692fb9e8b9c9a53')
  eq(digest(credits),summary.model)
  const gridRows=get(grid,'test')
  eq(digest(gridRows),get(grid,'summary').test)
  const all=[]
  let chain=digest(get(archived,'grid-204'))
  for(let j=0;j<15;j++){
    const tag=j<6?'grid-'+(205+j):'series-'+(j-5)
    const source=j<6?gridRows.slice(j*108,(j+1)*108):get(series,'rows-'+(j-5))
    if(j>=6)eq(digest(source),get(series,'closed-'+(j-5)).rows)
    const seal=get(archived,tag),records=get(archived,'rows-'+tag)
    eq([seal.link,seal.rows,records.length],[chain,digest(records),24])
    chain=digest(seal)
    const byMap=Map.groupBy(source,t=>t.terrain)
    for(const r of records){
      const seats=byMap.get(r.terrain)
      eq(r.key,group(seats[0].c))
      eq(r.inputs.map(t=>t.b),seats.map((t,s)=>t.results[r.inputs[s].incumbent]))
      for(const mode of modes){
        const run=r.runs[mode]
        auditBill(r.inputs,run)
        eq(run.cap,r.old.reduce((s,v)=>s+v.cap,0))
        eq(pool(r.inputs,mode,(s,a,left)=>complete(seats[s].results[a],left)),run)
      }
      all.push(r)
    }
  }
  eq(chain,summary.link)
  eq(assess(all),summary.all)
  eq(new Set(all.map(t=>t.terrain)).size,360)
  // Remove every scored page from the final credits, leaving the 504
  // earlier maps. Rebuild choices chronologically before adding this map.
  const warm=structuredClone(credits)
  for(const r of all.toReversed()){
    const g=warm.groups[r.key]
    g.n--;warm.maps--
    for(const mode of modes){
      const v=r.runs[mode],points=v.hit+.1*v.rescue+.02*v.again
      g[mode]-=points
      warm.global[mode]-=points
    }
  }
  eq(warm.maps,504)
  for(const r of all){
    const g=warm.groups[r.key]
    const score=k=>warm.global[k]/(24+warm.maps)+g[k]/(9+g.n)
    const expected=['relay','even','value','rescue'].sort((a,b)=>score(b)-score(a))[0]
    eq([expected,policy(warm,r.key)],[r.selected,r.selected])
    feedback(warm,r.key,r.runs)
  }
  eq(warm.maps,864)
})
