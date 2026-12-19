import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {inventory} from './mistvale-evolution-relay-ledger.mjs'

if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  const data=inventory()
  write(join(home,'inventory'),'base',data,v.verify)
  console.log(JSON.stringify({hash:data.hash,source:digest(data),summary:data.summary}))
}
