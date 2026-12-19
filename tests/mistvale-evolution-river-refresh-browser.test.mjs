import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {digest,read,stagePath} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {selection,frozen} from '../scripts/mistvale-evolution-river-refresh-next.mjs'
import {home} from '../scripts/mistvale-evolution-river-refresh-scan.mjs'
import {portable} from '../scripts/mistvale-evolution-river-refresh-export.mjs'

const folder=join(home,'proposals',frozen,'pass-1')
const ready=existsSync(join(folder,'summary.json'))&&existsSync(join(home,'portable'))
test('offline one-edit controller reproduces the complete ordered strategy menus',
  {skip:!ready&&'Missing optional river training archive',timeout:240000},async t=>{
    let browser
    for(const channel of [process.env.PLAYWRIGHT_CHANNEL,'chrome','msedge']){
      try{browser=await chromium.launch({channel});break}
      catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
    }
    if(!browser)return t.skip('Missing Chromium browser')
    t.after(()=>browser.close())
    const {target}=portable(true),pick=selection()
    const summary=read(join(folder,'summary.json'))
    const {full,outOfFold}=read(join(folder,'results.json'))
    assert.equal(digest([full,outOfFold]),summary.hash)
    const histories=pick.inputs.flatMap(({stage,census})=>{
      const dir=join(stagePath(join(home,'scan'),stage),census.key)
      const rows=Array.from({length:census.maps},(_,i)=>packed(join(dir,'menus',i+'.json.gz')).nodes)
      assert.equal(digest(rows),census.hash)
      return rows.map(nodes=>nodes.map(t=>({round:t.round,x:Object.fromEntries(
        Object.entries(t.options[0].x).filter(([k])=>k!=='parentValue'&&!k.startsWith('choice_')))})))
    })
    const page=await browser.newPage({offline:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url())})
    await page.goto(pathToFileURL(target).href,{timeout:120000})
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights),pick.model)
    // Supply only public observations at turn entry. No labels, selected
    // options or result are sent. The strategy comparator, menu ordering,
    // one-edit limit, controller memory and carry are the bundled code.
    const actual=await page.evaluate(games=>{
      const turn=MV.v138Turn,opening=MV.v1310Proposals
      MV.v1310Proposals=()=>[]
      MV.v138Turn=(s,m)=>{if(s.x)s.pick=m.choose(s.x);return {next:()=>null}}
      try{
        return games.map(nodes=>{
          let prev,round=0
          return nodes.map(t=>{
            while(round<t.round){
              const v={chapter:1,seat:0,round:++round,x:round===t.round?t.x:null}
              if(prev)MV.v1313Carry(prev,v)
              MV.v1313Turn(v,MV.v1313Model)
              prev=v
            }
            return prev.pick
          })
        })
      }finally{MV.v138Turn=turn;MV.v1310Proposals=opening}
    },histories)
    const expected=pick.inputs.flatMap(({stage,census})=>{
      const rows=full.filter(t=>t.stage===stage)
      const dir=join(stagePath(join(home,'scan'),stage),census.key)
      return rows.map(t=>packed(join(dir,'menus',t.i+'.json.gz')).nodes.map((n,j)=>
        n.options[t.proposal?.ordinal===j?t.proposal.choice:0].name))
    })
    assert.equal(expected.length,256)
    assert.equal(expected.flat().length,1378)
    assert.equal(full.filter(t=>t.route==='deferred').length,8)
    assert.deepEqual(actual,expected)
    assert.deepEqual(errors,[])
  })
