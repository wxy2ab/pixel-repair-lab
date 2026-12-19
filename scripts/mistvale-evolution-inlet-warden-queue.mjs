// A capability list for four observed search processes. Never infer commands,
// queue lengths or a new destination from logs, CLI paths or an orphan PID.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync,realpathSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'

export const project=dirname(dirname(fileURLToPath(import.meta.url)))
const data=join(project,'training','mistvale','evolution')
export const inlet=join(data,'inlet'),home=join(data,'inlet-warden')
export const exe='C:\\Program Files\\nodejs\\node.exe'
export const sha=value=>createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?
  value:JSON.stringify(value)).digest('hex')
const equal=assert.deepEqual
export function file(path){
  equal(realpathSync.native(path),path)
  return readFileSync(path,'utf8')
}
const get=(dir,name)=>JSON.parse(file(join(dir,name+'.json')))
function role(name,pid,born,stamp,revision,plan,limit,prefix,mode){
  const script='mistvale-evolution-inlet-'+name+'.mjs'
  const args=['--import','./scripts/mistvale-evolution-input-cache.mjs','scripts/'+script,String(limit),mode]
  return {name,pid,born,stamp,revision,plan,limit,prefix,script,args,
    command:['"'+exe+'"',...args].join(' '),dir:join(inlet,name,revision)}
}
export const roles=[
  role('variety',26124,'639331638660864370','20261218121105946',
    '07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc',
    '16b6c89e6846ee69ddf934acff369f1d8313439a92702b1a7417034a2a1c7887',1080,'map','--follow'),
  role('pivot-stream',15000,'639331804320036888','20261218164711920',
    'b71720dd797b0060a7785a618bed373283c35f4fc104f91900f39cb87d368200',
    '48d8b65a88afa4bf867907dbc1cab83cd0b601aee926b01c8a11a3131d35f49b',60,'closed','--follow'),
  role('pivot-forks',19716,'639331802920197551','20261218164451946',
    'a771452e70895e0d22aa82fa7ce6a09ae310b6decd45c5a1c0fd4d42db2102d1',
    '39e58a7835172ca13aa711eb0acc3b1026cd01fcbb8271417173f7daecc03c6c',3888,'visit','--run'),
  role('pivot-pairs',34232,'639331806618268780','20261218165101756',
    'd9f378c464585a58a7d2723b19e84ef1be284ea22aa8fb0073a60584712daaaa',
    'ce686f125059009a10422721b8b01933ac644f57886f83f6c65a3798e9ebab35',24,'closed','--run')
]

// Reconstruct the exact source hash used by each origin without importing any
// training entry point. Also pin the preloader and the trainer lock helper.
export function verifySources(){
  equal(sha(readFileSync(exe)),'58e74bf02fc5bbacc41dcb8bef089961cd5bddd37830b87784e4fc624d145d1f')
  const cache=new Map(),source=name=>{
    if(!cache.has(name))cache.set(name,file(join(project,'scripts',name)))
    return cache.get(name)
  }
  equal(sha(source('mistvale-evolution-input-cache.mjs')),'988ae73ba97a791cf6e52eb6881cfe3746be69fd40b32ad7d8662430ff7cf16a')
  equal(sha(source('train-mistvale-v13-auto.mjs')),'963a3f18e1ef63556f2841589b83282ab64a3635b18b505799a231d66e63d3db')
  function visit(name,seen=new Set()){
    if(seen.has(name))return seen
    seen.add(name)
    for(const m of source(name).matchAll(/(?:from\s*|import\s*)['"]\.\/(mistvale-[a-z0-9-]+\.mjs)['"]/g))visit(m[1],seen)
    return seen
  }
  for(const r of roles){
    const list=[...visit(r.script)]
    if(r.name==='variety')list.push('mistvale-evolution-inlet-continuation-bank.mjs')
    equal(sha(list.map(k=>source(k).replaceAll('\r\n','\n'))),r.revision)
  }
}

function bank(path,key,size,field){
  const data=get(path,'manifest')
  equal([data.split,sha(data),get(path,'verified').key,data[field].length],['search',key,key,size])
  return data[field].map(t=>t.i)
}
function pivotInputs(){
  const source=join(inlet,'pivot-data','51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05')
  const fit=join(inlet,'pivot-fit','11cb4c1737b1e69c0150e172c943ce4e2807347555144849c8def4f9e00247ef')
  const seed=get(source,'summary'),spec=get(source,'plan')
  const stream=get(roles[1].dir,'plan'),forks=get(roles[2].dir,'plan'),pairs=get(roles[3].dir,'plan')
  equal([sha(spec),spec.split,seed.pages.length],[seed.plan,'search',27])
  equal([stream.seed,forks.source,pairs.source],Array(3).fill(sha(seed)))
  seed.pages.forEach((hash,i)=>equal(sha(get(source,'batch-'+(184+i))),hash))
  equal([sha(get(fit,'player')),pairs.frozen,sha(get(fit,'search'))],[stream.frozen,stream.frozen,forks.model])
  const library=join(data,'inlet-prospect-index','97719e45a658151a208203375f6cdd8ffa825dc60f027ea3d06de772fb34032a',forks.snapshot)
  const plan=get(library,'plan'),summary=get(library,'summary')
  equal([sha(plan),plan.split,summary.key,sha(get(library,'patch'))],[forks.snapshot,'search',forks.snapshot,summary.patch])
}
export function countSeals(names,prefix,limit){
  const all=names.filter(k=>k.startsWith(prefix+'-')&&k.endsWith('.json'))
  assert.ok(all.length<=limit,'Queue grew past its fixed limit')
  const files=new Set(all)
  for(let j=1;j<=all.length;j++)assert.ok(files.has(prefix+'-'+j+'.json'),'Non-contiguous input')
  return all.length
}
function checkPage(r,plan,ids,n,chain,upstream){
  const page=get(r.dir,r.prefix+'-'+n)
  const folder={variety:String(ids?.[n-1]),'pivot-pairs':'pair-'+n,
    'pivot-stream':'block-'+n,'pivot-forks':'job-'+n}[r.name]
  const dir=join(r.dir,folder),spec=get(dir,'plan')
  equal([spec.split,spec.chain,sha(spec)],['search',chain,page.key])
  switch(r.name){
    case 'variety':
      equal([page.j,page.i,page.chain,spec.map.i,page.hash],[n-1,ids[n-1],chain,ids[n-1],sha(get(dir,'rows'))])
      break
    case 'pivot-forks':
      equal([page.chain,page.job,spec.job,page.record],[chain,plan.jobs[n-1],plan.jobs[n-1],sha(get(dir,'record'))])
      break
    case 'pivot-pairs': {
      const pair=ids.slice(2*n-2,2*n)
      equal([spec.pair,spec.model,page.pages],[pair,sha(get(dir,'model')),pair.map(i=>sha(get(join(dir,''+i),'closed')))])
      break
    }
    case 'pivot-stream': {
      const positions=plan.positions.slice(12*n-12,12*n)
      const start=n===1?0:plan.positions[12*n-13]+1,end=positions.at(-1)+1
      assert.ok(end<=upstream.closed)
      equal([spec.b,spec.jobs,spec.upstream,page.upstream],[n,positions,upstream.hashes[start],upstream.hashes[end]])
      equal([spec.model,page.rows,page.choices],['model','rows','choices'].map(k=>sha(get(dir,k))))
      break
    }
  }
  return sha(page)
}

// Read full sealed chains on admission and before a launch. Poll only the
// contiguous receipt names while the originals continue writing new pages.
export function queues(deep=false){
  const states={}
  if(deep)pivotInputs()
  for(const r of roles){
    const names=readdirSync(r.dir),plan=get(r.dir,'plan')
    equal([plan.split,plan.revision,sha(plan)],['search',r.revision,r.plan])
    const closed=countSeals(names,r.prefix,r.limit)
    const complete=closed===r.limit,hashes=[r.plan]
    let required=0,ids
    if(r.name==='pivot-stream'){
      equal([plan.provenance.variety,plan.provenance.upstream,plan.size,plan.positions.length],
        [roles[0].revision,roles[0].plan,12,720])
      if(!complete)required=plan.positions[(closed+1)*12-1]+1
    }
    if(deep){
      if(r.name==='variety')ids=bank(join(data,'inlet-variety-bank'),plan.bank,1080,'queue')
      if(r.name==='pivot-pairs')ids=bank(join(data,'inlet-pivot-bank',
        '2b47bf8e6a6661fc5dc7fb5a3b1467104b1427a095ffc6eed6dd1495141db9dd'),plan.bank,48,'maps')
      for(let n=1;n<=closed;n++)hashes.push(checkPage(r,plan,ids,n,hashes.at(-1),states.variety))
    }
    const chain=closed&&!deep?sha(get(r.dir,r.prefix+'-'+closed)):hashes.at(-1)
    if(names.includes('summary.json')){
      assert.ok(complete,'Premature summary')
      equal(get(r.dir,'summary').chain,chain)
    }
    const lock=join(r.dir,'trainer.pid')
    states[r.name]={closed,complete,required,ready:!required||states.variety.closed>=required,
      chain,hashes,lock:existsSync(lock)?file(lock):null}
  }
  return states
}
