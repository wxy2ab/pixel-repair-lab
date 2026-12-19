// Publish a separate, self-contained city experiment. No search histories
// or evaluation results are needed to rebuild the player.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {sense} from './mistvale-evolution-campaign-policy.mjs'
import {tactics} from './mistvale-evolution-relay-tactics.mjs'
import {gate} from './mistvale-evolution-rank-policy.mjs'

const root=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
export const dir=join(root,'rank','gate')
export const target=join(dir,'Mistvale-City.html')
const frozen='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
const hash=text=>createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex')
const source=fn=>Function.prototype.toString.call(fn).replaceAll('\r\n','\n')

// build() supplies a fresh shared classifier for each session. Bind the
// imported gate's dependency to that instance. Only trusted application
// functions enter this script. The model is passed as JSON by build().
export function selector(){
  const body=[
    '(function citySelector(model,choose){',
    "if(model.gate.version!==1||model.gate.policy!=='city-flank')throw Error('Invalid city selector')",
    'const shared=()=>choose',
    source(sense),source(tactics),source(gate),
    'return gate(model.shared)',
    '})'
  ].join('\n')
  return new Script(body,{filename:'mistvale-city-selector.js'}).runInNewContext()
}

export function portable({verify=false}={}){
  const shared=JSON.parse(readFileSync(join(root,'reactive','public','policy.json'),'utf8'))
  assert.equal(hash(JSON.stringify(shared)),frozen,'Changed public classifier')
  const model=JSON.stringify({shared,gate:{version:1,policy:'city-flank'}})
  const select=selector(),page=build(JSON.parse(model),select)
  const button="T('战役实验','Campaign trial')"
  assert.equal(page.split(button).length,2)
  const html=page.replace(button,"T('城市侧翼实验','City flank trial')")
  const record={shared:frozen,model:hash(model),selector:hash(source(select)),html:hash(html)}
  const files=[
    [join(dir,'model.json'),model+'\n'],
    [target,html],
    [join(dir,'portable.json'),JSON.stringify(record)+'\n']
  ]
  const check=([path,text])=>assert.equal(hash(readFileSync(path,'utf8')),hash(text),'Changed '+path)
  for(const file of files)if(verify||existsSync(file[0]))check(file)
  if(!verify){
    mkdirSync(dir,{recursive:true})
    for(const file of files)if(!existsSync(file[0])){
      writeFileSync(file[0],file[1],{encoding:'utf8',flag:'wx'})
      check(file)
    }
  }
  return record
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(portable(values)))
}
