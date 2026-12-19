// A portable, experimental player. No training archives, runtime imports,
// VM compilation or hard-game choice tables are needed in the browser.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {dir,model,render} from './mistvale-evolution-duty-first-export.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {travel,marchDesign} from './mistvale-evolution-march-field.mjs'
import {prepare,rerank} from './mistvale-evolution-march-policy.mjs'
import {trained} from './mistvale-evolution-march-fit.mjs'

export const target=join(dir,'Mistvale-March.html')
const clean=s=>s.replaceAll('\r\n','\n')
const source=f=>clean(f.toString())
function swap(s,pattern,value){
  const i=s.indexOf(pattern)
  assert.ok(i>=0&&i===s.lastIndexOf(pattern))
  return s.slice(0,i)+value+s.slice(i+pattern.length)
}
export function build(spec,ranker){
  const html=render(spec)
  const token='session.start??=firstDuty('
  const i=html.indexOf(token),from=html.lastIndexOf('<script>',i)+8,to=html.indexOf('</script>',i)
  assert.ok(i>from&&from>=8&&to>i)
  const kernel=[...[travel,marchDesign,prepare,rerank].map(source),
    'const routePolicy=((frontDesign,frontPredict)=>('+source(firstDuty)+'))(prepare,rerank)',
    'const march='+JSON.stringify(ranker),
    'return (M,ctx,front)=>routePolicy(M,ctx,{...front,march})'].join('\n')
  let body=swap(clean(html.slice(from,to)),source(firstDuty)+'\nreturn firstDuty',kernel)
  body=swap(body,"spec.front,'first',()=>true)","spec.front)")
  assert.doesNotMatch(body,/<\/script/i)
  new Script(body,{filename:'march-player.js'})
  const out=swap(html.slice(0,from)+body+html.slice(to),
    "T('职责先行实验','Duties first trial')","T('行军路线实验','March routes trial')")
  return swap(out,'name="mistvale-duty-first-model" content="'+digest(spec)+'"',
    'name="mistvale-march-model" content="'+digest({...spec,march:ranker})+'"')
}

export function portable(verify=false){
  const spec=model(),m=trained()
  const html=build(spec,m.model)
  const receipt={shared:digest(spec.shared),front:digest(spec.front),march:m.seal.model,
    training:m.seal.plan,bytes:Buffer.byteLength(JSON.stringify(m.model)),html:digest(clean(html))}
  for(const [file,text] of [[target,html],[join(dir,'march-portable.json'),JSON.stringify(receipt,null,2)+'\n']]){
    if(!verify&&!existsSync(file))writeFileSync(file,text,{encoding:'utf8',flag:'wx'})
    assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(text)))
  }
  return receipt
}
if(import.meta.main)console.log(portable(process.argv.includes('--verify')))
