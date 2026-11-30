import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize } from '../src/statistics.ts'

test('Пустая сессия', () => assert.deepEqual(summarize([]), {average:null, misses:0, falsePresses:0}))
test('Среднее учитывает только верные реакции и округляется', () => {
  const trials = [['go',200],['stop',100],['go',301],['go',null],['stop',null]]
  assert.deepEqual(summarize(trials.map(([signal,reaction]) => ({signal,reaction})),2), {average:251,misses:1,falsePresses:3})
})
test('Все целевые сигналы пропущены', () => assert.deepEqual(summarize([{signal:'go',reaction:null}]), {average:null,misses:1,falsePresses:0}))
test('Мгновенная реакция учитывается', () => assert.equal(summarize([{signal:'go',reaction:0}]).average,0))
