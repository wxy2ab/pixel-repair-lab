import {exe} from './mistvale-evolution-inlet-warden-queue.mjs'

export const MINUTE=60_000
const transient=/^Error: (EBUSY|EMFILE|ENFILE|EAGAIN|ETIMEDOUT):/m

// Only the same native process handle can prove an exit. Task Manager often
// returns code 1 too, so that code on its own must never authorize recovery.
export function fault(name,exit,proof,upstream){
  if(!exit||!proof||!proof.sameFile||exit.at<=proof.since)return null
  const {err,modified}=proof
  if(exit.code===1&&modified>=proof.since&&Math.abs(exit.at-modified)<30_000){
    const error=transient.exec(err)?.[1]
    if(error&&err.includes("code: '"+error+"'")&&/at .*mistvale-.*\.mjs:\d+/.test(err)
        &&!/(SIGINT|SIGTERM|SIGBREAK|cancelled|aborted|assertion|interrupted)/i.test(err))return error
  }
  // This exact follower returns 0 after a 15 s wait if the producer has
  // disappeared. Accept only a correlated, independently proven failure.
  if(name==='pivot-stream'&&exit.code===0&&!err&&upstream?.cause&&
     !proof.ready&&exit.at>=upstream.at&&exit.at-upstream.at<=30_000)return 'upstream-exit'
  return null
}

export function identity(role,who,queue,snap){
  const list=snap.nodes.filter(p=>p.cmd.toLowerCase().includes(role.script))
  if(!snap.trusted||list.length>1)return 'conflict'
  const p=list[0]
  if(!p)return snap.ids.includes(who.pid)||queue.lock!==null?'conflict':'absent'
  if(p.pid!==who.pid||p.exe!==exe||p.cmd!==role.command||who.born!==p.born)return 'conflict'
  return queue.lock===String(p.pid)?'active':queue.lock===null?'starting':'conflict'
}

export function decision({stopped,space,now,identity,queue,exit,prior,upstream}){
  if(stopped)return 'stopped'
  if(identity==='conflict')return 'conflict'
  if(queue.complete)return 'complete'
  if(identity==='active')return queue.ready?'active':'waiting'
  if(identity==='starting')return 'starting'
  if(identity!=='absent'||!exit?.cause)return 'unproven'
  if(exit.chain!==queue.chain||queue.lock!==null)return 'conflict'
  if(!queue.ready)return 'waiting'
  if(queue.required&&!(upstream?.live||upstream?.complete))return 'no-producer'
  if(exit.cause==='upstream-exit'&&!upstream?.recovered)return 'no-recovery'
  if(!space)return 'disk'
  const recent=prior.filter(a=>now-a.at<24*60*MINUTE)
  if(recent.length>=3||prior.filter(a=>a.chain===queue.chain).length>=2)return 'limit'
  const delay=[2,10,30][recent.length]*MINUTE
  if(now<Math.max(exit.at,...prior.map(a=>a.at))+delay)return 'backoff'
  return 'eligible'
}
