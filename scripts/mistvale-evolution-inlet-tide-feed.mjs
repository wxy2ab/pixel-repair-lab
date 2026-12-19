// Convert the archived branch stream into learning rows. Raw observations
// are recomputed by the engine solely on sealed baseline trajectories.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,digest,save,home,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {capture as financial} from './mistvale-evolution-inlet-hex-data.mjs'
import {root as stream} from './mistvale-evolution-inlet-hex-forward.mjs'
import {capture} from './mistvale-evolution-inlet-tide-archive.mjs'
import {field} from './mistvale-evolution-inlet-tide-field.mjs'
import {loadModel} from './mistvale-evolution-inlet-tide-weights.mjs'
import {encode} from './mistvale-evolution-inlet-tide-fit.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-feed.mjs')])
export const root=join(home,'tide-feed',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function jobs(feed){
  const q=feed.queue.flatMap((m,j)=>m.config.townLimits?.actions?[j]:[])
  eq(q.length,720)
  return Array.from({length:60},(_,j)=>q.slice(j*12,j*12+12))
}
function extract(M,mask,feed,model,picks,original){
  const raw=join(home,'variety',feed.provenance.variety),out=[]
  for(const j of picks){
    const m=feed.queue[j],dir=join(raw,String(m.i)),key=get(raw,'map-'+(j+1)).key
    const {one,link}=verified(dir,key,m,null,'base')
    const inputs=financial(M,mask,m,one.data),{views}=capture(M,mask,m,one.data)
    for(const seat of m.seats){
      const {start,draft}=inputs[seat],t=original[out.length]
      eq([t.i,t.seat,t.terrain,t.link,t.results.base],[m.i,seat,m.terrain,link,terminal(one.data,seat)])
      let last
      const signals=views.filter(z=>z.seat===seat).map(z=>{
        const target=field(z.x,last)
        last=target.map(t=>t.mem)
        return {i:m.i,terrain:m.terrain,seat,target,r:z.x.round,offset:z.offset}
      })
      const {purse,table,hex}=t.routes
      out.push(encode({...t,players:m.players,start,draft,purse},model,signals,{table,hex,schedules:t.schedules}))
    }
  }
  return out
}
export async function run(last,mode){
  assert.ok(Number.isInteger(last)&&last>=1&&last<=60&&['--run','--verify','--follow'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let M,mask,undo
  try{
    const model=loadModel(),feed=inputs(),q=jobs(feed)
    const plan={split:'search',revision,source:digest(get(stream,'plan')),provenance:feed.provenance,
      model:digest(model),jobs:q}
    console.log(root)
    save(root,'plan',plan,verify)
    let chain=digest(plan),parent=plan.source
    for(let b=1;b<=last;b++){
      const name='closed-'+b,d=join(stream,'block-'+b),picks=q[b-1]
      while(!exists(stream,name)){
        if(verify)throw Error('Input not sealed')
        if(mode!=='--follow'||existsSync(join(root,'STOP'))||!alive(stream))return
        await wait(15000)
      }
      const ticket=get(d,'plan'),source=get(d,'rows'),s=get(stream,name)
      eq([ticket.jobs,ticket.b,ticket.chain,s.key,s.rows],[picks,b,parent,digest(ticket),digest(source)])
      const closed=exists(root,name)
      if(!verify&&existsSync(join(root,'STOP')))return
      if((verify||!closed)&&!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
      const rows=closed&&!verify?get(root,'rows-'+b):extract(M,mask,feed,model,picks,source)
      eq(rows.map(t=>[t.i,t.seat,t.results]),source.map(t=>[t.i,t.seat,t.results]))
      save(root,'rows-'+b,rows,closed||verify)
      parent=digest(s)
      const page={b,chain,parent,rows:digest(rows),n:rows.length}
      save(root,name,page,closed||verify)
      chain=digest(page)
      if(!closed||b===last)console.log(JSON.stringify({b,n:rows.length,chain}))
    }
    if(last===60)save(root,'summary',{chain,parent},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3])
