// Resume an offline search, fit the last completed pass and evaluate the
// resulting players. Do not change the shipped AI or open a test panel.
// node scripts/iterate-mistvale-v136.mjs --passes 4 --workers 8 --archive --write
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {options,optimize} from './optimize-mistvale-v136.mjs'
import {path,json} from './arena-mistvale-v136.mjs'

const script=name=>new URL('./'+name+'.mjs',import.meta.url)
export function iterate(args){
  const settings=options(['camp',...args])
  const {last}=optimize(settings)
  function ensure(name,key,params,hasRows=false){
    const stored=existsSync(path(key+'.json'))
    if(hasRows)assert.equal(stored,existsSync(path(key+'.jsonl')),'Incomplete '+key)
    assert.ok(stored||settings.write,'Missing '+key)
    const flags=stored?[...(hasRows?['--summary']:[]),'--verify']:['--write']
    const cli=['--import',script('mistvale-v13-fast').href,fileURLToPath(script(name+'-mistvale-v136'))]
    const child=spawnSync(process.execPath,[...cli,...params.map(String),...flags],{stdio:'inherit',windowsHide:true})
    if(child.error)throw child.error
    assert.equal(child.status,0,'Failed '+key)
  }
  const id='pass'+last
  ensure('train','fit/pass-'+last,[last])
  const fit=json('fit/pass-'+last)
  for(const name of Object.keys(fit.candidates)){
    const arm=id+'-'+name
    ensure('arena','advanced/'+arm,['advanced',arm,settings.workers],true)
  }
  ensure('select','fit/selection-'+last,[last])
  const {selected,metrics}=json('fit/selection-'+last)
  const best=metrics[selected]
  console.log('Development result',id,selected,best)
  console.log('Published player unchanged.')
  return {last,selected,best}
}
if(import.meta.main)iterate(process.argv.slice(2))
