// The non-FFA seat fallback must never change policy decisions for a
// physical hot-seat player. Recheck all frozen input scores and all commands.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {home,sandbox,save,sha} from '../scripts/mistvale-evolution-inlet-harbor-pair-web.mjs'
import {original,frozen,pack} from '../scripts/mistvale-evolution-inlet-harbor-pair-web-local.mjs'
import {review,replay} from '../scripts/mistvale-evolution-inlet-harbor-pair-web-check.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {key,folder,weights,js}=pack(frozen(),true)
const api=sandbox(js)
const {cases,...totals}=await review(api,weights)
const matches=await replay(api,cases)
const id='3c8e25accee9501e38bf5312c76766d63cec450ff4d32daec41c8ab17321d2a7'
const parent=get(join(home,original),'vm-'+id)
assert.equal(digest(parent),id)
const report={...parent,...totals,matches}
assert.deepEqual(report,parent)
report.bundle=key
report.original=id
report.revision=sha(readFileSync(new URL(import.meta.url)))
save(folder,'vm-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',process.argv[2]!=='--run')
console.log({matches:report.matched,commands:report.commands,hash:digest(report)})
