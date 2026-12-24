// Standalone, deterministic runner. No access to WebKit, saves or network.
// Each wave is an array of {op:"wait", actions:[...]}, {op:"delay",ms}
// or {op:"mark",name}. A mark is a trace point, never a battle result.
export function tutorial({id, waves}, clock = globalThis) {
  if (!Array.isArray(waves) || !waves.length) throw Error(id + ': missing waves')
  const steps = []
  for (const [i, wave] of waves.entries()) {
    if (!Array.isArray(wave) || !wave.length) throw Error(id + ': empty wave ' + (i+1))
    for (const [index, step] of wave.entries()) {
      const fail = field => { throw Error(id + ': wave ' + (i+1) + ' step ' + index + ' invalid ' + field) }
      if (typeof step?.op !== 'string') fail('op')
      if (step.op === 'wait' && (!Array.isArray(step.actions) || !step.actions.length ||
          !step.actions.every(a => typeof a === 'string' && a.length))) fail('actions')
      if (step.op === 'delay' && (!Number.isSafeInteger(step.ms) || step.ms < 0 || step.ms > 2147483647)) fail('ms')
      if (step.op === 'mark' && typeof step.name !== 'string') fail('name')
      steps.push({...step, actions:step.op === 'wait' ? [...step.actions] : [], wave:i+1, index})
    }
  }
  const now = () => clock.now ? clock.now() : clock.performance.now()
  let phase = 'idle', cursor = 0, timer, deadline, remaining, reason = null
  let token = Symbol(), trace = []
  function invalidate() {
    token = Symbol()
    if (timer !== undefined) clock.clearTimeout(timer)
    timer = undefined
  }
  function state() {
    const step = steps[cursor]
    return {id, phase, cursor, wave:step?.wave ?? waves.length, index:step?.index,
      op:step?.op, actions:phase === 'waiting' ? [...step.actions] : [],
      token, reason, trace:[...trace]}
  }
  function advance(rest) {
    invalidate()
    while (cursor < steps.length) {
      const step = steps[cursor]
      switch (step.op) {
        case 'mark': trace.push(step.name); cursor++; break
        case 'wait': phase = 'waiting'; return state()
        case 'delay': {
          phase = 'timing'
          const duration = rest ?? step.ms
          deadline = now() + duration
          const expected = token
          timer = clock.setTimeout(() => {
            if (token !== expected || phase !== 'timing') return
            timer = undefined
            cursor++
            advance()
          }, duration)
          return state()
        }
        default: phase = 'blocked'; reason = 'unknown: ' + step.op; return state()
      }
    }
    phase = 'ended'
    reason = 'script-end'
    return state()
  }
  return {
    state,
    start() { return phase === 'idle' ? advance() : state() },
    retry() { cursor = 0; trace = []; reason = null; return advance() },
    input(expected, action) {
      if (phase !== 'waiting' || expected !== token || !steps[cursor].actions.includes(action)) return state()
      cursor++
      return advance()
    },
    pause() {
      if (phase !== 'waiting' && phase !== 'timing') return state()
      remaining = phase === 'timing' ? Math.max(0, deadline - now()) : undefined
      invalidate()
      phase = 'paused'
      return state()
    },
    resume() { return phase === 'paused' ? advance(remaining) : state() },
    exit() {
      if (phase !== 'ended') { invalidate(); phase = 'ended'; reason = 'exit' }
      return state()
    }
  }
}
