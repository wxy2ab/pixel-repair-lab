import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {extend} from './mistvale-evolution-inlet-unlock.mjs'
import {saveBook} from './mistvale-evolution-inlet-book.mjs'

const parent='0e2bb26380a24817bbe114e440407f9120ac599c12a5094be535e4319fb10e18'
const priorHash='6a2b99d192f11d7168b8f2887aac4c80dbc1c87412ef8424cfd08dad5be6b5e0'
const inputs=[
  [
    "inlet-bridge-haven-press",
    "3c5238036070aff28ded773f31aaf84b3402b95e1c29af99594982b9777a6c40",
    "legacy",
    "9e426413adf6d8a549fa268f6ab809916a0111efffff1f0d93d4c167fdee9a0d"
  ]
]
if(import.meta.main){
  const revision=version([...sources('mistvale-evolution-inlet-press-book.mjs')])
  console.log(JSON.stringify(saveBook(extend(parent,priorHash,inputs,revision),process.argv.includes('--verify'))))
}
