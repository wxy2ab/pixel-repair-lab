// Add support for public per-chapter overrides without changing a byte of
// the original archived candidate on disk. The pinned digest and two unique
// guard strings deliberately fail closed if a future bundle is supplied.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,mkdirSync} from 'node:fs'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {checksum} from './mistvale-evolution-ledger-port-bundle.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {home,file,cli} from './mistvale-evolution-inlet-tactics.mjs'

const parent='6b3c8dccad4822b0141380eb74be9b5d1d69503458bb8dc1bd7d124b39613fd4'
const revision=version([import.meta.url])
function once(source,from,to){
  assert.equal(source.split(from).length,2)
  return source.replace(from,()=>to)
}
export function buildChapters(verify=false){
  const source=join(home,parent),read=f=>readFileSync(join(source,f),'utf8')
  const prior=JSON.parse(read('manifest.json'))
  assert.equal(digest(prior),parent)
  const before=read('tactics.js'),tpl=read(file),data=read('weights.json')
  assert.deepEqual([checksum(before),checksum(tpl),checksum(data)],[prior.js,prior.html,prior.parameters])
  const gate='return c.config.sides===4&&c.config.victory==="eliminate"&&!e.townLimits(c).actions'
  const start='if(c.config.stages){const k=e.stageConfig(c.config,c.chapter);return k.sides===4&&k.victory==="eliminate"&&!e.townLimits(c).actions}'
  const check='u.config.victory!=="eliminate"'
  const live='(u.config.stages?e.stageConfig(u.config,u.chapter).victory:u.config.victory)!=="eliminate"'
  const js=once(once(before,gate,start+gate),check,live)
  assert.equal(once(once(js,live,check),start+gate,gate),before)
  new Script(js)
  const html=once(tpl,before,js)
  const receipt={...prior,parent,revision,js:checksum(js),bytes:Buffer.byteLength(js),
    html:checksum(html),pageBytes:Buffer.byteLength(html)}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,value] of Object.entries({[file]:html,'tactics.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,name,value,verify)
  return {folder,key,receipt}
}
if(import.meta.main)console.log(buildChapters(cli()).folder)
