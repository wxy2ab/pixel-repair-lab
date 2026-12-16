// Rebuild from deterministic sources or verify archived trials, training,
// a native replay of each phase and the offline report.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const args=process.argv.slice(2),mode=args.pop(),n=+(args[0]??6)
assert.ok(args.length<=1&&Number.isInteger(n)&&n>=1&&n<=16&&['--write','--verify'].includes(mode))
function run(name,...params){
  const simulation=['learn','school','arena','strikes'].includes(name)
  const fast=mode==='--write'&&simulation?['--import','./scripts/mistvale-v13-fast.mjs']:[]
  const replay=mode==='--verify'&&simulation?['--summary']:[]
  const command=[...fast,'scripts/'+name+'-mistvale-v1311.mjs',...params.map(String),...replay,
    name==='replay'?'--verify':mode]
  console.log('node',...command)
  const result=spawnSync(process.execPath,command,{cwd:fileURLToPath(new URL('../',import.meta.url)),
    stdio:'inherit',windowsHide:true})
  if(result.error)throw result.error
  assert.equal(result.status,0)
}
run('school','school',n)
run('learn','train',96,n)
run('fit')
run('school','exam',n)
run('learn','holdout',48,n)
run('strikes',n)
for(const key of ['head','transfer'])for(const arm of ['base','final'])run('arena',key,arm,n)
run('audit')
run('replay')
run('report')
