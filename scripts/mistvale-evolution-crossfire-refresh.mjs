// Audit the same exposed unit at two observable times. At the end of the
// turn a forecast may be much sharper but leave no useful action to take.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,book} from './mistvale-evolution-crossfire-source.mjs'
import {home as arena} from './mistvale-evolution-crossfire-trial-run.mjs'
import {decision,replies} from './mistvale-evolution-crossfire-policy.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['crossfire-zone','crossfire-policy',
  'crossfire-source','crossfire-trial-run','contact-field','relief-mask','detach-lanes','known-forts',
  'rank-boards','runtime'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const zone='2a88fe972212b3d62252dd8a91b9ccd8061843f61ef873e4f65d47f3373e420a'
export function refresh(M,view,unit){
  const s=M.v4Visible(view)
  const threats=replies(M,s,[unit],publicField(M,s))
  const action=threats[0]?.value>=4?decision(M,view,unit):null
  if(action)assert.deepEqual(action.base,threats)
  return {threats,hunt:action?.hunt??null,cover:action?.cover??null}
}
function readTurn(P,config,t,trace){
  const g=open(config)
  try{
    const {offset,proposal:p,hash}=t.point
    assert.equal(digest(trace.slice(0,offset)),hash)
    for(const [,,a] of trace.slice(0,offset))assert.ok(g.act(a))
    const update=()=>{
      const v=g.view()
      v.config.seed=0
      return refresh(P,v,p.unit.id)
    }
    const first=update()
    assert.deepEqual(first,{threats:p.base,cover:p.cover,hunt:p.hunt})
    let changed=null,last=null
    for(const [seat,r,a] of trace.slice(offset)){
      if(seat!==t.seat)break
      assert.deepEqual([g.side,g.s.round],[seat,r])
      if(a.kind==='end'){last=update();break}
      assert.ok(g.act(a))
      if(!changed&&g.s.phase==='playing'&&g.side===seat){
        const view=g.view()
        view.config.seed=0
        if(!P.v4Visible(view).units.some(u=>u.id===p.base[0].id&&u.hp>0))
          changed=refresh(P,view,p.unit.id)
      }
    }
    return {first,changed,last}
  }finally{g.dispose()}
}
export function score(rows,k){
  let n=0,warn=0,hit=0,miss=0,lead=0,short=0,listed=0,hunt=0,cover=0
  for(const row of rows){
    const p=row[k]
    if(!p)continue
    n++
    const alert=p.threats[0]?.value>=4
    if(alert)warn++
    if(p.hunt)hunt++
    if(p.cover)cover++
    if(row.actor==null)continue
    hit++
    if(!alert)miss++
    const pos=p.threats.findIndex(t=>t.id===row.actor)
    if(pos===0)lead++
    if(pos>=0&&pos<3)short++
    if(pos>=0)listed++
  }
  return {n,warn,hit,miss,falseAlarm:warn-(hit-miss),lead,short,listed,hunt,cover}
}
export function run(verify=false){
  const d=join(home,'zone',zone),source=get(d,'plan'),labels=get(d,'rows')
  assert.equal(zone,digest(source))
  assert.equal(get(d,'summary').hash,digest(labels))
  const dev=join(arena,source.development),plan=get(dev,'plan'),cases=get(dev,'rows')
  assert.equal(digest(plan),source.development)
  assert.equal(digest(cases),source.hashes.at(-1))
  const design={zone,revision,labels:digest(labels)},key=digest(design),dir=join(home,'refresh',key)
  write(dir,'plan',design,verify)
  const M=runtime(),restore=installKnownForts(M),P=masked(M),fetch=input(),sets=new Map()
  try{
    const turn=(t,config,trace)=>({i:t.i,seat:t.seat,...readTurn(P,config,t,trace)})
    const train=[33,34,35,36].flatMap(n=>book(n).rows.flatMap(t=>{
      if(!t.point?.proposal.hunt)return []
      const src=fetch(t)
      return [turn(t,src.proof.row.config,baseline(t,src).data.trace)]
    }))
    const panel=cases.flatMap((t,j)=>{
      if(!t.point?.proposal.hunt)return []
      const task=plan.tasks[j]
      if(!sets.has(task.index))sets.set(task.index,boards(task.index,{worker:true}))
      const proof=sets.get(task.index).load(task)
      const record=packed(join(arena,'../pivot/arena',plan.prior,'stay',t.i+'-'+t.seat+'.json.gz'))
      assert.equal(record.link,t.original)
      assert.equal(digest([record.request,record.game]),t.original)
      return [turn(t,proof.row.config,record.game.data.trace)]
    })
    const rows={train,panel},summary={key}
    for(const [name,list] of Object.entries(rows)){
      assert.equal(list.length,labels[name].length)
      for(const [j,t] of list.entries()){
        const ref=labels[name][j]
        assert.deepEqual([t.i,t.seat,t.first.threats[0].id],[ref.i,ref.seat,ref.top])
        t.actor=ref.first?.actor??null
      }
      summary[name]=Object.fromEntries(['changed','last'].map(k=>{
        const same=list.filter(t=>t[k])
        return [k,{original:score(same,'first'),updated:score(same,k)}]
      }))
    }
    summary.hash=digest(rows)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
