import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {has,initial,read} from './mistvale-evolution-inlet-ladder-source.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {survey} from './mistvale-evolution-inlet-scout-quote.mjs'
import {vector} from './mistvale-evolution-inlet-refuge-all-live.mjs'

const revision=version([...sources('mistvale-evolution-inlet-scout-feed.mjs')].sort())
export const root=join(home,'scout-feed',revision)
export function capture(M,mask,source){
  const {m,ref}=source,data=ref.one.data
  const views=m.seats.map(()=>({opening:null,late:null,v:null}))
  replay(M,mask,m,data,(_k,r,_a,start)=>start&&(r===4||r===5),(v,_a,_off,k,r)=>{
    const row=views[k],key=r===4?'opening':'late'
    assert.equal(row[key],null)
    if(r===4)row.v=vector(M,v)
    row[key]=survey(M,v)
    return views.every(t=>t.late)
  })
  return views
}
export async function run(mode,n=360){
  const verify=mode==='verify'
  assert.ok(['verify','follow','run'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=360)
  const plan={revision,source:initial(),limit:360,split:'search',
    rule:'Public V13.12 opening at R4 and R5. Current round and conditional second contact only. No roll, future vision, opponent input or command labels.'}
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let prev=plan.source,chain=digest(plan)
    for(let j=0;j<n;j++){
      while(!has(j)){
        if(stop())return
        if(mode!=='follow')throw Error('Missing source map '+j)
        await wait(20000)
      }
      if(stop())return
      const file='closed-'+j,closed=existsSync(join(root,file+'.json'))
      const src=get(origin,file),header=get(join(origin,'map-'+j),'ticket'),{m}=header
      assert.deepEqual([src.j,src.chain,src.ticket],[j,prev,digest(header)])
      assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
      let views=[]
      if(m.config.victory==='leaders'&&!m.config.townLimits?.actions)
        views=closed&&!verify?get(root,file).views:capture(M,mask,read(j,prev))
      prev=digest(src)
      const seal={j,chain,source:prev,terrain:m.terrain,views}
      save(root,file,seal,verify)
      chain=digest(seal)
      if(views.length)console.log('observed',j,views.length,views.filter(t=>t.late?.visible).length)
    }
    if(n===plan.limit)save(root,'summary',{chain,n},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
