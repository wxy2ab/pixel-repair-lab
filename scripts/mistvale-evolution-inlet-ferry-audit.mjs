// SEARCH-only readback. Re-execute the recorded actions, never launch a
// controller, and require the receipts and rolling learner to agree exactly.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as sleep} from 'node:timers/promises'
import {digest,get,home,save,grid,alive} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
export function disjoint(main,extra,first,second){
  eq(Object.keys(main),first.map(q=>q.name))
  eq(Object.keys(extra),second.map(q=>q.name))
  const trials={...main,...extra}
  assert.equal(Object.keys(trials).length,first.length+second.length)
  return trials
}

export function forkSeal(pack,request){
  eq(pack.request,request)
  eq(pack.seal,digest([request,pack.one,pack.receipt]))
  return pack.seal
}

export function groups(b,trials){
  const byHash=new Map()
  for(const [name,y] of [['base',b],...Object.entries(trials).map(([name,t])=>[name,t.y])]){
    if(!byHash.has(y.hash))byHash.set(y.hash,{y,names:[]})
    const g=byHash.get(y.hash)
    eq(y,g.y)
    g.names.push(name)
  }
  const all=[...byHash.values()],alternatives=all.slice(1)
  return {trials:Object.keys(trials).length,distinct:alternatives.length,
    noChange:all[0].names.length-1,wins:alternatives.filter(g=>g.y.win).length,
    rescued:!b.win&&alternatives.some(g=>g.y.win),
    polished:b.win&&alternatives.some(({y})=>better(b,y)),duplicates:all.filter(g=>g.names.length>1)}
}
const better=(b,y)=>y.win&&(!b.win||y.rounds<=b.rounds&&y.losses<=b.losses&&
    (y.rounds<b.rounds||y.losses<b.losses))

// Independently rebuild the cheapest non-anticipatory prefix bill. A cap
// that is exhausted while extending a prefix buys no suffix or outcome.
export function ledger(row,order,starts){
  const {b,trials,offset}=row,cap=b.actions*2,log=[],best=[]
  eq([...order].sort(),Object.keys(trials).sort())
  let spent=0,through=0,top=b
  for(const name of order){
    if(spent===cap)break
    const start=starts[name],cut=start===1?0:offset[start]
    const need=Math.max(0,cut-through),prefix=Math.min(need,cap-spent)
    const y=trials[name].y,n=y.actions-cut
    assert.ok(Number.isSafeInteger(n)&&n>0&&cut>=0&&cut<b.actions)
    const paid=Math.min(n,cap-spent-prefix)
    let status='cap'
    if(paid===n){
      status=better(top,y)?'hit':'miss'
      if(status==='hit'){best.push(name);top=y}
    }
    log.push({name,prefix,paid,status})
    spent+=prefix+paid
    through+=prefix
  }
  assert.ok(spent<=cap)
  return {spent,best,log}
}

async function libraries(){
  const coach=await import('./mistvale-evolution-inlet-ferry-coach.mjs')
  const panel=await import('./mistvale-evolution-inlet-ferry-panel.mjs')
  const extra=await import('./mistvale-evolution-inlet-ferry-extension.mjs')
  const choices=await import('./mistvale-evolution-inlet-ferry-lineup.mjs')
  const learn=await import('./mistvale-evolution-inlet-ferry-learn.mjs')
  const {version,packed}=await import('./mistvale-evolution-jobs.mjs')
  const {native,check,sources}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const revision=version([import.meta.url,...sources('mistvale-evolution-inlet-ferry-coach.mjs')])
  const root=join(home,'ferry-audit',revision)
  const {verified}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {lock}=await import('./train-mistvale-v13-auto.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const {protectedView}=await import('./mistvale-evolution-inlet-sight.mjs')
  const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
  const {artifact}=await import('./mistvale-evolution-inlet-grid-snap.mjs')
  return {revision,root,coach,panel,extra,choices,learn,packed,native,check,verified,lock,terminal,
    protectedView,installKnownForts,artifact}
}

function reference(lib,map){
  const {index,i,seats}=map
  assert.ok(index>=184&&index<=210&&(index<201||index>204))
  assert.ok(map.config.townLimits.actions>0&&map.config.seed>0&&map.config.seed<0x80000000)
  eq([map.players,map.config.victory,seats],[2,'leaders',[0,1]])
  const stamp=get(grid,'batch-'+index).grid,dir=join(grid,String(index),stamp)
  const plan=get(dir,'plan')
  eq([digest(plan),plan.index,plan.config.split],[stamp,index,'search'])
  eq(plan.maps.find(m=>m.i===i),map)
  const refs=seats.map(k=>{
    const j=plan.tasks.findIndex(t=>t.i===i&&t.seat===k)
    assert.ok(j>=0)
    return lib.artifact({plan,grid:stamp,dir},j,'base')
  })
  eq(refs[0].link,refs[1].link)
  return refs[0]
}

function receipt(lib,M,map,seat,item,base,cut=0){
  const {one}=item,{data}=one
  eq([data.terrain,data.combat,data.repairs],[map.terrain,base.combat,[]])
  eq(data.trace.slice(0,cut),base.trace.slice(0,cut))
  for(const [k,events] of one.orders.entries()){
    if(k!==seat)eq(events,[])
    for(const e of events){
      assert.ok(e.offset>=cut&&e.stage.startsWith('command/'))
      eq(data.trace[e.offset],[k,e.round,e.action])
    }
  }
  for(const event of one.observations)assert.ok(event.offset>=cut)
  eq(lib.check(M,map,one,seat),item.receipt)
}

function alternatives(lib,M,map,k,ref,opening,protocol){
  const {i,terrain}=map,{actions,extra}=lib.choices,offset=opening.offsets[k]
  const base=ref.one.data,link=ref.link,b=lib.terminal(base,k)
  const trials={},copies={base:digest(ref.one)}
  for(const spec of actions){
    const {start,name}=spec,addition=extra.includes(spec),key=addition?protocol.more:protocol.source
    const dir=join((addition?lib.extra:lib.panel).root,String(i)),cut=offset[start]
    assert.equal(cut,base.trace.findIndex(([s,r])=>s===k&&r===start))
    let item,seal
    if(start===1){
      item=lib.verified(dir,key,map,k,name)
      seal=item.link
    }else{
      item=lib.packed(join(dir,'forks',[i,k,name].join('-')+'.json.gz'))
      seal=forkSeal(item,digest([key,i,terrain,link,k,name,spec,cut]))
    }
    const depart=spec.depart??start
    const first=base.trace.findIndex(([s,r])=>s===k&&r===depart)
    receipt(lib,M,map,k,item,base,first<0?base.trace.length:first)
    const {one}=item
    trials[name]={y:lib.terminal(one.data,k),seal,commands:one.orders[k].length,...(addition?{offset:cut}:{})}
    copies[name]=digest(one)
  }
  return {copies,row:{i,seat:k,terrain,b,link,x:opening.positions[k],offset,trials}}
}

function totals(records){
  const fields=['trials','distinct','noChange','wins','rescued','polished']
  const counts=Object.fromEntries(fields.map(field=>[field,records.reduce((n,t)=>n+Number(t[field]),0)]))
  const pairs={}
  for(const record of records)for(const {names} of record.duplicates){
    for(let j=0;j<names.length;j++)for(let k=j+1;k<names.length;k++){
      const key=names[j]+'/'+names[k]
      pairs[key]=(pairs[key]??0)+1
    }
  }
  return {seats:records.length,...counts,repeated:counts.trials-counts.distinct-counts.noChange,pairs}
}

const has=(dir,key)=>existsSync(join(dir,key+'.json'))
function expect(dir,label,value){
  const read=get(dir,label)
  eq(read,value,label+' does not match reconstructed data')
  eq(digest(read),digest(value),label+' changed serialization')
}

export async function run(mode,limit){
  assert.ok(['run','follow','verify'].includes(mode))
  const lib=await libraries(),{root,revision,panel,extra,coach,choices,learn,lock}=lib
  const verify=mode==='verify',follow=mode==='follow'
  const input=panel.setup(),addition=extra.schedule(input),protocol=coach.protocol(input)
  expect(panel.root,'plan',input)
  expect(extra.root,'plan',addition)
  expect(coach.root,'plan',protocol)
  const {maps}=input,main=input.actions,more=addition.extra
  eq(choices.actions,main.concat(more))
  if(limit===undefined){
    limit=maps.length
    if(mode==='run')while(limit&&!has(coach.root,'done-'+(limit-1)))limit--
  }
  assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=maps.length)
  const plan={revision,split:'search',panel:digest(input),extension:digest(addition),coach:digest(protocol),
    count:maps.length,identity:'i/seat/trace hash, exclude base, charge all attempted arms'}
  eq([protocol.source,protocol.more],[plan.panel,plan.extension])
  const unlock=verify?()=>{}:lock(root)
  let mask,undo,chain=plan.coach,audit=digest(plan)
  const starts=Object.fromEntries(choices.actions.map(t=>[t.name,t.start]))
  const summary=[],stamps=[],history=[],records=[]
  const stopped=()=>!verify&&existsSync(join(root,'STOP'))
  async function wait(dir,label){
    while(!has(dir,label)){
      assert.ok(follow&&alive(dir),'Missing upstream '+join(dir,label))
      await sleep(5000)
      if(stopped())return false
    }
    return true
  }
  try{
    console.log(JSON.stringify({root,mode,limit,pid:process.pid}))
    save(root,'plan',plan,verify)
    const M=lib.native()
    undo=lib.installKnownForts(M)
    mask=lib.protectedView(M)
    for(const [j,map] of maps.slice(0,limit).entries()){
      if(stopped()||!await wait(coach.root,'done-'+j))return
      const {i,seats}=map,dir=join(coach.root,String(i)),src=join(panel.root,String(i))
      const model=learn.train(history,+(map.config.mode==='city'))
      expect(dir,'model',{key:plan.coach,chain,j,i,model})
      const ref=reference(lib,map),base=ref.one.data
      receipt(lib,M,map,null,ref,base)
      const opening={key:plan.panel,j,i,...panel.observe(M,mask,map,base)}
      expect(src,'opening',opening)
      const pred=seats.map(k=>learn.predict(model,opening.positions[k],lib.terminal(base,k)))
      const ticket={chain,model:digest(model),opening:digest(opening),pred}
      expect(dir,'proposal',ticket)
      const mainRows=seats.map(k=>get(src,'seat-'+k)),supplement=get(extra.root,'map-'+j)
      const stamp={key:plan.panel,j,i,opening:digest(opening),rows:digest(mainRows)}
      expect(panel.root,'map-'+j,stamp)
      const extraRows=[],rows=[],distinct=[],sample=[]
      for(const k of seats){
        const prior=mainRows[k],side=supplement.rows[k]
        const trials=disjoint(prior.trials,side.trials,main,more)
        const {row,copies}=alternatives(lib,M,map,k,ref,opening,protocol)
        eq({...prior,trials},row)
        extraRows.push({i,seat:k,link:ref.link,trials:side.trials})
        rows.push(row)
        const result=learn.assess(row,pred[k])
        for(const [rule,order] of Object.entries(pred[k].orders)){
          eq(result.runs[rule],ledger(row,order,starts))
        }
        let live=null
        if(model.gate.player!=='base'){
          const item=lib.verified(dir,digest(ticket),map,k,'auto')
          receipt(lib,M,map,k,item,base)
          eq(lib.terminal(item.one.data,k),result.results.auto)
          eq(digest(item.one),copies[pred[k].routes.auto],'Actual chosen play differs from precomputed arm')
          live=item.link
        }else eq(result.results.auto,row.b)
        sample.push({...result,live,training:learn.examples(row,pred[k])})
        distinct.push({i,seat:k,...groups(row.b,row.trials)})
      }
      eq(supplement,{key:plan.extension,j,i,rows:extraRows})
      stamps.push(digest(supplement))
      summary.push(...mainRows)
      history.push(...sample)
      const page={chain,j,i,ticket:digest(ticket),source:digest(rows),sample,report:learn.report(history)}
      expect(coach.root,'done-'+j,page)
      chain=digest(page)
      records.push(...distinct)
      const proof={audit,j,i,coach:chain,panel:digest(stamp),extension:stamps[j],distinct,total:totals(records)}
      save(root,'done-'+j,proof,verify)
      audit=digest(proof)
      const {trials,distinct:changed,noChange,repeated,rescued,polished}=proof.total
      console.log(JSON.stringify({done:j+1,i,trials,changed,noChange,repeated,rescued,polished,audit}))
    }
    if(limit===maps.length){
      for(const dir of [panel.root,extra.root,coach.root])if(!await wait(dir,'summary'))return
      expect(panel.root,'rows',summary)
      expect(panel.root,'summary',{key:plan.panel,rows:digest(summary),count:summary.length,games:summary.length*main.length})
      expect(extra.root,'summary',{key:plan.extension,all:stamps})
      const models=[0,1].map(k=>learn.train(history,k))
      expect(coach.root,'models',models)
      const reports=[learn.report(history),...[0,1].map(k=>learn.report(history.filter(t=>t.city===k)))]
      const result={key:plan.coach,chain,models:digest(models),rows:history.length,reports}
      expect(coach.root,'summary',result)
      save(root,'summary',{key:digest(plan),audit,coach:digest(result),total:totals(records),reports},verify)
    }
    return {root,audit,chain,total:totals(records)}
  }finally{mask?.close();undo?.();unlock()}
}

if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.replace(/^--/,''),process.argv[3]===undefined?undefined:Number(process.argv[3]))
}
