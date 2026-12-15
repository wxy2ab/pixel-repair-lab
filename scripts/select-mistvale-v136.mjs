// Only the development panel participates in deployment selection.
import assert from 'node:assert/strict'
import {json,read,write,schedule,lines,won,timeout,digest} from './arena-mistvale-v136.mjs'
import {publish} from './train-mistvale-v136.mjs'
import {src,sha} from './mistvale-parallel.mjs'
const policy=src(new URL('../games/mistvale/v136-policy.js',import.meta.url))
const count=(items,f)=>items.filter(f).length
export function compare(trials,base){
  const wins=count(trials,won),timeouts=count(trials,timeout)
  const dw=wins-count(base,won),dt=timeouts-count(base,timeout)
  const rescued=count(trials,(t,i)=>timeout(base[i])&&won(t))
  const lost=count(trials,(t,i)=>timeout(base[i])&&!won(t)&&!timeout(t))
  const slipped=count(trials,(t,i)=>won(base[i])&&!won(t))
  const newTimeouts=count(trials,(t,i)=>!timeout(base[i])&&timeout(t))
  const bySize=[2,3,4].map(sides=>count(trials,t=>t.config.sides===sides&&won(t))-
    count(base,t=>t.config.sides===sides&&won(t)))
  // Reducing timeouts by losing earns no credit. Penalize reliance on gains
  // in a single match format and regressions on previously won positions.
  const value=100*dw+18*(rescued-newTimeouts)-9*lost-5*slipped+25*Math.min(0,...bySize)
  return {wins,timeouts,dw,dt,rescued,lost,newTimeouts,slipped,bySize,value}
}
function choose(pass){
  const fit=json('fit/pass-'+pass),key='advanced',base=read(key+'/base')
  assert.equal(fit.policy,sha(policy))
  assert.equal(json(key+'/base').digest,digest('base'))
  assert.equal(json(key+'/base').sha,sha(lines(base)))
  assert.deepEqual(base.map(({config,i,seat})=>({config,i,seat})),schedule(key))
  const metrics={},sources={base:sha(lines(base))}
  for(const name of Object.keys(fit.candidates)){
    const arm='pass'+pass+'-'+name,id=key+'/'+arm
    const trials=read(id)
    assert.equal(json(id).digest,sha(digest(arm)+JSON.stringify(fit)+policy))
    assert.equal(json(id).sha,sha(lines(trials)))
    sources[name]=json(id).sha
    assert.equal(trials.length,base.length)
    for(const [i,t] of trials.entries()){
      assert.equal(t.openingHash,base[i].openingHash)
      assert.equal(t.seat,base[i].seat)
    }
    metrics[name]=compare(trials,base)
  }
  const selected=Object.keys(metrics).sort((a,b)=>metrics[b].value-metrics[a].value)[0]
  console.table(metrics)
  console.log({selected})
  write('fit/selection-'+pass,{pass,sources,metrics,selected})
  if(process.argv.includes('--publish')){
    assert.ok(metrics[selected].dw>=0&&metrics[selected].value>0,'No validated improvement')
    publish(fit,selected)
  }
}
if(import.meta.main)choose(Number(process.argv[2]))
