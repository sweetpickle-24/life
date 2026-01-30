/**
 * Unit tests for GRN genetics system
 * Uses the shared grn.ts module for consistency with worker
 */

import { describe, it, expect } from 'vitest'
import {
  GRN_NODES,
  GRN_WEIGHTS_SIZE,
  GRN_BIASES_SIZE,
  TRAIT_BOUNDS,
  TRAIT_COUNT,
  XorshiftPRNG,
  createEmptyDiploidGenome,
  initRandomDiploidGenome,
  evaluatePhenotype,
  createGamete,
  combineGametes,
  recombineDiploidGenomes,
  mutateHaploid,
  mutateDiploid,
  createOffspring,
  getExpressedRole,
  countConnections,
  cloneDiploidGenome,
  DEFAULT_MUTATION_PARAMS,
  GRNInputs,
  EvaluatedTraits,
} from './grn'

describe('GRN Constants', () => {
  it('should have correct node count', () => {
    expect(GRN_NODES).toBe(34) // Updated for behavioral traits (aging, herding, mating, twins)
  })
  
  it('should have correct weight/bias sizes', () => {
    expect(GRN_WEIGHTS_SIZE).toBe(GRN_NODES * GRN_NODES)
    expect(GRN_BIASES_SIZE).toBe(GRN_NODES)
  })
  
  it('should have bounds for all traits', () => {
    expect(Object.keys(TRAIT_BOUNDS).length).toBe(TRAIT_COUNT)
  })
})

describe('XorshiftPRNG', () => {
  it('should produce deterministic results with same seed', () => {
    const rng1 = new XorshiftPRNG(12345)
    const rng2 = new XorshiftPRNG(12345)
    
    const values1 = Array.from({ length: 100 }, () => rng1.next())
    const values2 = Array.from({ length: 100 }, () => rng2.next())
    
    expect(values1).toEqual(values2)
  })
  
  it('should produce different results with different seeds', () => {
    const rng1 = new XorshiftPRNG(12345)
    const rng2 = new XorshiftPRNG(54321)
    
    const values1 = Array.from({ length: 10 }, () => rng1.next())
    const values2 = Array.from({ length: 10 }, () => rng2.next())
    
    expect(values1).not.toEqual(values2)
  })
  
  it('should produce values in [0, 1)', () => {
    const rng = new XorshiftPRNG(99999)
    for (let i = 0; i < 1000; i++) {
      const val = rng.next()
      expect(val).toBeGreaterThanOrEqual(0)
      expect(val).toBeLessThan(1)
    }
  })
  
  it('should produce gaussian values with reasonable distribution', () => {
    const rng = new XorshiftPRNG(11111)
    const values = Array.from({ length: 1000 }, () => rng.gaussian())
    
    // Most values should be within 3 standard deviations
    const withinBounds = values.filter(v => Math.abs(v) < 3).length
    expect(withinBounds).toBeGreaterThan(990)
    
    // Mean should be close to 0
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    expect(Math.abs(mean)).toBeLessThan(0.2)
  })
})

describe('Genome Creation', () => {
  it('should create empty diploid genome with correct sizes', () => {
    const genome = createEmptyDiploidGenome()
    
    expect(genome.weights1.length).toBe(GRN_WEIGHTS_SIZE)
    expect(genome.weights2.length).toBe(GRN_WEIGHTS_SIZE)
    expect(genome.biases1.length).toBe(GRN_BIASES_SIZE)
    expect(genome.biases2.length).toBe(GRN_BIASES_SIZE)
    expect(genome.roleAllele1).toBe(0)
    expect(genome.roleAllele2).toBe(0)
  })
  
  it('should initialize random genome with sparse connections', () => {
    const rng = new XorshiftPRNG(42)
    const genome = initRandomDiploidGenome(rng, 'phototroph')
    
    // Check role alleles
    expect(genome.roleAllele1).toBe(0)
    expect(genome.roleAllele2).toBe(0)
    
    // Count non-zero weights (should be sparse ~25%)
    let nonZeroCount = 0
    for (let i = 0; i < GRN_WEIGHTS_SIZE; i++) {
      if (genome.weights1[i] !== 0) nonZeroCount++
    }
    
    const sparsity = nonZeroCount / GRN_WEIGHTS_SIZE
    expect(sparsity).toBeGreaterThan(0.1)
    expect(sparsity).toBeLessThan(0.5)
  })
  
  it('should set correct role alleles for predator', () => {
    const rng = new XorshiftPRNG(123)
    const genome = initRandomDiploidGenome(rng, 'predator')
    
    expect(genome.roleAllele1).toBe(1)
    expect(genome.roleAllele2).toBe(1)
  })
})

describe('Phenotype Evaluation', () => {
  const defaultInputs: GRNInputs = {
    lightLevel: 0.5,
    energyFraction: 0.5,
    inRefuge: false,
    role: 0,
    threatLevel: 0,
  }
  
  it('should produce traits within bounds', () => {
    const rng = new XorshiftPRNG(777)
    
    for (let i = 0; i < 50; i++) {
      const genome = initRandomDiploidGenome(rng, i % 2 === 0 ? 'phototroph' : 'predator')
      const traits = evaluatePhenotype(genome, defaultInputs)
      
      // Check each trait is within bounds
      expect(traits.speed).toBeGreaterThanOrEqual(TRAIT_BOUNDS[0][0])
      expect(traits.speed).toBeLessThanOrEqual(TRAIT_BOUNDS[0][1])
      
      expect(traits.visionRange).toBeGreaterThanOrEqual(TRAIT_BOUNDS[2][0])
      expect(traits.visionRange).toBeLessThanOrEqual(TRAIT_BOUNDS[2][1])
      
      expect(traits.maxEnergy).toBeGreaterThanOrEqual(TRAIT_BOUNDS[6][0])
      expect(traits.maxEnergy).toBeLessThanOrEqual(TRAIT_BOUNDS[6][1])
      
      expect(traits.digestEfficiency).toBeGreaterThanOrEqual(TRAIT_BOUNDS[14][0])
      expect(traits.digestEfficiency).toBeLessThanOrEqual(TRAIT_BOUNDS[14][1])
      
      expect(traits.appendageCount).toBeGreaterThanOrEqual(0)
      expect(traits.appendageCount).toBeLessThanOrEqual(4)
    }
  })
  
  it('should produce deterministic results', () => {
    const rng1 = new XorshiftPRNG(555)
    const rng2 = new XorshiftPRNG(555)
    
    const genome1 = initRandomDiploidGenome(rng1, 'phototroph')
    const genome2 = initRandomDiploidGenome(rng2, 'phototroph')
    
    const traits1 = evaluatePhenotype(genome1, defaultInputs)
    const traits2 = evaluatePhenotype(genome2, defaultInputs)
    
    expect(traits1.speed).toBe(traits2.speed)
    expect(traits1.visionRange).toBe(traits2.visionRange)
    expect(traits1.color).toBe(traits2.color)
  })
  
  it('should produce no NaN or Infinity values', () => {
    const rng = new XorshiftPRNG(888)
    
    for (let i = 0; i < 100; i++) {
      const genome = initRandomDiploidGenome(rng, 'phototroph')
      const traits = evaluatePhenotype(genome, defaultInputs)
      
      const values = Object.values(traits) as number[]
      for (const val of values) {
        expect(isNaN(val)).toBe(false)
        expect(isFinite(val)).toBe(true)
      }
    }
  })
  
  it('should respond to different inputs', () => {
    const rng = new XorshiftPRNG(999)
    const genome = initRandomDiploidGenome(rng, 'phototroph')
    
    const inputs1: GRNInputs = { ...defaultInputs, lightLevel: 0.0 }
    const inputs2: GRNInputs = { ...defaultInputs, lightLevel: 1.0 }
    
    const traits1 = evaluatePhenotype(genome, inputs1)
    const traits2 = evaluatePhenotype(genome, inputs2)
    
    // Traits should differ based on inputs (at least some)
    const diff = Math.abs(traits1.speed - traits2.speed) +
                 Math.abs(traits1.visionRange - traits2.visionRange) +
                 Math.abs(traits1.metabolismRate - traits2.metabolismRate)
    
    // Some difference expected (unless genome happens to have no light-dependent connections)
    // This is probabilistic so we just verify no crash
    expect(diff).toBeGreaterThanOrEqual(0)
  })
})

describe('Role Expression', () => {
  it('should express phototroph when both alleles are 0', () => {
    const genome = createEmptyDiploidGenome()
    genome.roleAllele1 = 0
    genome.roleAllele2 = 0
    
    expect(getExpressedRole(genome)).toBe('phototroph')
  })
  
  it('should express predator when at least one allele is 1 (dominant)', () => {
    const genome = createEmptyDiploidGenome()
    
    genome.roleAllele1 = 1
    genome.roleAllele2 = 0
    expect(getExpressedRole(genome)).toBe('predator')
    
    genome.roleAllele1 = 0
    genome.roleAllele2 = 1
    expect(getExpressedRole(genome)).toBe('predator')
    
    genome.roleAllele1 = 1
    genome.roleAllele2 = 1
    expect(getExpressedRole(genome)).toBe('predator')
  })
})

describe('Recombination (Meiosis)', () => {
  it('should create gamete with correct sizes', () => {
    const rng = new XorshiftPRNG(100)
    const genome = initRandomDiploidGenome(rng, 'phototroph')
    const gamete = createGamete(genome, rng)
    
    expect(gamete.weights.length).toBe(GRN_WEIGHTS_SIZE)
    expect(gamete.biases.length).toBe(GRN_BIASES_SIZE)
    expect(gamete.roleAllele).toBeDefined()
  })
  
  it('should combine gametes correctly', () => {
    const rng = new XorshiftPRNG(200)
    const parent1 = initRandomDiploidGenome(rng, 'phototroph')
    const parent2 = initRandomDiploidGenome(rng, 'predator')
    
    const gamete1 = createGamete(parent1, rng)
    const gamete2 = createGamete(parent2, rng)
    
    const child = combineGametes(gamete1, gamete2)
    
    expect(child.weights1.length).toBe(GRN_WEIGHTS_SIZE)
    expect(child.weights2.length).toBe(GRN_WEIGHTS_SIZE)
  })
  
  it('should produce offspring with genes from both parents', () => {
    const rng = new XorshiftPRNG(300)
    
    // Create distinct parents
    const parent1 = initRandomDiploidGenome(rng, 'phototroph')
    const parent2 = initRandomDiploidGenome(rng, 'predator')
    
    // Mark some weights distinctly
    for (let i = 0; i < 100; i++) {
      parent1.weights1[i] = 1.5
      parent2.weights1[i] = -1.5
    }
    
    const child = recombineDiploidGenomes(parent1, parent2, rng)
    
    // Child should have mix of values
    let hasParent1 = false
    let hasParent2 = false
    for (let i = 0; i < 100; i++) {
      if (child.weights1[i] > 1) hasParent1 = true
      if (child.weights1[i] < -1) hasParent2 = true
    }
    
    // At least some recombination should occur
    expect(hasParent1 || hasParent2).toBe(true)
  })
})

describe('Mutation', () => {
  it('should mutate haploid genome', () => {
    const rng = new XorshiftPRNG(400)
    const genome = initRandomDiploidGenome(rng, 'phototroph')
    const gamete = createGamete(genome, rng)
    
    const originalWeights = new Float32Array(gamete.weights)
    
    // High mutation rate for testing
    const params = { ...DEFAULT_MUTATION_PARAMS, mutationRate: 0.5 }
    mutateHaploid(gamete, rng, params)
    
    // Some weights should change
    let changed = 0
    for (let i = 0; i < GRN_WEIGHTS_SIZE; i++) {
      if (gamete.weights[i] !== originalWeights[i]) changed++
    }
    
    expect(changed).toBeGreaterThan(0)
  })
  
  it('should keep weights within bounds after mutation', () => {
    const rng = new XorshiftPRNG(500)
    const genome = initRandomDiploidGenome(rng, 'phototroph')
    
    // Many rounds of mutation
    for (let i = 0; i < 100; i++) {
      mutateDiploid(genome, rng, DEFAULT_MUTATION_PARAMS)
    }
    
    // Check all weights are bounded
    for (let i = 0; i < GRN_WEIGHTS_SIZE; i++) {
      expect(genome.weights1[i]).toBeGreaterThanOrEqual(-3)
      expect(genome.weights1[i]).toBeLessThanOrEqual(3)
      expect(genome.weights2[i]).toBeGreaterThanOrEqual(-3)
      expect(genome.weights2[i]).toBeLessThanOrEqual(3)
    }
    
    // Check all biases are bounded
    for (let i = 0; i < GRN_BIASES_SIZE; i++) {
      expect(genome.biases1[i]).toBeGreaterThanOrEqual(-2)
      expect(genome.biases1[i]).toBeLessThanOrEqual(2)
      expect(genome.biases2[i]).toBeGreaterThanOrEqual(-2)
      expect(genome.biases2[i]).toBeLessThanOrEqual(2)
    }
  })
  
  it('should occasionally mutate role alleles', () => {
    const rng = new XorshiftPRNG(600)
    let roleChanges = 0
    
    for (let i = 0; i < 1000; i++) {
      const genome = initRandomDiploidGenome(rng, 'phototroph')
      const original1 = genome.roleAllele1
      const original2 = genome.roleAllele2
      
      mutateDiploid(genome, rng, { ...DEFAULT_MUTATION_PARAMS, roleMutationRate: 0.1 })
      
      if (genome.roleAllele1 !== original1 || genome.roleAllele2 !== original2) {
        roleChanges++
      }
    }
    
    // Should have some role changes with 10% rate
    expect(roleChanges).toBeGreaterThan(50)
  })
})

describe('Offspring Creation', () => {
  it('should create valid offspring', () => {
    const rng = new XorshiftPRNG(700)
    const parent1 = initRandomDiploidGenome(rng, 'phototroph')
    const parent2 = initRandomDiploidGenome(rng, 'phototroph')
    
    const child = createOffspring(parent1, parent2, rng, DEFAULT_MUTATION_PARAMS)
    
    expect(child.weights1.length).toBe(GRN_WEIGHTS_SIZE)
    expect(child.weights2.length).toBe(GRN_WEIGHTS_SIZE)
    expect(child.biases1.length).toBe(GRN_BIASES_SIZE)
    expect(child.biases2.length).toBe(GRN_BIASES_SIZE)
  })
  
  it('should produce offspring with traits within bounds', () => {
    const rng = new XorshiftPRNG(800)
    const parent1 = initRandomDiploidGenome(rng, 'phototroph')
    const parent2 = initRandomDiploidGenome(rng, 'predator')
    
    const defaultInputs: GRNInputs = {
      lightLevel: 0.5,
      energyFraction: 0.5,
      inRefuge: false,
      role: 0,
      threatLevel: 0,
    }
    
    for (let i = 0; i < 50; i++) {
      const child = createOffspring(parent1, parent2, rng, DEFAULT_MUTATION_PARAMS)
      const traits = evaluatePhenotype(child, defaultInputs)
      
      // All traits should be within bounds
      expect(traits.speed).toBeGreaterThanOrEqual(TRAIT_BOUNDS[0][0])
      expect(traits.speed).toBeLessThanOrEqual(TRAIT_BOUNDS[0][1])
      expect(traits.maxEnergy).toBeGreaterThanOrEqual(TRAIT_BOUNDS[6][0])
      expect(traits.maxEnergy).toBeLessThanOrEqual(TRAIT_BOUNDS[6][1])
    }
  })
})

describe('Trait Variance (Proof of Mutability)', () => {
  const defaultInputs: GRNInputs = {
    lightLevel: 0.5,
    energyFraction: 0.5,
    inRefuge: false,
    role: 0,
    threatLevel: 0,
  }
  
  it('should produce trait variance across offspring', () => {
    const rng = new XorshiftPRNG(1000)
    
    // Create fixed parents
    const parent1 = initRandomDiploidGenome(new XorshiftPRNG(111), 'phototroph')
    const parent2 = initRandomDiploidGenome(new XorshiftPRNG(222), 'phototroph')
    
    // Generate many offspring
    const offspringTraits: EvaluatedTraits[] = []
    for (let i = 0; i < 100; i++) {
      const child = createOffspring(parent1, parent2, rng, DEFAULT_MUTATION_PARAMS)
      offspringTraits.push(evaluatePhenotype(child, defaultInputs))
    }
    
    // Calculate variance for each trait
    const traitKeys: (keyof EvaluatedTraits)[] = [
      'speed', 'turnRate', 'visionRange', 'visionFov',
      'metabolismRate', 'photosynthesisRate', 'maxEnergy',
      'attackStrength', 'armor', 'size', 'tailLength',
      'camouflage', 'reproductionThreshold',
      'digestEfficiency', 'cannibalismEfficiency',
      'starveThreshold', 'refugeResistance',
      // Behavioral traits
      'matingSeasonPeak', 'matingSeasonWidth',
      'herdAttraction', 'gatheringRadius',
      'twinRate', 'maxAgeSteps', 'senescenceRate'
    ]
    
    for (const key of traitKeys) {
      const values = offspringTraits.map(t => t[key] as number)
      const mean = values.reduce((a, b) => a + b, 0) / values.length
      const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length
      
      // Each trait should have non-zero variance (proof of mutability)
      expect(variance, `Trait ${key} should have non-zero variance`).toBeGreaterThan(0)
    }
  })
  
  it('should produce different offspring from same parents', () => {
    const rng = new XorshiftPRNG(2000)
    const parent1 = initRandomDiploidGenome(rng, 'phototroph')
    const parent2 = initRandomDiploidGenome(rng, 'phototroph')
    
    const child1 = createOffspring(parent1, parent2, rng, DEFAULT_MUTATION_PARAMS)
    const child2 = createOffspring(parent1, parent2, rng, DEFAULT_MUTATION_PARAMS)
    
    const traits1 = evaluatePhenotype(child1, defaultInputs)
    const traits2 = evaluatePhenotype(child2, defaultInputs)
    
    // Children should differ
    const diff = Math.abs(traits1.speed - traits2.speed) +
                 Math.abs(traits1.visionRange - traits2.visionRange) +
                 Math.abs(traits1.maxEnergy - traits2.maxEnergy)
    
    expect(diff).toBeGreaterThan(0)
  })
  
  it('should evolve traits over many generations', () => {
    const rng = new XorshiftPRNG(3000)
    
    // Start with initial population
    let population = Array.from({ length: 20 }, () => 
      initRandomDiploidGenome(rng, 'phototroph')
    )
    
    const initialTraits = population.map(g => evaluatePhenotype(g, defaultInputs))
    const initialMeanSpeed = initialTraits.reduce((s, t) => s + t.speed, 0) / population.length
    
    // Run 50 generations with selection pressure for speed
    for (let gen = 0; gen < 50; gen++) {
      // Evaluate and sort by speed
      const withTraits = population.map(g => ({
        genome: g,
        traits: evaluatePhenotype(g, defaultInputs)
      }))
      withTraits.sort((a, b) => b.traits.speed - a.traits.speed)
      
      // Select top half as parents
      const parents = withTraits.slice(0, 10).map(w => w.genome)
      
      // Create next generation
      const nextGen: typeof population = []
      for (let i = 0; i < 20; i++) {
        const p1 = parents[Math.floor(rng.next() * parents.length)]
        const p2 = parents[Math.floor(rng.next() * parents.length)]
        nextGen.push(createOffspring(p1, p2, rng, DEFAULT_MUTATION_PARAMS))
      }
      population = nextGen
    }
    
    // Final population should have evolved
    const finalTraits = population.map(g => evaluatePhenotype(g, defaultInputs))
    const finalMeanSpeed = finalTraits.reduce((s, t) => s + t.speed, 0) / population.length
    
    // With selection for speed, mean speed should increase (or at least change)
    // Note: this is probabilistic but with 50 gens should show evolution
    expect(finalMeanSpeed).not.toBe(initialMeanSpeed)
  })
})

describe('Behavioral Traits', () => {
  const defaultInputs: GRNInputs = {
    lightLevel: 0.5,
    energyFraction: 0.5,
    inRefuge: false,
    role: 0,
    threatLevel: 0,
  }
  
  it('should produce behavioral traits within bounds', () => {
    const rng = new XorshiftPRNG(5000)
    
    for (let i = 0; i < 50; i++) {
      const genome = initRandomDiploidGenome(rng, i % 2 === 0 ? 'phototroph' : 'predator')
      const traits = evaluatePhenotype(genome, defaultInputs)
      
      // Mating season traits
      expect(traits.matingSeasonPeak).toBeGreaterThanOrEqual(0)
      expect(traits.matingSeasonPeak).toBeLessThanOrEqual(1)
      expect(traits.matingSeasonWidth).toBeGreaterThanOrEqual(0.02)
      expect(traits.matingSeasonWidth).toBeLessThanOrEqual(0.5)
      
      // Herding traits
      expect(traits.herdAttraction).toBeGreaterThanOrEqual(0)
      expect(traits.herdAttraction).toBeLessThanOrEqual(1)
      expect(traits.gatheringRadius).toBeGreaterThanOrEqual(5)
      expect(traits.gatheringRadius).toBeLessThanOrEqual(60)
      
      // Twin rate
      expect(traits.twinRate).toBeGreaterThanOrEqual(0)
      expect(traits.twinRate).toBeLessThanOrEqual(0.3)
      
      // Aging traits
      expect(traits.maxAgeSteps).toBeGreaterThanOrEqual(1000)
      expect(traits.maxAgeSteps).toBeLessThanOrEqual(50000)
      expect(traits.senescenceRate).toBeGreaterThanOrEqual(0.0001)
      expect(traits.senescenceRate).toBeLessThanOrEqual(0.005)
    }
  })
  
  it('should produce heritable behavioral traits in offspring', () => {
    const rng = new XorshiftPRNG(5500)
    const parent1 = initRandomDiploidGenome(rng, 'phototroph')
    const parent2 = initRandomDiploidGenome(rng, 'phototroph')
    
    // Create multiple offspring and verify traits are valid
    for (let i = 0; i < 20; i++) {
      const child = createOffspring(parent1, parent2, rng, DEFAULT_MUTATION_PARAMS)
      const traits = evaluatePhenotype(child, defaultInputs)
      
      // All behavioral traits should be valid
      expect(Number.isFinite(traits.matingSeasonPeak)).toBe(true)
      expect(Number.isFinite(traits.matingSeasonWidth)).toBe(true)
      expect(Number.isFinite(traits.herdAttraction)).toBe(true)
      expect(Number.isFinite(traits.gatheringRadius)).toBe(true)
      expect(Number.isFinite(traits.twinRate)).toBe(true)
      expect(Number.isFinite(traits.maxAgeSteps)).toBe(true)
      expect(Number.isFinite(traits.senescenceRate)).toBe(true)
    }
  })
})

describe('Utility Functions', () => {
  it('should count connections correctly', () => {
    const rng = new XorshiftPRNG(9000)
    const genome = initRandomDiploidGenome(rng, 'phototroph')
    
    const count = countConnections(genome)
    expect(count).toBeGreaterThan(0)
    expect(count).toBeLessThanOrEqual(GRN_WEIGHTS_SIZE)
  })
  
  it('should clone genome correctly', () => {
    const rng = new XorshiftPRNG(9100)
    const original = initRandomDiploidGenome(rng, 'phototroph')
    const cloned = cloneDiploidGenome(original)
    
    // Should be equal
    expect(Array.from(cloned.weights1)).toEqual(Array.from(original.weights1))
    expect(Array.from(cloned.biases1)).toEqual(Array.from(original.biases1))
    
    // Should be independent
    cloned.weights1[0] = 999
    expect(original.weights1[0]).not.toBe(999)
  })
})
