// Read only a fully sealed development panel. No retraining, thresholds
// or partial outcomes. Rebuild paired statistics and the offline routes.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {setup,summarize} from './mistvale-evolution-inlet-shoal-match.mjs'
import {sandbox} from './mistvale-evolution-inlet-shoal-web.mjs'

const eq=assert.deepEqual
const sha=b=>createHash('sha256').update(b).digest('hex')
const id='70347c186d1f9dc0ae23efdb01301eb1805a6d9f7c2e889151f83d4ede362428'
export function audit(verify){
  const {dir,key,config}=setup(),summary=get(dir,'summary'),rows=get(dir,'rows')
  eq([key,config,digest(rows),rows.length],[summary.key,get(dir,'plan'),summary.hash,1080])
  const web=join(home,'..','inlet-shoal-web',id),manifest=get(web,'manifest')
  const js=readFileSync(join(web,'shoal.js'),'utf8'),html=readFileSync(join(web,manifest.file))
  eq([digest(manifest),sha(js),sha(html),manifest.hash],[id,manifest.js,manifest.html,config.release])
  eq(get(web,'weights'),config.weights)
  assert.ok(html.includes(Buffer.from(js)))
  const api=sandbox(js)
  const games=new Set(),maps=[]
  let commands=0,offset=0,checked=0
  for(const [j,map] of config.maps.entries()){
    const panel=rows.slice(offset,offset+map.players),cache=new Map()
    offset+=map.players
    eq(get(dir,'done-'+j),{key,j,hash:digest(panel)})
    for(const row of panel){
      const {seat}=row
      const {sides,victory,mode,size,fog,richness,townLimits,races}=map.config
      const c={sides,victory,mode,size,fog,richness,townLimits,race:races[seat]}
      eq(api.decide({config:c,round:1,seat,side:0}),row.routes.shoal)
      checked++
      for(const name of config.names){
        const arm=row.routes[name],k=arm==='base'?null:seat,tag=k+'/'+arm
        if(!cache.has(tag)){
          const item=verified(dir,key,map,k,arm)
          const {one,receipt,link}=item
          eq([one.data.repairs,receipt.repairs,receipt.hash],[[],0,one.data.hash])
          assert.ok(!games.has(link))
          games.add(link)
          commands+=one.data.trace.length
          cache.set(tag,item)
        }
        const {one,link}=cache.get(tag)
        eq([link,one.data.combat,terminal(one.data,seat)],[row.links[name],row.combat,row.results[name]])
      }
    }
    maps.push(panel)
  }
  eq([offset,checked,games.size],[1080,1080,summary.physicalGames])
  eq({key,...summarize(maps,config)},summary)
  const seal={audit:sha(readFileSync(new URL(import.meta.url))),key,reviewed:digest(summary),
    bundle:id,weights:config.release,maps:maps.length,checked,games:games.size,commands,
    scope:'Archive hashes, all existing game traces and terminal records, packaged JS on public opening inputs. No new matches.'}
  const folder=join(home,'shoal-review',digest(seal))
  save(folder,'receipt',seal,verify)
  console.log(folder,JSON.stringify(seal))
}
if(import.meta.main)audit(process.argv.includes('--verify'))
