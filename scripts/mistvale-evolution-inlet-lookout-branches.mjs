// Restore all counterfactuals independently of the eventual scores. A
// page always contains the full rotation for six consecutive SEARCH maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {census} from './mistvale-evolution-inlet-jetty-source.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {root as dataset,replay} from './mistvale-evolution-inlet-lookout-data.mjs'
const revision=version([...sources('mistvale-evolution-inlet-lookout-branches.mjs')])
export const root=join(home,'lookout-branches',revision)
const eq=assert.deepEqual
export function setup(){
  const {variety,chain,maps}=census()
  const old=stages(184,210).flatMap(s=>s.plan.maps)
  for(const key of ['i','terrain','seed']){
    const value=m=>key==='seed'?m.config.seed:m[key]
    const seen=new Set(old.map(value))
    for(const m of maps){assert.ok(!seen.has(value(m)));seen.add(value(m))}
  }
  const p={revision,variety,chain,split:'search',pages:36,
    ids:maps.map(m=>[m.i,m.terrain]),schema:digest(get(dataset,'features'))}
  return {p,maps}
}
export function read(j){
  const receipt=get(root,'map-'+j),rows=packed(join(root,'map-'+j+'.json.gz'))
  eq([receipt.revision,receipt.j,receipt.hash],[revision,j,digest(rows)])
  return rows
}
function build(M,mask,m,src,keys){
  const dir=join(src,String(m.i)),t=get(dir,'plan'),key=digest(t)
  const data=get(dir,'rows')
  eq([t.map,t.split],[m,'search'])
  const cache=new Map()
  let combat
  return data.map(({seat,results,links})=>{
    const paths={}
    for(const [k,y] of Object.entries(results)){
      const {one,link,receipt}=verified(dir,key,m,k==='base'?null:seat,k)
      const d=one.data
      combat??=d.combat
      eq([link,d.hash,d.combat,terminal(d,seat)],[links[k],receipt.hash,combat,y])
      const id=y.hash+'/'+seat
      if(!cache.has(id)){
        const seats=k==='base'?m.seats:[seat]
        const points=replay(M,mask,m,d,seats)
        for(const s of seats)cache.set(y.hash+'/'+s,points[s])
      }
      paths[k]=cache.get(id).map(({x,offset})=>{
        eq(Object.keys(x),keys)
        return {spent:offset+1,round:x.round,x:Object.values(x)}
      })
    }
    return {i:m.i,seat,terrain:m.terrain,c:scene(m.config,seat),results,links,paths}
  })
}
export function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {p,maps}=setup(),src=join(home,'variety',p.variety),keys=get(dataset,'features')
    console.log(root)
    save(root,'plan',p,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const pages=[]
    for(const [j,m] of maps.entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const file=join(root,'map-'+j+'.json.gz'),present=existsSync(file)
      if(verify)assert.ok(present)
      const rows=present&&!verify?packed(file):build(M,mask,m,src,keys)
      if(!present)compress(file,rows)
      eq(digest(packed(file)),digest(rows))
      eq(rows.map(t=>[t.i,t.terrain,t.seat,t.results,t.links]),get(join(src,String(m.i)),'rows').map(t=>[m.i,m.terrain,t.seat,t.results,t.links]))
      const record={revision,j,i:m.i,hash:digest(rows)}
      save(root,'map-'+j,record,verify)
      pages.push(record)
      console.log(j,m.i,rows.length)
    }
    save(root,'summary',{plan:digest(p),pages: digest(pages)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''))
