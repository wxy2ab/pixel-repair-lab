// Run the preregistered matrix or read its saved --json runs. Campaign
// chapters are independent starts, not a single campaign with carryover.
import {execFile} from 'node:child_process'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs,promisify} from 'node:util'

const root=fileURLToPath(new URL('../',import.meta.url))
const simulator='scripts/simulate-mistvale.mjs'
const archive='training/mistvale/v1/games/mistvale'
const report=join(root,'training/mistvale/evaluation/campaign.json')
const controllers=['ordinary','frozen','v2']
const campaigns=['classic','dusk','grove','forge','tide','sky']
const modes=['war','city','mixed']
const specs=[
  {set:'campaign',difficulty:1,seed:682171,samples:2},
  {set:'campaign',difficulty:2,seed:817731,samples:2},
  {set:'random',difficulty:1,seed:73010,samples:4,sides:3},
  {set:'random',difficulty:2,seed:73020,samples:4,sides:4},
]
const filename=(g,controller)=>'super-'+(g.set==='random'?'unseen-':'')+controller+'-'+g.difficulty+'.json'
const json=source=>JSON.parse(source.replace(/^\uFEFF/,''))
const percent=(n,d)=>Math.round(n*10000/d)/100
const run=promisify(execFile)

function cmd(g,controller){
  return [simulator,'--seed',g.seed,'--samples',g.samples,'--batch','--difficulty',g.difficulty,
    '--heroes','assist','--suite',...(g.set==='campaign'?[campaigns.join(',')]:
      ['random','--mode',modes.join(','),'--sides',g.sides,'--size','1','--frontier','all','--fog','partial']),
    ...(controller==='v2'?[]:['--source',archive]),...(controller==='ordinary'?[]:['--super']),
    '--verify','--json'].map(String)
}

// The simulator enumerates campaign books in its own order. Build the
// expected grid and match by identity, never by a file's row number.
function expected(g){
  const rows=[]
  for(let seed=g.seed;seed<g.seed+g.samples;seed++){
    if(g.set==='campaign'){
      for(const suite of campaigns)for(let chapter=1;chapter<=12;chapter++)rows.push({seed,suite,chapter})
    }else for(const mode of modes)rows.push({seed,suite:'random',chapter:1,mode})
  }
  return rows
}
const key=r=>[r.seed,r.suite,r.chapter,r.suite==='random'?r.mode:''].join('/')
function decode(g,controller,source){
  const data=json(source),options=data.options??{},name=filename(g,controller)
  const check=(ok,message)=>{if(!ok)throw Error(name+' · '+message)}
  // Accept data transferred between machines, without retaining an absolute
  // checkout path or machine-specific performance counters in the report.
  const path=String(data.source).replaceAll('\\','/').replace(/\/$/,'')
  check(path.endsWith('games/mistvale')&&path.endsWith(archive)===(controller!=='v2')&&
    !!data.super===(controller!=='ordinary'),'unexpected engine or controller')
  check(data.seed===g.seed&&data.samples===g.samples&&data.heroMode==='assist'&&
    data.style==='balanced'&&!data.charge&&options.difficulty===g.difficulty,'unexpected run settings')
  if(g.set==='random')check(options.sides===g.sides&&options.size===1&&options.frontier==='all'&&
    options.fog==='partial'&&options.project==='off'&&options.victory==='leaders'&&
    options.richness===2&&options.buildings===3,'unexpected generator settings')
  const grid=expected(g)
  check(data.games?.length===grid.length,'incorrect game count')
  const rows=new Map()
  for(const row of data.games){
    const id=key(row)
    check(!rows.has(id),'duplicate game '+id)
    check(['won','lost'].includes(row.outcome)&&typeof row.reason==='string'&&row.reason.length&&
      Number.isInteger(row.rounds)&&Number.isInteger(row.limit)&&row.rounds>=1&&row.rounds<=row.limit,
      'invalid result for '+id)
    rows.set(id,row)
  }
  const wins=data.games.filter(g=>g.outcome==='won').length
  check(data.total?.games===grid.length&&data.total.wins===wins,'inconsistent simulator totals')
  return grid.map(game=>{
    const row=rows.get(key(game))
    check(row,'missing game '+key(game))
    const {title,mode,limit,outcome,rounds,reason}=row
    return {title,mode,limit,result:{outcome,rounds,reason}}
  })
}
function summary(rows){
  const scores={},differences={}
  for(const [i,controller] of controllers.entries()){
    const won=r=>r[controller].outcome==='won'
    const wins=rows.filter(won).length
    scores[controller]={wins,winPct:percent(wins,rows.length)}
    for(const ref of controllers.slice(0,i)){
      const gain=rows.filter(r=>won(r)&&r[ref].outcome==='lost').length
      const loss=rows.filter(r=>!won(r)&&r[ref].outcome==='won').length
      differences[controller+'-vs-'+ref]={gain,loss,unchanged:rows.length-gain-loss,net:gain-loss}
    }
  }
  return {games:rows.length,scores,differences}
}

// Separate the in-memory pairing from execution so malformed or incomplete
// inputs cannot silently reduce a controller's denominator.
export function evaluateCampaign(read){
  const groups=[],rows=[]
  for(const g of specs){
    const runs=controllers.map(c=>decode(g,c,read(filename(g,c))))
    const group=expected(g).map((game,i)=>{
      const row={difficulty:g.difficulty,...game}
      const {title,mode,limit}=runs[0][i]
      for(const [j,controller] of controllers.entries()){
        const current=runs[j][i]
        if(current.title!==title||current.mode!==mode||current.limit!==limit)
          throw Error('Mismatched map in '+filename(g,controller)+' · '+key(game))
        row[controller]=current.result
      }
      return row
    })
    rows.push(...group)
    groups.push({...g,...summary(group)})
  }
  const difficulty=[1,2].map(level=>({level,...summary(rows.filter(r=>r.difficulty===level))}))
  return {groups,difficulty,overall:summary(rows),rows}
}

async function main(){
  const {values}=parseArgs({options:{collect:{type:'string'},help:{type:'boolean'}}})
  if(values.help){
    console.log('node scripts/benchmark-mistvale-campaign.mjs [--collect test-results-mistvale]')
    return
  }
  const collect=values.collect!==undefined
  const folder=collect?resolve(values.collect):join(root,'test-results-mistvale')
  if(!collect)await mkdir(folder,{recursive:true})
  const files=new Map()
  for(const g of specs)for(const controller of controllers){
    const name=filename(g,controller),file=join(folder,name)
    if(collect){
      files.set(name,await readFile(file,'utf8'))
      continue
    }
    const args=cmd(g,controller)
    console.error('node '+args.join(' '))
    const {stdout}=await run(process.execPath,args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024,windowsHide:true})
    const actual=decode(g,controller,stdout)
    // A full rerun checks archived results for drift, preserving the
    // original raw baseline files (including their timing measurements).
    if(controller==='v2')await writeFile(file,stdout)
    else{
      try{await writeFile(file,stdout,{flag:'wx'})}
      catch(error){
        if(error.code!=='EEXIST')throw error
        const before=decode(g,controller,await readFile(file,'utf8'))
        if(JSON.stringify(before)!==JSON.stringify(actual))
          throw Error('Archived result changed. Preserved '+name)
      }
    }
    files.set(name,stdout)
  }
  const result=evaluateCampaign(name=>files.get(name))
  await mkdir(dirname(report),{recursive:true})
  await writeFile(report,JSON.stringify(result,null,2)+'\n')
  const {groups,difficulty,overall}=result
  console.log(JSON.stringify({groups,difficulty,overall},null,2))
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main()
