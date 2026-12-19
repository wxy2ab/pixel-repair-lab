import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from '../scripts/mistvale-evolution-inlet-ford-web-check.mjs'
import {pack,sandbox,validate} from '../scripts/mistvale-evolution-inlet-ford-web.mjs'
import {slice,probe} from '../scripts/mistvale-evolution-inlet-ford-web-bundle.mjs'
import {seal,panel,stratify} from '../scripts/mistvale-evolution-inlet-ford-web-fixtures.mjs'

const eq=assert.deepEqual
test('real controller dependencies are retained and no offline scan can be imported',async()=>{
  const {observer,controller,encode}=await probe()
  for(const f of [observer,controller,encode])eq(typeof f,'function')
  assert.throws(()=>controller('unknown'))
  assert.throws(()=>slice('inlet-ford-fit',''))
  assert.throws(()=>slice('inlet-closure-policy',''))
})
test('stratification covers all 18 public opportunity combinations and a no-contact control',()=>{
  const rows=panel(),cases=stratify(rows)
  eq([rows.length,cases.length],[900,19])
  const tags=cases.filter(t=>t.row.contact).map(t=>t.row.contact.x)
  eq(new Set(tags.map(x=>[x.players,x.fog,x.flags].join('/'))).size,18)
  eq(cases.at(-1).row.contact,null)
})
test('isolated policy matches every frozen public decision with no map identifier',async()=>{
  const {folder,receipt,weights}=await pack(true)
  const js=readFileSync(join(folder,'ford.js'),'utf8'),api=sandbox(js)
  const M={v1312Model:{},v1312Turn(){}}
  api.install(M)
  eq(M.v1313Model.version,'Inlet Ford trial')
  eq(digest(M.v1313Model.weights.campaign),receipt.hash)
  eq(api.decide(null,null),'base')
  const rows=inputs(weights)
  eq(rows.length,648)
  for(const {x,z,arm} of rows)eq(api.decide(x,z),arm)
  const broken=structuredClone(weights)
  broken.models.paired.scale.pop()
  assert.throws(()=>validate(broken))
  const contact=rows.find(r=>r.x)
  assert.throws(()=>api.decide(contact.x,{}))
})
test('sealed offline browser evidence covers first window, no-op and unsupported routes',async()=>{
  const {key,folder}=await pack(true)
  const names=readdirSync(folder).filter(k=>/^browser-[0-9a-f]{64}\.json$/.test(k))
  assert.ok(names.length)
  for(const name of names){
    const r=JSON.parse(readFileSync(join(folder,name),'utf8'))
    eq(name,'browser-'+digest(r)+'.json')
    eq([r.bundle,r.split,r.seal,r.promotion,r.matched,r.requests],[key,'search',seal,false,648,0])
    eq(r.commands,r.matches.reduce((s,t)=>s+t.commands,0))
    eq(new Set(r.matches.filter(t=>t.seen).map(t=>[t.players,t.fog,t.flags].join('/'))).size,18)
    assert.ok(r.matches.some(t=>!t.n&&!t.seen&&!t.modified))
    assert.ok(r.matches.some(t=>t.n&&!t.seen&&!t.modified))
    for(const t of r.matches){
      eq(t.seen,+(t.at!==null))
      eq(t.modified>0,t.hit!==null)
      assert.ok(t.commands>0)
      if(t.hit!==null)assert.ok(t.hit>=t.at)
    }
  }
})
