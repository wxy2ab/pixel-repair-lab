// Optional offline player. Only the live intent forest and early deployment
// votes are embedded. No training records, match archives or observations.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {render as shell,kernel as old,reserve} from './mistvale-evolution-frontier-export.mjs'
import {kernel as staged,validate as intent} from './mistvale-evolution-maneuver-export.mjs'
import {frozen as stages} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {heroAdapter} from './mistvale-evolution-march-ffa.mjs'
import {predict} from './mistvale-evolution-compass-zones.mjs'
import {prefer,rally} from './mistvale-evolution-compass-muster.mjs'
import {localBalance,reinforcements,features,estimate,act,beacon} from './mistvale-evolution-beacon-policy.mjs'

const fields=new Set(('players duel trio fog city leaders round army seen reserve wind dew lord press '+
  'elsewhere probe aux margin nearOther danger anchor guard back offset distance first second isolation '+
  'them ahead pair force help hostile opposition balance screens range screen medic archer decoy striker '+
  'health power gain cover delta advance reach enemy exposed support guardLoss change front deltaFront '+
  'adjacent adjacentDelta').split(' '))
export function validate(model){
  assert.deepEqual(Object.keys(model).sort(),['intent','rule'])
  intent(model.intent)
  const {rule}=model
  assert.deepEqual(Object.keys(rule).sort(),['cut','groups','head'])
  assert.deepEqual(Object.keys(rule.groups).sort(),['2','3','4'])
  assert.ok(Number.isFinite(rule.cut)&&Object.values(rule.groups).every(Number.isFinite))
  function node(t){
    if(Number.isFinite(t))return
    assert.ok(Array.isArray(t)&&t.length===4&&fields.has(t[0])&&Number.isFinite(t[1]),
      'Invalid public selector node')
    node(t[2]);node(t[3])
  }
  const {head}=rule
  if(!Number.isFinite(head)){
    assert.deepEqual(Object.keys(head).sort(),['cut','trees'])
    assert.ok(Number.isFinite(head.cut)&&Array.isArray(head.trees)&&head.trees.length)
    for(const tree of head.trees)node(tree)
  }
  return model
}
const clean=s=>s.replaceAll('\r\n','\n')
function replace(s,a,b){
  const i=s.indexOf(a)
  assert.ok(i>=0&&s.lastIndexOf(a)===i,'Unexpected adapter marker '+a.slice(0,38))
  return s.slice(0,i)+b+s.slice(i+a.length)
}
export function kernel(){
  const base=staged(),end=base.indexOf('return (M,ctx,x)=>staged(M,ctx,x,"both")')
  assert.ok(end>0)
  const source=[replace(base.slice(0,end),'const startManeuver=','const startBeacon='),
    'return (()=>{','const point=({x,y})=>({x,y})',
    ...[checked,predict,prefer,rally,localBalance,reinforcements,features,estimate,act,beacon].map(f=>clean(f.toString())),
    'return (M,ctx,x,observe)=>checked(M,ctx,beacon(M,ctx,x,observe))','})()','})()'
  ].join('\n')
  assert.doesNotMatch(source,/<\/script|\b(import|export|require|process|workerData|globalThis|document|fetch|traceHash|checkpoint|readFileSync|maneuverProbe)\b/i)
  return source
}
export function render(shared,model){
  validate(model)
  const hash=digest({shared,gate:true,beacon:model}),base=shell(shared)
  function page(s){
    // A test-only runner stops at the first shared command of each turn.
    // It can consume a partially visible layout without a second full map.
    s=replace(s,old(),kernel()+'\nM.beaconPrefix=(notify,observe)=>startBeacon(M,{notify,fallback:()=>({next:()=>null})},M.v1313Model.weights.campaign.beacon,observe)')
    s=replace(s,'model.reserve=Object.freeze('+JSON.stringify(reserve)+')','model.beacon='+JSON.stringify(model))
    s=replace(s,'session.start??=reserveDriver(','session.start??=startBeacon(')
    s=replace(s,'spec.reserve)','spec.beacon,e=>{session.vote=e})')
    s=replace(s,'get frontierChange(){return session.change}',
      'get beaconChange(){return session.change},get beaconVote(){return session.vote}')
    s=replace(s,'session.change=null','session.change=null\n      session.vote=null')
    s=replace(s,"T('预备队实验','Reserve trial')","T('前沿集结实验','Forward assembly')")
    s=replace(s,'name="mistvale-frontier-model" content="'+base.hash+'"','name="mistvale-beacon-model" content="'+hash+'"')
    // A standalone page can also receive a relative FFA seat. Use the
    // same idempotent hero interpretation for both entry points. It only
    // changes the stats of hostile units explicitly marked as FFA.
    s=replace(s,'const startBeacon=',';\n'+heroAdapter()+'\nconst startBeacon=')
    const end=s.indexOf('</script>',s.indexOf('const startBeacon='))
    const code=s.slice(s.lastIndexOf('<script>',end)+8,end)
    assert.doesNotMatch(code,/\b(reserveDriver|traceHash|workerData|checkpoint|outcomes|trainingRows|readIntentFit|maneuverProbe)\b/i)
    new Script(code,{filename:'mistvale-beacon.js'})
    return s
  }
  return {html:page(base.html),ffa:page(base.ffa),hash}
}
export const pages=['Mistvale-Beacon.html','Mistvale-Beacon-FFA.html']
export async function exportTrial({verify=false,key}={}){
  const {frozen}=await import('./mistvale-evolution-beacon-cycle.mjs')
  const {key:candidate,model}=frozen(),{shared}=core()
  assert.match(candidate,/^[0-9a-f]{64}$/)
  if(key!==undefined)assert.equal(key,candidate)
  assert.equal(digest(model.intent),digest(stages().model.x))
  const revision=version([import.meta.url,...['beacon-cycle','beacon-orders','beacon-policy','compass-zones','compass-muster',
    'maneuver-export','maneuver-intent-fit','maneuver-intent','maneuver-policy','maneuver-stage',
    'rendezvous-zones','rendezvous-sight','march-field','contact-field','pressure-hold',
    'frontier-export','campaign-export','march-ffa'].map(k=>'mistvale-evolution-'+k+'.mjs')])
  const {html,ffa,hash}=render(shared,model)
  const receipt={revision,candidate,hash,shared:digest(shared),model:digest(model),kernel:digest(kernel()),
    html:digest(clean(html)),ffa:digest(clean(ffa))}
  const folder=join(root,'training/mistvale/evolution/beacon-browser',digest(receipt))
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [name,body] of [[pages[0],html],[pages[1],ffa],['beacon-portable.json',JSON.stringify(receipt,null,2)+'\n']]){
    const file=join(folder,name)
    if(!verify&&!existsSync(file))writeFileSync(file,body,{encoding:'utf8',flag:'wx'})
    assert.equal(digest(clean(readFileSync(file,'utf8'))),digest(clean(body)))
  }
  return {folder,receipt,model}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},key:{type:'string'}}})
  const {folder,receipt}=await exportTrial(values)
  console.log(JSON.stringify({folder,receipt}))
}
