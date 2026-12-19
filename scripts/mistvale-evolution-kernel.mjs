// As in mistvale-v136-forks.mjs, use a private module to expose helpers
// without invalidating archived runs that fingerprint the original bytes.
// No change to any search, game, policy or simulator function body.
import {registerHooks} from 'node:module'
const url=new URL('./mistvale-evolution-search.mjs?frontier-kernel',import.meta.url).href
const hook=registerHooks({load(id,context,next){
  const mod=next(id,context)
  if(id===url)mod.source=mod.source.toString()+'\nexport {session,propose}\n'
  return mod
}})
let api
try{api=await import(url)}finally{hook.deregister()}
export const {session,propose}=api
