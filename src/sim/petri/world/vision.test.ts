/**
 * Unit tests for vision system (cone-based)
 */

import { describe, it, expect } from 'vitest'

/**
 * Check if observer can see target (cone vision)
 * @param obsX Observer X position
 * @param obsY Observer Y position
 * @param obsHeading Observer heading in radians
 * @param obsVisionRange Vision range
 * @param obsVisionFov Vision field of view (full angle in radians)
 * @param targetX Target X position
 * @param targetY Target Y position
 * @param targetCamouflage Target camouflage (0-1)
 */
function canSee(
  obsX: number, obsY: number, obsHeading: number,
  obsVisionRange: number, obsVisionFov: number,
  targetX: number, targetY: number,
  targetCamouflage: number = 0
): boolean {
  const dx = targetX - obsX
  const dy = targetY - obsY
  const distSq = dx * dx + dy * dy
  
  // Apply camouflage reduction
  const effectiveRange = obsVisionRange * (1 - targetCamouflage * 0.5)
  
  if (distSq > effectiveRange * effectiveRange) {
    return false
  }
  
  // FOV check
  const angleToTarget = Math.atan2(dy, dx)
  let angleDiff = angleToTarget - obsHeading
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
  
  const halfFov = obsVisionFov / 2
  return Math.abs(angleDiff) < halfFov
}

describe('Vision System', () => {
  describe('canSee', () => {
    it('should see target directly ahead within range', () => {
      // Observer at origin, looking right (heading = 0)
      // Target at (10, 0), within range 20, FOV 120 degrees
      const result = canSee(0, 0, 0, 20, Math.PI * 2/3, 10, 0)
      expect(result).toBe(true)
    })
    
    it('should not see target behind', () => {
      // Observer looking right, target to the left
      const result = canSee(0, 0, 0, 20, Math.PI * 2/3, -10, 0)
      expect(result).toBe(false)
    })
    
    it('should not see target beyond range', () => {
      // Target at 30 units, range is 20
      const result = canSee(0, 0, 0, 20, Math.PI * 2/3, 30, 0)
      expect(result).toBe(false)
    })
    
    it('should see target at edge of FOV', () => {
      // FOV is 120 degrees (2/3 PI), so half is 60 degrees
      // Target at 45 degrees should be visible
      const result = canSee(0, 0, 0, 20, Math.PI * 2/3, 10, 10 * Math.tan(Math.PI / 4))
      expect(result).toBe(true)
    })
    
    it('should not see target outside FOV', () => {
      // Target at 90 degrees (perpendicular), FOV is 120 degrees
      const result = canSee(0, 0, 0, 20, Math.PI * 2/3, 0, 10)
      expect(result).toBe(false)
    })
    
    it('should respect heading direction', () => {
      // Observer looking up (heading = PI/2)
      // Target above should be visible
      const result = canSee(0, 0, Math.PI / 2, 20, Math.PI * 2/3, 0, 10)
      expect(result).toBe(true)
      
      // Target to the right should not be visible
      const result2 = canSee(0, 0, Math.PI / 2, 20, Math.PI * 2/3, 10, 0)
      expect(result2).toBe(false)
    })
    
    it('should reduce range based on camouflage', () => {
      // Target at 18 units, normally visible with range 20
      const visibleWithoutCamo = canSee(0, 0, 0, 20, Math.PI * 2/3, 18, 0, 0)
      expect(visibleWithoutCamo).toBe(true)
      
      // With 50% camouflage, effective range is 15 (20 * 0.75)
      const notVisibleWithCamo = canSee(0, 0, 0, 20, Math.PI * 2/3, 18, 0, 0.5)
      expect(notVisibleWithCamo).toBe(false)
      
      // Closer target should still be visible with camo
      const closerVisible = canSee(0, 0, 0, 20, Math.PI * 2/3, 10, 0, 0.5)
      expect(closerVisible).toBe(true)
    })
    
    it('should handle wide FOV (nearly omnidirectional)', () => {
      // FOV of 300 degrees (5/3 PI)
      const wideFov = Math.PI * 5/3
      
      // Should see in front
      expect(canSee(0, 0, 0, 20, wideFov, 10, 0)).toBe(true)
      // Should see to the sides (at 90 degrees)
      expect(canSee(0, 0, 0, 20, wideFov, 0, 10)).toBe(true)
      expect(canSee(0, 0, 0, 20, wideFov, 0, -10)).toBe(true)
      // Behind (180 degrees) is outside 150 degree half-FOV
      expect(canSee(0, 0, 0, 20, wideFov, -10, 0)).toBe(false)
    })
    
    it('should handle narrow FOV', () => {
      // Very narrow FOV of 30 degrees
      const narrowFov = Math.PI / 6
      
      // Directly ahead should be visible
      expect(canSee(0, 0, 0, 20, narrowFov, 10, 0)).toBe(true)
      
      // Slightly off-center should not be visible
      expect(canSee(0, 0, 0, 20, narrowFov, 10, 3)).toBe(false)
    })
  })
})

describe('Refuge System', () => {
  interface Refuge {
    x: number
    y: number
    radius: number
  }
  
  function isInRefuge(x: number, y: number, refuges: Refuge[]): boolean {
    for (const r of refuges) {
      const dx = x - r.x
      const dy = y - r.y
      if (dx * dx + dy * dy < r.radius * r.radius) {
        return true
      }
    }
    return false
  }
  
  function getDebuff(x: number, y: number, isPredator: boolean, refuges: Refuge[], debuffFactor: number): number {
    if (!isPredator) return 1.0
    return isInRefuge(x, y, refuges) ? debuffFactor : 1.0
  }
  
  describe('isInRefuge', () => {
    const refuges: Refuge[] = [
      { x: 50, y: 50, radius: 20 },
      { x: -30, y: 0, radius: 15 }
    ]
    
    it('should detect point inside refuge', () => {
      expect(isInRefuge(50, 50, refuges)).toBe(true)
      expect(isInRefuge(55, 55, refuges)).toBe(true)
      expect(isInRefuge(-30, 5, refuges)).toBe(true)
    })
    
    it('should detect point outside all refuges', () => {
      expect(isInRefuge(0, 0, refuges)).toBe(false)
      expect(isInRefuge(100, 100, refuges)).toBe(false)
    })
    
    it('should handle edge of refuge', () => {
      // Exactly at radius is outside (using < not <=)
      expect(isInRefuge(50 + 20, 50, refuges)).toBe(false)
      // Just inside
      expect(isInRefuge(50 + 19, 50, refuges)).toBe(true)
    })
  })
  
  describe('getDebuff', () => {
    const refuges: Refuge[] = [{ x: 0, y: 0, radius: 10 }]
    const debuffFactor = 0.4
    
    it('should return 1.0 for phototrophs everywhere', () => {
      expect(getDebuff(0, 0, false, refuges, debuffFactor)).toBe(1.0)
      expect(getDebuff(50, 50, false, refuges, debuffFactor)).toBe(1.0)
    })
    
    it('should return debuff for predators inside refuge', () => {
      expect(getDebuff(0, 0, true, refuges, debuffFactor)).toBe(0.4)
      expect(getDebuff(5, 5, true, refuges, debuffFactor)).toBe(0.4)
    })
    
    it('should return 1.0 for predators outside refuge', () => {
      expect(getDebuff(50, 50, true, refuges, debuffFactor)).toBe(1.0)
    })
  })
})

describe('Energy System', () => {
  describe('energy cap', () => {
    it('should clamp energy to max', () => {
      const maxEnergy = 100
      let energy = 150
      energy = Math.min(energy, maxEnergy)
      expect(energy).toBe(100)
    })
    
    it('should not affect energy below cap', () => {
      const maxEnergy = 100
      let energy = 50
      energy = Math.min(energy, maxEnergy)
      expect(energy).toBe(50)
    })
  })
  
  describe('movement cost', () => {
    it('should calculate cost based on speed squared', () => {
      const moveCostCoeff = 0.002
      const speed = 3
      const size = 2
      const dt = 0.016
      
      const speedSq = speed * speed
      const cost = moveCostCoeff * speedSq * size * dt
      
      expect(cost).toBeCloseTo(0.000576, 5)
    })
    
    it('should scale with size', () => {
      const moveCostCoeff = 0.002
      const speed = 2
      const dt = 0.016
      
      const costSmall = moveCostCoeff * speed * speed * 1 * dt
      const costLarge = moveCostCoeff * speed * speed * 4 * dt
      
      expect(costLarge).toBeCloseTo(costSmall * 4, 8)
    })
  })
})

describe('Stable ID Selection', () => {
  it('should maintain stable ID after swap removal', () => {
    // Simulate: microbes with IDs [1, 2, 3], remove index 1
    const stableIds = [1, 2, 3]
    const idxToRemove = 1
    const lastIdx = 2
    
    // Swap with last
    stableIds[idxToRemove] = stableIds[lastIdx]
    // Now: [1, 3, 3] with count 2 -> [1, 3]
    
    // ID 1 is still at index 0
    expect(stableIds[0]).toBe(1)
    // ID 3 moved to index 1
    expect(stableIds[1]).toBe(3)
    // ID 2 is gone
    expect(stableIds.slice(0, 2)).not.toContain(2)
  })
  
  it('should find microbe by stable ID after swaps', () => {
    const stableIds = [5, 10, 15, 20]
    const count = 4
    
    function findByStableId(id: number): number {
      for (let i = 0; i < count; i++) {
        if (stableIds[i] === id) return i
      }
      return -1
    }
    
    expect(findByStableId(5)).toBe(0)
    expect(findByStableId(15)).toBe(2)
    expect(findByStableId(99)).toBe(-1)
  })
})
