// Export the trained selector to its own immutable experiment folder.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {selector} from './mistvale-evolution-routing-policy.mjs'

const home=fileURLToPath(new URL('../training/mistvale/evolution/routing/models/',import.meta.url))
const frozen='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
const digest=text=>createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex')
const record=v=>v&&typeof v==='object'&&!Array.isArray(v)

export function paths(through=1){
  assert.ok([-1,0,1].includes(through),'Expected through -1, 0 or 1')
  const dir=join(home,'through-'+through)
  return {model:join(dir,'model.json'),html:join(dir,'Mistvale-Routing.html'),receipt:join(dir,'portable.json')}
}

export function render(model){
  const gate=model?.gate
  assert.ok(record(gate)&&gate.version===1&&Number.isFinite(gate.margin),'Invalid routing gate')
  assert.deepEqual(Object.keys(gate).sort(),['margin','version','weights'])
  assert.ok(record(gate.weights)&&Object.values(gate.weights).every(Number.isFinite),'Invalid routing weights')
  assert.ok(record(model.shared)&&digest(JSON.stringify(model.shared))===frozen,'Unexpected shared policy')
  const page=build(model,selector)
  const slot="T('战役实验','Campaign trial')"
  assert.equal(page.split(slot).length,2,'Missing campaign player button')
  return page.replace(slot,"T('策略分流实验','Routing trial')")
}

export function portable({through=1,verify=false}={}){
  const dest=paths(through),model=JSON.parse(readFileSync(dest.model,'utf8'))
  const manifest=join(dirname(dest.model),'summary.json')
  if(existsSync(manifest)){
    const summary=JSON.parse(readFileSync(manifest,'utf8'))
    assert.equal(summary.through,through,'Wrong training batch')
    assert.equal(summary.model,digest(JSON.stringify(model)),'Changed training snapshot')
  }
  const html=render(model)
  const receipt={through,model:digest(JSON.stringify(model)),shared:frozen,
    selector:digest(selector.toString()),html:digest(html)}
  const files=[[dest.html,html],[dest.receipt,JSON.stringify(receipt)+'\n']]
  const check=(file,text)=>assert.equal(digest(readFileSync(file,'utf8')),digest(text),'Changed '+file)
  // Check all existing artifacts first. Never truncate an old experiment.
  for(const [file,text] of files)if(verify||existsSync(file))check(file,text)
  if(!verify)for(const [file,text] of files)if(!existsSync(file)){
    writeFileSync(file,text,{encoding:'utf8',flag:'wx'})
    check(file,text)
  }
  return receipt
}
if(import.meta.main){
  // parseArgs treats a separate negative number as an option by default.
  const args=process.argv.slice(2)
  const pos=args.indexOf('--through')
  if(pos!==-1&&args[pos+1]==='-1')args.splice(pos,2,'--through=-1')
  const {values}=parseArgs({args,options:{through:{type:'string',default:'1'},verify:{type:'boolean'}}})
  assert.ok(['-1','0','1'].includes(values.through),'Expected through -1, 0 or 1')
  console.log(JSON.stringify(portable({...values,through:Number(values.through)})))
}
