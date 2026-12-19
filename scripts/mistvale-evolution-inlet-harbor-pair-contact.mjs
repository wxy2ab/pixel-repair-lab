// The first protected decision of a contact turn, before its actual
// command. The reference and the switched suffixes never enter matrix().
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as series} from './mistvale-evolution-inlet-contact-series.mjs'
import {observer} from './mistvale-evolution-inlet-contact-policy.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {root as budget} from './mistvale-evolution-inlet-ford-budget.mjs'
import {read as feed,paired} from './mistvale-evolution-inlet-ford-feed.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {matrix} from './mistvale-evolution-inlet-harbor-matrix.mjs'

const revision=version([...sources('mistvale-evolution-inlet-harbor-pair-contact.mjs')])
export const root=join(home,'..','inlet-harbor-pair-contact',revision)
const eq=assert.deepEqual,mark=(dir,k)=>digest(get(dir,k))
const has=name=>existsSync(join(root,name+'.json'))
const identify=t=>[t.i,t.seat,t.offset]
const last=297

// Offsets are zero-based global command counts, indexed by physical
// seat. null means an unavailable intervention, never the first turn.
export function first(M,mask,map,data,offsets,expected){
  eq(offsets.length,map.seats.length)
  const found=new Map(),wanted=new Map()
  for(const k of map.seats){
    const n=offsets[k]
    if(n===null)continue
    assert.ok(Number.isSafeInteger(n)&&n>=0&&n<data.trace.length&&!wanted.has(n),'Bad contact offset')
    eq(data.trace[n][0],k)
    wanted.set(n,k)
  }
  if(!wanted.size)return found
  const g=open(map.config),end=Math.max(...wanted.keys())
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(let n=0;n<=end;n++){
      const [k,r,a]=data.trace[n]
      eq([g.side,g.s.round],[k,r])
      if(wanted.has(n)){
        const prev=data.trace[n-1]
        assert.ok(!prev||prev[0]!==k||prev[1]!==r||prev[2].kind==='end','Contact inside an active turn')
        const v=g.view()
        v.config.seed=0
        eq([v.side,v.seat,v.round],[0,k,r])
        const x=mask.wrap(s=>({next:()=>{
          const x=matrix(M,s)
          if(expected){
            const row=expected[k],q=observer(M)(s)
            eq([row.seat,row.contact.offset,row.contact.round,q?.x],[k,n,r,row.contact.x])
            eq(q.proposals,Object.fromEntries(Object.entries(row.first)
              .filter(([,t])=>t.offset===n).map(([arm,t])=>[arm,t.action])))
          }
          return x
        }}))(v).next(v)
        found.set(k,{x,offset:n,prefix:digest(data.trace.slice(0,n))})
      }
      if(n<end)assert.ok(g.act(a))
    }
    eq(found.size,wanted.size)
    return found
  }finally{g.dispose()}
}

function panel(){
  const proof=get(budget,'summary'),b=get(budget,'plan'),rows=get(budget,'rows')
  eq([digest(b),b.split,digest(rows),rows.length],[proof.plan,'search',proof.rows,891])
  const grouped=Map.groupBy(rows,r=>r.i),indices=[...grouped.keys()]
  const source=get(series,'plan')
  eq([source.split,indices.length,indices],['search',last,source.jobs.slice(0,last).map(j=>j.map.i)])
  eq(new Set([...grouped.values()].map(rs=>rs[0].terrain)).size,last)
  const plan={revision,split:'search',engine:environment(),source:digest(source),budget:digest(proof),
    indices,feed:[1,33],seats:rows.length,window:'Before the first proposed intervention, no selection by outcome'}
  return {plan,grouped}
}

function collect(M,mask,i,labels,inputs){
  const dir=join(series,String(i)),records=get(dir,'rows'),key=mark(dir,'plan')
  const {map,base,link}=context(i,0)
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&map.config.victory==='leaders')
  eq([labels.map(t=>t.seat),inputs.map(identify),records.map(t=>[t.i,t.seat])],
    [map.seats,labels.map(identify),map.seats.map(k=>[i,k])])
  for(const k of map.seats){
    const t=labels[k],row=records[k],u=inputs[k]
    eq([t.base,t.terrain,t.players,t.offset,t.b,row.links,row.results],
      [link,map.terrain,map.players,row.contact?.offset??null,terminal(base,k),u.links,u.results])
    eq([u.links.base,u.results.base],[link,t.b])
    paired(row,base,arm=>verified(dir,key,map,k,arm))
  }
  const result=first(M,mask,map,base,labels.map(t=>t.offset),records)
  const rows=map.seats.map(seat=>({i,seat,...(result.get(seat)??{x:null,offset:null,prefix:null})}))
  return rows
}

function checked(rows,labels,schema){
  eq(rows.map(identify),labels.map(identify))
  for(const t of rows){
    if(t.offset===null)eq([t.x,t.prefix],[null,null])
    else{
      eq(Object.keys(t.x),schema)
      assert.ok(t.x.round>=1&&Object.values(t.x).every(Number.isFinite))
      assert.match(t.prefix,/^[a-f0-9]{64}$/)
    }
  }
}

function readMap(j,plan,labels){
  const item=get(root,'map-'+(j+1)),{rows}=item
  const i=plan.indices[j],chain=j?mark(root,'map-'+j):digest(plan)
  const schema=has('features')?get(root,'features'):null
  eq([item.j,item.i,item.chain,item.source,item.hash],
    [j,i,chain,mark(series,'map-'+(j+1)),digest(rows)])
  eq(item.schema,rows.some(t=>t.x)?digest(schema):null)
  checked(rows,labels,schema)
  return rows
}

export function read(i){
  const {plan,grouped}=panel()
  eq(plan,get(root,'plan'))
  if(i!==undefined){
    assert.ok(grouped.has(i),'Not a contact SEARCH map')
    return readMap(plan.indices.indexOf(i),plan,grouped.get(i))
  }
  const rows=plan.indices.flatMap((id,j)=>readMap(j,plan,grouped.get(id)))
  eq(rows,get(root,'rows'))
  eq(get(root,'summary'),summary(plan,rows))
  return rows
}

function summary(plan,rows){
  const count=f=>rows.filter(t=>t.x&&f(t.x)).length
  return {plan:digest(plan),chain:mark(root,'map-'+last),features:mark(root,'features'),hash:digest(rows),
    seats:rows.length,contacts:count(()=>true),shots:count(x=>x.own_shots>0),gear:count(x=>x.own_gear>0),
    exposed:count(x=>x.own_exposed>0)}
}

export function run(mode,limit=last){
  assert.ok(['--run','--verify'].includes(mode)&&Number.isSafeInteger(limit)&&limit>0&&limit<=last)
  const verify=mode==='--verify',{plan,grouped}=panel()
  const unlock=verify?()=>{}:lock(root)
  let M,mask,undo
  try{
    console.log(JSON.stringify({root,pid:process.pid,mode,limit}))
    save(root,'plan',plan,verify)
    let chain=digest(plan),inputs
    const all=[]
    for(const [j,i] of plan.indices.slice(0,limit).entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      if(j%9===0)inputs=Map.groupBy(feed(j/9+1),t=>t.i)
      const name='map-'+(j+1),labels=grouped.get(i)
      if(verify||!has(name)){
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        const rows=collect(M,mask,i,labels,inputs.get(i))
        const first=rows.find(t=>t.x),schema=first?Object.keys(first.x):null
        checked(rows,labels,schema)
        if(schema)save(root,'features',schema,verify)
        const source=mark(series,name)
        save(root,name,{j,i,chain,source,schema:schema?digest(schema):null,hash:digest(rows),rows},verify)
      }
      all.push(...readMap(j,plan,labels))
      chain=mark(root,name)
      if(j<3||(j+1)%9===0)console.log(JSON.stringify({maps:j+1,i,seats:all.length,contacts:all.filter(t=>t.x).length,chain}))
    }
    if(limit===last){
      const result=summary(plan,all)
      save(root,'rows',all,verify)
      save(root,'summary',result,verify)
      console.log(JSON.stringify(result))
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2],Number(process.argv[3]??last))
}
