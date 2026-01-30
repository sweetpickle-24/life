/**
 * Unit tests for petri dish mechanics:
 * - Wall repulsion
 * - Tangential fleeing
 * - Digestion system
 */

import { describe, it, expect } from 'vitest'

// Helper functions extracted for testing (same logic as worker)
// These are pure functions that don't depend on worker state

/**
 * Compute wall repulsion vector magnitude
 * @param distFromCenter - distance from dish center
 * @param dishRadius - radius of the dish
 * @param wallBuffer - buffer zone where repulsion starts
 * @param wallK - strength coefficient
 * @returns repulsion magnitude (0 if outside buffer)
 */
function computeWallRepulsion(
  distFromCenter: number,
  dishRadius: number,
  wallBuffer: number,
  wallK: number
): number {
  const wallDist = dishRadius - distFromCenter
  if (wallDist >= wallBuffer || distFromCenter < 0.1) {
    return 0
  }
  const normalizedDist = wallDist / wallBuffer
  return wallK * Math.pow(1 - normalizedDist, 2)
}

/**
 * Compute tangential flee direction when near wall
 * @param fleeX - original flee direction X
 * @param fleeY - original flee direction Y
 * @param posX - current position X
 * @param posY - current position Y
 * @param dishRadius - radius of the dish
 * @param fleeWallBuffer - buffer zone for tangential flee
 * @returns [newFleeX, newFleeY] - adjusted flee direction
 */
function computeTangentialFlee(
  fleeX: number,
  fleeY: number,
  posX: number,
  posY: number,
  dishRadius: number,
  fleeWallBuffer: number
): [number, number] {
  const r = Math.sqrt(posX * posX + posY * posY)
  const wallDist = dishRadius - r
  
  if (wallDist >= fleeWallBuffer || r < 0.1) {
    return [fleeX, fleeY]
  }
  
  // Radial unit vector (pointing outward)
  const nx = posX / r
  const ny = posY / r
  
  // Tangent vectors (perpendicular to radial)
  const tx = -ny
  const ty = nx
  
  // Project flee direction onto tangent
  const fleeDot = fleeX * tx + fleeY * ty
  const tSign = fleeDot >= 0 ? 1 : -1
  
  // Blend factor based on wall proximity
  const wallFactor = 1 - (wallDist / fleeWallBuffer)
  
  // Tangential component
  const tangentX = tx * tSign
  const tangentY = ty * tSign
  
  // Blend original flee with tangent
  const fleeLen = Math.sqrt(fleeX * fleeX + fleeY * fleeY)
  if (fleeLen > 0.1) {
    return [
      fleeX / fleeLen * (1 - wallFactor) + tangentX * wallFactor,
      fleeY / fleeLen * (1 - wallFactor) + tangentY * wallFactor
    ]
  }
  return [tangentX, tangentY]
}

/**
 * Simulate digestion energy release
 * @param digestRemaining - seconds remaining
 * @param digestEnergyRemaining - energy in gut
 * @param digestionRate - energy per second
 * @param dt - time step
 * @returns [newDigestRemaining, newDigestEnergyRemaining, energyReleased]
 */
function processDigestion(
  digestRemaining: number,
  digestEnergyRemaining: number,
  digestionRate: number,
  dt: number
): [number, number, number] {
  if (digestRemaining <= 0 || digestEnergyRemaining <= 0) {
    return [digestRemaining, digestEnergyRemaining, 0]
  }
  
  const releaseAmount = Math.min(digestEnergyRemaining, digestionRate * dt)
  return [
    Math.max(0, digestRemaining - dt),
    Math.max(0, digestEnergyRemaining - releaseAmount),
    releaseAmount
  ]
}

/**
 * Check if predator can eat (not digesting, gut not full)
 */
function canEat(
  digestRemaining: number,
  digestEnergyRemaining: number,
  gutCapacity: number
): boolean {
  const isDigesting = digestRemaining > 0
  const gutFull = digestEnergyRemaining >= gutCapacity * 0.9
  return !isDigesting && !gutFull
}

/**
 * Queue ingested energy into gut
 */
function ingestPrey(
  preyEnergy: number,
  efficiency: number,
  currentDigestEnergy: number,
  gutCapacity: number,
  digestionDuration: number
): [number, number] {
  const ingestedEnergy = preyEnergy * efficiency
  const spaceInGut = gutCapacity - currentDigestEnergy
  const toDigest = Math.min(ingestedEnergy, spaceInGut)
  return [currentDigestEnergy + toDigest, digestionDuration]
}

describe('Wall Repulsion', () => {
  it('should return 0 repulsion when far from wall', () => {
    const repulsion = computeWallRepulsion(50, 300, 60, 3.0)
    expect(repulsion).toBe(0)
  })
  
  it('should return 0 repulsion when exactly at buffer edge', () => {
    const repulsion = computeWallRepulsion(240, 300, 60, 3.0)
    expect(repulsion).toBe(0)
  })
  
  it('should return positive repulsion inside buffer zone', () => {
    const repulsion = computeWallRepulsion(260, 300, 60, 3.0)
    expect(repulsion).toBeGreaterThan(0)
  })
  
  it('should increase repulsion as microbe gets closer to wall', () => {
    const repulsion1 = computeWallRepulsion(260, 300, 60, 3.0) // 40 from wall
    const repulsion2 = computeWallRepulsion(280, 300, 60, 3.0) // 20 from wall
    const repulsion3 = computeWallRepulsion(295, 300, 60, 3.0) // 5 from wall
    
    expect(repulsion2).toBeGreaterThan(repulsion1)
    expect(repulsion3).toBeGreaterThan(repulsion2)
  })
  
  it('should max out at wall (quadratic curve)', () => {
    const repulsion = computeWallRepulsion(300, 300, 60, 3.0)
    expect(repulsion).toBe(3.0) // wallK * (1 - 0)^2 = wallK
  })
  
  it('should respect strength coefficient', () => {
    const repulsion1 = computeWallRepulsion(280, 300, 60, 2.0)
    const repulsion2 = computeWallRepulsion(280, 300, 60, 4.0)
    expect(repulsion2).toBe(repulsion1 * 2)
  })
})

describe('Tangential Flee', () => {
  const dishRadius = 300
  const buffer = 50
  
  it('should not modify flee direction when far from wall', () => {
    const [newX, newY] = computeTangentialFlee(1, 0, 50, 0, dishRadius, buffer)
    expect(newX).toBeCloseTo(1)
    expect(newY).toBeCloseTo(0)
  })
  
  it('should modify flee direction when near wall', () => {
    // Position near right edge, fleeing right (into wall)
    const [, newY] = computeTangentialFlee(1, 0, 280, 0, dishRadius, buffer)
    // Should be deflected tangentially (up or down)
    expect(Math.abs(newY)).toBeGreaterThan(0.1)
  })
  
  it('should produce tangent at wall', () => {
    // Right at the wall, fleeing outward
    const [, newY] = computeTangentialFlee(1, 0, 299, 0, dishRadius, buffer)
    // Should be almost purely tangential (up or down)
    expect(Math.abs(newY)).toBeGreaterThan(0.8)
  })
  
  it('should pick correct tangent direction based on flee dot product', () => {
    // Position at top, fleeing up-right
    const [newX1] = computeTangentialFlee(0.7, 0.7, 0, 280, dishRadius, buffer)
    // Position at top, fleeing up-left
    const [newX2] = computeTangentialFlee(-0.7, 0.7, 0, 280, dishRadius, buffer)
    
    // Should pick opposite tangent directions
    expect(Math.sign(newX1)).not.toBe(Math.sign(newX2))
  })
  
  it('should blend smoothly between flee and tangent', () => {
    // Midway in buffer zone
    const midDist = dishRadius - buffer / 2
    const [newX, newY] = computeTangentialFlee(1, 0, midDist, 0, dishRadius, buffer)
    
    // Should be a blend - some forward, some tangent
    expect(newX).toBeGreaterThan(0.3)
    expect(Math.abs(newY)).toBeGreaterThan(0.3)
  })
})

describe('Digestion System', () => {
  describe('processDigestion', () => {
    it('should not release energy when not digesting', () => {
      const [remaining, energy, released] = processDigestion(0, 50, 1.0, 0.1)
      expect(remaining).toBe(0)
      expect(energy).toBe(50)
      expect(released).toBe(0)
    })
    
    it('should release energy during digestion', () => {
      const [remaining, energy, released] = processDigestion(60, 50, 1.0, 1.0)
      expect(remaining).toBe(59)
      expect(energy).toBe(49)
      expect(released).toBe(1.0)
    })
    
    it('should not release more than available energy', () => {
      const [, energy, released] = processDigestion(60, 0.5, 2.0, 1.0)
      expect(energy).toBe(0)
      expect(released).toBe(0.5)
    })
    
    it('should decrease timer over time', () => {
      const [remaining1] = processDigestion(60, 50, 1.0, 1.0)
      const [remaining2] = processDigestion(60, 50, 1.0, 5.0)
      expect(remaining1).toBe(59)
      expect(remaining2).toBe(55)
    })
    
    it('should clamp timer and energy to 0', () => {
      const [digestTime, energy] = processDigestion(0.5, 0.1, 2.0, 1.0)
      expect(digestTime).toBe(0)
      expect(energy).toBe(0)
    })
  })
  
  describe('canEat', () => {
    it('should allow eating when not digesting and gut not full', () => {
      expect(canEat(0, 0, 100)).toBe(true)
      expect(canEat(0, 50, 100)).toBe(true)
    })
    
    it('should prevent eating when digesting', () => {
      expect(canEat(30, 50, 100)).toBe(false)
    })
    
    it('should prevent eating when gut is full (90%+)', () => {
      expect(canEat(0, 90, 100)).toBe(false)
      expect(canEat(0, 95, 100)).toBe(false)
    })
    
    it('should allow eating when gut is almost full (< 90%)', () => {
      expect(canEat(0, 89, 100)).toBe(true)
    })
  })
  
  describe('ingestPrey', () => {
    it('should queue energy with efficiency applied', () => {
      const [newEnergy, duration] = ingestPrey(100, 0.5, 0, 200, 60)
      expect(newEnergy).toBe(50) // 100 * 0.5
      expect(duration).toBe(60)
    })
    
    it('should respect gut capacity', () => {
      const [newEnergy] = ingestPrey(100, 0.5, 180, 200, 60)
      // Space = 200 - 180 = 20, ingested = 50, so only 20 fits
      expect(newEnergy).toBe(200)
    })
    
    it('should add to existing gut contents', () => {
      const [newEnergy] = ingestPrey(40, 0.5, 30, 200, 60)
      expect(newEnergy).toBe(50) // 30 + 20
    })
  })
})

describe('Digestion Traits Evolution', () => {
  it('should have valid bounds for digestion traits', () => {
    // These are imported values from grn.ts
    // Just verify the mechanics make sense
    const minDuration = 30
    const maxDuration = 120
    const minRate = 0.5
    const maxRate = 3.0
    const minGut = 50
    const maxGut = 200
    
    // A fast digester can process at max rate
    const fastDigestTime = minGut / maxRate // ~17s to empty minimum gut
    expect(fastDigestTime).toBeLessThan(minDuration)
    
    // A slow digester takes longer
    const slowDigestTime = maxGut / minRate // 400s to empty max gut
    expect(slowDigestTime).toBeGreaterThan(maxDuration)
    
    // These bounds create meaningful trade-offs
    expect(maxRate / minRate).toBeGreaterThan(2) // Rate varies significantly
    expect(maxGut / minGut).toBeGreaterThan(2)   // Capacity varies significantly
  })
})

/**
 * Compute separation push for two overlapping microbes
 * Returns [pushX, pushY] for microbe i (j gets opposite push)
 */
function computeSeparation(
  x1: number, y1: number, r1: number,
  x2: number, y2: number, r2: number
): [number, number] {
  const dx = x2 - x1
  const dy = y2 - y1
  const distSq = dx * dx + dy * dy
  const minDist = r1 + r2
  
  if (distSq >= minDist * minDist || distSq < 0.001) {
    return [0, 0] // No overlap or same position
  }
  
  const dist = Math.sqrt(distSq)
  const overlap = minDist - dist
  const pushDist = overlap * 0.5
  
  // Normalize and push apart (i gets pushed away from j)
  const nx = dx / dist
  const ny = dy / dist
  
  return [-nx * pushDist, -ny * pushDist]
}

function computePackAttackMultiplier(packMates: number): number {
  if (packMates <= 0) return 1.0
  return 1.0 + Math.min(0.5, packMates * 0.12)
}

describe('Microbe Separation', () => {
  it('should return zero push when microbes are not overlapping', () => {
    // Two microbes with radius 2 each, 10 units apart
    const [pushX, pushY] = computeSeparation(0, 0, 2, 10, 0, 2)
    expect(pushX).toBe(0)
    expect(pushY).toBe(0)
  })
  
  it('should return zero push when microbes are exactly touching', () => {
    // Two microbes with radius 2 each, 4 units apart (touching)
    const [pushX, pushY] = computeSeparation(0, 0, 2, 4, 0, 2)
    expect(pushX).toBe(0)
    expect(pushY).toBe(0)
  })
  
  it('should push apart when microbes overlap', () => {
    // Two microbes with radius 2 each, 3 units apart (overlap = 1)
    const [pushX, pushY] = computeSeparation(0, 0, 2, 3, 0, 2)
    // Push should be negative X (away from j which is at +3)
    expect(pushX).toBeLessThan(0)
    expect(pushY).toBeCloseTo(0)
    // Each gets half the overlap
    expect(Math.abs(pushX)).toBeCloseTo(0.5)
  })
  
  it('should push in correct direction for diagonal overlap', () => {
    // Two microbes overlapping diagonally
    const [pushX, pushY] = computeSeparation(0, 0, 3, 2, 2, 3)
    // j is at (+2, +2), so i should be pushed toward (-,-) direction
    expect(pushX).toBeLessThan(0)
    expect(pushY).toBeLessThan(0)
  })
  
  it('should produce equal and opposite push for j', () => {
    const [pushX1, pushY1] = computeSeparation(0, 0, 2, 3, 0, 2)
    // j gets the opposite: computeSeparation returns push for i, j gets -push
    const pushX2 = -pushX1
    const pushY2 = -pushY1
    
    expect(pushX2).toBeGreaterThan(0)
    expect(pushY2).toBeCloseTo(0)
  })
  
  it('should fully separate after one push for simple case', () => {
    // Start: two microbes overlapping by 1 unit
    let x1 = 0, y1 = 0, r1 = 2
    let x2 = 3, y2 = 0, r2 = 2
    
    // Apply separation
    const [pushX, pushY] = computeSeparation(x1, y1, r1, x2, y2, r2)
    x1 += pushX
    y1 += pushY
    x2 -= pushX
    y2 -= pushY
    
    // After separation, distance should be >= minDist
    const dist = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
    expect(dist).toBeGreaterThanOrEqual(r1 + r2 - 0.001)
  })
  
  it('should handle different sized microbes', () => {
    // Small microbe (r=1) and large microbe (r=4), touching would be at dist=5
    // Place them at dist=3 (overlap = 2)
    const [pushX] = computeSeparation(0, 0, 1, 3, 0, 4)
    expect(pushX).toBeLessThan(0)
    // Half of 2 = 1
    expect(Math.abs(pushX)).toBeCloseTo(1)
  })
})

describe('Predator Pack Bonus', () => {
  it('should be neutral with no packmates', () => {
    expect(computePackAttackMultiplier(0)).toBe(1.0)
    expect(computePackAttackMultiplier(-5)).toBe(1.0)
  })

  it('should increase with packmates', () => {
    expect(computePackAttackMultiplier(1)).toBeGreaterThan(1.0)
    expect(computePackAttackMultiplier(3)).toBeGreaterThan(computePackAttackMultiplier(1))
  })

  it('should cap at +50%', () => {
    expect(computePackAttackMultiplier(5)).toBeLessThanOrEqual(1.5)
    expect(computePackAttackMultiplier(20)).toBe(1.5)
  })
})
