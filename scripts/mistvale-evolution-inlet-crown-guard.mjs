// SEARCH transfer, not DEV. A one-shot veto can only follow one of two
// exact full traces. Check that identity in native games on both decisions.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {root as forecast} from './mistvale-evolution-inlet-crown-forecast.mjs'
import {readPage} from './mistvale-evolution-inlet-crown-feed.mjs'
import {root as trial,schedule} from './mistvale-evolution-inlet-crown-trial.mjs'
import {scan} from './mistvale-evolution-inlet-crown-threat.mjs'
import {board} from './mistvale-evolution-inlet-crown-board.mjs'
import {gate,verdict} from './mistvale-evolution-inlet-crown-gate.mjs'
import {proposal} from './mistvale-evolution-inlet-crown-command.mjs'

const revision=version([...sources('mistvale-evolution-inlet-crown-guard.mjs')])
export const root=join(home,'crown-guard',revision)
const has=(d,k)=>existsSync(join(d,k+'.json'))
const eq=assert.deepEqual
export function frozen(players){
  const dir=join(forecast,String(players)),t=get(dir,'ticket-205'),model=get(dir,'model-205')
  const data=Array.from({length:21},(_,k)=>readPage(184+k,players)).flat()
  eq([t.i,t.players,t.model,t.frozen,t.prior],[205,players,digest(model),digest(model),digest(data)])
  return {model,seen:new Set(data.map(t=>t.terrain))}
}
export function recover(M,mask,map,seat,ref,launch){
  const g=open(map.config)
  try{
    const {data}=ref.one
    const {offset,round,mark}=launch
    for(let i=0;i<offset;i++)assert.ok(g.act(data.trace[i][2]))
    const v=g.view()
    v.config.seed=0
    eq([g.side,g.s.round,data.trace[offset]],[seat,round,[seat,round,mark.prior]])
    return mask.wrap(live=>({next(){
      eq(proposal(M,live,mark.prior,true,'rush'),mark)
      return board(M,live,scan(M,live))
    }}))(v).next(v)
  }finally{g.dispose()}
}
export function stats(rows){
  const all={n:rows.length,active:rows.filter(r=>r.x).length}
  for(const kind of ['base','rush','context','full']){
    const count=f=>rows.filter(t=>f(t.results[t.routes[kind]],t.results.base)).length
    all[kind]={wins:count(y=>y.win),saved:count((y,b)=>y.win&&!b.win),lost:count((y,b)=>b.win&&!y.win),
      moves:rows.filter(t=>t.routes[kind]==='rush').length,late:count(y=>y.timeout)}
  }
  return all
}
export async function run(mode,last=132){
  const verify=mode==='verify'
  assert.ok(['run','follow','verify'].includes(mode)&&Number.isInteger(last)&&last>=1&&last<=132)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    const {plan:prior,jobs}=schedule(),key=digest(prior)
    eq(key,digest(get(trial,'plan')))
    const spec={revision,source:key,split:'search',forecast:digest(get(forecast,'plan')),primary:'context vs rush and base on 205-210 only, require 0.04 advantage. Full is secondary.'}
    save(root,'plan',spec,verify)
    const plan=digest(spec),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const trained={},checks=new Set(),rows=[]
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=plan
    for(const [j,job] of jobs.slice(0,last).entries()){
      const {group,map,j:index,panel}=job,n=map.players,d=join(trial,String(map.i)),stamp='map-'+(j+1)
      if(stop())return
      while(!has(trial,stamp)||!has(join(forecast,String(n)),'ticket-205')){
        if(mode==='run'||stop())return
        assert.ok(!verify&&(!has(trial,stamp)?alive(trial):alive(forecast)),'Check source process')
        await wait(15000)
      }
      const {model,seen}=trained[n]??=frozen(n)
      eq(seen.has(map.terrain),panel==='pilot')
      const src=get(trial,stamp),source=map.seats.map(k=>get(d,'seat-'+k)),ref=artifact(group,index,'base')
      eq([src.key,src.i,src.rows],[key,map.i,digest(source)])
      const offset=rows.length,probes=[]
      for(const [seat,t] of source.entries()){
        eq([seat,map.i,ref.link],[t.seat,t.i,t.source])
        const launch=t.rush.launch,x=launch?recover(M,mask,map,seat,ref,launch):null
        const choices={},routes={base:'base',rush:x?'rush':'base'}
        // Some non-interventions are intentionally replayed from scratch.
        // Their trace must be identical, but their signed requests differ.
        const move=t.rush.link===ref.link?ref:verified(d,key,map,seat,'rush')
        if(!x)eq([move.one.data.trace,move.one.data.result],[ref.one.data.trace,ref.one.data.result])
        else assert.notEqual(move.link,ref.link)
        eq([move.link,move.one.data.hash],[t.rush.link,t.rush.y.hash])
        for(const kind of ['context','full']){
          const q=choices[kind]=x?verdict(model[kind],x):null
          routes[kind]=q?.allow?'rush':'base'
          const tag=[kind,n,panel,!!q?.allow].join('-')
          if(x&&(!checks.has(tag)||map.i===7335&&seat===0&&kind==='context')){
            checks.add(tag)
            const dir=join(root,String(map.i)),done=has(root,stamp),act=gate(model[kind])
            const game=rollout(M,mask,map,seat,kind,dir,plan,act,ref,null,verify,done)
            const item=verified(dir,plan,map,seat,kind),truth=q.allow?move:ref
            eq([item.one.data.trace,item.one.data.result],[truth.one.data.trace,truth.one.data.result])
            eq(item.one.observations[0].value,{stage:'veto',round:launch.round,...q,proposed:launch.mark})
            probes.push({tag,i:map.i,seat,link:game.link})
          }
        }
        rows.push({i:t.i,seat,players:n,panel,x,choices,routes,results:{base:t.base,rush:t.rush.y}})
      }
      const slice=rows.slice(offset)
      const record={chain,source:digest(src),model:digest(model),probes,rows:digest(slice)}
      save(root,'rows-'+(j+1),slice,verify)
      save(root,stamp,record,verify)
      chain=digest(record)
      if(j===23||j%6===5)console.log(JSON.stringify({maps:j+1,checks:checks.size,transfer:stats(rows.slice(48))}))
    }
    if(last===132){
      const transfer=rows.slice(48)
      eq(transfer.length,324)
      save(root,'rows',rows,verify)
      save(root,'summary',{chain,rows:digest(rows),checks:[...checks],stats:stats(transfer),vsBase:compare(transfer,'context','base'),
        vsRush:compare(transfer,'context','rush'),full:compare(transfer,'full','base')},verify)
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,'')??'run',Number(process.argv[3]??132))
