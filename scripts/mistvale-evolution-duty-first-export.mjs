// Reuse the duty player's frozen shared policy, forecast, legal menus
// and browser memory adapter. Only the order of play changes.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {dir,model,render as renderDuty} from './mistvale-evolution-duty-export.mjs'
import {duty} from './mistvale-evolution-duty-policy.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'

export {dir,model}
export const target=join(dir,'Mistvale-Duties-First.html')
const normalized=s=>s.replaceAll('\r\n','\n')
const source=f=>normalized(Function.prototype.toString.call(f))
function once(s,token,value){
  const i=s.indexOf(token)
  assert.ok(i>=0&&i===s.lastIndexOf(token),'Duty adapter changed at '+token.slice(0,48))
  return s.slice(0,i)+value+s.slice(i+token.length)
}
export function render(spec){
  const page=renderDuty(spec)
  const entry='session.start??=duty(M,{fallback:v=>session.fallback(v)},spec.front,()=>true)'
  const pos=page.indexOf(entry)
  const from=page.lastIndexOf('<script>',pos)+8,to=page.indexOf('</script>',pos)
  assert.ok(pos>from&&from>=8&&to>pos&&pos===page.lastIndexOf(entry))
  let body=normalized(page.slice(from,to))
  body=once(body,'const duty=(()=>{','const firstDuty=(()=>{')
  body=once(body,source(duty)+'\nreturn duty',source(firstDuty)+'\nreturn firstDuty')
  body=once(body,entry,
    "session.start??=firstDuty(M,{fallback:v=>session.fallback(v)},spec.front,'first',()=>true)")
  assert.doesNotMatch(body,/<\/script/i)
  new Script(body,{filename:'mistvale-duty-first-player.js'})
  const html=once(page.slice(0,from)+body+page.slice(to),
    "T('职责协同实验','Unit duties trial')","T('职责先行实验','Duties first trial')")
  return once(html,'name="mistvale-duty-model"','name="mistvale-duty-first-model"')
}

export function portable({verify=false}={}){
  const spec=model(),html=render(spec)
  const receipt={mode:'first',accept:'all',model:digest(spec),shared:digest(spec.shared),
    front:digest(spec.front),controller:digest(source(firstDuty)),html:digest(normalized(html))}
  const files=[[target,html],[join(dir,'first-portable.json'),JSON.stringify(receipt,null,2)+'\n']]
  function check([path,text]){
    assert.equal(digest(normalized(readFileSync(path,'utf8'))),digest(normalized(text)),
      'Changed duties-first artifact '+path)
  }
  for(const pair of files)if(verify||existsSync(pair[0]))check(pair)
  if(!verify){
    mkdirSync(dir,{recursive:true})
    for(const pair of files)if(!existsSync(pair[0])){
      writeFileSync(pair[0],pair[1],{flag:'wx'})
      check(pair)
    }
  }
  return receipt
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(portable(values)))
}
