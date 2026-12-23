// Turn the unquoted CSV design sheets into a static, offline ES module.
import { readFile, writeFile } from 'node:fs/promises'
const sources = {
  localities:'city-traits',
  cities:'world-cities',edges:'world-edges',nodes:'nodes',market:'market',buildings:'econ-buildings',tech:'econ-tech',
  policy:'econ-policy',officers:'people-officers',factions:'people-factions',treaties:'people-treaties',units:'war-units',
  matchups:'war-matchups',fields:'war-fields',crossing:'war-crossing',calendar:'calendar',victory:'victory',balanced:'victory-balanced',qa:'qa-year',
}
export async function tables() {
  const out = {}
  for (const [key,file] of Object.entries(sources)) {
    const [header, ...rows] = (await readFile(new URL('./design/data/'+file+'.csv',import.meta.url),'utf8')).trim().split(/\r?\n/)
    const keys=header.split(',')
    out[key]=rows.map((line,i)=>{
      const fields=line.split(',')
      if (keys.length!==fields.length || line.includes('"')) throw Error(file+' invalid CSV row '+(i+2))
      return Object.fromEntries(keys.map((k,j)=>[k,/^-?\d+$/.test(fields[j])?Number(fields[j]):fields[j]]))
    })
  }
  return out
}
if (import.meta.main) {
  const rows=Object.entries(await tables()).map(([name,list])=>'  '+name+': [\n    '+list.map(v=>JSON.stringify(v)).join(',\n    ')+',\n  ],')
  await writeFile(new URL('./data.js',import.meta.url),'// Generated from design/data. Run node games/jianghan/compile-data.mjs to refresh.\nexport const D = {\n'+rows.join('\n')+'\n}\n')
}
