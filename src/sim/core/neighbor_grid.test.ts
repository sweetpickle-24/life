import { describe, it, expect } from 'vitest'
import { NeighborGrid } from './neighbor_grid'

describe('NeighborGrid', () => {
  it('should find pairs within cutoff', () => {
    const grid = new NeighborGrid(100, 5)
    
    // Create positions array with 3 particles
    const positions = new Float32Array([
      0, 0, 0,    // particle 0
      3, 0, 0,    // particle 1 (within cutoff of 0)
      10, 0, 0,   // particle 2 (outside cutoff of 0 and 1)
    ])

    grid.build(positions, 3)
    const pairs = grid.getNeighborPairs(positions, 3, 25) // cutoffSq = 5^2 = 25

    // Should find pair (0, 1) only
    expect(pairs.length).toBe(1)
    expect(pairs[0]).toEqual([0, 1])
  })

  it('should find all pairs within cutoff for close particles', () => {
    const grid = new NeighborGrid(100, 5)
    
    // Three particles all within cutoff of each other
    const positions = new Float32Array([
      0, 0, 0,
      2, 0, 0,
      1, 2, 0,
    ])

    grid.build(positions, 3)
    const pairs = grid.getNeighborPairs(positions, 3, 25)

    // Should find 3 pairs: (0,1), (0,2), (1,2)
    expect(pairs.length).toBe(3)
  })

  it('should find no pairs when particles are far apart', () => {
    const grid = new NeighborGrid(100, 5)
    
    const positions = new Float32Array([
      -50, 0, 0,
      50, 0, 0,
    ])

    grid.build(positions, 2)
    const pairs = grid.getNeighborPairs(positions, 2, 25)

    expect(pairs.length).toBe(0)
  })

  it('should correctly iterate over pairs with callback', () => {
    const grid = new NeighborGrid(100, 5)
    
    const positions = new Float32Array([
      0, 0, 0,
      3, 4, 0, // distance = 5
    ])

    grid.build(positions, 2)
    
    const foundPairs: { i: number; j: number; distSq: number }[] = []
    grid.forEachPair(positions, 2, 26, (i, j, _dx, _dy, _dz, distSq) => {
      foundPairs.push({ i, j, distSq })
    })

    expect(foundPairs.length).toBe(1)
    expect(foundPairs[0].i).toBe(0)
    expect(foundPairs[0].j).toBe(1)
    expect(foundPairs[0].distSq).toBeCloseTo(25, 5) // 3^2 + 4^2 = 25
  })

  it('should match brute force for small N', () => {
    const grid = new NeighborGrid(100, 10)
    const n = 20
    const cutoff = 10
    const cutoffSq = cutoff * cutoff

    // Random positions
    const positions = new Float32Array(n * 3)
    for (let i = 0; i < n * 3; i++) {
      positions[i] = (Math.random() - 0.5) * 80
    }

    // Brute force
    const bruteForcePairs: [number, number][] = []
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = positions[j * 3] - positions[i * 3]
        const dy = positions[j * 3 + 1] - positions[i * 3 + 1]
        const dz = positions[j * 3 + 2] - positions[i * 3 + 2]
        const distSq = dx * dx + dy * dy + dz * dz
        if (distSq < cutoffSq) {
          bruteForcePairs.push([i, j])
        }
      }
    }

    // Grid method
    grid.build(positions, n)
    const gridPairs = grid.getNeighborPairs(positions, n, cutoffSq)

    // Sort both for comparison
    const sortPairs = (pairs: [number, number][]) => 
      pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1])

    sortPairs(bruteForcePairs)
    sortPairs(gridPairs)

    expect(gridPairs).toEqual(bruteForcePairs)
  })
})
