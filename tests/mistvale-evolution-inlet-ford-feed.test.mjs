import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {setPriority,constants} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {root,pages,range,paired,read,started,closed,ready}=await import('../scripts/mistvale-evolution-inlet-ford-feed.mjs')
const {get,digest}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const {terminal}=await import('../scripts/mistvale-evolution-fork-play.mjs')
const eq=assert.deepEqual

test('all pages have disjoint contiguous map ranks, including the reduced final page',()=>{
  let maps=0,seats=0
  for(let b=1;b<=pages;b++){
    const p=range(b)
    eq(p.first,maps+1)
    maps=p.last
    seats+=p.seats
    if(b===30)eq([maps,seats],[270,810])
  }
  eq([maps,seats,range(36)],[323,969,{first:316,last:323,seats:24}])
  for(const invalid of [0,1.5,37,'1'])assert.throws(()=>range(invalid))
})

function example(){
  const hit={kind:'attack',id:2,target:5},wait={kind:'end'},before=[1,1,wait]
  const trace=[before,[0,2,hit]],hash=createHash('sha256').update(trace.map(t=>JSON.stringify(t)+'\n').join('')).digest('hex')
  const data={hash,trace,repairs:[],combat:13,terrain:'map',result:{winner:0,losses:[1,2],rounds:2,commands:[1,1]}}
  const original={combat:13,terrain:'map',trace:[structuredClone(before),[0,2,wait]]}
  const one={data,calls:[null,null],orders:[[{offset:1,round:2,action:hit}],[]],observations:[]}
  const receipt={hash,n:2,orderCount:0,repairs:0,windows:null}
  const first={focus:{offset:1,action:hit},early:{offset:1,action:hit}}
  const base={win:false},focus=terminal(data,0)
  const row={seat:0,contact:{offset:1,round:2},first,alias:{paired:'base',early:'focus'},
    links:{base:'A',focus:'B',paired:'A',early:'B'},results:{base,focus,paired:base,early:focus}}
  const load=arm=>{assert.equal(arm,'focus');return {one,receipt,link:'B'}}
  return {row,original,load,one,receipt}
}
test('aliases must match the shared trace and label, including non-interventions',()=>{
  const {row,original,load}=example()
  paired(row,original,load)
  for(const change of [r=>r.links.paired='B',r=>r.results.early=r.results.base,r=>r.alias.early='base',
    r=>r.first.early.action={kind:'end'},r=>r.contact.offset=0]){
    const copy=structuredClone(row)
    change(copy)
    assert.throws(()=>paired(copy,original,load))
  }
})
test('another prefix, combat seed, invalid order, repair or receipt cannot be paired',()=>{
  for(const change of [t=>t.original.trace[0][2].kind='move',t=>t.original.combat++,
    t=>t.receipt.n++,t=>t.receipt.orderCount++,t=>t.one.data.repairs.push({}),
    t=>t.one.orders[0][0].round++,t=>t.one.data.hash='different']){
    const t=example()
    change(t)
    assert.throws(()=>paired(t.row,t.original,t.load))
  }
})
test('sealed first page contains every seat and only finite public features or nulls',()=>{
  eq([started(1),closed(1),ready(1)],[true,true,true])
  const rows=read(1),stamp=get(root,'page-1')
  eq([rows.length,new Set(rows.map(t=>t.terrain)).size,stamp.contacts,stamp.fields.length],[27,9,23,64])
  eq([stamp.hash,stamp.chain],[digest(rows),digest(get(root,'plan'))])
  eq(stamp.hash,'d49514143d6777306489dfdeefe00421a1b185c73c92ff8e1564e44b3e95434c')
  for(const t of rows){
    if(!t.x){
      eq([t.z,t.offset,t.alias],[null,null,{focus:'base',paired:'base',early:'base'}])
      continue
    }
    eq(t.x.players,t.players)
    eq(Object.keys(t.z),stamp.fields)
    assert.ok(Object.values(t.z).every(Number.isFinite))
    for(const forbidden of ['winner','win','links','results','terrain','i','alias','offset'])assert.ok(!(forbidden in t.z))
    for(const [k,from] of Object.entries(t.alias))eq([t.links[k],t.results[k]],[t.links[from],t.results[from]])
  }
})
test('the first 270 maps and all subsequent sealed pages keep whole maps together',()=>{
  const groups=new Set(),fields=get(root,'page-1').fields
  let count=0,upstream=get(root,'plan').source,chain=digest(get(root,'plan'))
  for(let b=1;b<=pages;b++){
    if(b>30&&!ready(b))break
    const rows=read(b),stamp=get(root,'page-'+b)
    eq([stamp.b,stamp.seats,stamp.fields,stamp.start,stamp.chain],[b,range(b).seats,fields,upstream,chain])
    assert.equal(stamp.contacts,rows.filter(t=>t.x).length)
    for(const [terrain,group] of Map.groupBy(rows,t=>t.terrain)){
      assert.ok(!groups.has(terrain))
      groups.add(terrain)
      eq(group.map(t=>t.seat),Array.from({length:group[0].players},(_,j)=>j))
      for(const row of group){
        eq(row.x===null,row.z===null)
        if(!row.x)eq(row.alias,{focus:'base',paired:'base',early:'base'})
        for(const [k,from] of Object.entries(row.alias)){
          eq(row.links[k],row.links[from])
          eq(row.results[k],row.results[from])
        }
      }
    }
    count+=rows.length
    upstream=stamp.end
    chain=digest(stamp)
    if(b===30)eq([groups.size,count],[270,810])
    if(b===pages)eq([groups.size,count],[323,969])
  }
})
