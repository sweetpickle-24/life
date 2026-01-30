import { describe, it, expect } from 'vitest'
import { ELEMENTS, getBondParams } from './elements'

describe('Elements', () => {
  it('should have all elements from 1-20', () => {
    for (let z = 1; z <= 20; z++) {
      expect(ELEMENTS[z]).toBeDefined()
      expect(ELEMENTS[z].symbol).toBeDefined()
      expect(ELEMENTS[z].mass).toBeGreaterThan(0)
    }
  })

  it('should have correct valences for common elements', () => {
    expect(ELEMENTS[1].valence).toBe(1)  // Hydrogen
    expect(ELEMENTS[6].valence).toBe(4)  // Carbon
    expect(ELEMENTS[7].valence).toBe(3)  // Nitrogen
    expect(ELEMENTS[8].valence).toBe(2)  // Oxygen
    expect(ELEMENTS[9].valence).toBe(1)  // Fluorine
    expect(ELEMENTS[17].valence).toBe(1) // Chlorine
  })

  it('should mark noble gases as non-bonding', () => {
    expect(ELEMENTS[2].canBond).toBe(false)  // Helium
    expect(ELEMENTS[10].canBond).toBe(false) // Neon
    expect(ELEMENTS[18].canBond).toBe(false) // Argon
  })

  it('should mark alkali/alkaline earth metals as ionic (non-covalent)', () => {
    expect(ELEMENTS[3].canBond).toBe(false)  // Lithium
    expect(ELEMENTS[11].canBond).toBe(false) // Sodium
    expect(ELEMENTS[19].canBond).toBe(false) // Potassium
    expect(ELEMENTS[12].canBond).toBe(false) // Magnesium
    expect(ELEMENTS[20].canBond).toBe(false) // Calcium
  })

  it('should have positive LJ parameters', () => {
    for (let z = 1; z <= 20; z++) {
      expect(ELEMENTS[z].sigma).toBeGreaterThan(0)
      expect(ELEMENTS[z].epsilon).toBeGreaterThan(0)
    }
  })
})

describe('Bond Parameters', () => {
  it('should return parameters for H-H bond', () => {
    const params = getBondParams(1, 1)
    expect(params).not.toBeNull()
    expect(params!.r0).toBeCloseTo(0.74, 1)
    expect(params!.k).toBeGreaterThan(0)
  })

  it('should return parameters for C-H bond', () => {
    const params = getBondParams(6, 1)
    expect(params).not.toBeNull()
    expect(params!.r0).toBeCloseTo(1.09, 1)
  })

  it('should return parameters for C-C bond', () => {
    const params = getBondParams(6, 6)
    expect(params).not.toBeNull()
    expect(params!.r0).toBeCloseTo(1.54, 1)
  })

  it('should return parameters for O-H bond', () => {
    const params = getBondParams(8, 1)
    expect(params).not.toBeNull()
    expect(params!.r0).toBeCloseTo(0.96, 1)
  })

  it('should handle parameter order (commutative)', () => {
    const params1 = getBondParams(1, 6)
    const params2 = getBondParams(6, 1)
    expect(params1).toEqual(params2)
  })

  it('should return null for unknown bond types', () => {
    const params = getBondParams(2, 10) // He-Ne (noble gas pair)
    expect(params).toBeNull()
  })
})
