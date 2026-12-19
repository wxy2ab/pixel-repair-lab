// A standalone browser player for the same two frozen models as the
// reserve comparison. Only the live duty controller is added to shared.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root} from './mistvale-evolution-jobs.mjs'
import {build} from './mistvale-evolution-campaign-export.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {gap,zones,value} from './mistvale-evolution-rendezvous-zones.mjs'
import {corridor,laneDesign,orderOf} from './mistvale-evolution-rendezvous-lanes.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {watch} from './mistvale-evolution-rendezvous-screen.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {linePlan} from './mistvale-evolution-duty-line.mjs'
import {followLine,lineStrike} from './mistvale-evolution-duty-support.mjs'
import {duty} from './mistvale-evolution-duty-policy.mjs'

export const dir=join(root,'training/mistvale/evolution/duties')
export const target=join(dir,'Mistvale-Duties.html')
const sharedHash='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
const frontHash='dce4964c516e56829397fcaa0f9b7ee5f65f6d03def4dd91851cfef54ca6a465'
const normalized=s=>s.replaceAll('\r\n','\n')
const source=f=>normalized(Function.prototype.toString.call(f))
function part(name,start,end){
  const text=normalized(readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8'))
  const i=text.indexOf(start),j=text.indexOf(end)
  assert.ok(i>=0&&text.lastIndexOf(start)===i&&j>i&&text.lastIndexOf(end)===j,
    'Unexpected private helper boundary in '+name)
  return text.slice(i,j).trimEnd()
}
function replaceOnce(s,token,replacement){
  const i=s.indexOf(token)
  assert.ok(i>=0&&i===s.lastIndexOf(token),'Missing or ambiguous browser slot '+token)
  return s.slice(0,i)+replacement+s.slice(i+token.length)
}
function primary(spec,choose){return choose}
function kernel(){
  return [
    'const duty=(()=>{',
    ...[gap,zones,value,corridor,laneDesign,orderOf].map(source),
    'const d=gap',
    part('rendezvous-front','const min=','export function frontDesign('),
    part('rendezvous-screen','function health(','export function watch('),
    part('fork-push','const same=','export function push('),
    ...[frontDesign,frontPredict,sighting,watch,allowed,landings,place,matrix,evaluateMatrix,
      roster,linePlan,followLine,lineStrike,duty].map(source),
    'return duty',
    '})()'
  ].join('\n')
}
export function model(){
  return {shared:core().shared,front:teamModel().model}
}
export function render(spec){
  assert.deepEqual(Object.keys(spec).sort(),['front','shared'])
  const {shared,front}=spec
  assert.equal(digest(shared),sharedHash,'Changed shared fallback')
  assert.equal(digest(front),frontHash,'Changed team forecast')
  // build serializes and escapes both objects. The second slot carries
  // the team forecast. There is no switch away from the shared policy.
  const html=build({shared,gate:front},primary)
  const anchor='const selectPolicy=(',pos=html.indexOf(anchor)
  const from=html.lastIndexOf('<script>',pos)+8,to=html.indexOf('</script>',pos)
  assert.ok(pos>from&&from>=8&&to>pos&&pos===html.lastIndexOf(anchor))
  let body=replaceOnce(html.slice(from,to),anchor,kernel()+'\n'+anchor)
  body=replaceOnce(body,'campaign:model','campaign:{shared:model.shared,front:model.gate}')
  // Keep one episode and roster history per match. Each new turn gets
  // fresh shared orders, while re-entry resumes the pending formation.
  body=replaceOnce(body,
    'session.driver=adaptiveDriver(M,(v,p)=>previous(v,p,search),s,{memory,weights},session.decide)',
    ['session.fallback=v=>adaptiveDriver(M,(live,p)=>previous(live,p,search),v,{memory,weights},session.decide)',
      'session.start??=duty(M,{fallback:v=>session.fallback(v)},spec.front,()=>true)',
      'session.driver=session.start(s)'].join('\n      '))
  assert.doesNotMatch(body,/<\/script/i)
  new Script(body,{filename:'mistvale-duty-player.js'})
  const page=replaceOnce(html.slice(0,from)+body+html.slice(to),
    "T('战役实验','Campaign trial')","T('职责协同实验','Unit duties trial')")
  return replaceOnce(page,'</head>','  <meta name="mistvale-duty-model" content="'+
    digest({shared,front})+'">\n</head>')
}
export function portable({verify=false}={}){
  const spec=model(),html=render(spec)
  const receipt={model:digest(spec),shared:sharedHash,front:frontHash,accept:'all',
    kernel:digest(kernel()),html:digest(normalized(html))}
  const files=[[target,html],[join(dir,'portable.json'),JSON.stringify(receipt,null,2)+'\n']]
  function check([file,text]){
    assert.equal(digest(normalized(readFileSync(file,'utf8'))),digest(normalized(text)),
      'Changed duty artifact '+file)
  }
  for(const pair of files)if(verify||existsSync(pair[0]))check(pair)
  if(!verify){
    mkdirSync(dir,{recursive:true})
    for(const pair of files)if(!existsSync(pair[0])){
      writeFileSync(pair[0],pair[1],{encoding:'utf8',flag:'wx'})
      check(pair)
    }
  }
  return receipt
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(portable(values)))
}
