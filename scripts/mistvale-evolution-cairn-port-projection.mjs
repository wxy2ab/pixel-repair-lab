// Separate search-only diagnostic of the keep mismatch at offset 947.
// Compare the archived FFA, one isolated config detachment, the actual
// public observer, and a fresh match using that observer for both seats.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check as replay} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {observer,fight} from './mistvale-evolution-cairn-public.mjs'
import {responses} from './mistvale-evolution-cairn-shelter.mjs'
import {home as archive,verified,get,pinned} from './mistvale-evolution-cairn-arena.mjs'
import {start,home,training} from './mistvale-evolution-cairn-port-core.mjs'
import {series} from './mistvale-evolution-cairn-port-keep.mjs'

const revision=version([import.meta.url,'../games/mistvale/v9-command.js','mistvale-free-for-all.mjs',
  ...['cairn-public','cairn-blend','cairn-shelter','cairn-port-keep','cairn-port-core','delta-parity','known-forts',
    'adaptive-driver','toll-eval-control'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const offset=947,seat=0
const originalBrowser='3a748b4954d3c38f4280b269efadbfb4c3c5287ba3cad31db213ecc5268a9706'
const stamp='985f8f2a2309f176b291c4d7273be2dd09920575f552a8e1d5074a0c486d440e'
export function source(){
  const {weights}=training('base+keep')
  const dir=join(archive,'series',series),plan=get(dir,'plan')
  assert.deepEqual([digest(plan),plan.split,plan.weights,plan.model,plan.options.keep],
    [series,'search',pinned,digest(weights.model),{guard:responses.keep}])
  const map=plan.maps.find(t=>t.i===2415)
  assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
  const saved=verified(dir,series,map,seat,'keep')
  const {trace}=saved.one.data
  assert.deepEqual(trace[offset],[0,16,{kind:'order',id:23,order:'ward'}])
  const browser=get(join(home,originalBrowser),'browser-'+stamp)
  const entry=browser.rows.find(t=>t.i===map.i&&t.seat===seat)
  assert.equal(entry.link,saved.link)
  assert.deepEqual(entry.native.first,entry.neutral.first)
  const mismatch=entry.native.first
  assert.equal(mismatch.offset,offset)
  assert.deepEqual(mismatch.expected.action,trace[offset][2])
  const key=digest([revision,series,saved.link,originalBrowser,stamp])
  return {map,saved,weights,mismatch,key,dir:join(home,'diagnostic-'+key)}
}

function isolate(M,source,mode){
  const {map,saved,weights}=source
  const mask=mode==='public'?observer(M):null
  const g=open(map.config),model={memory:{},weights:empty()},select=shared(weights.shared)
  const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify(){}}
  const base=checked(M,ctx,start(M,ctx,weights),()=>assert.fail('Unexpected repair'))
  const enter=mask?mask.wrap(base):base
  let round,turn
  try{
    for(const [i,[k,r,a]] of saved.one.data.trace.entries()){
      if(k===seat){
        const v=g.view()
        v.config.seed=0
        if(r!==round){round=r;turn=enter(v)}
        if(i===offset){
          const projected=[],original=M.moves
          const menus=v.units.filter(t=>!t.side).map(t=>[t.id,original(v,t.id,false),original(v,t.id,true)])
          M.moves=(s,id,...args)=>{
            if(!s.side||s.config!==v.config)return original(s,id,...args)
            const input=mode==='one'?{...s,config:{...s.config}}:s
            const choices=original(input,id,...args)
            projected.push([id,choices.length])
            return choices
          }
          try{
            const action=turn.next(v)
            return {mode,menus:digest(menus),projected,action}
          }finally{M.moves=original}
        }
        assert.equal(digest(turn.next(v)),digest(a),'Earlier mismatch at '+i)
      }
      assert.ok(g.act(a))
    }
    throw Error('Missing training step')
  }finally{g.dispose();mask?.close()}
}

export function proof(verify=false){
  const db=source(),{map,saved,weights,mismatch,key,dir}=db,M=native(),undo=installKnownForts(M)
  const plan={key,revision,series,reference:saved.link,originalBrowser,stamp,i:map.i,
    split:'search',seat,offset,guard:responses.keep}
  try{
    const runs=['training','one','public'].map(k=>isolate(M,db,k))
    console.log('isolation',JSON.stringify(runs))
    assert.equal(new Set(runs.map(t=>t.menus)).size,1)
    assert.deepEqual(runs[0].action,mismatch.expected.action)
    assert.deepEqual(runs[1].action,mismatch.actual.action)
    assert.deepEqual(runs[2].action,runs[1].action)
    assert.deepEqual(runs[2].projected,runs[1].projected)
    assert.deepEqual(runs[0].projected,[[24,0],[26,0],[29,0]])
    assert.deepEqual(runs[1].projected,[[24,89],[26,97],[29,96]])
    const mask=observer(M)
    let one
    try{one=fight(M,mask,weights,weights.model,map,seat,{guard:responses.keep})}
    finally{mask.close()}
    const receipt=replay(M,map,one,seat)
    assert.deepEqual(one.data.repairs,[])
    assert.equal(one.data.combat,saved.one.data.combat)
    const ref=saved.one.data.trace,actual=one.data.trace
    const first=ref.findIndex((t,i)=>digest(t)!==digest(actual[i]??null))
    assert.ok(first>=0&&first<=offset)
    const link=digest([key,one,receipt]),path=join(dir,'public.json.gz')
    const report={...plan,runs,first,old:ref[first],fresh:actual[first],oldHash:saved.one.data.hash,
      freshHash:one.data.hash,oldCount:ref.length,freshCount:actual.length,keep:actual.filter(t=>t[0]===seat).length,
      repairs:one.data.repairs,link,promotion:false}
    write(dir,'plan',plan,verify)
    if(!verify&&!existsSync(path))compress(path,{key,one,receipt,link})
    assert.equal(digest(packed(path)),digest({key,one,receipt,link}))
    write(dir,'projection',report,verify)
    return report
  }finally{undo()}
}
if(import.meta.main)console.log(JSON.stringify(proof(process.argv.includes('--verify'))))
