// Standalone campaign pages. Keep the Sentry shell and its public FFA
// adapter. Replace the old armed/net experiment, not the game installation.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {validate as checkIntent} from './mistvale-evolution-maneuver-export.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {render as shell,kernel as prior} from './mistvale-evolution-sentry-export.mjs'
import {signals,conditional,forecast,decide,families} from './mistvale-evolution-tempo-signals.mjs'
import {snapshot} from './mistvale-evolution-tempo-cycle.mjs'

export const pages=['Mistvale-Tempo.html','Mistvale-Tempo-FFA.html']
const clean=s=>s.replaceAll('\r\n','\n')
const revision=version([import.meta.url,...['sentry-export','sentry-policy','tempo-signals','tempo-cycle',
  'beacon-orders','maneuver-export','maneuver-intent-fit','frontier-export','campaign-export',
  'march-ffa'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const expected='958caccb2fff2a6607cd7d4fb8ef764d253765fbf4247d5f75e7d8f4f648c6be'
function replace(s,from,to){
  const i=s.indexOf(from)
  assert.ok(i!==-1&&s.lastIndexOf(from)===i,'Unexpected Sentry adapter '+from.slice(0,45))
  return s.slice(0,i)+to+s.slice(i+from.length)
}
function keys(o,required){
  assert.ok(o&&Object.getPrototypeOf(o)===Object.prototype)
  assert.deepEqual(Object.keys(o).sort(),required)
}
export function validate(model){
  keys(model,['intent','policy'])
  checkIntent(model.intent)
  keys(model.policy,['joint','solo'])
  for(const p of Object.values(model.policy)){
    keys(p,['loss','offers','win'])
    for(const [category,table] of Object.entries(p)){
      const field=category==='offers'?'won':'flip'
      assert.ok(Object.hasOwn(table,'all')&&Object.getPrototypeOf(table)===Object.prototype)
      for(const [key,row] of Object.entries(table)){
        assert.match(key,/^(all|players\/[234]|(fog|archer|move|threat|wounded|save|kill)\/[01]|(price|redirect)\/-?[01]|(reach|shield)\/\d{1,2})$/)
        keys(row,[field,'n'].sort())
        assert.ok(Number.isSafeInteger(row.n)&&row.n>0&&row.n<=table.all.n)
        assert.ok(Number.isSafeInteger(row[field])&&row[field]>=0&&row[field]<=row.n)
      }
    }
  }
}
export function parameters(){
  const {next,seal}=snapshot(5)
  assert.equal(seal,expected)
  const {joint,solo}=next.tempo.policy
  const fit=frozen(),model={intent:fit.model.x,policy:{joint,solo}}
  validate(model)
  return {model,seal,intent:fit.seal.key}
}
export function kernel(){
  const s=prior(),at=s.lastIndexOf('return (()=>{')
  assert.ok(at>s.indexOf('function sentry(')&&s.indexOf('function preservation(')>at)
  assert.deepEqual(families.guard,['joint','solo'])
  const body=[s.slice(0,at),'return (()=>{','const families='+JSON.stringify({guard:families.guard}),
    ...[signals,conditional,forecast,decide].map(f=>clean(f.toString())),
    "return (M,ctx,model,observe)=>checked(M,ctx,sentry(M,ctx,model.intent,x=>decide(model.policy,'guard',x),observe))",
    '})()','})()','})()'].join('\n')
  assert.doesNotMatch(body,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|snapshot|checkpoint|readFileSync|constrained|preservation|traceHash)\b/i)
  return body
}
export function render(shared,model){
  validate(model)
  const spec={intent:model.intent,rule:'armed'},base=shell(shared,spec)
  const hash=digest({shared,gate:true,tempo:model})
  const page=s=>{
    s=replace(s,prior(),kernel())
    s=replace(s,'model.sentry='+JSON.stringify(spec),'model.tempo='+JSON.stringify(model))
    s=replace(s,'spec.sentry,e=>','spec.tempo,e=>')
    s=replace(s,'weights.campaign.sentry,observe','weights.campaign.tempo,observe')
    s=replace(s,"T('输出与护卫实验','Fire and cover')","T('首战火力与护卫实验','Tempo fire and cover')")
    s=replace(s,'name="mistvale-sentry-model" content="'+base.hash+'"','name="mistvale-tempo-model" content="'+hash+'"')
    const at=s.indexOf('const startSentry=')
    assert.ok(at>0)
    const code=s.slice(s.lastIndexOf('<script>',at)+8,s.indexOf('</script>',at))
    assert.doesNotMatch(code,/\b(snapshot|constrained|preservation|traceHash|workerData|checkpoint|trainingRows|readIntentFit)\b|spec\.sentry|campaign\.sentry/i)
    new Script(code,{filename:'mistvale-tempo.js'})
    return s
  }
  return {hash,html:page(base.html),ffa:page(base.ffa)}
}
export function store(folder,file,body,verify=false){
  const path=join(folder,file)
  if(!verify&&!existsSync(path))writeFileSync(path,body,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(clean(readFileSync(path,'utf8'))),digest(clean(body)),file)
}
export function exportTrial({verify=false}={}){
  const {model,seal,intent}=parameters(),{shared}=core()
  const {html,ffa,hash}=render(shared,model)
  const receipt={revision,cycle:5,seal,intent,shared:digest(shared),model:digest(model),
    policy:digest(model.policy),hash,kernel:digest(kernel()),html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/tempo-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  store(folder,pages[0],html,verify)
  store(folder,pages[1],ffa,verify)
  store(folder,'tempo-portable.json',JSON.stringify(receipt,null,2)+'\n',verify)
  return {folder,receipt,model}
}
if(import.meta.main){
  const {folder,receipt}=exportTrial(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log({folder,receipt})
}
