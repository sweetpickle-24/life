/**
 * Tests for energetics module
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { SimulationState, SimulationConfig } from '../core/SimState'
import { 
  applyReactionEnthalpy, 
  hasEnoughEnergy, 
  localTemperature,
  addThermalEnergy 
} from './energetics'

const testConfig: SimulationConfig = {
  boxSize: 50,
  dt: 0.005,
  targetTemp: 300,
  ljCutoff: 10,
  coulombCutoff: 12,
  dampingFactor: 0.1
}

describe('applyReactionEnthalpy', () => {
  let state: SimulationState

  beforeEach(() => {
    state = new SimulationState(testConfig)
    // Add test atoms with known velocities
    state.addAtom(1) // H at index 0
    state.addAtom(1) // H at index 1
    
    // Set initial velocities
    state.velocities[0] = 1.0
    state.velocities[1] = 0.5
    state.velocities[2] = 0.0
    state.velocities[3] = -1.0
    state.velocities[4] = 0.5
    state.velocities[5] = 0.0
  })

  it('conserves momentum for exothermic reactions', () => {
    const atomIndices = [0, 1]
    
    // Calculate initial momentum
    const initialPx = state.masses[0] * state.velocities[0] + state.masses[1] * state.velocities[3]
    const initialPy = state.masses[0] * state.velocities[1] + state.masses[1] * state.velocities[4]
    const initialPz = state.masses[0] * state.velocities[2] + state.masses[1] * state.velocities[5]
    
    // Apply exothermic reaction
    applyReactionEnthalpy(state, atomIndices, -2.0)
    
    // Calculate final momentum
    const finalPx = state.masses[0] * state.velocities[0] + state.masses[1] * state.velocities[3]
    const finalPy = state.masses[0] * state.velocities[1] + state.masses[1] * state.velocities[4]
    const finalPz = state.masses[0] * state.velocities[2] + state.masses[1] * state.velocities[5]
    
    // Momentum should be conserved
    expect(finalPx).toBeCloseTo(initialPx, 5)
    expect(finalPy).toBeCloseTo(initialPy, 5)
    expect(finalPz).toBeCloseTo(initialPz, 5)
  })

  it('increases kinetic energy for exothermic reactions', () => {
    const atomIndices = [0, 1]
    
    // Calculate initial KE
    let initialKE = 0
    for (const idx of atomIndices) {
      const vx = state.velocities[idx * 3]
      const vy = state.velocities[idx * 3 + 1]
      const vz = state.velocities[idx * 3 + 2]
      initialKE += 0.5 * state.masses[idx] * (vx * vx + vy * vy + vz * vz)
    }
    
    // Apply exothermic reaction
    applyReactionEnthalpy(state, atomIndices, -2.0)
    
    // Calculate final KE
    let finalKE = 0
    for (const idx of atomIndices) {
      const vx = state.velocities[idx * 3]
      const vy = state.velocities[idx * 3 + 1]
      const vz = state.velocities[idx * 3 + 2]
      finalKE += 0.5 * state.masses[idx] * (vx * vx + vy * vy + vz * vz)
    }
    
    // KE should increase (exothermic releases energy)
    expect(finalKE).toBeGreaterThan(initialKE)
  })

  it('does nothing for near-zero deltaH', () => {
    const atomIndices = [0, 1]
    
    const initialVx = state.velocities[0]
    
    applyReactionEnthalpy(state, atomIndices, 0.0001)
    
    expect(state.velocities[0]).toBe(initialVx)
  })
})

describe('hasEnoughEnergy', () => {
  let state: SimulationState

  beforeEach(() => {
    state = new SimulationState(testConfig)
    state.addAtom(1)
    state.addAtom(1)
    
    // Give atoms some velocity
    state.velocities[0] = 5.0
    state.velocities[1] = 0
    state.velocities[2] = 0
    state.velocities[3] = -5.0
    state.velocities[4] = 0
    state.velocities[5] = 0
  })

  it('returns true for exothermic reactions', () => {
    expect(hasEnoughEnergy(state, [0, 1], -1.0)).toBe(true)
  })

  it('returns true when KE exceeds threshold', () => {
    // Atoms have some KE from velocities set in beforeEach
    const hasEnergy = hasEnoughEnergy(state, [0, 1], 0.1)
    expect(hasEnergy).toBe(true)
  })

  it('returns false when KE is insufficient', () => {
    // Set very low velocities
    state.velocities[0] = 0.01
    state.velocities[3] = -0.01
    
    const hasEnergy = hasEnoughEnergy(state, [0, 1], 100)
    expect(hasEnergy).toBe(false)
  })
})

describe('localTemperature', () => {
  let state: SimulationState

  beforeEach(() => {
    state = new SimulationState(testConfig)
    state.addAtom(1)
    state.addAtom(1)
  })

  it('returns 0 for stationary atoms', () => {
    state.velocities[0] = 0
    state.velocities[1] = 0
    state.velocities[2] = 0
    state.velocities[3] = 0
    state.velocities[4] = 0
    state.velocities[5] = 0
    
    const temp = localTemperature(state, [0, 1])
    expect(temp).toBe(0)
  })

  it('returns positive temperature for moving atoms', () => {
    state.velocities[0] = 1.0
    state.velocities[1] = 0.5
    state.velocities[2] = -0.5
    
    const temp = localTemperature(state, [0])
    expect(temp).toBeGreaterThan(0)
  })

  it('returns 0 for empty atom list', () => {
    const temp = localTemperature(state, [])
    expect(temp).toBe(0)
  })
})

describe('addThermalEnergy', () => {
  let state: SimulationState

  beforeEach(() => {
    state = new SimulationState(testConfig)
    state.addAtom(1)
    
    state.velocities[0] = 0
    state.velocities[1] = 0
    state.velocities[2] = 0
  })

  it('increases kinetic energy', () => {
    const initialKE = 0.5 * state.masses[0] * (
      state.velocities[0] ** 2 + 
      state.velocities[1] ** 2 + 
      state.velocities[2] ** 2
    )
    
    addThermalEnergy(state, [0], 1.0)
    
    const finalKE = 0.5 * state.masses[0] * (
      state.velocities[0] ** 2 + 
      state.velocities[1] ** 2 + 
      state.velocities[2] ** 2
    )
    
    expect(finalKE).toBeGreaterThan(initialKE)
  })

  it('does nothing for zero energy', () => {
    addThermalEnergy(state, [0], 0)
    
    expect(state.velocities[0]).toBe(0)
    expect(state.velocities[1]).toBe(0)
    expect(state.velocities[2]).toBe(0)
  })
})
