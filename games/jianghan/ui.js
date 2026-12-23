import {esc} from './core.js'
export const btn=(label,action,style='')=>'<button type="button" data-act="'+esc(action)+'" class="'+esc(style)+'">'+label+'</button>'
export const panel=(title,html)=>'<section class="jh-section"><h3>'+title+'</h3>'+html+'</section>'
export const stat=(label,value)=>'<div class="jh-stat"><span>'+label+'</span><span>'+value+'</span></div>'
export const num=n=>Number(n||0).toLocaleString('en-US')
export function relicArt(index,size=54){
  const cell=Number.isInteger(index)&&index>=0&&index<16?index:0
  return '<span aria-hidden="true" class="portrait relic-art" style="--size:'+size+'px;background-position:'+(cell%4*100/3)+'% '+(Math.floor(cell/4)*100/3)+'%"></span>'
}
export function portrait(pid,size=48){
  const n=Math.max(0,Number(String(pid||'P001').slice(1))-1)||0, index=n%27
  return '<span aria-hidden="true" class="portrait court'+Math.floor(n/27)+'" style="--size:'+size+'px;background-position:'+index%6*20+'% '+Math.floor(index/6)*25+'%"></span>'
}
