import {design,experiment} from './mistvale-evolution-beacon-hard-search.mjs'
export function setup(){
  const list=[]
  for(const start of [44,45,46,47,48,49,50,51]){
    for(const name of ['sale','line']){
      const reserve=name==='line'
      const blocks=[{start,span:18,trade:true,sweep:true,heal:reserve?52:0,
        recruits:reserve?'ranged':null,fill:'ranged'}]
      list.push({arm:name+'-'+start,blocks})
    }
  }
  return design('funding',import.meta.url,list)
}
export async function run(options={}){return experiment(setup(),options)}
if(import.meta.main)await run({verify:process.argv.includes('--verify'),repeat:process.argv.includes('--repeat')})
