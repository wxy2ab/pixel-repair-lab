// Inspect only the remaining training assignments. Outcome labels and
// archival timings stay outside the policy.
import assert from 'node:assert/strict'
import {join,dirname} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {previous as floor,pick,sources} from './mistvale-evolution-circuit-relief-origin.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-detach-hard-salvo.mjs'
import {plan} from './mistvale-evolution-detach-hard-planner.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
export const previous='c335d181c0cc48cf22a903667e2d59e51ce4903063296688970afd7e37191c21'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['detach-hard-planner','circuit-relief-origin',
  'entry-sector-archive','rendezvous-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function shots(job,data){
  const {seat,config}=job.proof.row,g=open(config)
  const ids=g.s.units.filter(t=>t.type==='leader').map(t=>t.id)
  g.dispose()
  const n={}
  for(const [k,r,a]of data.trace)if(k===seat&&a.kind==='attack'&&ids.includes(a.target)){
    const key=[r,a.target].join('/')
    n[key]=(n[key]??0)+1
  }
  return n
}
export function select(){
  const book=sources(load(floor)),prior=load(previous)
  const jobs=hard().rows.filter(t=>prior.remaining.includes(t.id))
  const pool=[],index=[]
  assert.equal(jobs.length,11)
  for(const job of jobs){
    const src=pick(job,book),{id}=job
    const row={id,mode:src.mode,link:src.link,attacks:shots(job,src.data),standard:true}
    pool.push({...src,job,controller:{kind:'prior',task:{controller:src.controller}}})
    index.push(row)
  }
  let cursor=prior
  for(let i=0;i<6;i++){
    for(const t of cursor.attempts){
      if(!t.file||!prior.remaining.includes(t.id))continue
      const job=jobs.find(q=>q.id===t.id)
      const {data,log,link}=packed(join(root,t.file))
      assert.equal(link,t.link)
      const attacks=shots(job,data)
      index.push({id:t.id,mode:t.mode,link,attacks,standard:false})
      if(!Object.keys(attacks).length)continue
      const folder=dirname(dirname(join(root,t.file)))
      const rows=read(join(folder,'rows.json')),seal=read(join(folder,'summary.json'))
      assert.equal(digest(rows),seal.hash)
      const task=rows.find(r=>r.link===link)
      const kind=t.mode.split('-')[1]
      assert.ok(['drive','flank','transfer'].includes(kind))
      assert.ok(task.controller)
      assert.equal(digest([t.key,data,log]),link)
      const actual=outcome(data,job.proof.row.seat)
      pool.push({job,data,actual,link,mode:t.mode,controller:{kind,task}})
    }
    cursor=load(cursor.previous)
  }
  return {index,pool}
}
export function inspect(M,job,data){
  const {seat,config}=job.proof.row,g=open(config),seen=new Set(),remnant=new Map(),windows=[],hits=[]
  let turn,last
  try{
    for(const [offset,[k,r,a]]of data.trace.entries()){
      assert.equal(g.side,k);assert.equal(g.s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){g.remnantTurns[k]++;remnant.set(k,r)}
      let shot
      if(k===seat){
        const v=g.view();v.config.seed=0
        const s=M.v4Visible(v),hit=a.kind==='attack'&&s.units.find(t=>t.id===a.target&&t.type==='leader')
        if(hit){
          shot={offset,round:r,id:a.id,goal:a.target,hp:hit.hp}
          hits.push(shot)
        }
        if(turn!==r||hit||last?.item==='tailwind'||last?.item==='elixir'||last?.order==='march'){
          const own=s.units.filter(t=>!t.side&&!t.guard&&!t.acted&&t.hp>0&&!t.z&&!t.transport)
          const foes=s.units.filter(t=>t.side>0&&t.type==='leader'&&(!s.fog||M.explored(s,t)))
          for(const foe of foes){
            const ranges=own.map(t=>M.distance(t,foe)-t.mp-M.stats(t).reach)
            const direct=ranges.filter(x=>x<=0).length
            const choice=direct?plan(M,v,s,foe):{}
            windows.push({offset,round:r,phase:turn!==r?'open':hit?'attack':'refill',goal:foe.id,
              hp:foe.hp,own:own.length,direct,short:Math.min(...ranges,999),
              slots:choice.slots??0,total:choice.total??0,proposals:choice.scores?.slice(0,6)??[]})
          }
        }
        turn=r;last=a
      }
      g.act(a)
      if(shot)shot.after=g.s.units.find(t=>t.id===shot.goal)?.hp??0
    }
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  return {windows,hits}
}
export function survey({verify=false,replay=false}={}){
  const {pool,index}=select()
  const spec={previous,revision,index,selected:pool.map(t=>t.link)}
  const key=digest(spec),dir=join(home,'transfer-scan',key)
  write(dir,'plan',spec,verify)
  const M=runtime(),undo=installKnownForts(M),rows=[]
  try{
    for(const p of pool){
      const {job,data,mode,link}=p,tag=job.id+'-'+mode,path=join(dir,tag+'.json')
      if(!existsSync(path)||replay)write(dir,tag,{link,...inspect(M,job,data)},verify)
      const t=read(path)
      assert.equal(t.link,link)
      const row={id:job.id,mode,link,hash:digest(t),end:p.actual.survived,
        best:t.windows.sort((a,b)=>b.total-a.total||b.direct-a.direct||a.short-b.short)[0]??null,hits:t.hits}
      rows.push(row)
      if(!verify)console.log(job.id,mode,row.best?.round,row.best?.total,row.hits.map(t=>t.round+'-'+t.after).join('/'))
    }
  }finally{undo()}
  const summary={key,hash:digest(rows),scanned:index.length,replayed:rows.length,seats:new Set(index.map(t=>t.id)).size}
  write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
  return {dir,summary,pool,rows}
}
if(import.meta.main)survey({verify:process.argv.includes('--verify'),replay:process.argv.includes('--replay')})
