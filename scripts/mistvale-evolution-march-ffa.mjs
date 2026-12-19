// Add only the frozen arena's relative-side hero interpretation. A harness
// must still supply its own seat-relative FFA layout and observations.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'
import {Script} from 'node:vm'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {portable,target as marchPage} from './mistvale-evolution-march-export.mjs'

export const target=join(dirname(marchPage),'Mistvale-March-FFA.html')
const heroHash='a1386a562124a3bff3c2eb6a54110a3e143bfca9d747f69f235111253184129d'
const normalized=s=>s.replaceAll('\r\n','\n')
function anchor(s,token){
  const index=s.indexOf(token)
  assert.ok(index>=0&&index===s.lastIndexOf(token),'Missing or ambiguous marker '+token)
  return index
}

export function heroAdapter(){
  const path=fileURLToPath(new URL('./mistvale-free-for-all.mjs',import.meta.url))
  const arena=normalized(readFileSync(path,'utf8'))
  const body=arena.slice(anchor(arena,'function relabel('),anchor(arena,'function board(')).trimEnd()
  assert.equal(digest(body),heroHash,'FFA hero implementation changed')
  const js=[
    '(()=>{',
    '"use strict"',
    'const M=globalThis.MV',
    'const signature='+JSON.stringify(heroHash),
    'if(M.marchFfaHeroes===signature)return',
    'if(M.marchFfaHeroes!==undefined)throw Error("Incompatible FFA hero adapter")',
    'for(const name of ["twilightType","heroStats","heroPassive","heroPower","gainHeroXP"])',
    '  if(typeof M[name]!=="function")throw Error("Missing hero API "+name)',
    body,
    'Object.defineProperty(M,"marchFfaHeroes",{value:signature})',
    '})();'
  ].join('\n')
  assert.doesNotMatch(js,/<\/script/i)
  new Script(js,{filename:'march-ffa-heroes.js'})
  return js
}

export function portableFFA(verify=false){
  const receipt=portable(true)
  const source=readFileSync(marchPage,'utf8')
  assert.equal(digest(normalized(source)),receipt.html)
  const start=source.lastIndexOf('<script>',anchor(source,'session.start??=firstDuty('))
  assert.ok(start>0)
  const js=heroAdapter()
  const html=source.slice(0,start)+'<script>\n'+js+'\n</script>\n  '+source.slice(start)
  if(!verify&&!existsSync(target))writeFileSync(target,html,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(normalized(readFileSync(target,'utf8'))),digest(normalized(html)))
  return {march:receipt.march,original:receipt.html,adapter:digest(js),
    heroSource:heroHash,html:digest(normalized(html))}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(portableFFA(!!values.verify)))
}
