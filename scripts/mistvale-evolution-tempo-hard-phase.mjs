import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {run as opening,design} from './mistvale-evolution-tempo-hard-games.mjs'
import {experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {instruct} from './mistvale-evolution-tempo-hard-pivot.mjs'
export const revision=version([import.meta.url,...['tempo-hard-games','tempo-hard-pivot','rally-field-policy',
  'beacon-hard-policy','outrider-wing','expedition-end-policy','sentry-hard-lance'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function branch(set,id,arm,kind){
  const n=set.rows.findIndex(t=>t.id===id&&t.arm===arm)
  assert.ok(n>=0)
  const row=set.rows[n],{link,data}=packed(set.all[n].file)
  assert.equal(row.link,link)
  const {controller,start,spec}=row
  return {...set.db.roots[id],controller:{[kind]:{controller,start,spec}},data,link,actual:row.actual}
}
export const aid={aid:true,span:16}
export const toward={style:'strong',wing:6,span:10}
export function run(opts={}){
  const first=opening({verify:true}),roots={...first.db.roots}
  roots['2-80']=branch(first,'2-80','balance','opening')
  const choices=[
    {id:'2-80',arm:'strong',start:26,spec:toward},
    {id:'7-26',arm:'aid',start:18,spec:aid},
    {id:'2-80',arm:'near',start:26,spec:{...toward,style:'near'}},
    {id:'2-80',arm:'aid',start:26,spec:aid}
  ]
  return experiment(design(roots,choices,revision),instruct,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
