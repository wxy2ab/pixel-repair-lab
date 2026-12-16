// Run the browser's own AI and legal commands, one game at a time. No renderer,
// network calls, parallel workers, artificial movement or combat RNG overrides.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const string = { type: 'string' }, flag = { type: 'boolean' }
const { values: args } = parseArgs({ options: {
  source: string, suite: string, seed: string, samples: string, chapters: string,
  mode: string, difficulty: string, size: string, sides: string, style: string, heroes: string,
  victory: string, project: string, buildings: string, richness: string, frontier: string, fog: string,
  'town-actions': string, 'town-trade': string,
  v136b: flag, v137: flag, v137b: flag, v138: flag, v139: flag, v1310: flag, v1311: flag, v1312: flag,
  story: string, tour: string, choices: string, batch: flag, verify: flag, json: flag, help: flag, charge: string, super: flag, experimental: flag, strategy: flag, ehp: flag, six: flag, q: flag, company: flag, v4: flag, v5: flag, v6: flag, v7: flag, v8: flag, v9: flag, v10: flag, v11: flag, v12: flag, v13: flag, v131: flag, v132: flag, v133: flag, v134: flag, v135: flag, v136: flag,
} })
if (args.help) {
  console.log(`node scripts/simulate-mistvale.mjs [options]
  --suite classic,random,story   Default sets. Add tour for the four-stage examples/tour.json
                                 Add campaign for a connected twelve-chapter main campaign
                                 tide for independent Tidekin maps, tide-route for their connected story
                                 grove, forge, sky and dusk for faction maps, append -route for a full campaign
  --batch                        3 samples, all 12 classic chapters (default 1 sample, chapters 1–3)
  --seed 2026                    First uint32 seed (default 2026, authored seed for stories)
  --samples 3                    Consecutive seeds per case, 1–24
  --chapters 1,3,6               Classic chapters, each starting with its base army
  --mode war,city,mixed,puzzle   Random single-map modes
  --size 1 --sides 3             Random map settings (0–4 and 2–4). Sizes 3 and 4 are 33×25 and 41×31.
  --frontier all                 Random sites (off, all, passages, sanctums, events)
  --fog partial                  Random exploration fog (off, partial, all)
  --difficulty 1                 Set easy (0), standard (1) or hard (2) for all chapters
  --heroes assist                Hero management (manual, assist or full)
  --victory leaders              Random victory rule (leaders or eliminate)
  --project off --buildings 3 --richness 2   Random city goals and resources
                                 (off, trade, beacon or either, 2–6 and 1–3)
  --town-actions 1 --town-trade 1   Random maps only. Per-turn town and trade limits (0–999, 0 is unlimited).
                                 A trade uses one town action.
  --tour file.json               With --suite tour, load a local expedition configuration
  --story file.json              Test a local AI story in place of both bundled books
  --choices 01                   Story decisions, one digit per transition, default 0
  --style balanced               Player AI (balanced, raider, warden, settler, explore)
  --super                        Use enhanced planning for the player only
  --v1312                        With --super, try offline V13.12 Offensive Support on large war and city maps, then V13.11 and its fallbacks
  --v1311                        With --super, try offline V13.11 Turn Synergy on large war and city maps, then V13.10 and its fallbacks
  --v1310                        With --super, try offline V13.10 Coordination on large war and city maps, then V13.9 and its fallbacks
  --v139                         With --super, try offline V13.9 Teamwork on large war and city maps, then V13.8 and its fallbacks
  --v138                         With --super, try offline V13.8 Tides on large war and city maps, then V13.7b and its fallbacks
  --v137b                        With --super, try offline V13.7b Relay on large war and city maps, then V13.7 and its fallbacks
  --v137                         With --super, try offline V13.7 Campaigner on large war and city maps, then V13.6b and its fallbacks
  --v136b                        With --super, try offline V13.6b Finisher on large war and city maps, then V13.6 and its fallbacks
  --v136                         With --super, try offline V13.6 Replay on large war and city maps, then V13.5 and its fallbacks
  --v135                         With --super, try offline V13.5 Siegecraft on large war and city maps, then V13.4 and its fallbacks
  --v134                         With --super, try offline V13.4 Siege on large war and city maps, then V13.3 and its fallbacks
  --v133                         With --super, try offline V13.3 Adaptive on large war and city maps, then V13.2 and its fallbacks
  --v132                         With --super, try offline V13.2 lookahead on large war and city maps, then V13.1 and its fallbacks
  --v131                         With --super, try offline V13.1 on large war and city maps, then V13 and its fallbacks
  --v13                          With --super, try offline V13 on large war and city maps, then V12.4 and its fallbacks
  --v12                          With --super, try V12.4 on large two- to four-army war and city maps, then V11 and its fallbacks
                                 Example: --suite random --mode city --victory eliminate --size 3 --sides 4 --fog all --difficulty 2 --town-actions 1 --town-trade 1 --super --v12
  --v11                          With --super, try V11 on large war/city expeditions, then V10 and its fallbacks
                                 Example: --suite random --mode city --size 4 --sides 4 --fog all --difficulty 2 --super --v11
  --v10                          With --super, try V10 on large war/city expeditions, then V9, V8, V7, V5, V3 and super
                                 Example: --suite random --mode war --size 4 --sides 4 --fog all --difficulty 2 --super --v10
  --v9                           With --super, try V9 on large war/city expeditions, then V8, V7, V5, V3 and super
                                 Example: --suite random --mode war --size 3 --difficulty 2 --super --v9
  --v8                           With --super, try V8 on large war/city expeditions, then V7, V5, V3 and super
                                 Example: --suite random --mode city --size 4 --difficulty 2 --super --v8
  --v7                           With --super, try V7 on large war/city expeditions, then V5, V3 and super
                                 Example: --suite random --mode war --size 3 --difficulty 2 --super --v7
  --v6                           With --super, try V6 on campaigns and fall back to V3 on eligible expeditions
  --v5                           With --super, try V5 on campaigns and fall back to V3 on eligible expeditions
  --v4                           With --super, try V4 on campaigns and fall back to V3 on eligible expeditions
  --company                      With --super, try the V3 recruitment and formation ensemble
  --q                            With --super, test the trained Q controller on open expeditions
  --six                          With --super, try search using just HP and actual/potential threat
  --ehp                          With --super, try effective HP search on eligible open expeditions
  --strategy                     With --super, try the private strategy policy on eligible open expeditions
  --experimental                 With --super, replay the unpromoted search and budget candidate
  --charge 0                     First N player turns march at the enemy keep before normal AI
  --source path                  Trusted game source directory, e.g. a frozen baseline
  --verify                       Validate saves after every command (slower)
  --json                         Print machine-readable summaries and per-game records

Story and tour failures end that run. Victories carry the two highest-ranked veterans and gear.
Rates use actual strike events including counterattacks. Distances count opening attacks.
Times measure simulation work per round, excluding the browser, animation and map generation.`)
  process.exit(0)
}
function number(value, min, max, key) {
  if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) throw Error('Invalid ' + key)
  return Number(value)
}
function select(value, allowed) {
  const choices = value?.split(',') ?? allowed
  if (!choices.every(item => allowed.includes(item))) throw Error('Expected one or more of ' + allowed.join(', '))
  return [...new Set(choices)]
}
const source = resolve(args.source ?? fileURLToPath(new URL('../games/mistvale/', import.meta.url)))
const bookIds=['grove','forge','sky','dusk']
const suites = select(args.suite ?? 'classic,random,story', ['classic', 'random', 'story', 'tour','campaign','tide','tide-route',
  ...bookIds.flatMap(id=>[id,id+'-route'])])
const samples = number(args.samples ?? (args.batch ? 3 : 1), 1, 24, 'samples')
const seed = args.seed === undefined ? undefined : number(args.seed, 0, 0xffffffff, 'seed')
const modes = select(args.mode, ['war', 'city', 'mixed', 'puzzle'])
const choices = args.choices ?? '0'
const style = args.style ?? 'balanced'
const heroMode = args.heroes ?? 'assist'
const charge = number(args.charge??0,0,99,'charge')
if(charge&&suites.some(name=>!['classic','tide',...bookIds].includes(name)))throw Error('Use --charge with standalone classic, tide, grove, forge, sky or dusk')
if (!['manual','assist','full'].includes(heroMode)) throw Error('Unknown hero management mode')
if (!/^[01]{1,7}$/.test(choices)) throw Error('Use 1–7 binary story choices')
if (!['balanced', 'raider', 'warden', 'settler', 'explore'].includes(style)) throw Error('Unknown AI style')
const options = {
  size: number(args.size ?? 1, 0, 4, 'size'),
  difficulty: number(args.difficulty ?? 1, 0, 2, 'difficulty'),
  sides: number(args.sides ?? 3, 2, 4, 'sides'),
  buildings: number(args.buildings ?? 3, 2, 6, 'buildings'),
  richness: number(args.richness ?? 2, 1, 3, 'richness'),
  project: args.project ?? 'off', victory: args.victory ?? 'leaders',
  ...(args.frontier!==undefined?{frontier:args.frontier}:{}),
  ...(args.fog!==undefined?{fog:args.fog}:{}),
}
for(const key of ['actions','trade']){
  const flag='town-'+key
  if(args[flag]===undefined)continue
  if(!suites.includes('random'))throw Error('Use --'+flag+' with --suite random')
  options.townLimits??={}
  options.townLimits[key]=number(args[flag],0,999,flag)
}
const tideScripts = suites.some(name=>name.startsWith('tide')) ?
  ['tide-early','tide-middle','tide-finale','tide','tide-ai'] : []
const books=bookIds.filter(id=>suites.includes(id)||suites.includes(id+'-route'))
const bookFiles=books.flatMap(id=>id==='dusk'?['dusk','dusk-early','dusk-middle','dusk-finale']:[id])
if(args.strategy&&!args.super)throw Error('Use --strategy together with --super')
if(args.six)args.ehp=true
if(args.ehp&&(!args.super||args.strategy))throw Error('Use --ehp with --super and without --strategy')
// Use release order. Both 1372 and 1362 predate 1310 (V13.10).
const largeMapControllers=[1312,1311,1310,139,138,1372,137,1362,136,135,134,133,132,131,13,12,11,10,9,8,7,5]
const controllerName=v=>v===1372?'v137b':v===1362?'v136b':'v'+v
const versions=[4,6,...largeMapControllers].filter(v=>args[controllerName(v)])
const trial=versions[0]??(args.company?3:args.q)
const expeditionControllers=trial>=7?largeMapControllers.slice(largeMapControllers.indexOf(trial)).map(controllerName).concat('company'):null
if(versions.length){
  if(versions.length>1||args.company||args.q)throw Error('Choose one of --v4, --v5, --v6, --v7, --v8, --v9, --v10, --v11, --v12, --v13, --v131, --v132, --v133, --v134, --v135, --v136, --v136b, --v137, --v137b, --v138, --v139, --v1310, --v1311, --v1312, --company or --q')
  args.company=true
}
if(args.company){
  if(args.q)throw Error('Choose --q or --company')
  args.q=true
}
if(args.q&&(!args.super||args.ehp||args.strategy||args.experimental||style!=='balanced'||heroMode!=='assist'))
  throw Error('Use '+(versions.length?'--'+controllerName(trial):args.company?'--company':'--q')+' with --super alone, balanced style and assist heroes')
const strategyScripts=args.strategy||args.ehp||args.q?['front-tactics','strategy-field','strategy-economy','strategy-supply','strategy-value',
  'strategy-calibration','strategy-orders','strategy-search','strategy-model','strategy-weights','strategy-pilot',...(args.ehp||args.q?['ehp-armor','ehp-threat','ehp-value','ehp-model','ehp-weights','ehp-network','ehp-investment','ehp-potential','ehp-actions','ehp-six']:[]),
  ...(args.q?['q-orders','q-state','q-policy','q-weights','q-full-weights','q-driver']:[]),
  ...(args.company?['q-company','q-company-state','q-company-model','q-company-weights']:[]),
  ...(trial>=4?['v4-command','v4-policy','v4-weights','v4-fog-weights']:[]),
  ...(trial>=5?['v5-command','v5-policy','v5-weights']:[]),
  ...(trial>=7?['v7-command','v7-policy','v7-weights']:[]),
  ...(trial>=8?['v8-command','v8-policy','v8-weights']:[]),
  ...(trial>=9?['v9-command','v9-policy','v9-weights']:[]),
  ...(trial>=10?['v10-command','v10-weights','v10-policy']:[]),
  ...(trial>=11?['v11-command','v11-weights','v11-policy']:[]),
  ...(trial>=12?['v12-command','v12-weights','v12-policy','v12-wide','v12-wide-weights',
    'v12-budget','v12-budget-weights','v12x-policy',
    'v12-fortress','v12-league','v12-fronts','v12-league-weights','v12b-policy']:[]),
  ...(args.v6?['v6-ice','v6-policy']:[])]:[]
// Apply the same unit prices and stats to every controller, including the
// ordinary AI. Historical --source snapshots predate this balance pass.
if(!args.source||existsSync(resolve(source,'v12-balance.js')))strategyScripts.push('v12-balance')
if(trial>=12)strategyScripts.push('v12-tide','v12-triad','v12-marshal','v12-marshal-weights','v12c-policy')
if(trial>=12&&(!args.source||existsSync(resolve(source,'v12d-policy.js'))))
  strategyScripts.push('v12-shoal','v12-dusk','v12d-weights','v12d-policy')
if(trial>=13)strategyScripts.push('v13-search','v13-tactical','v13-command','v13-economy','v13-weights','v13-policy',
  'v13-front','v13-wave','v13-siege','v13-control-weights','v13-control','v13-reserve','v13-reserve-weights','v13-release')
if(trial>=131)strategyScripts.push('v131-cohort','v131-economy','v131-air','v131-flow','v131-muster',
  'v131-rally','v131-weights','v131-policy')
if(trial>=132)strategyScripts.push('v132-routes','v132-potential','v132-value','v132-weights','v132-policy')
if(trial>=133)strategyScripts.push('v133-response','v133-response-weights','v133-features','v133-weights','v133-growth','v133-selection','v133-policy')
if(trial>=134)strategyScripts.push('v134-duel','v134-siege','v134-weights','v134-policy','v134-release')
if(trial>=135)strategyScripts.push('v135-races','v135-front','v135-reserve','v135-weights','v135-policy','v135-observation')
if(trial>=136)strategyScripts.push('v136-assault','v136-tools','v136-weights','v136-policy')
if(expeditionControllers?.includes('v136b'))strategyScripts.push('v136-window','v136-safety')
if(expeditionControllers?.includes('v137'))strategyScripts.push('v137-operations','v137-sequence','v137-company','v137-weights','v137-policy')
if(expeditionControllers?.includes('v137b'))strategyScripts.push('v137-relay-weights','v137-relay')
if(expeditionControllers?.includes('v138'))strategyScripts.push('v138-actions','v138-finish','v138-march','v138-intercept','v138-weights','v138-policy')
if(expeditionControllers?.includes('v139'))strategyScripts.push('v139-skills','v139-plans','v139-weights','v139-policy')
if(expeditionControllers?.includes('v1310'))strategyScripts.push('v1310-pairs','v1310-weights','v1310-policy')
if(expeditionControllers?.includes('v1311'))strategyScripts.push('v1311-pairs','v1311-weights','v1311-policy')
if(expeditionControllers?.includes('v1312'))strategyScripts.push('v1312-pairs','v1312-growth','v1312-weights','v1312-policy')
for (const script of ['campaign', ...tideScripts,...bookFiles, 'units', 'creatures', 'abilities', 'heroes', 'studies', 'hero-ai', 'items', 'gear-advisor', 'pack-gear', 'scenarios', 'expeditions',
  'puzzles', 'economy', 'tactics', 'engine', 'operations', ...(books.length?['chronicles']:[]), 'wild', 'missions', 'stories', 'library', 'transport', 'domains', 'world', 'fog-chapters', 'fog', ...(args.super?['super-items','super-economy','super-invest','super-growth','budget-weights','super-budget','duel-weights','super-duel','campaign-policy','search-weights','super-search','super-ai']:[]), ...strategyScripts]) {
  const file = resolve(source, script + '.js')
  if (['campaign-policy','search-weights','super-search','gear-advisor','pack-gear','creatures', 'abilities', 'heroes', 'studies', 'hero-ai', 'wild', 'operations', 'transport', 'domains', 'world', 'fog-chapters', 'fog'].includes(script) && !existsSync(file)) continue // Earlier baselines
  await import(pathToFileURL(file).href)
}
const M = globalThis.MV
M.scenario(options)
const chapters = select(args.chapters ?? (args.batch ? undefined : '1,2,3'),
  M.chapters.map((_, i) => String(i + 1))).map(Number)
const stories = args.story ? { custom: JSON.parse(readFileSync(args.story, 'utf8')) } : M.storySamples
if(args.tour!==undefined&&!suites.includes('tour'))throw Error('Use --tour with --suite tour')
const tourFile = args.tour===undefined?resolve(source, 'examples/tour.json'):resolve(args.tour)
const tour = suites.includes('tour') && (args.tour!==undefined||existsSync(tourFile) ? M.scenario(JSON.parse(readFileSync(tourFile,'utf8').replace(/^\uFEFF/,''))) : M.tour(2026))
const games = [], routes = []
const add = (obj, key, n = 1) => { obj[key] = (obj[key] ?? 0) + n }
const team = side => side ? 'rivals' : 'player'
const round = n => Math.round(n * 100) / 100
const rate = (num, den) => den ? round(100 * num / den) : null
const average = values => round(values.reduce((sum, n) => sum + n, 0) / values.length)

// Read odds and distance before the fight, since either unit may die.
// Count attempted counters, including misses, separately from available ones.
function attackInfo(s, a) {
  const unit = s.units.find(u => u.id === a.id), foe = s.units.find(u => u.id === a.target)
  const preview = M.preview(s, a.id, a.target, a.attack)
  if (!preview) throw Error('Missing combat preview for ' + JSON.stringify(a))
  const aura = [unit, foe].some(u => M.skillEffects?.(s, u).list.some(v => v.kind === 'aura'))
  return { ...preview, distance: M.distance(unit, foe), side: unit.side, rival: foe.side, aura }
}
function recordBattle(metrics, a, info, events) {
  const blows = events.filter(e => e.kind === 'strike')
  const returned = blows.some(e => e.id === a.target)
  const missedAll = !blows.some(e => e.id === a.id && e.damage > 0)
  const ranged = info.attacker.range === 'ranged'
  for (const key of ['all', 'distance' + info.distance, ranged ? 'ranged' : 'melee']) {
    const row = metrics.combat[key] ??= {}
    add(row, 'attacks')
    add(row, 'ranged', Number(ranged))
    add(row, 'counterAvailable', Number(!!info.defender))
    add(row, 'countered', Number(returned))
    add(row, 'missedAll', Number(missedAll))
    add(row, 'withAura', Number(info.aura))
  }
  const missed = new Set()
  for (const e of blows) {
    const counter = e.id === a.target
    const attack = counter ? info.defender : info.attacker
    const side = team(counter ? info.rival : info.side)
    const hit = e.hit ?? e.damage > 0
    const groups = ['all', counter ? 'counter' : 'opening', side, 'distance' + info.distance]
    if (missed.has(e.id)) groups.push('afterMiss')
    if (hit) missed.delete(e.id)
    else missed.add(e.id)
    for (const key of groups) {
      const row = metrics.strikes[key] ??= {}
      add(row, 'attempts')
      add(row, 'hits', Number(hit))
      add(row, 'crit', Number(e.impact === 'crit'))
      add(row, 'precision', Number(e.impact === 'precision'))
      add(row, 'damage', e.damage)
      // A follow-up can have different odds from the initial forecast.
      add(row, 'chanceSum', e.chance ?? attack.chance)
      add(row, 'baseSum', attack.chance)
    }
  }
}
function recordEvents(metrics, events, side) {
  for (const e of events) {
    if (e.kind === 'skill') {
      const row = metrics.skills[team(side)]
      add(row, e.skill)
      add(metrics.skills.byKind, M.skills[e.skill].kind)
      add(metrics.skills, 'healing', e.amount ?? 0)
      if (e.damage) {
        add(metrics.skills, 'damagingHits')
        if (e.impact) add(metrics.skills, e.impact)
      }
    } else if (e.kind === 'economy') {
      const row = metrics.economy[team(e.side ?? side)]
      add(row, e.op)
      if (e.op === 'build') add(row, 'build.' + e.type)
      if (e.op === 'capital' || e.op === 'upgrade') add(row, e.op + '.level' + (e.level ?? 2))
    }
  }
}

// A reproducible comparison opening. Keep the lord home to recruit and
// move each existing company once towards the closest enemy keep. Do not
// touch any RNG or change the opposition, roster or resources in either run.
function directOrder(s,marched) {
  const destination=M.mapOf(s).spawns.find(u=>u.side&&u.type==='leader')
  for(const u of s.units){
    if(u.side||u.type==='leader'||u.acted||marched.has(u.id))continue
    marched.add(u.id)
    const move=M.pursue(s,u,destination)
    if(move)return move
  }
}
// qPlans counts the opening once. An extra assist is chosen later, when
// the actual strike is known. Count it only if the model adds a cast.
const supportControllers=['v1311','v1312']
function observeTurnSynergy(s,name,stats) {
  const model=M[name+'Model']
  let pending=false
  return M[name+'Turn'](s,{...model,assist(rows){
    const index=M[name+'Pick'](rows,model.weights)
    if(index>=0){
      const {kind,cast}=rows[index]
      add(stats.byKind,kind)
      add(stats.bySkill,cast.skill)
      pending=true
    }
    return index
  },track(event){
    if(!pending)return
    if(event.endsWith('/complete'))stats.completed++
    else if(event.endsWith('/stop'))stats.stopped++
    else return
    pending=false
  }})
}
function simulate(s, suite, mode) {
  const map = M.mapOf(s)
  const id = { suite, mode, chapter: s.chapter + 1, seed: s.config?.seed ?? s.seed, lineage: s.lineage }
  const metrics = {
    combat: {}, strikes: {}, skills: { player: {}, rivals: {}, byKind: {} },
    economy: { player: {}, rivals: {} }, commands: {},
  }
  const roundsMs = []
  let elapsed = 0, steps = 0, commands = 0, qTurn = null
  if(args.q)metrics.qPlans={}
  if(expeditionControllers)metrics.qControllers={}
  if(args.json&&supportControllers.some(name=>args[name]))metrics.qAssists={byKind:{buff:0,debuff:0},bySkill:{},completed:0,stopped:0}
  const marched = new Set()
  const fail = (message, action) => {
    throw Error(message + ' ' + JSON.stringify({ ...id, round: s.round, side: s.side, action }))
  }
  if (!M.valid(s)) fail('Invalid start')
  while (s.phase === 'playing') {
    const { side, round: turn } = s
    const started = performance.now()
    const push=!side&&turn<=charge?directOrder(s,marched):null
    if(!steps&&args.q&&!side&&turn>charge){
      if(expeditionControllers){
        let controller='super'
        for(const name of expeditionControllers){
          if(metrics.qAssists&&supportControllers.includes(name))qTurn=observeTurnSynergy(s,name,metrics.qAssists)
          else qTurn=name==='v12'?(M.v12dTurn??M.v12cTurn)(s):M[name+'Turn'](s)
          if(qTurn){controller=name;break}
        }
        add(metrics.qControllers,controller)
      }else if(versions.length){
        const campaignTurn=args.v6?M.v6Turn:args.v5?M.v5Turn:M.v4Turn
        qTurn=campaignTurn(s)??M.companyTurn(s)
      }else qTurn=args.company?M.companyTurn(s):M.qTurn(s)
      if(qTurn)add(metrics.qPlans,qTurn.plan?.name??controllerName(trial))
    }
    const action = push??qTurn?.next(s)??M.ai(s, side ? undefined : { style, focus: 0, heroMode, super:!!args.super, experimental:!!args.experimental, strategyTrial:!!args.strategy, ehpTrial:!!args.ehp, sixTrial:!!args.six })
    if (!action || ++steps > 6 * s.units.length + 150) fail('AI stalled', action)
    const info = action.kind === 'attack' && attackInfo(s, action)
    const events = M.act(s, action)
    elapsed += performance.now() - started
    if (!events) fail('Illegal command', action)
    if (args.verify && !M.valid(s)) fail('Invalid save', action)
    if (info) recordBattle(metrics, action, info, events)
    recordEvents(metrics, events, side)
    add(metrics.commands, action.kind)
    commands++
    if (turn !== s.round || side !== s.side) {steps = 0;marched.clear();qTurn=null}
    if (turn !== s.round || s.phase !== 'playing') {
      roundsMs.push(round(elapsed))
      elapsed = 0
    }
  }
  if (!M.valid(s)) fail('Invalid result')
  if (s.eco) {
    const row = metrics.economy.player
    row.controlledAtEnd = M.ecoCount(s, 0)
    row.projectAtEnd = M.projectLevel(s, 0)
    add(row, 'finalCapital.level' + (M.capitalLevel?.(s, 0) ?? 1))
  }
  games.push({ ...id, ...(expeditionControllers?{width:map.w,height:map.h}:{}), difficulty: M.difficultyOf?.(s) ?? map.rules?.difficulty ?? 1,
    heroes: s.units.filter(u=>M.heroInfo?.(u)).map(u=>({id:M.heroInfo(u).id,level:M.heroInfo(u).level,skills:u.learned??[]})),
    title: map.title.en, outcome: s.phase, reason: s.reason, rounds: s.round,
    limit: map.limit, roundsMs, commands, progress: M.progress(s), goals: s.config && M.objectives(s), metrics })
}
const veterans = s => s.units.filter(u => !u.side && u.type !== 'leader')
  .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp).slice(0,2).map(u=>u.id)
const main = (i,seed,party,gear)=>M.startClassic ? M.startClassic(i,options.difficulty,seed,party,gear) : M.newGame(i,seed,party,gear)
const tide = (i,seed,party,gear)=>M.startTide(i,options.difficulty,seed,party,gear)
function mainRoute(seed, start=main, name='campaign', length=M.chapters.length) {
  let s=start(0,seed)
  for (;;) {
    simulate(s,name,M.mapOf(s).mission)
    if (s.phase!=='won'||s.chapter+1>=length)break
    s=start(s.chapter+1,seed,M.veterans(s,veterans(s)),M.carryItems(s))
  }
  routes.push({name,seed,won:s.phase==='won',cleared:s.chapter+Number(s.phase==='won'),length})
}
function playRoute(config, name) {
  if (args.difficulty!==undefined) {
    if(config.book)config=M.storyConfig({...config.book,chapters:config.book.chapters.map(c=>({...c,difficulty:options.difficulty}))})
    else {
      const {difficulty}=options
      const stages=config.stages?.map(c=>c&&({...c,difficulty}))
      config=M.scenario(stages?{...config,difficulty,stages}:{...config,difficulty})
    }
  }
  let s = M.createExpedition(config)
  for (;;) {
    simulate(s, name ? 'story' : 'tour', name ?? M.stageConfig(config, s.chapter).mode)
    if (s.phase !== 'won' || s.chapter + 1 >= config.length) break
    const party = veterans(s)
    s = M.nextChapter(s, party, Number(choices[s.chapter] ?? 0))
  }
  routes.push({ name: name ?? 'tour', seed: config.seed, lineage: s.lineage,
    won: s.phase === 'won', cleared: s.chapter + Number(s.phase === 'won'), length: config.length })
}
for (let i = 0; i < samples; i++) {
  const next = ((seed ?? 2026) + i) >>> 0
  if (suites.includes('classic')) {
    for (const n of chapters) simulate(main(n - 1, next), 'classic', M.chapters[n - 1].mission)
  }
  if (suites.includes('campaign')) mainRoute(next)
  if (suites.includes('tide')) for (const n of chapters) simulate(tide(n-1,next),'tide',M.tideChapters[n-1].theme)
  if (suites.includes('tide-route')) mainRoute(next,tide,'tide-route',M.tideChapters.length)
  for(const id of books){
    const start=(i,seed,party,gear)=>M.startBook(id,i,options.difficulty,seed,party,gear)
    const maps=M.books[id].chapters
    if(suites.includes(id))for(const n of chapters)simulate(start(n-1,next),id,maps[n-1].motif.en)
    if(suites.includes(id+'-route'))mainRoute(next,start,id+'-route',maps.length)
  }
  if (suites.includes('random')) {
    for (const mode of modes) simulate(M.createExpedition({ ...options, length: 1, mode, seed: next }), 'random', mode)
  }
  if (suites.includes('story')) {
    for (const [name, story] of Object.entries(stories)) {
      playRoute(M.storyConfig({ ...story, seed: ((seed ?? story.seed) + i) >>> 0 }), name)
    }
  }
  if (tour) playRoute({ ...tour, seed: ((seed ?? tour.seed) + i) >>> 0 })
}

function combine(target, data) {
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'number') add(target, key, value)
    else combine(target[key] ??= {}, value)
  }
  return target
}
function summary(rows) {
  const wins = rows.filter(g => g.outcome === 'won').length
  const losses = {}
  for (const g of rows) if (g.outcome !== 'won') add(losses, g.reason)
  const times = rows.flatMap(g => g.roundsMs).sort((a, b) => a - b)
  const metrics = rows.reduce((total, g) => combine(total, g.metrics), {})
  for (const row of Object.values(metrics.combat)) {
    row.counterPct = rate(row.countered, row.attacks)
  }
  for (const row of Object.values(metrics.strikes)) {
    row.hitPct = rate(row.hits, row.attempts)
    row.critPct = rate(row.crit, row.hits)
    row.precisionPct = rate(row.precision, row.hits)
    row.basePct = round(row.baseSum / row.attempts)
    row.effectivePct = round(row.chanceSum / row.attempts)
  }
  return {
    games: rows.length, wins, winPct: rate(wins, rows.length), losses,
    meanRounds: average(rows.map(g => g.rounds)), meanCommands: average(rows.map(g => g.commands)),
    commandsPerRound: round(rows.reduce((sum, g) => sum + g.commands, 0) / times.length),
    meanRoundMs: average(times), p95RoundMs: times[Math.ceil(.95 * times.length) - 1], ...metrics,
  }
}
const groups = Object.groupBy(games, g => g.suite)
const bySuite = Object.fromEntries(Object.entries(groups).map(([key, rows]) => [key, summary(rows)]))
const total = summary(games)
if (args.json) {
  console.log(JSON.stringify({ source, samples, seed, choices, style, heroMode, ...(args.super?{super:true}:{}), ...(args.strategy?{strategyTrial:true}:{}), ...(args.q?{qTrial:trial}:{}), ...(args.ehp?{ehpTrial:true,sixTrial:!!args.six}:{}), ...(charge?{charge}:{}), options, total, bySuite, routes, games }, null, 2))
} else {
  for (const g of games) {
    console.log(g.suite, g.seed, g.chapter, g.mode, g.title, g.outcome, g.reason, g.rounds + '/' + g.limit, 'rounds')
  }
  if (routes.length) console.log('Campaigns completed', routes.filter(row => row.won).length + '/' + routes.length)
  console.table(Object.entries({ ...bySuite, total }).map(([suite, g]) => ({
    suite, games: g.games, wins: g.wins, 'win %': g.winPct, rounds: g.meanRounds, actions: g.meanCommands,
    'ms/round': g.meanRoundMs, 'p95 ms': g.p95RoundMs, 'hit %': g.strikes.all?.hitPct,
    'counter %': g.combat.all?.counterPct, skills: g.commands.skill ?? 0,
    built: g.economy.player.build ?? 0, upgrades: g.economy.player.upgrade ?? 0, capital: g.economy.player.capital ?? 0,
  })))
  if (total.combat.all) {
    console.table(total.combat)
    console.table(total.strikes)
  }
  console.log('Skills', total.skills)
  console.log('Economy', total.economy)
}
