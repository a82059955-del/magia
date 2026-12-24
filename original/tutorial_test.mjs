import test from 'node:test'
import assert from 'node:assert/strict'
import {tutorial} from './ios/tutorial.mjs'
const wait = {op:'wait',actions:['choose']}
const sample = {id:'demo', waves:[[wait,wait],[{op:'mark',name:'next'},{op:'delay',ms:80}]]}
test('two waves, duplicate events and paused input', () => {
  const t = tutorial(sample)
  const a = t.start()
  assert.deepEqual(t.input(a.token,'invalid'),a)
  const b = t.input(a.token,'choose')
  assert.deepEqual(t.input(a.token,'choose'),b)
  const paused = t.pause()
  assert.deepEqual(t.input(paused.token,'choose'),paused)
  const c = t.resume()
  assert.deepEqual(t.input(b.token,'choose'),c)
  const d = t.input(c.token,'choose')
  assert.equal(d.wave,2)
  assert.deepEqual(d.trace,['next'])
  assert.equal(t.exit().reason,'exit')
  assert.deepEqual(t.retry().trace,[])
  assert.equal(t.input(c.token,'choose').cursor,0)
})
test('timer preserves remaining delay, ignores stale callbacks after retry and exit', () => {
  let time = 0, job, duration
  const clock = {now:()=>time, setTimeout(fn,ms){job=fn; duration=ms; return 0},
    clearTimeout(key){assert.equal(key,0); job=null}}
  const t = tutorial({id:'demo',waves:[sample.waves[1]]},clock)
  t.start()
  const stale = job
  time = 25
  t.pause()
  assert.equal(job,null)
  time = 250
  t.resume()
  assert.equal(duration,55)
  stale()
  assert.equal(t.state().phase,'timing')
  const previous = job
  t.retry()
  previous()
  assert.equal(t.state().phase,'timing')
  job()
  assert.equal(t.state().reason,'script-end')
  t.retry()
  const last = job
  t.exit()
  assert.equal(job,null)
  last()
  assert.equal(t.state().reason,'exit')
})
test('unsupported command stops at original location', () => {
  const s = tutorial({id:'demo',waves:[[{op:'other'},wait]]}).start()
  assert.deepEqual([s.phase,s.wave,s.index,s.reason],['blocked',1,0,'unknown: other'])
})
test('invalid input reports location', () => {
  for (const step of [{op:'delay',ms:-1},{op:'wait',actions:[]},null])
    assert.throws(()=>tutorial({id:'demo',waves:[[step]]}),/demo: wave 1 step 0/)
  assert.throws(()=>tutorial({id:'demo',waves:[]}),/missing waves/)
})
