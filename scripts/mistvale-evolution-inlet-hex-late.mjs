// Continue the sealed 7–14 SEARCH series on the same baseline commands.
// There is no actor, rollout or policy selection in this extractor.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {home,grid,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {observe} from './mistvale-evolution-inlet-corridor-view.mjs'
import {families,vector} from './mistvale-evolution-inlet-hex-vector.mjs'

const eq=assert.deepEqual
const anchor=join(home,'corridor-danger','642a5d325aab960149072355a441be918f27df25ef959e321a9a9ebd7e0f4bdd')
const base='08e223c2bf2c717a9982a4d66ff89d9cc7884371cdaa86e9c6988f119280db75'
const files=['v138-ffa','free-for-all',...['role-matrix','detach-lanes','delta-parity','cairn-public','known-forts',
  ...['sight','bastion-field','bastion-sense','early-threat-policy','corridor-view','corridor-path','purse-data','hex-vector','hex-late']
    .map(n=>'inlet-'+n)].map(n=>'evolution-'+n)]
const revision=digest(files.map(f=>readFileSync(new URL('./mistvale-'+f+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'../inlet-hex-late',revision)
const plan={revision,split:'search',source:base,from:184,to:210,trainEnd:200,selectEnd:204,window:[15,22],
  labels:'Include own end and stop before next activation, death or game end. Preserve empty maps.'}

export function creditEnd(p,action,events,aliveNow){
  if(action.kind==='attack'&&action.target===p.id)p.orders++
  for(const e of events)if(e.target===p.id&&e.damage>0){
    assert.ok(e.kind==='strike'||e.kind==='skill')
    p.damage+=e.damage
    p[e.kind==='skill'?'skills':'strikes']++
  }
  if(!aliveNow)p.killed=1
}
function replay(M,mask,open,map,data){
  const g=open(map.config),points=[],pending=new Map(),sameEnd=[]
  try{
    eq([map.config.victory,map.terrain,data.combat,data.repairs,digest(M.mapOf(g.view()).tiles)],
      ['leaders',data.terrain,g.s.rng>>>0,[],map.terrain])
    for(const [offset,[seat,round,action]] of data.trace.entries()){
      eq([g.side,g.s.round],[seat,round])
      pending.delete(seat)
      if(round>=15&&round<=22&&action.kind==='end'){
        const v=g.view()
        v.config.seed=0
        const lord=v.units.find(t=>t.type==='leader'&&!t.side&&t.hp>0)
        assert.ok(lord)
        const x=mask.wrap(frame=>({next:()=>observe(M,frame)}))(v).next(v)
        assert.ok(x)
        const p={i:map.i,seat,round,offset,id:lord.id,x,damage:0,strikes:0,skills:0,orders:0,killed:0}
        points.push(p)
        pending.set(seat,p)
      }
      const events=g.act(action)
      assert.ok(events)
      for(const [k,p] of pending){
        const live=g.s.units.some(t=>t.id===p.id&&t.hp>0)
        creditEnd(p,action,events,live)
        if(k===seat&&(p.damage||p.killed))sameEnd.push({seat,round,offset,id:p.id,damage:p.damage,killed:p.killed})
        if(!live)pending.delete(k)
      }
    }
    eq(g.result(),data.result)
    for(const seat of map.seats){
      const last=data.trace.findLast(([s])=>s===seat)
      const expected=data.result.outAt[seat]!==null&&last[2].kind==='end'&&last[1]>=15&&last[1]<=22
      eq(points.filter(t=>t.seat===seat&&t.killed).length,+expected)
    }
    return {points,sameEnd}
  }finally{g.dispose()}
}
function generate(index,M,mask,open,artifact,engine){
  const s=get(anchor,'summary'),p=get(anchor,'batch-'+index)
  eq([digest(s),digest(p),p.grid,p.index,p.rows.length],[base,s.pages[index-184],get(grid,'batch-'+index),index,12])
  const dir=join(grid,String(index),p.grid.grid),source=get(dir,'plan')
  eq([digest(source),source.index,source.config.split],[p.grid.grid,index,'search'])
  const receipts=[],rows=[]
  for(const {i,terrain,players} of p.rows){
    const map=source.maps.find(t=>t.i===i),j=source.tasks.findIndex(t=>t.i===i)
    const task=source.tasks[j].items.find(t=>t.arm==='base')
    const {one,link,receipt}=artifact({plan:source,grid:p.grid.grid,dir},j,'base')
    const {data}=one
    eq([map.terrain,map.players,task.from,task.link,receipt.n,receipt.hash,receipt.repairs],
      [terrain,players,'base',link,data.trace.length,data.hash,0])
    const {points,sameEnd}=replay(M,mask,open,map,data)
    receipts.push({i,link,trace:data.hash,n:data.trace.length,sameEnd})
    rows.push({i,terrain,players,points})
  }
  return {revision,index,engine,grid:p.grid,early:s.pages[index-184],receipts,hash:digest(rows),rows}
}
function checkPage(page,index,engine,expected){
  eq([page.index,page.revision,page.engine,page.early,page.rows.length,page.hash],
    [index,revision,engine,expected,12,digest(page.rows)])
  for(const [j,g] of page.rows.entries()){
    const r=page.receipts[j]
    eq([r.i,new Set(g.points.map(t=>t.round+'/'+t.seat)).size],[g.i,g.points.length])
    for(const p of g.points){
      eq([p.i,p.round,p.x.base.players],[g.i,p.x.base.round,g.players])
      assert.ok(p.round>=15&&p.round<=22&&p.seat>=0&&p.seat<g.players&&p.offset<r.n)
      assert.ok(p.damage>=0&&Number.isFinite(p.damage)&&[0,1].includes(p.killed))
      assert.equal(p.damage>0,p.strikes+p.skills>0)
      for(const kind of families)assert.ok(vector(kind,p.x).every(Number.isFinite))
    }
  }
}
function totals(rows){
  const xs=rows.flatMap(g=>g.points)
  return {maps:rows.length,nonempty:rows.filter(t=>t.points.length).length,points:xs.length,
    hurt:xs.filter(t=>t.damage>0).length,killed:xs.filter(t=>t.killed).length}
}
function collect(pages,engine){
  const rows=pages.flatMap(p=>p.rows)
  eq([new Set(rows.map(r=>r.i)).size,new Set(rows.map(r=>r.terrain)).size],[rows.length,rows.length])
  return {plan:digest(plan),engine,pages:pages.map(digest),all:totals(rows),
    sameEnd:pages.flatMap(p=>p.receipts).flatMap(r=>r.sameEnd).length,
    sides:Object.fromEntries([2,3,4].map(n=>[n,totals(rows.filter(t=>t.players===n))]))}
}
export function readLate(){
  const s=get(root,'summary'),early=get(anchor,'summary')
  eq([get(root,'plan'),digest(early),s.pages.length],[plan,base,27])
  const pages=s.pages.map((key,j)=>{
    const index=184+j,p=get(root,'batch-'+index)
    eq(digest(p),key)
    checkPage(p,index,s.engine,early.pages[j])
    return p
  })
  eq(collect(pages,s.engine),s)
  const groups=pages.map(t=>t.rows)
  return {source:digest(s),train:groups.slice(0,17).flat(),cal:groups.slice(17,21).flat(),test:groups.slice(21).flat()}
}
export function status(){
  const pages=[]
  for(let i=184;i<=210&&existsSync(join(root,'batch-'+i+'.json'));i++)pages.push(get(root,'batch-'+i))
  return {root,running:alive(root),pages:pages.length,done:existsSync(join(root,'summary.json')),stats:totals(pages.flatMap(p=>p.rows))}
}
export async function run(limit=210,verify=false){
  assert.ok(Number.isInteger(limit)&&limit>=184&&limit<=210)
  const {lock}=await import('./train-mistvale-v13-auto.mjs')
  const release=lock(root)
  let undo,mask
  try{
    const {open}=await import('./mistvale-v138-ffa.mjs')
    const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
    const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
    const {protectedView}=await import('./mistvale-evolution-inlet-sight.mjs')
    const {artifact}=await import('./mistvale-evolution-inlet-grid-snap.mjs')
    const {environment}=await import('./mistvale-evolution-jobs.mjs')
    const engine=environment(),M=native(),pages=[],early=get(anchor,'summary')
    eq(digest(early),base)
    undo=installKnownForts(M)
    mask=protectedView(M)
    save(root,'plan',plan,verify)
    console.log(root)
    for(let index=184;index<=limit;index++){
      const key='batch-'+index,done=existsSync(join(root,key+'.json'))
      if(!done&&!verify&&existsSync(join(root,'STOP')))return
      const p=done&&!verify?get(root,key):generate(index,M,mask,open,artifact,engine)
      checkPage(p,index,engine,early.pages[index-184])
      save(root,key,p,done||verify)
      pages.push(p)
      console.log(JSON.stringify({index,...totals(p.rows)}))
    }
    if(limit===210){
      const end=collect(pages,engine)
      eq([end.all.maps,end.sides[2].killed,end.sides[3].killed,end.sides[4].killed],[324,39,89,113])
      save(root,'summary',end,verify)
      console.log(JSON.stringify({source:digest(end),...end.all,sides:end.sides,sameEnd:end.sameEnd}))
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  const [last='210',flag='--run']=process.argv.slice(2)
  if(last==='--status')console.log(status())
  else if(last==='--check')console.log(readLate().source)
  else{
    assert.ok(['--run','--verify'].includes(flag))
    await run(Number(last),flag==='--verify')
  }
}
