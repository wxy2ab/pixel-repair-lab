// A separate worker keeps the earlier pure / warm / curriculum controls frozen.
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {rollTempo} from './mistvale-rl-tempo-run.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
if(import.meta.main){
  const rt=runtime()
  try{
    console.log(JSON.stringify({ready:true}))
    for await(const line of createInterface({input:process.stdin})){
      const req=JSON.parse(line)
      if(req.close)break
      assert.ok(Number.isSafeInteger(req.seed))
      if(req.mode==='rotation'){
        const {rotation}=await import('./mistvale-rl-tempo-match.mjs')
        const log=console.log
        let result
        try{
          console.log=console.error
          result=await rotation(rt,req)
        }finally{console.log=log}
        console.log(JSON.stringify(result))
      }else{
        assert.ok(req.mode==='train'&&req.j>=108&&req.j<216&&req.cap===48)
        console.log(JSON.stringify(rollTempo(rt,req)))
      }
    }
  }finally{rt.close()}
}
