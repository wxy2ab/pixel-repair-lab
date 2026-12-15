import {all,transitions,vs131,record,read,json,url,swap} from './audit-mistvale-v134.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {output,src,sha} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
assert.deepEqual(all,json('audit'))
const digest=sha(src(url('league/arsenal.js')))
const results={base:all.digest,digest}
const checking=process.argv.includes('--initial')
for(const name of ['head','replay','war',...(checking?[]:['confirm','transfer'])]){
  const key='ember/'+name,data=read(key),meta=json(key)
  assert.equal(meta.digest,digest)
  assert.equal(meta.sha,sha(src(url(key+'.jsonl'))))
  const final=name==='confirm'||name==='transfer'
  const report=meta.rival==='v124'?evaluate(data):vs131(data)
  assert.equal(report.all.wins,meta.wins)
  assert.equal(report.all.timeouts,meta.timeouts)
  assert.equal(report.all.games,meta.games)
  for(const [i,g] of data.entries()){
    const {result:r,config}=g
    if(r.winner!==null)assert.ok(r.reason==='expedition'&&r.city[r.winner].complete&&r.outAt.every((v,j)=>(v===null)===(j===r.winner)))
    else assert.equal(r.reason,'timeout')
    if(final&&!g.seat)record(g,true)
    else if(g.seat)assert.equal(g.openingHash,data[i-1].openingHash)
    assert.equal(config.sides,config.races.length)
    assert.match(g.actionsSHA256,/^[0-9a-f]{64}$/)
  }
  const extra=final?{}:{baseline:transitions(data,read(name+'/final')),
    prior:transitions(data,read(name==='replay'?'../q-v133/head/final':name+'/v133'))}
  results[name]={report,...extra,sha:meta.sha}
  console.log(name,report.all.wins,report.all.timeouts,report.duel.wins,report.three.wins,report.four.wins,report.all.gapCI,extra.prior?.timeouts)
}
if(!checking){
  const war=read('ember/war'),head=read('ember/head')
  const code=src(new URL('../games/mistvale/v134-release.js',import.meta.url))
  const release={digest:sha(all.digest+'\n'+code),files:{'ember/war':results.war.sha},
    war:{report:results.war.report,base:all.war.base,original:all.war.original,vs133:results.war.prior,
      vs131:transitions(war,read('war/v131'))},
    head:{report:results.head.report,base:all.head.base,control:swap(head,'head'),...results.head.prior},
    replay:{report:results.replay.report,base:all.replay.base,...results.replay.prior},
    combined:vs131([...head,...read('ember/confirm')]),
    transfer:evaluate([...war,...read('ember/transfer')])}
  assert.equal(release.replay.timeouts.games,150)
  output(url('ember/audit.json'),JSON.stringify(results,null,2)+'\n')
  output(url('release.json'),JSON.stringify(release,null,2)+'\n')
}
