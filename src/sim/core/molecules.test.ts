import { describe, it, expect, beforeEach } from 'vitest'
import { SimulationState, SimulationConfig } from './SimState'
import { findMolecules, getMoleculeFormulaCounts } from './molecules'

describe('Molecule Detection', () => {
  let state: SimulationState
  const config: SimulationConfig = {
    boxSize: 100,
    dt: 0.01,
    targetTemp: 300,
    ljCutoff: 10,
    coulombCutoff: 12,
    dampingFactor: 0
  }

  beforeEach(() => {
    state = new SimulationState(config)
  })

  it('should detect isolated atoms as separate molecules', () => {
    // Add 3 isolated hydrogen atoms
    state.addAtom(1)
    state.addAtom(1)
    state.addAtom(1)

    const molecules = findMolecules(state)

    expect(molecules.length).toBe(3)
    molecules.forEach(mol => {
      expect(mol.atoms.length).toBe(1)
      expect(mol.formula).toBe('H')
    })
  })

  it('should detect H2 molecule', () => {
    // Add 2 hydrogen atoms and bond them
    state.addAtom(1)
    state.addAtom(1)
    state.addBond(0, 1, { r0: 0.74, k: 500, order: 1 })

    const molecules = findMolecules(state)

    expect(molecules.length).toBe(1)
    expect(molecules[0].atoms.length).toBe(2)
    expect(molecules[0].formula).toBe('H2')
  })

  it('should detect water molecule (H2O)', () => {
    // Add O and 2 H atoms
    state.addAtom(8) // O
    state.addAtom(1) // H
    state.addAtom(1) // H
    state.addBond(0, 1, { r0: 0.96, k: 500, order: 1 })
    state.addBond(0, 2, { r0: 0.96, k: 500, order: 1 })

    const molecules = findMolecules(state)

    expect(molecules.length).toBe(1)
    expect(molecules[0].atoms.length).toBe(3)
    expect(molecules[0].formula).toBe('H2O')
  })

  it('should detect methane molecule (CH4)', () => {
    state.addAtom(6) // C
    state.addAtom(1) // H
    state.addAtom(1) // H
    state.addAtom(1) // H
    state.addAtom(1) // H
    state.addBond(0, 1, { r0: 1.09, k: 400, order: 1 })
    state.addBond(0, 2, { r0: 1.09, k: 400, order: 1 })
    state.addBond(0, 3, { r0: 1.09, k: 400, order: 1 })
    state.addBond(0, 4, { r0: 1.09, k: 400, order: 1 })

    const molecules = findMolecules(state)

    expect(molecules.length).toBe(1)
    expect(molecules[0].atoms.length).toBe(5)
    expect(molecules[0].formula).toBe('CH4')
  })

  it('should detect multiple separate molecules', () => {
    // Add H2 + H2O (separate molecules)
    // H2
    state.addAtom(1)
    state.addAtom(1)
    state.addBond(0, 1, { r0: 0.74, k: 500, order: 1 })
    
    // H2O
    state.addAtom(8)
    state.addAtom(1)
    state.addAtom(1)
    state.addBond(2, 3, { r0: 0.96, k: 500, order: 1 })
    state.addBond(2, 4, { r0: 0.96, k: 500, order: 1 })

    const molecules = findMolecules(state)

    expect(molecules.length).toBe(2)
    
    const formulas = molecules.map(m => m.formula).sort()
    expect(formulas).toContain('H2')
    expect(formulas).toContain('H2O')
  })

  it('should count molecule formulas correctly', () => {
    // Add 3 H2 molecules
    for (let i = 0; i < 3; i++) {
      const h1 = state.addAtom(1)
      const h2 = state.addAtom(1)
      state.addBond(h1, h2, { r0: 0.74, k: 500, order: 1 })
    }

    const molecules = findMolecules(state)
    const counts = getMoleculeFormulaCounts(molecules)

    expect(counts.length).toBe(1)
    expect(counts[0].formula).toBe('H2')
    expect(counts[0].count).toBe(3)
  })
})

describe('Valence Rules', () => {
  let state: SimulationState
  const config: SimulationConfig = {
    boxSize: 100,
    dt: 0.01,
    targetTemp: 300,
    ljCutoff: 10,
    coulombCutoff: 12,
    dampingFactor: 0
  }

  beforeEach(() => {
    state = new SimulationState(config)
  })

  it('should allow hydrogen to form 1 bond', () => {
    state.addAtom(1)
    state.addAtom(1)
    state.addAtom(1)

    // First bond should succeed
    const result1 = state.addBond(0, 1, { r0: 0.74, k: 500, order: 1 })
    expect(result1).toBe(true)
    expect(state.bondCounts[0]).toBe(1)
    expect(state.bondCounts[1]).toBe(1)

    // Hydrogen 0 is at valence limit, but addBond doesn't enforce valence
    // (that's done in reactive.ts). Here we just test the data structure.
    expect(state.bondCounts[0]).toBe(1)
  })

  it('should track bond counts correctly', () => {
    // Carbon with 4 bonds (methane structure)
    state.addAtom(6) // C
    state.addAtom(1) // H
    state.addAtom(1) // H
    state.addAtom(1) // H
    state.addAtom(1) // H

    state.addBond(0, 1, { r0: 1.09, k: 400, order: 1 })
    state.addBond(0, 2, { r0: 1.09, k: 400, order: 1 })
    state.addBond(0, 3, { r0: 1.09, k: 400, order: 1 })
    state.addBond(0, 4, { r0: 1.09, k: 400, order: 1 })

    expect(state.bondCounts[0]).toBe(4) // Carbon has 4 bonds
    expect(state.bondCounts[1]).toBe(1) // Each H has 1 bond
    expect(state.bondCounts[2]).toBe(1)
    expect(state.bondCounts[3]).toBe(1)
    expect(state.bondCounts[4]).toBe(1)
  })

  it('should correctly remove bonds', () => {
    state.addAtom(8) // O
    state.addAtom(1) // H
    state.addAtom(1) // H

    state.addBond(0, 1, { r0: 0.96, k: 500, order: 1 })
    state.addBond(0, 2, { r0: 0.96, k: 500, order: 1 })

    expect(state.bondCounts[0]).toBe(2)
    expect(state.bonds.length).toBe(2)

    // Remove one bond
    state.removeBond(0, 1)

    expect(state.bondCounts[0]).toBe(1)
    expect(state.bondCounts[1]).toBe(0)
    expect(state.bonds.length).toBe(1)
    expect(state.areBonded(0, 1)).toBe(false)
    expect(state.areBonded(0, 2)).toBe(true)
  })

  it('should prevent duplicate bonds', () => {
    state.addAtom(1)
    state.addAtom(1)

    const result1 = state.addBond(0, 1, { r0: 0.74, k: 500, order: 1 })
    const result2 = state.addBond(0, 1, { r0: 0.74, k: 500, order: 1 }) // duplicate

    expect(result1).toBe(true)
    expect(result2).toBe(false)
    expect(state.bonds.length).toBe(1)
  })
})
