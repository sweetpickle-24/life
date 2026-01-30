/**
 * Types for Petri Dish microbe simulation
 */

// Role enum for microbe type
export type MicrobeRole = 'phototroph' | 'predator'

// Configuration for the petri simulation
export interface PetriConfig {
  // Dish geometry
  dishRadius: number
  
  // Simulation timing
  dt: number
  stepsPerFrame: number
  
  // Physics
  friction: number
  movementEnergyCost: number // base energy cost coefficient
  
  // Day/night cycle
  dayNightPeriod: number // seconds for full cycle
  minLight: number // 0-1
  maxLight: number // 0-1
  
  // Reproduction
  matingRadius: number
  birthEnergyCost: number
  childStartEnergy: number
  matingCooldown: number
  matingSeasonPeriod: number  // seconds for full mating season cycle
  
  // Population
  maxMicrobes: number
  initialPhototrophs: number
  initialPredators: number
  
  // Genetics (mutation params are in genetics module)
  mutationRate: number
  crossoverRate: number
  
  // Refuges
  refugeCount: number
  refugeMinRadius: number
  refugeMaxRadius: number
  refugeBaseDebuff: number // base debuff, modified by refugeResistance trait
  
  // Phenotype update frequency (steps between re-evaluations)
  phenotypeUpdateInterval: number
}

// Default configuration
export const DEFAULT_PETRI_CONFIG: PetriConfig = {
  dishRadius: 300,
  dt: 0.016, // ~60fps equivalent
  stepsPerFrame: 2,
  friction: 0.98,
  movementEnergyCost: 0.002,
  
  dayNightPeriod: 60, // 60 seconds for full day/night cycle
  minLight: 0.1,
  maxLight: 1.0,
  
  matingRadius: 8,
  birthEnergyCost: 30,
  childStartEnergy: 20,
  matingCooldown: 100, // steps
  matingSeasonPeriod: 120, // 120 seconds for full mating season cycle
  
  maxMicrobes: 2000,
  initialPhototrophs: 400,
  initialPredators: 20,
  
  mutationRate: 0.08,
  crossoverRate: 0.3,
  
  refugeCount: 4,
  refugeMinRadius: 12,
  refugeMaxRadius: 25,
  refugeBaseDebuff: 0.5, // 50% debuff before resistance
  
  phenotypeUpdateInterval: 10, // re-evaluate every 10 steps
}

// Derived traits from GRN phenotype evaluation
// All of these are now heritable and mutable through the GRN
export interface MicrobeTraits {
  // Movement
  speed: number
  turnRate: number
  
  // Vision (cone-based)
  visionRange: number
  visionFov: number // radians, full angle
  
  // Metabolism
  metabolismRate: number
  photosynthesisRate: number
  maxEnergy: number // energy storage cap
  
  // Combat
  attackStrength: number
  armor: number
  
  // Body
  size: number
  tailLength: number
  appendageCount: number // 0-4
  camouflage: number // 0-1, reduces enemy vision range
  
  // Reproduction
  reproductionThreshold: number
  
  // Efficiency traits (NEW - previously config constants)
  digestEfficiency: number      // energy fraction gained from prey (0.3-0.7)
  cannibalismEfficiency: number // energy fraction from predator kills (0.1-0.4)
  starveThreshold: number       // energy below which cannibalism activates (10-40)
  refugeResistance: number      // reduces refuge debuff effect (0-0.6)
  
  // Digestion traits (for predator fullness)
  digestionDuration: number     // seconds to digest a kill
  digestionRate: number         // energy per second released during digestion
  gutCapacity: number           // max digestible energy that can be held
  
  // Behavioral traits
  matingSeasonPeak: number      // 0-1: preferred phase in mating cycle
  matingSeasonWidth: number     // width of mating window
  herdAttraction: number        // 0-1: strength of attraction to same-lineage
  gatheringRadius: number       // detection radius for herding
  twinRate: number              // 0-0.3: probability of twin births
  maxAgeSteps: number           // lifespan in steps before senescence
  senescenceRate: number        // energy drain multiplier past maxAge
  
  // Visual
  color: number // RGB packed as 0xRRGGBB
}

// Refuge zone
export interface RefugeZone {
  x: number
  y: number
  radius: number
}

// State sent from worker to main thread for rendering
export interface PetriSimState {
  microbeCount: number
  phototrophs: number
  predators: number
  
  // Per-microbe arrays (only for rendering - not full genome)
  stableIds: Uint32Array // stable IDs for selection (instance index → stable ID)
  positions: Float32Array // x, y interleaved
  headings: Float32Array
  sizes: Float32Array
  colors: Uint32Array // packed RGB
  roles: Uint8Array // 0 = phototroph, 1 = predator
  energies: Float32Array
  tailLengths: Float32Array
  appendageCounts: Uint8Array
  lineageIds: Uint32Array // lineage family ID for highlighting relatives
  
  // Refuges
  refuges: RefugeZone[]
  
  // Time/cycle info
  simTime: number
  lightLevel: number
  dayPhase: number // 0-1, 0.5 = noon
  
  // Stats
  avgEnergy: number
  births: number
  deaths: number
}

// Detailed info for a selected microbe (sent on demand)
export interface MicrobeDetail {
  id: number // stable ID
  role: MicrobeRole
  expressedRole: MicrobeRole
  
  // Kinematics
  x: number
  y: number
  vx: number
  vy: number
  heading: number
  
  // State
  energy: number
  maxEnergy: number
  age: number
  matingCooldown: number
  inRefuge: boolean
  
  // Digestion state (for predators)
  digestRemaining: number      // seconds until digestion complete
  digestEnergyRemaining: number // energy still being digested
  
  // Lineage
  lineageId: number       // family ID (shared by descendants)
  generation: number      // 0 for initial spawns, +1 for each generation
  parent1Id: number       // stableId of parent 1 (0 = none / initial spawn)
  parent2Id: number       // stableId of parent 2 (0 = none / initial spawn)
  offspringCount: number  // number of children this microbe has produced
  
  // Traits (all heritable)
  traits: MicrobeTraits
  
  // Genetics summary
  roleAllele1: MicrobeRole
  roleAllele2: MicrobeRole
  grnNodeCount: number
  grnConnectionCount: number
  topConnections: { from: number; to: number; weight: number }[]

  // Full genome (diploid GRN)
  // NOTE: These arrays can be large (GRN_NODES^2). Use UI folding when rendering.
  genome: {
    weights1: Float32Array
    weights2: Float32Array
    biases1: Float32Array
    biases2: Float32Array
    // Duplicated in roleAllele1/2 above, but included for completeness / raw view.
    roleAllele1: number // 0=phototroph, 1=predator
    roleAllele2: number
  }
}

// Worker message types
export type PetriWorkerMessageType =
  | 'init'
  | 'start'
  | 'pause'
  | 'step'
  | 'reset'
  | 'setSpeed'
  | 'setConfig'
  | 'selectMicrobe'
  | 'stateUpdate'
  | 'microbeDetail'

export interface PetriWorkerMessage {
  type: PetriWorkerMessageType
  payload?: unknown
}
