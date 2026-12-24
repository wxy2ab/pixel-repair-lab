import React from 'react'
const paths = {
  formation:'M16 3 21 10H11ZM8 12 13 19H3ZM24 12 29 19H19ZM8 22 13 29H3ZM24 22 29 29H19Z',
  sword:'M5 27 12 20 M6 16 16 26 M10 18 22 5 28 4 27 10 14 22Z M3 25 7 29',
  bow:'M5 3Q28 5 29 27L5 3ZM5 27 23 9M17 9H23V15',
  shield:'M5 6 16 3 27 6V16Q26 24 16 29Q6 24 5 16ZM16 9V22M11 14H21',
  tower:'M5 29H27M8 29V14L5 11V4H10V8H14V4H18V8H22V4H27V11L24 14V29M13 29V21Q16 17 19 21V29M8 14H24',
  dragon:'M4 27Q8 15 16 15L11 9 17 10 15 3 23 10 28 13 27 18 21 17Q12 20 16 28ZM11 18 4 17 2 7 10 12M22 13H23',
  horse:'M6 28Q5 14 17 9L18 3 23 8 28 18 25 21 18 17 21 28ZM7 17 4 13 13 7 M21 12H22',
  gear:'M4 27 18 13Q15 4 24 4L21 10 24 13 29 9Q30 17 21 17L8 30ZM4 5 11 7 14 13 11 16 5 11ZM19 21 26 28',
  gem:'M3 11 10 4H22L29 11 16 28ZM3 11H29M10 4 9 11 16 28 23 11 22 4',
  star:'M16 2 20 11 30 12 22 19 25 29 16 23 7 29 10 19 2 12 12 11Z',
  focus:'M3 11V4H10M22 4H29V11M3 21V28H10M22 28H29V21M10 16A6 6 0 1 0 22 16A6 6 0 1 0 10 16',
  flame:'M16 29C5 28 2 18 12 11Q11 16 15 15Q20 10 16 3Q26 8 25 15Q32 25 16 29ZM14 28Q10 24 18 18Q23 24 19 28',
  map:'M3 7 12 3 20 7 29 3V25L20 29 12 25 3 29ZM12 3V25M20 7V29',
  pause:'M10 6V26M22 6V26',play:'M8 5 26 16 8 27Z',
  menu:'M4 8H28M4 16H28M4 24H28',
  film:'M3 7H21V25H3ZM21 14 29 9V23L21 18M10 12 16 16 10 20Z',
  eye:'M2 16Q16 -3 30 16Q16 35 2 16ZM11 16A5 5 0 1 0 21 16A5 5 0 1 0 11 16',
  close:'M7 7 25 25M7 25 25 7',
}
export type MarkId=keyof typeof paths
export function Mark({name,size=20}:{name:MarkId;size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth={name==='pause'?5:2.1} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
export const iconFor=(id:string):MarkId=>{
  if(['wolves','boars','wolfpack','tuskers'].includes(id))return 'horse'
  if(['galers','gunners','storms'].includes(id))return 'bow'
  if(['wardens','aegis','tides','drums'].includes(id))return 'shield'
  if(['talons','rams','titans','magmas'].includes(id))return 'sword'
  if(['wyverns','drakes','blacks','frosts','bones','loongs','emperors','falcons','bats'].includes(id))return 'dragon'
  if(['furnace','bureau','smith','council','guild','pyre','court','altar'].includes(id))return 'gear'
  if(['airdrop','treasury'].includes(id))return 'gem'
  return 'flame'
}
