/**
 * Unit tests for predation and microbe removal
 */

import { describe, it, expect, beforeEach } from 'vitest'

// Simple microbe storage for testing
interface MicrobeArrays {
  count: number
  positionsX: Float32Array
  positionsY: Float32Array
  energies: Float32Array
  roles: Uint8Array // 0 = phototroph, 1 = predator
  sizes: Float32Array
  attackStrengths: Float32Array
  armors: Float32Array
}

function createMicrobeArrays(maxCount: number): MicrobeArrays {
  return {
    count: 0,
    positionsX: new Float32Array(maxCount),
    positionsY: new Float32Array(maxCount),
    energies: new Float32Array(maxCount),
    roles: new Uint8Array(maxCount),
    sizes: new Float32Array(maxCount),
    attackStrengths: new Float32Array(maxCount),
    armors: new Float32Array(maxCount)
  }
}

function addMicrobe(
  arrays: MicrobeArrays,
  x: number, y: number, energy: number,
  role: number, size: number, attack: number, armor: number
): number {
  const idx = arrays.count
  arrays.positionsX[idx] = x
  arrays.positionsY[idx] = y
  arrays.energies[idx] = energy
  arrays.roles[idx] = role
  arrays.sizes[idx] = size
  arrays.attackStrengths[idx] = attack
  arrays.armors[idx] = armor
  arrays.count++
  return idx
}

function removeMicrobe(arrays: MicrobeArrays, idx: number): void {
  if (idx >= arrays.count) return
  
  const lastIdx = arrays.count - 1
  
  if (idx !== lastIdx) {
    // Swap with last
    arrays.positionsX[idx] = arrays.positionsX[lastIdx]
    arrays.positionsY[idx] = arrays.positionsY[lastIdx]
    arrays.energies[idx] = arrays.energies[lastIdx]
    arrays.roles[idx] = arrays.roles[lastIdx]
    arrays.sizes[idx] = arrays.sizes[lastIdx]
    arrays.attackStrengths[idx] = arrays.attackStrengths[lastIdx]
    arrays.armors[idx] = arrays.armors[lastIdx]
  }
  
  arrays.count--
}

function checkOverlap(
  arrays: MicrobeArrays,
  i: number, j: number
): boolean {
  const dx = arrays.positionsX[j] - arrays.positionsX[i]
  const dy = arrays.positionsY[j] - arrays.positionsY[i]
  const distSq = dx * dx + dy * dy
  const touchDist = arrays.sizes[i] + arrays.sizes[j]
  return distSq < touchDist * touchDist
}

function canKill(
  arrays: MicrobeArrays,
  predatorIdx: number, preyIdx: number
): boolean {
  const attackPower = arrays.attackStrengths[predatorIdx] * arrays.sizes[predatorIdx]
  const defense = arrays.armors[preyIdx] * arrays.sizes[preyIdx]
  return attackPower > defense * 0.8
}

function processPredation(
  arrays: MicrobeArrays,
  energyEfficiency: number
): { kills: number, energyTransferred: number } {
  const toRemove: number[] = []
  let totalEnergyTransferred = 0
  
  for (let i = 0; i < arrays.count; i++) {
    if (arrays.roles[i] !== 1) continue // Only predators hunt
    
    for (let j = 0; j < arrays.count; j++) {
      if (i === j || arrays.roles[j] === 1) continue // Skip self and other predators
      if (toRemove.includes(j)) continue // Already marked for removal
      
      if (checkOverlap(arrays, i, j) && canKill(arrays, i, j)) {
        const energyGain = arrays.energies[j] * energyEfficiency
        arrays.energies[i] += energyGain
        totalEnergyTransferred += energyGain
        toRemove.push(j)
      }
    }
  }
  
  // Remove in reverse order to preserve indices
  toRemove.sort((a, b) => b - a)
  for (const idx of toRemove) {
    removeMicrobe(arrays, idx)
  }
  
  return { kills: toRemove.length, energyTransferred: totalEnergyTransferred }
}

describe('Predation System', () => {
  let arrays: MicrobeArrays
  
  beforeEach(() => {
    arrays = createMicrobeArrays(100)
  })
  
  describe('checkOverlap', () => {
    it('should detect overlapping microbes', () => {
      addMicrobe(arrays, 0, 0, 50, 1, 2, 1, 1) // Predator at origin
      addMicrobe(arrays, 2, 0, 50, 0, 2, 0, 1) // Prey 2 units away, size 2 each = overlap
      
      expect(checkOverlap(arrays, 0, 1)).toBe(true)
    })
    
    it('should not detect non-overlapping microbes', () => {
      addMicrobe(arrays, 0, 0, 50, 1, 2, 1, 1) // Predator at origin
      addMicrobe(arrays, 10, 0, 50, 0, 2, 0, 1) // Prey 10 units away
      
      expect(checkOverlap(arrays, 0, 1)).toBe(false)
    })
    
    it('should handle edge case of exactly touching', () => {
      addMicrobe(arrays, 0, 0, 50, 1, 2, 1, 1)
      addMicrobe(arrays, 4, 0, 50, 0, 2, 0, 1) // Exactly at touch distance (2 + 2 = 4)
      
      // At exactly touch distance, distSq = touchDist², so < is false
      expect(checkOverlap(arrays, 0, 1)).toBe(false)
    })
  })
  
  describe('canKill', () => {
    it('should allow kill when attack > defense', () => {
      addMicrobe(arrays, 0, 0, 50, 1, 2, 2.0, 0.5) // Strong predator
      addMicrobe(arrays, 1, 0, 50, 0, 1, 0, 0.5) // Weak prey
      
      expect(canKill(arrays, 0, 1)).toBe(true)
    })
    
    it('should prevent kill when defense is too high', () => {
      addMicrobe(arrays, 0, 0, 50, 1, 1, 0.5, 0.5) // Weak predator
      addMicrobe(arrays, 1, 0, 50, 0, 3, 0, 2.0) // Well-armored prey
      
      expect(canKill(arrays, 0, 1)).toBe(false)
    })
    
    it('should factor in size for both attack and defense', () => {
      // Small strong attacker vs large weak prey
      addMicrobe(arrays, 0, 0, 50, 1, 1, 2.0, 0.5) // attack power = 2.0 * 1 = 2.0
      addMicrobe(arrays, 1, 0, 50, 0, 3, 0, 1.0) // defense = 1.0 * 3 = 3.0
      
      // 2.0 > 3.0 * 0.8 = 2.4? No
      expect(canKill(arrays, 0, 1)).toBe(false)
      
      // Large weak attacker vs small prey
      addMicrobe(arrays, 0, 0, 50, 1, 3, 1.0, 0.5) // attack power = 1.0 * 3 = 3.0
      addMicrobe(arrays, 1, 0, 50, 0, 1, 0, 0.5) // defense = 0.5 * 1 = 0.5
      
      // 3.0 > 0.5 * 0.8 = 0.4? Yes
      expect(canKill(arrays, 2, 3)).toBe(true)
    })
  })
  
  describe('removeMicrobe', () => {
    it('should maintain array consistency after removal', () => {
      addMicrobe(arrays, 10, 20, 100, 0, 2, 0, 1)
      addMicrobe(arrays, 30, 40, 200, 1, 3, 1, 0.5)
      addMicrobe(arrays, 50, 60, 300, 0, 4, 0, 2)
      
      expect(arrays.count).toBe(3)
      
      // Remove middle microbe
      removeMicrobe(arrays, 1)
      
      expect(arrays.count).toBe(2)
      
      // First microbe unchanged
      expect(arrays.positionsX[0]).toBe(10)
      expect(arrays.positionsY[0]).toBe(20)
      
      // Slot 1 now has what was the last microbe
      expect(arrays.positionsX[1]).toBe(50)
      expect(arrays.positionsY[1]).toBe(60)
      expect(arrays.energies[1]).toBe(300)
    })
    
    it('should handle removing the last microbe', () => {
      addMicrobe(arrays, 10, 20, 100, 0, 2, 0, 1)
      addMicrobe(arrays, 30, 40, 200, 1, 3, 1, 0.5)
      
      removeMicrobe(arrays, 1)
      
      expect(arrays.count).toBe(1)
      expect(arrays.positionsX[0]).toBe(10)
    })
    
    it('should handle removing the only microbe', () => {
      addMicrobe(arrays, 10, 20, 100, 0, 2, 0, 1)
      
      removeMicrobe(arrays, 0)
      
      expect(arrays.count).toBe(0)
    })
    
    it('should handle removing out-of-bounds index gracefully', () => {
      addMicrobe(arrays, 10, 20, 100, 0, 2, 0, 1)
      
      removeMicrobe(arrays, 5) // Invalid index
      
      expect(arrays.count).toBe(1) // No change
    })
  })
  
  describe('processPredation', () => {
    it('should transfer energy on successful kill', () => {
      // Overlapping predator and prey
      addMicrobe(arrays, 0, 0, 50, 1, 3, 2.0, 0.5) // Strong predator
      addMicrobe(arrays, 2, 0, 100, 0, 2, 0, 0.5) // Prey with 100 energy
      
      const initialPredatorEnergy = arrays.energies[0]
      const preyEnergy = arrays.energies[1]
      
      const result = processPredation(arrays, 0.6)
      
      expect(result.kills).toBe(1)
      expect(result.energyTransferred).toBeCloseTo(preyEnergy * 0.6)
      expect(arrays.energies[0]).toBeCloseTo(initialPredatorEnergy + preyEnergy * 0.6)
    })
    
    it('should remove killed prey from arrays', () => {
      addMicrobe(arrays, 0, 0, 50, 1, 3, 2.0, 0.5) // Predator
      addMicrobe(arrays, 2, 0, 100, 0, 2, 0, 0.5) // Prey 1 (will die)
      addMicrobe(arrays, 50, 50, 80, 0, 2, 0, 0.5) // Prey 2 (far away)
      
      expect(arrays.count).toBe(3)
      
      processPredation(arrays, 0.6)
      
      expect(arrays.count).toBe(2)
      
      // Predator still at index 0
      expect(arrays.roles[0]).toBe(1)
      
      // Remaining prey should be the far one
      expect(arrays.positionsX[1]).toBe(50)
    })
    
    it('should not kill other predators', () => {
      addMicrobe(arrays, 0, 0, 50, 1, 3, 2.0, 0.5) // Predator 1
      addMicrobe(arrays, 2, 0, 100, 1, 2, 1.5, 0.5) // Predator 2 (overlapping)
      
      const result = processPredation(arrays, 0.6)
      
      expect(result.kills).toBe(0)
      expect(arrays.count).toBe(2)
    })
    
    it('should handle multiple kills in one step', () => {
      // One predator, multiple prey in range
      addMicrobe(arrays, 0, 0, 50, 1, 5, 2.0, 0.5) // Large strong predator
      addMicrobe(arrays, 2, 2, 50, 0, 2, 0, 0.3) // Prey 1
      addMicrobe(arrays, -2, 2, 60, 0, 2, 0, 0.3) // Prey 2
      addMicrobe(arrays, 0, -3, 70, 0, 2, 0, 0.3) // Prey 3
      addMicrobe(arrays, 100, 100, 80, 0, 2, 0, 0.3) // Prey 4 (far away)
      
      expect(arrays.count).toBe(5)
      
      const result = processPredation(arrays, 0.6)
      
      // Should kill the 3 nearby prey
      expect(result.kills).toBe(3)
      expect(arrays.count).toBe(2) // Predator + far prey
    })
    
    it('should respect armor preventing kills', () => {
      addMicrobe(arrays, 0, 0, 50, 1, 2, 0.5, 0.5) // Weak predator
      addMicrobe(arrays, 2, 0, 100, 0, 3, 0, 3.0) // Very armored prey
      
      const result = processPredation(arrays, 0.6)
      
      expect(result.kills).toBe(0)
      expect(arrays.count).toBe(2)
    })
  })
})
