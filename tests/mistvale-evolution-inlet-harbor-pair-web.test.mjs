import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {neutral,home,file,sha,sandbox,compile,project} from '../scripts/mistvale-evolution-inlet-harbor-pair-web.mjs'
import {chance,select} from '../scripts/mistvale-evolution-inlet-harbor-pair-policy.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
const read=p=>readFileSync(p,'utf8')
const revision=k=>sha(read(new URL('../scripts/mistvale-evolution-inlet-harbor-pair-web'+k+'.mjs',import.meta.url)))
const ids=readdirSync(home).filter(key=>/^[0-9a-f]{64}$/.test(key)&&
  existsSync(join(home,key,'manifest.json'))&&get(join(home,key),'manifest').revision===revision(''))
eq(ids.length,1)
const key=ids[0],folder=join(home,key),manifest=get(folder,'manifest')
const live=get(folder,'live'),js=read(join(folder,'harbor-pair.js'))
const api=sandbox(js),engine={v1312Model:{},v1312Turn(){}}
api.install(engine)
const embedded=engine.v1313Model.weights.campaign
const plain=v=>JSON.parse(JSON.stringify(v))

test('the self-contained HTML embeds exactly the signed live JS and the four inference groups',()=>{
  const html=read(join(folder,file))
  eq([digest(manifest),manifest.rule,manifest.split,manifest.promotion],[key,neutral,'search',false])
  eq([sha(html),sha(js),digest(embedded),digest(live)],[manifest.html,manifest.js,manifest.hash,manifest.live])
  eq(html.split(js).length,2)
  assert.match(html,/globalThis\.MistvaleHarborPair\.install\(globalThis\.MV\)/)
  assert.doesNotMatch(html,/<script[^>]+src=|globalThis\.MistvaleShoal\./i)
  eq(plain(embedded.pair),live)
  eq(Object.keys(live),['names','baseline','groups'])
  eq(Object.keys(live.groups).sort(),['duel','multi','siege','town'])
  for(const g of Object.values(live.groups))eq(Object.keys(g),['arms','live'])
  const block=compile()
  eq(block.sources,manifest.sources)
  assert.ok(js.includes(block.js))
  assert.doesNotMatch(JSON.stringify(embedded),/"(?:search|priorities|trainingRows|winner|trace|results|replay)":/)
})

test('only the current live heads survive projection, preserving the 464-input signature',()=>{
  const source=structuredClone(live)
  source.audit={maps:['excluded']}
  for(const group of Object.values(source.groups)){
    Object.defineProperty(group,'search',{get(){throw Error('offline search should not be read')}})
  }
  eq(project(source),live)
  source.groups.town.live[0].nx++
  assert.throws(()=>project(source))
})

test('inference does not consult result fields or a private reference, and matches native probabilities',()=>{
  const c={n:2,goal:'leaders',race:1,first:0,slots:1,city:0,fog:'all',rich:1,size:3,trade:1,craft:1,train:1}
  const x=Object.fromEntries(live.names.board.map(k=>[k,0]))
  const m=Object.fromEntries(live.names.matrix.map(k=>[k,0]))
  for(const obj of [c,x,m])for(const k of ['seed','rng','winner','results','reference'])
    Object.defineProperty(obj,k,{get(){throw Error('private input')}})
  const predicted=api.infer(c,x,m),scores=chance(live,c,x,m)
  eq(plain(predicted.scores),scores)
  eq(predicted.arm,select(scores,predicted.incumbent,neutral))
  eq(api.decide(c,null,null),predicted.incumbent)
  delete m[live.names.matrix[0]]
  assert.throws(()=>api.decide(c,x,m),/Invalid observation/)
})

test('the signed VM receipt matches all sealed historical seats and three unforced command traces',()=>{
  const files=readdirSync(folder).filter(n=>/^vm-[0-9a-f]{64}\.json$/.test(n))
  const report=files.map(f=>get(folder,f.slice(0,-5))).find(t=>t.revision===revision('-check'))
  assert.ok(report&&files.includes('vm-'+digest(report)+'.json'))
  eq([report.bundle,report.matched,report.forced,report.environment],[key,648,0,'VM'])
  assert.ok(report.rates>report.matched&&report.changed>0)
  eq(report.matches.map(t=>t.n),[2,3,4])
  assert.ok(report.matches.every(t=>t.arm!==t.incumbent&&t.arm!=='base'&&t.commands>0))
  eq(report.commands,report.matches.reduce((s,t)=>s+t.commands,0))
})
