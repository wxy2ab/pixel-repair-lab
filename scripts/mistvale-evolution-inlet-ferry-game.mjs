// Same real-engine competition and receipt as a complete game. The shared
// V13.12 prefix ends before the selected player's first intervention.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {compress,packed} from './mistvale-evolution-jobs.mjs'
import {check} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {prepare} from './mistvale-evolution-inlet-ferry-fork.mjs'

export function session(M,mask,ctx,seat,rounds,dir,key,mode){
  const {map,link,base}=ctx,b=terminal(base,seat)
  const verify=mode!=='run',again=mode==='verify'
  let fork
  function play(start,driver){
    if(!fork){
      fork=prepare(M,mask,map,seat,rounds)
      assert.equal(digest(fork.prefix),digest(base.trace.slice(0,fork.prefix.length)))
    }
    const offset=fork.offsets.get(start)
    if(offset===undefined)throw Error('Unreached round')
    const r=fork.run(start,driver)
    const trace=fork.prefix.slice(0,offset).concat(r.trace)
    const data={terrain:map.terrain,combat:base.combat,trace,hash:traceHash(trace),result:r.result,repairs:[]}
    return {data,orders:map.seats.map(k=>k===seat?r.orders:[]),calls:map.seats.map(()=>null),observations:r.observations}
  }
  function branch(name,spec,driver,repeatWin=true){
    assert.match(name,/^[a-z0-9-]+$/)
    const i=map.i,start=spec.start,offset=base.trace.findIndex(([k,r])=>k===seat&&r===start)
    assert.ok(offset>=0)
    const id=[i,seat,name].join('-'),file=join(dir,'forks',id+'.json.gz')
    const request=digest([key,i,map.terrain,link,seat,name,spec,offset])
    const fresh=!existsSync(file)
    if(fresh){
      assert.ok(!verify,'Missing fork '+id)
      const one=play(start,driver),receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,seal:digest([request,one,receipt])})
    }
    const pack=packed(file),{one,receipt,seal}=pack
    assert.equal(request,pack.request)
    assert.equal(seal,digest([request,one,receipt]))
    assert.equal(digest(one.data.trace.slice(0,offset)),digest(base.trace.slice(0,offset)))
    assert.equal(one.data.repairs.length,0)
    assert.equal(one.data.hash,receipt.hash)
    if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
    if(again)assert.equal(digest(one),digest(play(start,driver)))
    const y=terminal(one.data,seat)
    let full=null
    if(y.win&&repeatWin){
      const copy=runOne(M,mask,map,seat,name,dir,key,driver,verify,again)
      assert.equal(digest(copy.one),digest(one),'Full game disagrees with continuation')
      full=copy.link
    }
    return {i,seat,name,spec,start,offset,b,y,commands:one.orders[seat].length,
      paid:y.actions-offset,seal,full}
  }
  return {branch,close(){fork?.close()}}
}
