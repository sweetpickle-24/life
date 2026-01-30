/**
 * Tests for kinetics module
 */

import { describe, it, expect } from 'vitest'
import { 
  calculateRateConstant, 
  calculateReactionProbability, 
  collisionFactor,
  fullReactionProbability,
  shouldReact
} from './kinetics'
import { ReactionTemplate } from './reactions'

const mockReaction: ReactionTemplate = {
  id: 'test-rxn',
  name: 'Test Reaction',
  reactants: ['A', 'B'],
  products: ['AB'],
  activationEnergy: 1.0,
  preExponential: 1e9,
  deltaH: -2.0,
  maxDistance: 5.0,
  requireApproaching: true,
  isReversible: true,
  isEnabled: true
}

describe('calculateRateConstant', () => {
  it('returns zero for zero temperature', () => {
    const k = calculateRateConstant(mockReaction, 0)
    expect(k).toBe(0)
  })

  it('returns positive rate for positive temperature', () => {
    const k = calculateRateConstant(mockReaction, 300)
    expect(k).toBeGreaterThan(0)
  })

  it('increases with temperature', () => {
    const k1 = calculateRateConstant(mockReaction, 200)
    const k2 = calculateRateConstant(mockReaction, 400)
    expect(k2).toBeGreaterThan(k1)
  })

  it('decreases with higher activation energy', () => {
    const lowEa = { ...mockReaction, activationEnergy: 0.5 }
    const highEa = { ...mockReaction, activationEnergy: 2.0 }
    
    const k1 = calculateRateConstant(lowEa, 300)
    const k2 = calculateRateConstant(highEa, 300)
    
    expect(k1).toBeGreaterThan(k2)
  })
})

describe('calculateReactionProbability', () => {
  it('returns value between 0 and 1', () => {
    const prob = calculateReactionProbability(mockReaction, 300, 0.01)
    expect(prob).toBeGreaterThanOrEqual(0)
    expect(prob).toBeLessThanOrEqual(1)
  })

  it('increases with longer timestep', () => {
    // Use a very slow reaction to avoid saturation (high Ea, low preexp, low T)
    const slowReaction = { ...mockReaction, activationEnergy: 10.0, preExponential: 1e5 }
    const prob1 = calculateReactionProbability(slowReaction, 100, 0.0001)
    const prob2 = calculateReactionProbability(slowReaction, 100, 0.001)
    expect(prob2).toBeGreaterThan(prob1)
  })

  it('saturates at 1 for very high rates', () => {
    const fastReaction = { ...mockReaction, activationEnergy: 0, preExponential: 1e20 }
    const prob = calculateReactionProbability(fastReaction, 1000, 1)
    expect(prob).toBe(1)
  })
})

describe('collisionFactor', () => {
  it('returns 0 when distance exceeds max', () => {
    const factor = collisionFactor(10, 5, 0, false)
    expect(factor).toBe(0)
  })

  it('returns 1 at zero distance', () => {
    const factor = collisionFactor(0, 5, 0, false)
    expect(factor).toBe(1)
  })

  it('reduces probability when moving apart (requireApproaching=true)', () => {
    const approaching = collisionFactor(2, 5, -1, true) // negative = approaching
    const departing = collisionFactor(2, 5, 1, true)    // positive = departing
    expect(approaching).toBeGreaterThan(departing)
  })

  it('ignores velocity when requireApproaching=false', () => {
    const approaching = collisionFactor(2, 5, -1, false)
    const departing = collisionFactor(2, 5, 1, false)
    expect(approaching).toBe(departing)
  })
})

describe('fullReactionProbability', () => {
  it('combines kinetics and collision factors', () => {
    const prob = fullReactionProbability(mockReaction, 300, 0.01, 2, -1)
    expect(prob).toBeGreaterThan(0)
    expect(prob).toBeLessThanOrEqual(1)
  })

  it('returns 0 when distance exceeds max', () => {
    const prob = fullReactionProbability(mockReaction, 300, 0.01, 10, -1)
    expect(prob).toBe(0)
  })
})

describe('shouldReact', () => {
  it('always returns false for probability 0', () => {
    let anyTrue = false
    for (let i = 0; i < 100; i++) {
      if (shouldReact(0)) anyTrue = true
    }
    expect(anyTrue).toBe(false)
  })

  it('always returns true for probability 1', () => {
    let anyFalse = false
    for (let i = 0; i < 100; i++) {
      if (!shouldReact(1)) anyFalse = true
    }
    expect(anyFalse).toBe(false)
  })

  it('returns approximately correct proportion', () => {
    let trueCount = 0
    const trials = 10000
    for (let i = 0; i < trials; i++) {
      if (shouldReact(0.3)) trueCount++
    }
    const ratio = trueCount / trials
    // Should be roughly 0.3 with some statistical variance
    expect(ratio).toBeGreaterThan(0.25)
    expect(ratio).toBeLessThan(0.35)
  })
})
