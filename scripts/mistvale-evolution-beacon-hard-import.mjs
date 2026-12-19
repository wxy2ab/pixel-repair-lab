// The two runners returned identical commands and results but serialized
// the same fields in different orders. Preserve the original 15 files.
// Verify their old signatures and their new identities without resampling.
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {packed,compress} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup} from './mistvale-evolution-beacon-hard-contact.mjs'
import {home,inspect} from './mistvale-evolution-beacon-hard-experiment.mjs'
const old='4df1a628ec974f443c118ebc0e236fd54c3ba4c2f9a772fa811bdeea84274412'
const db=setup(),dir=join(home,old),plan=read(join(dir,'plan.json'))
assert.equal(digest(plan),old)
assert.deepEqual({...plan,revision:db.plan.revision},db.plan)
const receipts=[]
for(const t of db.all){
  const item=packed(join(dir,t.task.arm+'.json.gz')),key=digest([old,t.task])
  const {link,data,log}=item
  assert.equal(digest([key,data,log]),link)
  const next={...item,link:digest([t.key,data,log])}
  if(!existsSync(t.file)&&!process.argv.includes('--verify'))compress(t.file,next)
  assert.deepEqual(packed(t.file),next)
  assert.equal(inspect(t,db.targets).link,next.link)
  receipts.push([t.task.arm,link,next.link])
}
write(db.dir,'original',{old,receipts},process.argv.includes('--verify'))
console.log(db.dir)
