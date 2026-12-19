// Immutable SEARCH-only audit. Replay commands exactly once. Compare
// historical end-of-activation labels with same-end reactions included.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {readIndex,replay} from './mistvale-evolution-inlet-bastion-index.mjs'
import {home,grid,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {credit} from './mistvale-evolution-inlet-corridor-round.mjs'

const eq=assert.deepEqual
const danger='642a5d325aab960149072355a441be918f27df25ef959e321a9a9ebd7e0f4bdd'
const gaps='18cec9bf3fae286c2de1718ae02b9a44e0c3edf4de25423806c02f714a268165'
const pins={
  danger:'08e223c2bf2c717a9982a4d66ff89d9cc7884371cdaa86e9c6988f119280db75',
  gaps:'f9477b464be7f695e5145f11523f07c6189ef9f0c872eb10e6d9b35b16d287c9',
  index:'098f6b7ecae3a136b38928f60073876eca34ce18adc64bf4142cab8473a088cd'
}
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
export const root=join(home,'..','inlet-corridor-boundary',revision)
function* dangerCases(){
  const folder=join(home,'corridor-danger',danger)
  const plan=get(folder,'plan'),end=get(folder,'summary')
  eq([digest(end),digest(plan),plan.split,plan.window,plan.revision],[pins.danger,end.plan,'search',[7,14],danger])
  for(let index=184;index<=210;index++){
    const page=get(folder,'batch-'+index),dir=join(grid,String(index),page.grid.grid)
    eq([digest(page),digest(page.rows),page.grid,page.rows.length],
      [end.pages[index-184],page.hash,get(grid,'batch-'+index),12])
    const source=get(dir,'plan')
    eq([digest(source),source.index,source.config.split],[page.grid.grid,index,'search'])
    for(const {i,players,terrain,points} of page.rows){
      const map=source.maps.find(t=>t.i===i),j=source.tasks.findIndex(t=>t.i===i)
      const task=source.tasks[j].items.find(t=>t.arm==='base')
      eq([map.terrain,map.players,task.from],[terrain,players,'base'])
      const {one,receipt,link}=artifact({plan:source,grid:page.grid.grid,dir},j,'base')
      eq([receipt.n,receipt.hash,receipt.repairs],[one.data.trace.length,one.data.hash,0])
      yield {map,link,points,data:one.data}
    }
  }
}
function* gapCases(){
  const d=join(home,'corridor-gaps',gaps),p=get(d,'plan'),end=get(d,'summary'),rows=get(d,'rows')
  const db=readIndex(6,pins.index)
  eq([digest(p),p.split,p.key,digest(rows),digest(end),rows.length,db.summary.complete],
    [gaps,'search',pins.index,p.rows,pins.gaps,end.all.n,true])
  const groups=Map.groupBy(rows,r=>r.i)
  for(const r of db.records.filter(r=>r.seat===0)){
    const t=r.attempts[0]
    eq([t.ref.arm,t.ref.actor],['base',null])
    const {data}=replay(r,t)
    yield {map:r.map,link:t.link,data,points:groups.get(r.i)??[]}
    groups.delete(r.i)
  }
  eq(groups.size,0)
}
const fields=({damage,strikes,skills,killed,orders})=>({damage,strikes,skills,killed,orders})
const track=(seat,id)=>({seat,id,damage:0,strikes:0,skills:0,killed:0,orders:0})
function total(){
  return {maps:0,commands:0,allEnds:0,allOwnHits:0,allOwnDeaths:0,points:0,
    ownHits:0,ownDamage:0,ownDeaths:0,hurt:0,killed:0,extraHurt:0,extraKilled:0,changed:0}
}
// Independent of the historical helper so filtering errors do not
// silently propagate. "end" can include a neutral attack on the issuer.
function updated(p,action,events,alive){
  if(action.kind==='attack'&&action.target===p.id)p.orders++
  for(const e of events){
    if(e.target!==p.id||!(e.damage>0))continue
    assert.ok(e.kind==='strike'||e.kind==='skill')
    p.damage+=e.damage
    p[e.kind==='skill'?'skills':'strikes']++
  }
  if(!alive)p.killed=1
}
function audit(M,{map,link,points,data},from,to){
  const g=open(map.config),s=total(),windows=[],legacy=new Map(),full=new Map(),cases=[]
  try{
    eq([map.config.victory,map.terrain,data.combat,data.repairs,digest(M.mapOf(g.view()).tiles)],
      ['leaders',data.terrain,g.s.rng>>>0,[],map.terrain])
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
    s.maps=1
    const h=createHash('sha256'),alive=id=>g.s.units.some(u=>u.id===id&&u.hp>0)
    for(const [offset,a] of data.trace.entries()){
      const [seat,round,action]=a
      eq([g.side,g.s.round],[seat,round])
      h.update(JSON.stringify(a)+'\n');s.commands++
      legacy.delete(seat);full.delete(seat)
      const end=action.kind==='end'
      const lord=end?g.s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0):null
      const included=!!lord&&round>=from&&round<=to
      if(lord)s.allEnds++
      if(included){
        const sample=points[windows.length]
        assert.ok(sample,'Missing published observation for live lord at '+[map.i,seat,round])
        eq([sample.i,sample.seat,sample.round,sample.id,sample.offset],[map.i,seat,round,lord.id,offset])
        const old=track(seat,lord.id),next=track(seat,lord.id)
        windows.push({old,next,sample})
        legacy.set(seat,old);full.set(seat,next)
      }
      const events=g.act(action)
      assert.ok(events)
      if(lord){
        const hits=events.filter(e=>e.target===lord.id&&e.damage>0),killed=!alive(lord.id)
        if(hits.length||killed){
          const damage=hits.reduce((n,e)=>n+e.damage,0)
          s.allOwnHits+=+!!hits.length;s.allOwnDeaths+=+killed
          if(included){s.ownHits+=+!!hits.length;s.ownDamage+=damage;s.ownDeaths+=+killed}
          cases.push({seat,round,offset,id:lord.id,included,hits,damage,killed})
        }
      }
      for(const [k,p] of legacy){
        if(k===seat)continue
        const live=alive(p.id)
        credit(p,seat,action,events,live)
        if(!live)legacy.delete(k)
      }
      for(const [k,p] of full){
        const live=alive(p.id)
        updated(p,action,events,live)
        if(!live)full.delete(k)
      }
    }
    eq([h.digest('hex'),g.result(),windows.length],[data.hash,data.result,points.length])
    const corrections=[]
    for(const {sample,old,next} of windows){
      eq(fields(old),fields(sample))
      s.points++;s.hurt+=+(old.damage>0);s.killed+=old.killed
      s.extraHurt+=+(old.damage===0&&next.damage>0)
      s.extraKilled+=+(!old.killed&&next.killed)
      if(digest(fields(old))!==digest(fields(next))){
        s.changed++
        const {seat,round,id,offset}=sample
        corrections.push({seat,round,id,offset,before:fields(old),after:fields(next)})
      }
    }
    return {i:map.i,terrain:map.terrain,hash:data.hash,link,labels:digest(windows.map(w=>fields(w.next))),
      stats:s,cases,corrections}
  }finally{g.dispose()}
}
function group(M,input,from,to,expected){
  const rows=[],stats=total()
  for(const one of input){
    const r=audit(M,one,from,to)
    for(const k of Object.keys(stats))stats[k]+=r.stats[k]
    rows.push(r)
    if(rows.length%48===0)console.log(JSON.stringify({from,to,stats}))
  }
  eq([rows.length,new Set(rows.map(r=>r.i)).size,new Set(rows.map(r=>r.terrain)).size],[expected,expected,expected])
  return {window:[from,to],stats,rows}
}
export function run(verify){
  const M=native(),source={split:'search',usage:'historical-command-replay',revision,pins}
  const results={danger:group(M,dangerCases(),7,14,324),gaps:group(M,gapCases(),5,18,48)}
  const report={source,results},key=digest(report)
  const summary={source,key,danger:results.danger.stats,gaps:results.gaps.stats}
  save(root,'receipt',{key,report},verify);save(root,'summary',summary,verify)
  console.log(root,JSON.stringify(summary))
  return summary
}
if(import.meta.main){
  const mode=process.argv[2]??'--verify'
  assert.ok(['--verify','--snapshot'].includes(mode))
  run(mode==='--verify')
}

