// Archive predictions before joining observed attacks. All denominators
// include idle windows and focus changes, never colony hits or spells.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {root as labels,read} from './mistvale-evolution-inlet-shoal-contact.mjs'
import {reachable} from './mistvale-evolution-inlet-shoal-reach.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-mobility.mjs')])
export const root=join(home,'shoal-mobility',revision)
const eq=assert.deepEqual
export function runMap(M,mask,map,d){
  const turns=new Map(),game=open(map.config)
  const driver=mask.wrap(v=>({next:()=>reachable(M,v)}))
  try{
    eq([game.s.rng>>>0,digest(M.mapOf(game.view()).tiles),d.repairs],[d.combat,map.terrain,[]])
    for(const [offset,[seat,r,a]] of d.trace.entries()){
      if(r>20)break
      eq([game.side,game.s.round],[seat,r])
      const key=seat+'/'+r
      if(!turns.has(key)){
        const v=game.view()
        v.config.seed=0
        const x=driver(v).next(v)
        turns.set(key,{i:map.i,seat,r,offset,x,actual:[]})
      }
      if(a.kind==='attack'){
        const u=game.s.units.find(t=>t.id===a.id),target=game.s.units.find(t=>t.id===a.target)
        if(u&&!u.side&&!u.guard&&!u.transport&&!u.z&&target?.side&&!target.guard&&!target.transport&&!target.z)
          turns.get(key).actual.push([a.id,a.target])
      }
      assert.ok(game.act(a))
    }
    return turns
  }finally{game.dispose()}
}
function build(M,mask,index){
  const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
  const plan=get(dir,'plan'),rows=read(index),events=get(labels,'page-'+index),games=new Map()
  eq([digest(plan),plan.config.split,plan.index,events.source],[stamp.grid,'search',index,stamp.grid])
  for(const m of plan.maps){
    const j=plan.tasks.findIndex(t=>t.i===m.i)
    const ref=artifact({plan,dir,grid:stamp.grid},j,'base')
    games.set(m.i,runMap(M,mask,m,ref.one.data))
  }
  const samples=[]
  for(const [j,t] of rows.entries()){
    const z=games.get(t.i).get(t.seat+'/'+t.round),ref=events.refs[j]
    eq([z?.offset??null,!!z?.x,z?.actual.length??0],[ref.offset,!!t.x,ref.attacks])
    if(!t.x)continue
    samples.push({...z,staticScore:t.x.matrix_attack,after:ref.afterMove})
  }
  return {revision,index,labels:digest(events),samples}
}
export function summarize(rows){
  const out={n:rows.length,actual:0,attacks:0,moved:0,scored:0,scoreHit:0}
  for(const t of rows){
    out.actual+=+(t.actual.length>0);out.attacks+=t.actual.length;out.moved+=t.after
    out.scored+=+(t.staticScore>0);out.scoreHit+=+(t.staticScore>0&&t.actual.length>0)
  }
  for(const k of ['fixed','mobile']){
    const counts={positive:0,hits:0,covered:0,profitable:0,profitHits:0}
    for(const t of rows){
      const options=t.x[k]
      counts.positive+=+(options.length>0)
      counts.hits+=+(options.length>0&&t.actual.length>0)
      counts.covered+=t.actual.filter(([a,b])=>options.some(p=>p.id===a&&p.target===b)).length
      const good=options.some(p=>p.gain>0)
      counts.profitable+=+good;counts.profitHits+=+(good&&t.actual.length>0)
    }
    out[k]=counts
  }
  assert.ok(out.mobile.covered>=out.fixed.covered&&out.mobile.hits>=out.fixed.hits)
  return out
}
export function run(last,verify){
  assert.ok(Number.isInteger(last)&&last>=205&&last<=210)
  const release=verify?()=>{}:lock(root)
  let M,mask,undo
  try{
    const plan={revision,split:'search',from:205,to:210,limit:20,condition:'first order with living leader, normal ground attacks on opposing units'}
    save(root,'plan',plan,verify)
    console.log(root)
    const pages=[],rows=[]
    for(let j=205;j<=last;j++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const file=join(root,j+'.json.gz')
      if(verify)assert.ok(existsSync(file))
      let data
      if(verify||!existsSync(file)){
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        data=build(M,mask,j)
        if(!existsSync(file))compress(file,data)
      }
      const stored=packed(file)
      if(data)eq(digest(stored),digest(data))
      eq([stored.index,stored.revision,stored.labels],[j,revision,digest(get(labels,'page-'+j))])
      const k={j,hash:digest(stored),stats:summarize(stored.samples)}
      save(root,'page-'+j,k,verify)
      rows.push(...stored.samples);pages.push(k)
      console.log(JSON.stringify({j,stats:k.stats}))
    }
    const summary={plan:digest(plan),pages,all:summarize(rows),
      rounds:Array.from({length:20},(_,i)=>summarize(rows.filter(t=>t.r===i+1)))}
    save(root,'report-'+last,summary,verify)
    if(last===210)save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary.all))
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'))
