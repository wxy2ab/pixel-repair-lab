import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {append} from './mistvale-evolution-beacon-hard-archive.mjs'
import {previous,run as transfer} from './mistvale-evolution-beacon-hard-transfer.mjs'
const revision=version([import.meta.url,'mistvale-evolution-beacon-hard-archive.mjs','mistvale-evolution-beacon-hard-transfer.mjs'])
export async function archive(verify=false){return append(previous,{transfer},revision,verify)}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
