/**
 * Tests for species matcher module
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { SimulationState, SimulationConfig } from '../core/SimState'
import { findSpeciesMatches, classifyMolecules } from './matcher'
import { SPECIES } from './species'

const testConfig: SimulationConfig = {
  boxSize: 50,
  dt: 0.005,
  targetTemp: 300,
  ljCutoff: 10,
  coulombCutoff: 12,
  dampingFactor: 0.1
}

describe('findSpeciesMatches', () => {
  let state: SimulationState

  beforeEach(() => {
    state = new SimulationState(testConfig)
  })

  it('finds isolated hydrogen atoms', () => {
    // Add two unbonded hydrogen atoms
    state.addAtom(1) // H
    state.addAtom(1) // H
    
    const matches = findSpeciesMatches(state, SPECIES['H'])
    expect(matches.length).toBe(2)
    expect(matches[0].speciesId).toBe('H')
    expect(matches[1].speciesId).toBe('H')
  })

  it('finds H2 molecules', () => {
    // Add two H atoms and bond them
    const h1 = state.addAtom(1)
    const h2 = state.addAtom(1)
    state.addBond(h1, h2, { r0: 0.74, k: 400, order: 1 })
    
    const matches = findSpeciesMatches(state, SPECIES['H2'])
    expect(matches.length).toBe(1)
    expect(matches[0].atomIndices).toContain(h1)
    expect(matches[0].atomIndices).toContain(h2)
  })

  it('does not match unbonded H atoms as H2', () => {
    state.addAtom(1)
    state.addAtom(1)
    
    const matches = findSpeciesMatches(state, SPECIES['H2'])
    expect(matches.length).toBe(0)
  })

  it('finds water molecules', () => {
    // Create H2O: O bonded to two H
    const o = state.addAtom(8)
    const h1 = state.addAtom(1)
    const h2 = state.addAtom(1)
    
    state.addBond(o, h1, { r0: 0.96, k: 400, order: 1 })
    state.addBond(o, h2, { r0: 0.96, k: 400, order: 1 })
    
    const matches = findSpeciesMatches(state, SPECIES['H2O'])
    expect(matches.length).toBe(1)
    expect(matches[0].atomIndices.length).toBe(3)
  })

  it('finds ammonia molecules', () => {
    // Create NH3
    const n = state.addAtom(7)
    const h1 = state.addAtom(1)
    const h2 = state.addAtom(1)
    const h3 = state.addAtom(1)
    
    state.addBond(n, h1, { r0: 1.01, k: 400, order: 1 })
    state.addBond(n, h2, { r0: 1.01, k: 400, order: 1 })
    state.addBond(n, h3, { r0: 1.01, k: 400, order: 1 })
    
    const matches = findSpeciesMatches(state, SPECIES['NH3'])
    expect(matches.length).toBe(1)
  })

  it('finds multiple instances of same species', () => {
    // Create two H2 molecules
    const h1 = state.addAtom(1)
    const h2 = state.addAtom(1)
    const h3 = state.addAtom(1)
    const h4 = state.addAtom(1)
    
    state.addBond(h1, h2, { r0: 0.74, k: 400, order: 1 })
    state.addBond(h3, h4, { r0: 0.74, k: 400, order: 1 })
    
    const matches = findSpeciesMatches(state, SPECIES['H2'])
    expect(matches.length).toBe(2)
  })
})

describe('classifyMolecules', () => {
  let state: SimulationState

  beforeEach(() => {
    state = new SimulationState(testConfig)
  })

  it('classifies a simple system', () => {
    // Create: 1 H2, 1 H (isolated), 1 H2O
    const h1 = state.addAtom(1)
    const h2 = state.addAtom(1)
    state.addBond(h1, h2, { r0: 0.74, k: 400, order: 1 }) // H2
    
    state.addAtom(1) // isolated H
    
    const o = state.addAtom(8)
    const h4 = state.addAtom(1)
    const h5 = state.addAtom(1)
    state.addBond(o, h4, { r0: 0.96, k: 400, order: 1 })
    state.addBond(o, h5, { r0: 0.96, k: 400, order: 1 }) // H2O
    
    const classified = classifyMolecules(state)
    
    expect(classified.get('H2')?.length).toBe(1)
    expect(classified.get('H')?.length).toBe(1)
    expect(classified.get('H2O')?.length).toBe(1)
  })

  it('avoids double-counting atoms', () => {
    // A single atom should only appear in one species match
    const h = state.addAtom(1)
    
    const classified = classifyMolecules(state)
    
    // Should only be counted once as H, not multiple times
    const totalAtoms = Array.from(classified.values())
      .flatMap(matches => matches.flatMap(m => m.atomIndices))
    
    expect(totalAtoms.filter(a => a === h).length).toBe(1)
  })
})
