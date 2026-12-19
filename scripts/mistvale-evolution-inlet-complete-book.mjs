import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {extend} from './mistvale-evolution-inlet-unlock.mjs'
import {saveBook} from './mistvale-evolution-inlet-book.mjs'

const parent='1a1cf429fe2e75aadf8f2d64e3c2d9c9856ac0e1a58819859523ca23ae6ec38b'
const priorHash='f68c66ff2858596a38cf766484a31a26d52a5ae4af5f90374dee778d7ee6e653'
const inputs=[
  [
    "inlet-tandem-stock",
    "27957256ff765a73a874f49b6c454470d050656d80859634fd08f1601208945d",
    "rows",
    "f182136249b711ad8866e5b62c4982bf3fafc5948bda05f18ccbd65041d9e0e4"
  ],
  [
    "inlet-bridge-harrier-flank",
    "611c1dc2c58c6dcc0c206890f04debfb1664923edb433afc01947a058e59066a",
    "legacy",
    "326ee16d201ed3c6dbfc1228e2268d47ffd900e81c8c6e43ae39ba03723955ab"
  ]
]
if(import.meta.main){
  const revision=version([...sources('mistvale-evolution-inlet-complete-book.mjs')])
  console.log(JSON.stringify(saveBook(extend(parent,priorHash,inputs,revision),process.argv.includes('--verify'))))
}
