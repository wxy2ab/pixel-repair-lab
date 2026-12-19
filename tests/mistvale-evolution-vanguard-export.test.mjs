import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,existsSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {validate,directory,exportTrial} from '../scripts/mistvale-evolution-vanguard-export.mjs'
import {fixtures,exercise} from '../scripts/mistvale-evolution-vanguard-browser.mjs'

const synthetic=()=>({caution:.2,margin:.05,forest:{n:73,mean:[.5,.5,.5],
  trees:[[1,2,[1,1,0],[0,0,1]]]}})

test('reject nonportable weights, malformed outputs and unsafe archive names',()=>{
  const model=synthetic(),forest=model.forest
  validate(model)
  assert.throws(()=>directory('../wrong'))
  const cyclic=[0,1,[],[1,0,0]]
  cyclic[2]=cyclic
  for(const invalid of [{...model,training:'private'},{...model,caution:Infinity},
    {...model,margin:NaN},...[{n:72},{mean:[1,1]},{trees:[]},{notes:'private'},
      {trees:[[73,0,[0,0,0],[1,1,1]]]},{trees:[[0,0,null]]},{trees:[cyclic]}]
      .map(t=>({...model,forest:{...forest,...t}}))])
    assert.throws(()=>validate(invalid))
})

test('offline Vanguard keeps or changes the first recruit and resumes the ordinary orders in Chromium',
  {timeout:420000},async t=>{
    const folder=mkdtempSync(join(tmpdir(),'mistvale-vanguard-'))
    t.after(()=>{
      for(const name of ['Mistvale-Vanguard.html','Mistvale-Vanguard-FFA.html','vanguard-portable.json']){
        const file=join(folder,name)
        if(existsSync(file))unlinkSync(file)
      }
      rmdirSync(folder)
    })
    const model=synthetic(),key=digest(['mock',model])
    const receipt=exportTrial({key,model},folder)
    assert.deepEqual(exportTrial({key,model,verify:true},folder),receipt)
    const html=readFileSync(join(folder,'Mistvale-Vanguard.html'),'utf8')
    assert.ok(!html.includes(key))
    const rows=await exercise({folder,receipt,model,selected:fixtures()})
    assert.deepEqual(rows.map(t=>t.accepted),[false,true])
    for(const r of rows){
      assert.ok(r.orders>r.ownOrder+1)
      assert.notEqual(r.original.type,r.proposal.type)
      assert.equal(r.accepted,r.action.type!==r.original.type)
    }
    t.diagnostic(JSON.stringify(rows))
  })
