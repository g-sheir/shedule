import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PlaneGeometry } from 'three'
import { advance, createTurn, curl } from '../src/features/storyroom/turn.ts'

test('the binding stays fixed and the curling paper neither stretches nor dips through the spread', () => {
  const sheet = new PlaneGeometry(3.55, 4.36, 44, 12)
  const { position } = sheet.attributes
  for (let i = 0; i <= 50; i++) {
    curl(sheet, i / 50)
    for (let j = 0; j < position.count; j++) {
      assert.ok(position.getY(j) >= -1e-6)
      if (j % 45 === 0) {
        assert.equal(position.getX(j), 0)
        assert.equal(position.getY(j), 0)
      } else {
        const distance = Math.hypot(
          position.getX(j) - position.getX(j - 1),
          position.getY(j) - position.getY(j - 1),
        )
        assert.ok(Math.abs(distance - 3.55 / 44) < 1e-6)
      }
      if (i === 0 || i === 50) assert.ok(Math.abs(position.getY(j)) < 1e-6)
    }
  }
  sheet.dispose()
})

test('both directions keep figures folded until the printed sheet lands', () => {
  for (const [from, to] of [
    [1, 2],
    [2, 1],
  ]) {
    const state = createTurn(from)
    let turning = false
    for (let i = 0; i < 72; i++) {
      const frame = advance(state, to, 1 / 60, false)
      if (frame.turning) {
        turning = true
        assert.equal(frame.popup, 0)
        assert.equal(frame.front, 1)
        assert.equal(frame.back, 2)
        assert.equal(frame.left, 1)
        assert.equal(frame.right, 2)
      } else if (frame.popup > 0) {
        assert.equal(frame.shown, turning ? to : from)
      }
    }
    assert.ok(turning)
    assert.equal(state.progress, 1)
  }
})
test('a reversed turn retraces its arc, repeated taps settle on the requested page and reduced motion skips the arc', () => {
  const state = createTurn(0)
  const start = advance(state, 1, 0.4, false)
  advance(state, 1, 0.08, false)
  const back = advance(state, 0, 0.08, false)
  assert.ok(Math.abs(back.angle - start.angle) < 1e-6)
  for (let i = 0; i < 150; i++) advance(state, 3, 1 / 60, false)
  assert.equal(state.to, 3)
  assert.equal(state.progress, 1)
  const still = advance(state, 2, 0, true)
  assert.equal(still.shown, 2)
  assert.equal(still.popup, 1)
  assert.equal(still.turning, false)
})
