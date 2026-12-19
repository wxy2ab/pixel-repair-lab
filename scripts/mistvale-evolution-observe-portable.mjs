// Build an isolated browser player from the original campaign adapter.
// Only trusted application functions are embedded as code by this module.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {selector} from './mistvale-evolution-routing-policy.mjs'
import {decide} from './mistvale-evolution-observe-policy.mjs'
import {space} from './mistvale-evolution-observe-space.mjs'
import {budget} from './mistvale-evolution-observe-budget.mjs'

const frozen='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
const digest=s=>createHash('sha256').update(s.replaceAll('\r\n','\n')).digest('hex')
const record=x=>x&&typeof x==='object'&&!Array.isArray(x)

function replaceOnce(src,slot,value){
  const i=src.indexOf(slot)
  assert.ok(i>=0&&i===src.lastIndexOf(slot),'Unexpected campaign adapter: '+slot)
  return src.slice(0,i)+value+src.slice(i+slot.length)
}

export function render(model){
  const gate=model?.gate
  assert.ok(record(gate)&&gate.version===2&&Number.isFinite(gate.margin)&&record(gate.terms),
    'Invalid observation gate')
  assert.deepEqual(Object.keys(gate).sort(),['margin','terms','version'])
  for(const [name,term] of Object.entries(gate.terms)){
    assert.ok(name&&!(name in Object.prototype)&&Array.isArray(term)&&term.length===3&&
      Array.from(term).every(Number.isFinite)&&term[1]>0,'Invalid observation term')
  }
  assert.ok(record(model.shared)&&digest(JSON.stringify(model.shared))===frozen,'Unexpected shared policy')
  const html=build(model,decide)
  const slot='const selectPolicy=(',at=html.indexOf(slot)
  const from=html.lastIndexOf('<script>',at)+8,to=html.indexOf('</script>',at)
  assert.ok(at>=0&&at===html.lastIndexOf(slot)&&from>=8&&to>at,'Missing campaign adapter')
  let source=html.slice(from,to)
  const tools=[space,budget,selector].map(fn=>'('+fn.toString()+'\n)').join(',\n')
  source=replaceOnce(source,slot,'const [observeSpace,observeBudget,observeSelector]=['+tools+']\n'+slot)
  source=replaceOnce(source,'selectPolicy(spec,shared(spec.shared))',
    'selectPolicy(M,spec,shared(spec.shared),()=>session.live,observeSpace,observeBudget,observeSelector)')
  // An axis vote is synchronous inside adaptiveDriver's constructor.
  // Subsequent menus must see the board passed to next(), including the
  // resource changes made by every preceding command in the same turn.
  source=replaceOnce(source,'session.driver=adaptiveDriver(','session.live=s\n      session.driver=adaptiveDriver(')
  source=replaceOnce(source,'return driver.next(v)','session.live=v\n      return driver.next(v)')
  assert.doesNotMatch(source,/<\/script/i,'Unsafe observation adapter')
  new Script(source,{filename:'mistvale-observe-player.js'})
  return replaceOnce(html.slice(0,from)+source+html.slice(to),
    "T('战役实验','Campaign trial')","T('局势观察实验','Observation trial')")
}

export function portable(folder,verify=false){
  const model=JSON.parse(readFileSync(join(folder,'model.json'),'utf8'))
  const html=render(model)
  const receipt={model:digest(JSON.stringify(model)),shared:frozen,decide:digest(decide.toString()),
    selector:digest(selector.toString()),space:digest(space.toString()),budget:digest(budget.toString()),
    html:digest(html)}
  const files=[[join(folder,'Mistvale-Observe.html'),html],
    [join(folder,'portable.json'),JSON.stringify(receipt)+'\n']]
  const check=(path,text)=>assert.equal(digest(readFileSync(path,'utf8')),digest(text),'Changed '+path)
  for(const [path,text] of files)if(verify||existsSync(path))check(path,text)
  if(!verify)for(const [path,text] of files)if(!existsSync(path)){
    writeFileSync(path,text,{encoding:'utf8',flag:'wx'})
    check(path,text)
  }
  return receipt
}
