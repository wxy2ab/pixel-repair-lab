// Nine predeclared search examples, one for each fog/player pair. Prefer
// active cases, not particular winners. Repeat decisions in an isolated
// JavaScript context with the public-board adapter and untouched opponents.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,runs,read} from './mistvale-evolution-sally-index.mjs'
import {kernel,compile} from './mistvale-evolution-sally-pack.mjs'
const revision=version([import.meta.url,'mistvale-evolution-sally-pack.mjs','mistvale-evolution-delta-parity.mjs'])
const normal=v=>JSON.parse(JSON.stringify(v))
export function verify(frozen=false,arm='raider'){
  const folder=arm==='raider'?runs.chance[0]:'94dfe1553fcb96726b747c67a83cbb50d2940b256cc4b1e3775988cc8016ee1c',rows=[]
  // The pilot has no full-fog four-player board. Use the same fixed
  // maximum-strikes rule over the complete training bank for all strata.
  for(let index=43;index<=63;index++)rows.push(...get(join(home,folder,'batch-'+index),'rows'))
  const M=native(),undo=installKnownForts(M),mask=installDelta(M)
  // The ordinary lootAt helper expects a chest object even when its
  // position is still concealed. Use the same off-board coordinates as
  // the public loot slots. Never consult the actual hidden location.
  const mapOf=M.mapOf
  M.mapOf=s=>{
    const map=mapOf(s)
    return !map.treasure&&s.fog?{...map,treasure:{x:-1,y:-1,z:0}}:map
  }
  try{
    const body=kernel(arm),entry=compile(arm),samples=[]
    for(const fog of ['off','partial','all'])for(const players of [2,3,4]){
      const row=rows.filter(t=>t.players===players&&t.fog===fog)
        .sort((a,b)=>(b.reports[arm].counts.strike??0)-(a.reports[arm].counts.strike??0))[0]
      assert.ok(row,'Empty pair '+fog+'/'+players)
      const {i,index,seat}=row
      const dir=join(home,folder,'batch-'+index),weights=get(dir,'weights'),p=get(dir,'plan')
      assert.equal(p.weights,digest(weights))
      const map=p.maps.find(t=>t.i===i),saved=read(dir,digest(p),row,arm)
      const test=normal(game(M,weights,map,seat,(...args)=>mask.wrap(entry(...args))))
      const receipt=check(M,map,test,seat)
      let divergence=null
      if(digest(test)!==digest(saved.one)){
        // Distinguish a change from bundling the candidate from a change
        // in the old commander when the extra public adapter is enabled.
        const plain=normal(game(M,weights,map,seat,entry))
        assert.equal(digest(plain),digest(saved.one),'Kernel mismatch '+i+'/'+seat)
        assert.equal(digest(check(M,map,plain,seat)),digest(saved.receipt))
        const offset=saved.one.data.trace.findIndex((a,j)=>digest(a)!==digest(test.data.trace[j]??null))
        const evidence=g=>({action:g.data.trace[offset]??null,first:g.observations[0]?.offset??null,
          event:g.observations.find(e=>e.offset===offset)?.value??null,
          orders:g.orders[seat].filter(e=>e.offset===offset),hash:g.data.hash})
        divergence={offset,saved:evidence(saved.one),masked:evidence(test)}
        console.log(JSON.stringify(divergence))
      }else assert.equal(digest(receipt),digest(saved.receipt))
      samples.push({i,index,seat,players,fog,link:saved.link,events:test.observations.length,commands:test.data.trace.length,
        shots:row.reports[arm].counts.strike??0,divergence})
      console.log([i,seat,fog,players,divergence?'public difference':'ok'].join(' '))
    }
    const spec={revision,arm,folder,kernel:digest(body),samples},key=digest(spec),dir=join(home,'bundle',key)
    write(dir,'result',spec,frozen)
    const path=join(dir,'make-sally.js')
    if(frozen||existsSync(path))assert.equal(readFileSync(path,'utf8'),body)
    else writeFileSync(path,body,{flag:'wx'})
    console.log(JSON.stringify({key,size:body.length}))
    return spec
  }finally{M.mapOf=mapOf;mask.close();undo()}
}
if(import.meta.main)verify(process.argv.includes('--verify'),process.argv.includes('--confirmed')?'confirmed':'raider')
