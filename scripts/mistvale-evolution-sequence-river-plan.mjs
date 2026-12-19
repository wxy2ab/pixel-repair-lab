// Fixed prospective replication on a new DEVELOPMENT namespace. The panel
// ID, algorithms and comparisons are part of the registration, not CLI knobs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {empty,M} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {ledger} from './mistvale-evolution-bastion-river.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {boardSeed,schedule} from './mistvale-evolution-arena.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const base=join(root,'training/mistvale/evolution')
export const home=join(base,'sequence-river')
export const settings=Object.freeze({split:'dev',seed:15971,maps:36,streams:1})
export const opponents=Object.freeze(['staged','shared','v1312'])
export const aliases=Object.freeze([7,24,30,31,34])
export const full='466310ab396a65dd0ba3da1f43b0821ae7802b32b2085e8b6a63e5fb4e6f962d'
const league='6ad05d72fbb10df7e7f6aa5bde0cacb5f20ba45cebf43ba15cd5ef1c7d69ab7f'
const previous='5f5021b38a5ab2c8e57bc53468eee00db85f6645ba623a5380c4e682e4e38738'
const schedulePath=join(home,'dev-15971-r2.json')
function amendment(plan){
  const original=read(join(home,previous,'plan.json'))
  assert.equal(digest(original),previous)
  assert.equal(read(join(home,'dev-15971.json')).key,previous)
  // The first integrity check found a physical/relative seat mismatch in
  // remnant-turn counts before any receipt was accepted. All policies, maps,
  // seats, order, thresholds and allocation are identical to registration 1.
  assert.deepEqual({...plan,code:original.code},original)
}
export const specification=Object.freeze({
  designation:'prospective-development-replication',blind:false,training:false,promotion:false,
  primary:'staged',secondary:['shared','v1312'],cohort:'same full signature repeated in River',
  control:'River champion 0',intervention:'stage 34 on the test seat only',
  opponent:'all other seats use the same named frozen controller in both arms',
  rotation:'all seats of every map, one native opening combat stream, fresh memory per seat per arm',
  common:'known forts, dynamic public volley, checked orders, seat-relative FFA, seed redacted',
  stopping:'fixed panel; no score-dependent stopping, no replacements or retuning',
  smoke:'first two-player map, both seats and all opponents, integrity only, included exactly once',
  analysis:'paired win difference by opponent; seat-weighted all games; map-cluster bootstrap 4000 draws; all nonwins count as zero',
  criteria:'primary 95% lower win delta above zero and at least 6 improved maps, no extra timeouts, attack tempo >=97%; secondary descriptive only',
  scope:'counts per opponent, no pooling shared maps, no ability or release claim from smoke'
})
const sources=['sequence-river-plan','sequence-river-game','sequence-river-report','sequence-river-run',
  'arena','river-distinct','bastion-river','bastion-river-gate','rank-repair-cohort','reactive-fit',
  'known-forts','rank-cache','relief-public','beacon-orders','campaign-gate','adaptive-driver',
  'adaptive-menu','adaptive-town','recruit-menu','sortie','reactive-format','reactive-union','adaptive-recipe',
  'maneuver-stage','maneuver-policy','maneuver-intent','march-field','contact-field','rendezvous-sight',
  'pressure-hold','rescue']
export function code(){
  return digest([simulation(),version(['mistvale-v13-auto-gate.mjs','mistvale-v13-auto-jobs.mjs',
    'mistvale-parallel.mjs','train-mistvale-v13-auto.mjs',...sources.map(s=>'mistvale-evolution-'+s+'.mjs')])])
}
function anchors(){
  const past=ledger(34)
  assert.deepEqual(past.champion,empty())
  const stages=past.history.filter(t=>t.incumbent===signature(past.champion)&&t.source===past.source&&t.key===full)
  assert.deepEqual(stages.map(t=>t.stage),aliases)
  const original=read(join(stagePath(river,34),'model.json'))
  assert.equal(signature(original),full)
  const dir=join(base,'sentry/league',league)
  const data=read(join(dir,'model.json')),plan=read(join(dir,'plan.json'))
  assert.equal(digest(plan),league)
  assert.equal(digest(data),'f065b70f133f2036708bc3f99b3dcbd4eaad392ae7c660671e61165be79ee094')
  const {policy,model:{intent}}=data
  assert.equal(digest(policy),plan.fallback)
  assert.equal(digest(intent),plan.intent)
  return {tip:past.tip,source:past.source,aliases,signature:full,control:past.champion,candidate:original,
    league,policy,intent}
}
export function panel(){
  const maps=schedule(settings).filter(t=>t.seat===0).map(({i,config})=>({i,config}))
  assert.equal(maps.length,settings.maps*3)
  const unique=new Set()
  for(const {i,config:c} of maps){
    assert.equal(c.seed,boardSeed('dev',settings.seed,i,c.sides))
    assert.ok(c.seed>=0x80000000&&c.seed<0xc0000000&&!unique.has(c.seed))
    unique.add(c.seed)
  }
  return maps
}
export function rotation(maps){
  return maps.flatMap(({config:{sides}},map)=>opponents.flatMap(opponent=>
    Array.from({length:sides},(_,seat)=>({map,opponent,seat}))))
}
export const smoke=t=>t.map===0
function terrainSet(){
  const seen=new Set()
  for(let k=1;k<=34;k++){
    const dir=stagePath(river,k),maps=read(join(dir,'maps.json'))
    assert.equal(digest(maps),read(join(dir,'summary.json')).hashes.maps)
    for(const t of maps)seen.add(t.terrain)
  }
  return seen
}
export function validate(plan){
  amendment(plan)
  assert.deepEqual(plan.settings,settings)
  assert.deepEqual(plan.specification,specification)
  assert.equal(plan.code,code())
  assert.deepEqual(plan.models,anchors())
  const maps=panel()
  assert.deepEqual(plan.maps.map(({i,config})=>({i,config})),maps)
  assert.deepEqual(plan.pairs,rotation(maps))
  assert.equal(plan.pairs.length,972)
  assert.equal(plan.pairs.filter(smoke).length,6)
  const seen=terrainSet()
  for(const {terrain} of plan.maps){
    assert.match(terrain,/^[0-9a-f]{64}$/)
    assert.ok(!seen.has(terrain),'Duplicate map')
    seen.add(terrain)
  }
}
export function registered(){
  const {key}=read(schedulePath)
  assert.match(key,/^[0-9a-f]{64}$/)
  const folder=join(home,key),plan=read(join(folder,'plan.json'))
  assert.equal(digest(plan),key)
  validate(plan)
  return {key,folder,plan}
}
export function freeze(){
  const unlock=lock(home)
  try{
    if(existsSync(schedulePath))return registered()
    const maps=panel().map(({i,config})=>{
      const g=open(config)
      try{return {i,config,terrain:digest(M.mapOf(g.view()).tiles)}}finally{g.dispose()}
    })
    const plan={settings,specification,code:code(),models:anchors(),maps,pairs:rotation(maps)}
    validate(plan)
    const key=digest(plan),folder=join(home,key)
    write(folder,'plan',plan)
    write(home,'dev-15971-r2',{key,previous})
    return {key,folder,plan}
  }finally{unlock()}
}
