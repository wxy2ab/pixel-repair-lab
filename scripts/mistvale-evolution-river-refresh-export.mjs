// Portable proposal for inspection only. Keep the existing release intact.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {exportOffline,policyModules} from './mistvale-v13-auto-export.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-river-refresh-scan.mjs'
import {selection,frozen,proposal} from './mistvale-evolution-river-refresh-next.mjs'

const template=join(root,'release/Mistvale.html')
const readText=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n')
const revision=version([import.meta.url,'mistvale-v13-auto-export.mjs','mistvale-evolution-limit.mjs'])
export function portable(verify=false){
  const pick=selection()
  assert.deepEqual(policyModules(pick.model),['limit'])
  const html=readText(template),slot='<!-- mistvale-v13-auto-model -->'
  const index=html.indexOf(slot)
  assert.ok(index>0&&index===html.lastIndexOf(slot))
  const spec={revision,frozen,proposal,model:digest(pick.model),template:digest(html)}
  const dir=join(home,'portable',digest(spec)),target=join(dir,'Mistvale-River-Refresh.html')
  if(!verify&&!existsSync(target))assert.ok(exportOffline(pick.model,target))
  const output=readText(target)
  const end=output.indexOf('</script>',index)
  assert.ok(end>index)
  assert.equal(digest(output.slice(0,index)+slot+output.slice(end+9)),spec.template)
  const script=output.slice(index,end)
  const prefix='<script>globalThis.MV.v1313Model='
  assert.ok(script.startsWith(prefix))
  assert.deepEqual(JSON.parse(script.slice(prefix.length,script.indexOf(';('))),
    {version:'13.auto',weights:pick.model})
  assert.ok(script.includes('function installLimit('))
  const receipt={...spec,size:Buffer.byteLength(JSON.stringify(pick.model)),html:digest(output)}
  write(dir,'manifest',receipt,verify)
  const summary=read(join(home,'proposals',frozen,'pass-1','summary.json'))
  assert.equal(summary.model,receipt.model)
  return {dir,target,receipt}
}
if(import.meta.main)console.log(portable(process.argv.includes('--verify')))
