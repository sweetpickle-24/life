/**
 * Gene Regulatory Network (GRN) genetics module
 * Shared between worker and tests for consistency
 */

// ============================================================================
// Constants
// ============================================================================

export const GRN_NODES = 34 // Increased to support behavioral traits (aging, herding, mating, twins)
export const GRN_WEIGHTS_SIZE = GRN_NODES * GRN_NODES
export const GRN_BIASES_SIZE = GRN_NODES

// Input node indices (0-5)
export const INPUT_BIAS = 0
export const INPUT_LIGHT = 1
export const INPUT_ENERGY_FRAC = 2
export const INPUT_IN_REFUGE = 3
export const INPUT_ROLE = 4
export const INPUT_THREAT_LEVEL = 5

// Output node indices (6-26) - each maps to a trait
export const OUTPUT_START = 6

// Trait output indices (relative to OUTPUT_START)
export const TRAIT_SPEED = 0
export const TRAIT_TURN_RATE = 1
export const TRAIT_VISION_RANGE = 2
export const TRAIT_VISION_FOV = 3
export const TRAIT_METABOLISM = 4
export const TRAIT_PHOTOSYNTHESIS = 5
export const TRAIT_MAX_ENERGY = 6
export const TRAIT_ATTACK_STRENGTH = 7
export const TRAIT_ARMOR = 8
export const TRAIT_SIZE = 9
export const TRAIT_TAIL_LENGTH = 10
export const TRAIT_APPENDAGE_COUNT = 11
export const TRAIT_CAMOUFLAGE = 12
export const TRAIT_REPRO_THRESHOLD = 13
export const TRAIT_DIGEST_EFFICIENCY = 14
export const TRAIT_CANNIBALISM_EFFICIENCY = 15
export const TRAIT_STARVE_THRESHOLD = 16
export const TRAIT_REFUGE_RESISTANCE = 17
// Digestion traits (for predator fullness)
export const TRAIT_DIGESTION_DURATION = 18
export const TRAIT_DIGESTION_RATE = 19
export const TRAIT_GUT_CAPACITY = 20
// Behavioral traits
export const TRAIT_MATING_SEASON_PEAK = 21    // 0-1: when in cycle microbe prefers to mate
export const TRAIT_MATING_SEASON_WIDTH = 22   // 0.02-0.5: how wide the mating window is
export const TRAIT_HERD_ATTRACTION = 23       // 0-1: how strongly attracted to same-lineage
export const TRAIT_GATHERING_RADIUS = 24      // 5-60: detection radius for gathering
export const TRAIT_TWIN_RATE = 25             // 0-0.3: probability of twin births
export const TRAIT_MAX_AGE_STEPS = 26         // 1000-50000: lifespan before senescence
export const TRAIT_SENESCENCE_RATE = 27       // 0.0001-0.005: energy drain multiplier past maxAge

export const TRAIT_COUNT = 28

// ============================================================================
// Types
// ============================================================================

export interface DiploidGenome {
  weights1: Float32Array
  weights2: Float32Array
  biases1: Float32Array
  biases2: Float32Array
  roleAllele1: number // 0 = phototroph, 1 = predator
  roleAllele2: number
}

export interface HaploidGenome {
  weights: Float32Array
  biases: Float32Array
  roleAllele: number
}

export interface GRNInputs {
  lightLevel: number       // 0-1
  energyFraction: number   // 0-1
  inRefuge: boolean
  role: number             // 0 or 1
  threatLevel: number      // 0-1 (normalized local threat)
}

export interface EvaluatedTraits {
  speed: number
  turnRate: number
  visionRange: number
  visionFov: number
  metabolismRate: number
  photosynthesisRate: number
  maxEnergy: number
  attackStrength: number
  armor: number
  size: number
  tailLength: number
  appendageCount: number
  camouflage: number
  reproductionThreshold: number
  digestEfficiency: number
  cannibalismEfficiency: number
  starveThreshold: number
  refugeResistance: number
  // Digestion traits (for predator fullness)
  digestionDuration: number  // seconds to digest a kill
  digestionRate: number      // energy per second released during digestion
  gutCapacity: number        // max digestible energy that can be held
  // Behavioral traits
  matingSeasonPeak: number   // 0-1: preferred phase in mating cycle
  matingSeasonWidth: number  // width of mating window
  herdAttraction: number     // 0-1: strength of attraction to same-lineage
  gatheringRadius: number    // detection radius for herding
  twinRate: number           // 0-0.3: probability of twin births
  maxAgeSteps: number        // lifespan in steps before senescence
  senescenceRate: number     // energy drain multiplier past maxAge
  color: number
}

export interface MutationParams {
  mutationRate: number
  weightMutationStrength: number
  biasMutationStrength: number
  connectionAddRate: number
  connectionRemoveRate: number
  signFlipRate: number
  rescaleRate: number
  roleMutationRate: number
}

export const DEFAULT_MUTATION_PARAMS: MutationParams = {
  mutationRate: 0.08,
  weightMutationStrength: 0.2,
  biasMutationStrength: 0.15,
  connectionAddRate: 0.02,
  connectionRemoveRate: 0.02,
  signFlipRate: 0.01,
  rescaleRate: 0.005,
  roleMutationRate: 0.002,
}

// Trait bounds for phenotype mapping [min, max]
export const TRAIT_BOUNDS: { [key: number]: [number, number] } = {
  [TRAIT_SPEED]: [0.5, 4.0],
  [TRAIT_TURN_RATE]: [0.03, 0.4],
  [TRAIT_VISION_RANGE]: [10, 70],
  [TRAIT_VISION_FOV]: [0.8, 3.0], // ~45° to ~170°
  [TRAIT_METABOLISM]: [0.005, 0.05],
  [TRAIT_PHOTOSYNTHESIS]: [0.02, 0.2],
  [TRAIT_MAX_ENERGY]: [50, 180],
  [TRAIT_ATTACK_STRENGTH]: [0.2, 3.0],
  [TRAIT_ARMOR]: [0.1, 2.5],
  [TRAIT_SIZE]: [1.2, 5.0],
  [TRAIT_TAIL_LENGTH]: [0.3, 4.0],
  [TRAIT_APPENDAGE_COUNT]: [0, 4],
  [TRAIT_CAMOUFLAGE]: [0, 0.7],
  [TRAIT_REPRO_THRESHOLD]: [30, 100],
  [TRAIT_DIGEST_EFFICIENCY]: [0.3, 0.7],
  [TRAIT_CANNIBALISM_EFFICIENCY]: [0.1, 0.4],
  [TRAIT_STARVE_THRESHOLD]: [10, 40],
  [TRAIT_REFUGE_RESISTANCE]: [0, 0.6],
  // Digestion traits - predators need time to digest a meal
  [TRAIT_DIGESTION_DURATION]: [30, 120], // 30-120 seconds to digest
  [TRAIT_DIGESTION_RATE]: [0.5, 3.0],    // energy per second released
  [TRAIT_GUT_CAPACITY]: [50, 200],       // max energy that can be digesting
  // Behavioral traits
  [TRAIT_MATING_SEASON_PEAK]: [0, 1],           // phase in cycle (0-1)
  [TRAIT_MATING_SEASON_WIDTH]: [0.02, 0.5],     // width of mating window
  [TRAIT_HERD_ATTRACTION]: [0, 1],              // strength of attraction to lineage
  [TRAIT_GATHERING_RADIUS]: [5, 60],            // detection radius for herding
  [TRAIT_TWIN_RATE]: [0, 0.3],                  // probability of twins
  [TRAIT_MAX_AGE_STEPS]: [1000, 50000],         // lifespan in steps
  [TRAIT_SENESCENCE_RATE]: [0.0001, 0.005],     // energy drain multiplier past maxAge
}

// ============================================================================
// PRNG Interface
// ============================================================================

export interface PRNG {
  next(): number         // Returns 0-1
  gaussian(): number     // Returns standard normal
}

export class XorshiftPRNG implements PRNG {
  private state: number

  constructor(seed: number) {
    this.state = seed >>> 0 || 1
  }

  next(): number {
    this.state ^= this.state << 13
    this.state ^= this.state >>> 17
    this.state ^= this.state << 5
    return (this.state >>> 0) / 4294967296
  }

  gaussian(): number {
    let u = 0, v = 0
    while (u === 0) u = this.next()
    while (v === 0) v = this.next()
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
  }
}

// ============================================================================
// Genome Creation
// ============================================================================

export function createEmptyDiploidGenome(): DiploidGenome {
  return {
    weights1: new Float32Array(GRN_WEIGHTS_SIZE),
    weights2: new Float32Array(GRN_WEIGHTS_SIZE),
    biases1: new Float32Array(GRN_BIASES_SIZE),
    biases2: new Float32Array(GRN_BIASES_SIZE),
    roleAllele1: 0,
    roleAllele2: 0,
  }
}

export function createEmptyHaploidGenome(): HaploidGenome {
  return {
    weights: new Float32Array(GRN_WEIGHTS_SIZE),
    biases: new Float32Array(GRN_BIASES_SIZE),
    roleAllele: 0,
  }
}

export function initRandomDiploidGenome(rng: PRNG, role: 'phototroph' | 'predator'): DiploidGenome {
  const genome = createEmptyDiploidGenome()
  const roleVal = role === 'phototroph' ? 0 : 1

  // Initialize with sparse random connections
  const sparsity = 0.25 // ~25% of connections are non-zero

  for (let i = 0; i < GRN_WEIGHTS_SIZE; i++) {
    if (rng.next() < sparsity) {
      genome.weights1[i] = rng.gaussian() * 0.5
    }
    if (rng.next() < sparsity) {
      genome.weights2[i] = rng.gaussian() * 0.5
    }
  }

  for (let i = 0; i < GRN_BIASES_SIZE; i++) {
    genome.biases1[i] = rng.gaussian() * 0.3
    genome.biases2[i] = rng.gaussian() * 0.3
  }

  genome.roleAllele1 = roleVal
  genome.roleAllele2 = roleVal

  return genome
}

// ============================================================================
// Phenotype Evaluation
// ============================================================================

/**
 * Map a tanh output (-1 to 1) to a trait range using logistic-like mapping
 * to avoid saturation issues at extremes
 */
function mapToRange(val: number, min: number, max: number): number {
  // val is in [-1, 1] from tanh
  // Map to [0, 1] then scale to [min, max]
  const normalized = (val + 1) * 0.5
  return min + normalized * (max - min)
}

function mapToInt(val: number, min: number, max: number): number {
  return Math.floor(mapToRange(val, min, max + 0.999))
}

/**
 * Evaluate phenotype from diploid genome
 * Combines both haplotypes and runs GRN to produce trait values
 */
export function evaluatePhenotype(genome: DiploidGenome, inputs: GRNInputs): EvaluatedTraits {
  // Combine haplotypes by averaging
  const weights = new Float32Array(GRN_WEIGHTS_SIZE)
  const biases = new Float32Array(GRN_BIASES_SIZE)

  for (let i = 0; i < GRN_WEIGHTS_SIZE; i++) {
    weights[i] = (genome.weights1[i] + genome.weights2[i]) * 0.5
  }
  for (let i = 0; i < GRN_BIASES_SIZE; i++) {
    biases[i] = (genome.biases1[i] + genome.biases2[i]) * 0.5
  }

  // Initialize state with inputs
  const state = new Float32Array(GRN_NODES)
  state[INPUT_BIAS] = 1.0
  state[INPUT_LIGHT] = inputs.lightLevel
  state[INPUT_ENERGY_FRAC] = inputs.energyFraction
  state[INPUT_IN_REFUGE] = inputs.inRefuge ? 1.0 : 0.0
  state[INPUT_ROLE] = inputs.role
  state[INPUT_THREAT_LEVEL] = inputs.threatLevel

  // Run recurrent GRN for 3 iterations
  for (let iter = 0; iter < 3; iter++) {
    const newState = new Float32Array(GRN_NODES)
    // Keep inputs fixed
    newState[INPUT_BIAS] = state[INPUT_BIAS]
    newState[INPUT_LIGHT] = state[INPUT_LIGHT]
    newState[INPUT_ENERGY_FRAC] = state[INPUT_ENERGY_FRAC]
    newState[INPUT_IN_REFUGE] = state[INPUT_IN_REFUGE]
    newState[INPUT_ROLE] = state[INPUT_ROLE]
    newState[INPUT_THREAT_LEVEL] = state[INPUT_THREAT_LEVEL]

    // Update output and hidden nodes
    for (let i = OUTPUT_START; i < GRN_NODES; i++) {
      let sum = biases[i]
      for (let j = 0; j < GRN_NODES; j++) {
        sum += weights[i * GRN_NODES + j] * state[j]
      }
      newState[i] = Math.tanh(sum)
    }
    state.set(newState)
  }

  // Map outputs to traits
  const getOutput = (traitIdx: number) => state[OUTPUT_START + traitIdx]
  const bounds = TRAIT_BOUNDS

  // Compute color from genome weights
  const r = Math.floor((weights[0] * 0.5 + 0.5) * 200 + 55)
  const g = Math.floor((weights[1] * 0.5 + 0.5) * 200 + 55)
  const b = Math.floor((weights[2] * 0.5 + 0.5) * 200 + 55)
  const color = (r << 16) | (g << 8) | b

  return {
    speed: mapToRange(getOutput(TRAIT_SPEED), ...bounds[TRAIT_SPEED]),
    turnRate: mapToRange(getOutput(TRAIT_TURN_RATE), ...bounds[TRAIT_TURN_RATE]),
    visionRange: mapToRange(getOutput(TRAIT_VISION_RANGE), ...bounds[TRAIT_VISION_RANGE]),
    visionFov: mapToRange(getOutput(TRAIT_VISION_FOV), ...bounds[TRAIT_VISION_FOV]),
    metabolismRate: mapToRange(getOutput(TRAIT_METABOLISM), ...bounds[TRAIT_METABOLISM]),
    photosynthesisRate: mapToRange(getOutput(TRAIT_PHOTOSYNTHESIS), ...bounds[TRAIT_PHOTOSYNTHESIS]),
    maxEnergy: mapToRange(getOutput(TRAIT_MAX_ENERGY), ...bounds[TRAIT_MAX_ENERGY]),
    attackStrength: mapToRange(getOutput(TRAIT_ATTACK_STRENGTH), ...bounds[TRAIT_ATTACK_STRENGTH]),
    armor: mapToRange(getOutput(TRAIT_ARMOR), ...bounds[TRAIT_ARMOR]),
    size: mapToRange(getOutput(TRAIT_SIZE), ...bounds[TRAIT_SIZE]),
    tailLength: mapToRange(getOutput(TRAIT_TAIL_LENGTH), ...bounds[TRAIT_TAIL_LENGTH]),
    appendageCount: mapToInt(getOutput(TRAIT_APPENDAGE_COUNT), ...bounds[TRAIT_APPENDAGE_COUNT]),
    camouflage: mapToRange(getOutput(TRAIT_CAMOUFLAGE), ...bounds[TRAIT_CAMOUFLAGE]),
    reproductionThreshold: mapToRange(getOutput(TRAIT_REPRO_THRESHOLD), ...bounds[TRAIT_REPRO_THRESHOLD]),
    digestEfficiency: mapToRange(getOutput(TRAIT_DIGEST_EFFICIENCY), ...bounds[TRAIT_DIGEST_EFFICIENCY]),
    cannibalismEfficiency: mapToRange(getOutput(TRAIT_CANNIBALISM_EFFICIENCY), ...bounds[TRAIT_CANNIBALISM_EFFICIENCY]),
    starveThreshold: mapToRange(getOutput(TRAIT_STARVE_THRESHOLD), ...bounds[TRAIT_STARVE_THRESHOLD]),
    refugeResistance: mapToRange(getOutput(TRAIT_REFUGE_RESISTANCE), ...bounds[TRAIT_REFUGE_RESISTANCE]),
    digestionDuration: mapToRange(getOutput(TRAIT_DIGESTION_DURATION), ...bounds[TRAIT_DIGESTION_DURATION]),
    digestionRate: mapToRange(getOutput(TRAIT_DIGESTION_RATE), ...bounds[TRAIT_DIGESTION_RATE]),
    gutCapacity: mapToRange(getOutput(TRAIT_GUT_CAPACITY), ...bounds[TRAIT_GUT_CAPACITY]),
    matingSeasonPeak: mapToRange(getOutput(TRAIT_MATING_SEASON_PEAK), ...bounds[TRAIT_MATING_SEASON_PEAK]),
    matingSeasonWidth: mapToRange(getOutput(TRAIT_MATING_SEASON_WIDTH), ...bounds[TRAIT_MATING_SEASON_WIDTH]),
    herdAttraction: mapToRange(getOutput(TRAIT_HERD_ATTRACTION), ...bounds[TRAIT_HERD_ATTRACTION]),
    gatheringRadius: mapToRange(getOutput(TRAIT_GATHERING_RADIUS), ...bounds[TRAIT_GATHERING_RADIUS]),
    twinRate: mapToRange(getOutput(TRAIT_TWIN_RATE), ...bounds[TRAIT_TWIN_RATE]),
    maxAgeSteps: mapToRange(getOutput(TRAIT_MAX_AGE_STEPS), ...bounds[TRAIT_MAX_AGE_STEPS]),
    senescenceRate: mapToRange(getOutput(TRAIT_SENESCENCE_RATE), ...bounds[TRAIT_SENESCENCE_RATE]),
    color,
  }
}

/**
 * Get expressed role from genome (predator dominant)
 */
export function getExpressedRole(genome: DiploidGenome): 'phototroph' | 'predator' {
  return (genome.roleAllele1 === 1 || genome.roleAllele2 === 1) ? 'predator' : 'phototroph'
}

// ============================================================================
// Recombination (Meiosis)
// ============================================================================

/**
 * Create a gamete (haploid) from a diploid genome via meiosis
 * Picks alleles from each haplotype with crossover
 */
export function createGamete(genome: DiploidGenome, rng: PRNG): HaploidGenome {
  const gamete = createEmptyHaploidGenome()

  // Crossover for weights - pick crossover point
  const crossPoint = Math.floor(rng.next() * GRN_WEIGHTS_SIZE)
  for (let i = 0; i < GRN_WEIGHTS_SIZE; i++) {
    gamete.weights[i] = i < crossPoint ? genome.weights1[i] : genome.weights2[i]
  }

  // Crossover for biases
  const biasCrossPoint = Math.floor(rng.next() * GRN_BIASES_SIZE)
  for (let i = 0; i < GRN_BIASES_SIZE; i++) {
    gamete.biases[i] = i < biasCrossPoint ? genome.biases1[i] : genome.biases2[i]
  }

  // Pick role allele randomly
  gamete.roleAllele = rng.next() < 0.5 ? genome.roleAllele1 : genome.roleAllele2

  return gamete
}

/**
 * Combine two gametes into a new diploid genome
 */
export function combineGametes(gamete1: HaploidGenome, gamete2: HaploidGenome): DiploidGenome {
  const genome = createEmptyDiploidGenome()

  genome.weights1.set(gamete1.weights)
  genome.weights2.set(gamete2.weights)
  genome.biases1.set(gamete1.biases)
  genome.biases2.set(gamete2.biases)
  genome.roleAllele1 = gamete1.roleAllele
  genome.roleAllele2 = gamete2.roleAllele

  return genome
}

/**
 * Perform sexual recombination between two parents
 * Creates a new diploid genome via meiosis (gamete creation) and fertilization
 */
export function recombineDiploidGenomes(
  parent1: DiploidGenome,
  parent2: DiploidGenome,
  rng: PRNG
): DiploidGenome {
  const gamete1 = createGamete(parent1, rng)
  const gamete2 = createGamete(parent2, rng)
  return combineGametes(gamete1, gamete2)
}

// ============================================================================
// Mutation
// ============================================================================

/**
 * Apply mutations to a haploid genome
 */
export function mutateHaploid(gamete: HaploidGenome, rng: PRNG, params: MutationParams): void {
  // Gaussian jitter on weights
  for (let i = 0; i < GRN_WEIGHTS_SIZE; i++) {
    if (rng.next() < params.mutationRate) {
      gamete.weights[i] += rng.gaussian() * params.weightMutationStrength
      gamete.weights[i] = Math.max(-3, Math.min(3, gamete.weights[i]))
    }
  }

  // Gaussian jitter on biases
  for (let i = 0; i < GRN_BIASES_SIZE; i++) {
    if (rng.next() < params.mutationRate) {
      gamete.biases[i] += rng.gaussian() * params.biasMutationStrength
      gamete.biases[i] = Math.max(-2, Math.min(2, gamete.biases[i]))
    }
  }

  // Add new connection (non-zero weight where there was zero)
  if (rng.next() < params.connectionAddRate) {
    const idx = Math.floor(rng.next() * GRN_WEIGHTS_SIZE)
    if (gamete.weights[idx] === 0) {
      gamete.weights[idx] = rng.gaussian() * 0.5
    }
  }

  // Remove connection (zero out a non-zero weight)
  if (rng.next() < params.connectionRemoveRate) {
    const idx = Math.floor(rng.next() * GRN_WEIGHTS_SIZE)
    if (gamete.weights[idx] !== 0) {
      gamete.weights[idx] = 0
    }
  }

  // Sign flip
  if (rng.next() < params.signFlipRate) {
    const idx = Math.floor(rng.next() * GRN_WEIGHTS_SIZE)
    gamete.weights[idx] = -gamete.weights[idx]
  }

  // Rescale a weight
  if (rng.next() < params.rescaleRate) {
    const idx = Math.floor(rng.next() * GRN_WEIGHTS_SIZE)
    gamete.weights[idx] *= 0.5 + rng.next() // Scale by 0.5-1.5
    gamete.weights[idx] = Math.max(-3, Math.min(3, gamete.weights[idx]))
  }

  // Role mutation
  if (rng.next() < params.roleMutationRate) {
    gamete.roleAllele = 1 - gamete.roleAllele
  }
}

/**
 * Apply mutations to a diploid genome (mutates both haplotypes)
 */
export function mutateDiploid(genome: DiploidGenome, rng: PRNG, params: MutationParams): void {
  // Create temporary haploid views and mutate
  const hap1: HaploidGenome = {
    weights: genome.weights1,
    biases: genome.biases1,
    roleAllele: genome.roleAllele1,
  }
  const hap2: HaploidGenome = {
    weights: genome.weights2,
    biases: genome.biases2,
    roleAllele: genome.roleAllele2,
  }

  mutateHaploid(hap1, rng, params)
  mutateHaploid(hap2, rng, params)

  // Update role alleles (haploid mutation modifies them)
  genome.roleAllele1 = hap1.roleAllele
  genome.roleAllele2 = hap2.roleAllele
}

/**
 * Create offspring from two parents with recombination and mutation
 */
export function createOffspring(
  parent1: DiploidGenome,
  parent2: DiploidGenome,
  rng: PRNG,
  params: MutationParams
): DiploidGenome {
  // Create gametes from each parent
  const gamete1 = createGamete(parent1, rng)
  const gamete2 = createGamete(parent2, rng)

  // Mutate gametes
  mutateHaploid(gamete1, rng, params)
  mutateHaploid(gamete2, rng, params)

  // Combine into offspring
  return combineGametes(gamete1, gamete2)
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Count non-zero connections in a genome
 */
export function countConnections(genome: DiploidGenome): number {
  let count = 0
  for (let i = 0; i < GRN_WEIGHTS_SIZE; i++) {
    const avgWeight = (genome.weights1[i] + genome.weights2[i]) / 2
    if (Math.abs(avgWeight) > 0.01) {
      count++
    }
  }
  return count
}

/**
 * Get top N strongest connections
 */
export function getTopConnections(
  genome: DiploidGenome,
  n: number
): { from: number; to: number; weight: number }[] {
  const connections: { from: number; to: number; weight: number }[] = []

  for (let i = 0; i < GRN_NODES; i++) {
    for (let j = 0; j < GRN_NODES; j++) {
      const avgWeight = (genome.weights1[i * GRN_NODES + j] + genome.weights2[i * GRN_NODES + j]) / 2
      if (Math.abs(avgWeight) > 0.01) {
        connections.push({ from: j, to: i, weight: avgWeight })
      }
    }
  }

  connections.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
  return connections.slice(0, n)
}

/**
 * Clone a diploid genome
 */
export function cloneDiploidGenome(genome: DiploidGenome): DiploidGenome {
  return {
    weights1: new Float32Array(genome.weights1),
    weights2: new Float32Array(genome.weights2),
    biases1: new Float32Array(genome.biases1),
    biases2: new Float32Array(genome.biases2),
    roleAllele1: genome.roleAllele1,
    roleAllele2: genome.roleAllele2,
  }
}
