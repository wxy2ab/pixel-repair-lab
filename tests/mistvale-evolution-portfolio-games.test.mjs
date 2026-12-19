import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {gzipSync,gunzipSync} from 'node:zlib'
import {run} from '../scripts/mistvale-evolution-portfolio-games.mjs'
import {context,pick} from '../scripts/mistvale-evolution-portfolio-policy.mjs'
import {empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {playRules} from '../scripts/mistvale-evolution-reactive-play.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'

function folder(t){
  const path=mkdtempSync(join(tmpdir(),'mistvale-portfolio-'))
  t.after(()=>rmSync(path,{recursive:true,force:true}))
  return path
}
function fixture(){
  const config={seed:135,races:[0,0,0],size:3,fog:'all',victory:'leaders',limit:2}
  const proof={row:{i:0,seat:1,config,rival:'previous'},pool:{champion:empty(),previous:empty()}}
  const off={id:'tiny',proof,spec:{program:{base:'base'},patches:{},support:'off'}}
  return [off,...['active','all'].map(support=>({...off,spec:{...off.spec,support}}))]
}

test('missing or malformed requests fail before creating jobs, even on replay',async t=>{
  const dir=folder(t),jobs=fixture()
  assert.deepEqual(await run(dir,[]),[])
  for(const options of [{verify:true},{replay:true}])
    await assert.rejects(run(dir,jobs,options),/Missing portfolio/)
  await assert.rejects(run(dir,jobs,{threads:0}),/thread/)
  const bad=structuredClone(jobs)
  bad[2].spec.support='unknown'
  await assert.rejects(run(dir,bad),/support mode/)
  assert.equal(existsSync(join(dir,'games')),false)
})

test('only own quiet support changes the tiny opening, with independent replay and cache integrity',
  {timeout:180000},async t=>{
    const dir=folder(t),[off,active,all]=fixture()
    const restore=installKnownForts(runtime())
    let ref
    try{ref=playRules(off.proof,0,()=>0)}finally{restore()}
    off.proof.row.terrain=ref.terrain
    const jobs=[active,off,all,off],before=structuredClone(jobs)
    const results=await run(dir,jobs,{threads:1})
    assert.deepEqual(jobs,before)
    assert.deepEqual(results.map(g=>g.spec.support),['active','off','all','off'])
    assert.deepEqual(results[1],results[3])
    const [combat,base,quiet]=results
    assert.equal(base.hash,ref.hash)
    assert.equal(base.actions,ref.trace.length)
    assert.equal(base.casts,0)
    assert.equal(base.events.length,ref.menus.length)
    assert.equal(combat.hash,ref.hash)
    assert.equal(combat.casts,0)
    assert.ok(quiet.casts>0)
    assert.notEqual(quiet.hash,base.hash)
    const location=join(dir,'games'),files=readdirSync(location)
    assert.equal(files.length,3)
    const archives=files.map(f=>JSON.parse(gunzipSync(readFileSync(join(location,f)))))
    for(const g of results){
      assert.equal(g.combat,ref.combat)
      assert.equal(g.id,'tiny')
      assert.deepEqual(g.program,g.spec.program)
      assert.ok(g.events.every(e=>e.choice===pick(g.spec,e)))
      const {data}=archives.find(t=>t.link===g.link)
      assert.equal(g.actions,data.trace.length)
      assert.equal(g.losses,data.result.losses[1])
      assert.equal(g.casts,data.casts.length)
      assert.ok(data.casts.every(e=>e.quiet&&data.trace.some(([k,r,a])=>
        k===1&&e.round===r&&JSON.stringify(a)===JSON.stringify(e.action))))
    }
    assert.deepEqual(await run(dir,jobs,{verify:true}),results)
    assert.deepEqual(await run(dir,[all],{threads:1,replay:true,verify:true}),[quiet])
    const e=base.events.find(e=>e.ballots.flank!==e.choice)
    assert.ok(e)
    const patch={...off,spec:{...off.spec,patches:{[context(e)]:'flank'}}}
    const [variant]=await run(dir,[patch],{threads:1})
    assert.ok(variant.events.some(m=>context(m)===context(e)&&m.choice===e.ballots.flank))
    assert.notEqual(variant.link,base.link)
    const changed=structuredClone(off)
    changed.proof.row.config.seed++
    await assert.rejects(run(dir,[changed],{verify:true}),/Missing portfolio/)
    archives[0].data.trace.pop()
    writeFileSync(join(location,files[0]),gzipSync(JSON.stringify(archives[0])))
    await assert.rejects(run(dir,jobs,{verify:true}),/Changed portfolio trajectory/)
  })
