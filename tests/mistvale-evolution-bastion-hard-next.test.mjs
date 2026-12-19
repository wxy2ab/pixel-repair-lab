import test from 'node:test'
import assert from 'node:assert/strict'
import {archive} from '../scripts/mistvale-evolution-bastion-hard-next-archive.mjs'
test('断点前已完成结果与重启组共同覆盖 8 席，区分真实指令变化、未改变及接管时机失效',()=>{
  const {report,rows}=archive(true)
  assert.equal(report.n,36)
  assert.equal(report.issued,36)
  assert.equal(report.changed,32)
  const groups=Map.groupBy(rows,r=>r.id)
  assert.equal(groups.size,8)
  for(const rs of groups.values())assert.deepEqual(rs.slice(0,4).map(t=>t.arm),['open','delayed','late','other'])
  for(const t of rows.filter(r=>!r.changed)){
    assert.equal(t.start,11)
    assert.equal(t.arm,'late')
    assert.deepEqual(t.base,t.out)
    assert.equal(rows.filter(u=>u.id===t.id&&u.arm==='earlier'&&u.changed).length,1)
  }
  const fallback=rows.filter(t=>t.shift.length)
  assert.ok(fallback.length>=2)
  assert.ok(fallback.every(t=>t.id==='2-103'&&t.shift[0].round===20))
  assert.equal(report.receipts['open-prefix'].n,4)
  assert.equal(report.receipts['delayed-prefix'].n,3)
})
