/**
 * Petri dish microbe simulation worker
 * Uses shared GRN genetics module for all trait inheritance
 */

import { 
  PetriConfig, 
  PetriSimState, 
  MicrobeDetail,
  MicrobeTraits,
  RefugeZone,
  PetriWorkerMessage,
  DEFAULT_PETRI_CONFIG,
  MicrobeRole
} from '../PetriTypes'

import {
  GRN_NODES,
  DiploidGenome,
  GRNInputs,
  EvaluatedTraits,
  MutationParams,
  DEFAULT_MUTATION_PARAMS,
  PRNG,
  initRandomDiploidGenome,
  evaluatePhenotype,
  createOffspring,
  getExpressedRole,
  countConnections,
  getTopConnections,
} from '../genetics/grn'

// Simulation state
let config: PetriConfig = { ...DEFAULT_PETRI_CONFIG }
let mutationParams: MutationParams = { ...DEFAULT_MUTATION_PARAMS }
let isRunning = false
let speed = 1
let simTime = 0
let stepCount = 0
let lastUpdateTime = 0

// Stable ID counter
let nextStableId = 1

// Microbe arrays (SoA for performance)
const MAX_MICROBES = 2000
let microbeCount = 0
let stableIds = new Uint32Array(MAX_MICROBES)
let positionsX = new Float32Array(MAX_MICROBES)
let positionsY = new Float32Array(MAX_MICROBES)
let velocitiesX = new Float32Array(MAX_MICROBES)
let velocitiesY = new Float32Array(MAX_MICROBES)
let headings = new Float32Array(MAX_MICROBES)
let energies = new Float32Array(MAX_MICROBES)
let ages = new Uint32Array(MAX_MICROBES)
let roles = new Uint8Array(MAX_MICROBES) // 0 = phototroph, 1 = predator
let matingCooldowns = new Uint32Array(MAX_MICROBES)
let lastPhenotypeUpdate = new Uint32Array(MAX_MICROBES) // step when phenotype was last evaluated

// Trait arrays (evaluated from genome)
let speeds = new Float32Array(MAX_MICROBES)
let turnRates = new Float32Array(MAX_MICROBES)
let visionRanges = new Float32Array(MAX_MICROBES)
let visionFovs = new Float32Array(MAX_MICROBES)
let metabolismRates = new Float32Array(MAX_MICROBES)
let photosynthesisRates = new Float32Array(MAX_MICROBES)
let maxEnergies = new Float32Array(MAX_MICROBES)
let attackStrengths = new Float32Array(MAX_MICROBES)
let armors = new Float32Array(MAX_MICROBES)
let sizes = new Float32Array(MAX_MICROBES)
let tailLengths = new Float32Array(MAX_MICROBES)
let appendageCounts = new Uint8Array(MAX_MICROBES)
let camouflages = new Float32Array(MAX_MICROBES)
let reproductionThresholds = new Float32Array(MAX_MICROBES)
let digestEfficiencies = new Float32Array(MAX_MICROBES)
let cannibalismEfficiencies = new Float32Array(MAX_MICROBES)
let starveThresholds = new Float32Array(MAX_MICROBES)
let refugeResistances = new Float32Array(MAX_MICROBES)
let digestionDurations = new Float32Array(MAX_MICROBES)
let digestionRates = new Float32Array(MAX_MICROBES)
let gutCapacities = new Float32Array(MAX_MICROBES)
let colors = new Uint32Array(MAX_MICROBES)
// Behavioral trait arrays
let matingSeasonPeaks = new Float32Array(MAX_MICROBES)
let matingSeasonWidths = new Float32Array(MAX_MICROBES)
let herdAttractions = new Float32Array(MAX_MICROBES)
let gatheringRadii = new Float32Array(MAX_MICROBES)
let twinRates = new Float32Array(MAX_MICROBES)
let maxAgeSteps = new Float32Array(MAX_MICROBES)
let senescenceRates = new Float32Array(MAX_MICROBES)

// Digestion state (for predator fullness)
let digestRemaining = new Float32Array(MAX_MICROBES)      // seconds until digestion complete
let digestEnergyRemaining = new Float32Array(MAX_MICROBES) // energy still being digested

// Lineage tracking
let lineageIds = new Uint32Array(MAX_MICROBES)      // family ID (shared by descendants)
let parent1Ids = new Uint32Array(MAX_MICROBES)      // stableId of parent 1 (0 = none)
let parent2Ids = new Uint32Array(MAX_MICROBES)      // stableId of parent 2 (0 = none)
let generations = new Uint16Array(MAX_MICROBES)     // generation number (0 for initial spawns)
let offspringCounts = new Uint16Array(MAX_MICROBES) // number of children produced

// Predator pack hunting (temporary per-step targets)
let predatorHasHuntTarget = new Uint8Array(MAX_MICROBES)
let predatorHuntDirX = new Float32Array(MAX_MICROBES)
let predatorHuntDirY = new Float32Array(MAX_MICROBES)

// Genomes array - stores DiploidGenome for each microbe
let genomes: (DiploidGenome | null)[] = new Array(MAX_MICROBES).fill(null)

// Refuges
let refuges: RefugeZone[] = []

// Stats
let births = 0
let deaths = 0

// Selected microbe (for detail requests)
let selectedStableId: number | null = null

// PRNG (xorshift for determinism)
let rngState = 12345

// PRNG implementation for genetics module
const workerPRNG: PRNG = {
  next(): number {
    rngState ^= rngState << 13
    rngState ^= rngState >>> 17
    rngState ^= rngState << 5
    return (rngState >>> 0) / 4294967296
  },
  gaussian(): number {
    let u = 0, v = 0
    while (u === 0) u = workerPRNG.next()
    while (v === 0) v = workerPRNG.next()
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
  }
}

/**
 * Check if a point is inside any refuge
 */
function isInRefuge(x: number, y: number): boolean {
  for (const r of refuges) {
    const dx = x - r.x
    const dy = y - r.y
    if (dx * dx + dy * dy < r.radius * r.radius) {
      return true
    }
  }
  return false
}

/**
 * Get debuff factor for a predator at position
 * Takes into account the microbe's refugeResistance trait
 */
function getPredatorDebuff(idx: number): number {
  if (roles[idx] !== 1) return 1.0
  if (!isInRefuge(positionsX[idx], positionsY[idx])) return 1.0
  
  // Base debuff modified by resistance
  const resistance = refugeResistances[idx]
  const effectiveDebuff = config.refugeBaseDebuff + (1 - config.refugeBaseDebuff) * resistance
  return effectiveDebuff
}

/**
 * Vision check: can observer see target? (cone-based)
 */
function canSee(
  obsIdx: number, 
  targetX: number, 
  targetY: number,
  targetCamouflage: number = 0
): boolean {
  // Predator vision tuning: narrower FOV, longer range.
  // This is role-based (not a trait), so genomes still evolve vision traits but predators
  // get a consistent “telephoto” profile.
  const isPredatorObserver = roles[obsIdx] === 1
  const predatorRangeMultiplier = 1.35
  const predatorFovMultiplier = 0.65

  const ox = positionsX[obsIdx]
  const oy = positionsY[obsIdx]
  const dx = targetX - ox
  const dy = targetY - oy
  const distSq = dx * dx + dy * dy
  
  // Apply camouflage reduction to vision range
  const effectiveRangeBase = visionRanges[obsIdx] * (1 - targetCamouflage * 0.5)
  const effectiveRange = effectiveRangeBase * (isPredatorObserver ? predatorRangeMultiplier : 1.0)
  
  // Apply refuge debuff to predator vision
  const debuff = getPredatorDebuff(obsIdx)
  const actualRange = effectiveRange * debuff
  
  if (distSq > actualRange * actualRange) {
    return false
  }
  
  // FOV check
  const heading = headings[obsIdx]
  const angleToTarget = Math.atan2(dy, dx)
  let angleDiff = angleToTarget - heading
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
  
  const fov = visionFovs[obsIdx] * (isPredatorObserver ? predatorFovMultiplier : 1.0)
  const halfFov = fov / 2
  return Math.abs(angleDiff) < halfFov
}

/**
 * Estimate local threat level for a microbe (used as GRN input)
 */
function estimateThreatLevel(idx: number): number {
  let threat = 0
  const x = positionsX[idx]
  const y = positionsY[idx]
  const range = visionRanges[idx]
  
  for (let j = 0; j < microbeCount; j++) {
    if (j === idx) continue
    // Phototrophs threatened by predators, predators by larger predators
    const isPredator = roles[idx] === 1
    const jIsPredator = roles[j] === 1
    
    if (!isPredator && jIsPredator) {
      // Phototroph sees predator
      const dx = positionsX[j] - x
      const dy = positionsY[j] - y
      const distSq = dx * dx + dy * dy
      if (distSq < range * range) {
        threat += 1 - Math.sqrt(distSq) / range
      }
    } else if (isPredator && jIsPredator && sizes[j] > sizes[idx]) {
      // Predator sees larger predator
      const dx = positionsX[j] - x
      const dy = positionsY[j] - y
      const distSq = dx * dx + dy * dy
      if (distSq < range * range) {
        threat += 0.5 * (1 - Math.sqrt(distSq) / range)
      }
    }
  }
  
  return Math.min(1, threat)
}

/**
 * Get light level based on day/night cycle
 */
function getLightLevel(): number {
  const phase = (simTime % config.dayNightPeriod) / config.dayNightPeriod
  return config.minLight + (config.maxLight - config.minLight) * 
         (0.5 + 0.5 * Math.sin(phase * Math.PI * 2 - Math.PI / 2))
}

function getDayPhase(): number {
  return (simTime % config.dayNightPeriod) / config.dayNightPeriod
}

/**
 * Initialize refuges
 */
function initRefuges() {
  refuges = []
  for (let i = 0; i < config.refugeCount; i++) {
    const angle = (i / config.refugeCount) * Math.PI * 2 + workerPRNG.next() * 0.5
    const dist = config.dishRadius * (0.3 + workerPRNG.next() * 0.4)
    const radius = config.refugeMinRadius + workerPRNG.next() * (config.refugeMaxRadius - config.refugeMinRadius)
    refuges.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius
    })
  }
}

/**
 * Create GRN inputs for phenotype evaluation
 */
function createGRNInputs(idx: number): GRNInputs {
  return {
    lightLevel: getLightLevel(),
    energyFraction: maxEnergies[idx] > 0 ? energies[idx] / maxEnergies[idx] : 0.5,
    inRefuge: isInRefuge(positionsX[idx], positionsY[idx]),
    role: roles[idx],
    threatLevel: estimateThreatLevel(idx),
  }
}

/**
 * Apply evaluated traits to microbe arrays
 */
function applyTraits(idx: number, traits: EvaluatedTraits) {
  speeds[idx] = traits.speed
  turnRates[idx] = traits.turnRate
  visionRanges[idx] = traits.visionRange
  visionFovs[idx] = traits.visionFov
  metabolismRates[idx] = traits.metabolismRate
  photosynthesisRates[idx] = traits.photosynthesisRate
  maxEnergies[idx] = traits.maxEnergy
  attackStrengths[idx] = traits.attackStrength
  armors[idx] = traits.armor
  sizes[idx] = traits.size
  tailLengths[idx] = traits.tailLength
  appendageCounts[idx] = traits.appendageCount
  camouflages[idx] = traits.camouflage
  reproductionThresholds[idx] = traits.reproductionThreshold
  digestEfficiencies[idx] = traits.digestEfficiency
  cannibalismEfficiencies[idx] = traits.cannibalismEfficiency
  starveThresholds[idx] = traits.starveThreshold
  refugeResistances[idx] = traits.refugeResistance
  digestionDurations[idx] = traits.digestionDuration
  digestionRates[idx] = traits.digestionRate
  gutCapacities[idx] = traits.gutCapacity
  colors[idx] = traits.color
  // Behavioral traits
  matingSeasonPeaks[idx] = traits.matingSeasonPeak
  matingSeasonWidths[idx] = traits.matingSeasonWidth
  herdAttractions[idx] = traits.herdAttraction
  gatheringRadii[idx] = traits.gatheringRadius
  twinRates[idx] = traits.twinRate
  maxAgeSteps[idx] = traits.maxAgeSteps
  senescenceRates[idx] = traits.senescenceRate
}

/**
 * Evaluate and apply phenotype for a microbe
 */
function evaluateAndApplyPhenotype(idx: number) {
  const genome = genomes[idx]
  if (!genome) return
  
  const inputs = createGRNInputs(idx)
  const traits = evaluatePhenotype(genome, inputs)
  applyTraits(idx, traits)
  
  // Update expressed role
  roles[idx] = getExpressedRole(genome) === 'predator' ? 1 : 0
  
  lastPhenotypeUpdate[idx] = stepCount
}

/**
 * Initialize simulation
 */
function init(newConfig: Partial<PetriConfig>) {
  config = { ...DEFAULT_PETRI_CONFIG, ...newConfig }
  mutationParams = { ...DEFAULT_MUTATION_PARAMS, mutationRate: config.mutationRate }
  
  // Reset state
  microbeCount = 0
  simTime = 0
  stepCount = 0
  births = 0
  deaths = 0
  nextStableId = 1
  rngState = Date.now() & 0xFFFFFFFF
  selectedStableId = null
  
  // Clear genomes
  genomes.fill(null)
  
  // Initialize refuges
  initRefuges()
  
  // Spawn initial population
  spawnInitialPopulation()
  
  sendStateUpdate()
}

function spawnInitialPopulation() {
  for (let i = 0; i < config.initialPhototrophs; i++) {
    spawnMicrobe('phototroph')
  }
  for (let i = 0; i < config.initialPredators; i++) {
    spawnMicrobe('predator')
  }
}

/**
 * Spawn a new microbe with random genome
 */
function spawnMicrobe(role: MicrobeRole): number {
  if (microbeCount >= MAX_MICROBES) return -1
  
  const idx = microbeCount
  microbeCount++
  
  // Assign stable ID
  stableIds[idx] = nextStableId++
  
  // Random position within dish
  const angle = workerPRNG.next() * Math.PI * 2
  const radius = Math.sqrt(workerPRNG.next()) * config.dishRadius * 0.9
  positionsX[idx] = Math.cos(angle) * radius
  positionsY[idx] = Math.sin(angle) * radius
  
  // Random initial velocity
  velocitiesX[idx] = (workerPRNG.next() - 0.5) * 2
  velocitiesY[idx] = (workerPRNG.next() - 0.5) * 2
  
  // Random heading
  headings[idx] = workerPRNG.next() * Math.PI * 2
  
  // Initial state
  energies[idx] = 50 + workerPRNG.next() * 20
  ages[idx] = 0
  roles[idx] = role === 'phototroph' ? 0 : 1
  matingCooldowns[idx] = 0
  lastPhenotypeUpdate[idx] = 0
  
  // Initialize digestion state (not digesting)
  digestRemaining[idx] = 0
  digestEnergyRemaining[idx] = 0
  
  // Initialize lineage for initial spawns (no parents, lineageId = own stableId)
  lineageIds[idx] = stableIds[idx]
  parent1Ids[idx] = 0
  parent2Ids[idx] = 0
  generations[idx] = 0
  offspringCounts[idx] = 0
  
  // Initialize random genome
  genomes[idx] = initRandomDiploidGenome(workerPRNG, role)
  
  // Evaluate phenotype from genome
  evaluateAndApplyPhenotype(idx)
  
  return idx
}

/**
 * Remove microbe by swapping with last
 */
function removeMicrobe(idx: number) {
  if (idx >= microbeCount) return
  
  deaths++
  const lastIdx = microbeCount - 1
  
  if (idx !== lastIdx) {
    // Swap all arrays
    stableIds[idx] = stableIds[lastIdx]
    positionsX[idx] = positionsX[lastIdx]
    positionsY[idx] = positionsY[lastIdx]
    velocitiesX[idx] = velocitiesX[lastIdx]
    velocitiesY[idx] = velocitiesY[lastIdx]
    headings[idx] = headings[lastIdx]
    energies[idx] = energies[lastIdx]
    ages[idx] = ages[lastIdx]
    roles[idx] = roles[lastIdx]
    matingCooldowns[idx] = matingCooldowns[lastIdx]
    lastPhenotypeUpdate[idx] = lastPhenotypeUpdate[lastIdx]
    
    speeds[idx] = speeds[lastIdx]
    turnRates[idx] = turnRates[lastIdx]
    visionRanges[idx] = visionRanges[lastIdx]
    visionFovs[idx] = visionFovs[lastIdx]
    metabolismRates[idx] = metabolismRates[lastIdx]
    photosynthesisRates[idx] = photosynthesisRates[lastIdx]
    maxEnergies[idx] = maxEnergies[lastIdx]
    attackStrengths[idx] = attackStrengths[lastIdx]
    armors[idx] = armors[lastIdx]
    sizes[idx] = sizes[lastIdx]
    tailLengths[idx] = tailLengths[lastIdx]
    appendageCounts[idx] = appendageCounts[lastIdx]
    camouflages[idx] = camouflages[lastIdx]
    reproductionThresholds[idx] = reproductionThresholds[lastIdx]
    digestEfficiencies[idx] = digestEfficiencies[lastIdx]
    cannibalismEfficiencies[idx] = cannibalismEfficiencies[lastIdx]
    starveThresholds[idx] = starveThresholds[lastIdx]
    refugeResistances[idx] = refugeResistances[lastIdx]
    digestionDurations[idx] = digestionDurations[lastIdx]
    digestionRates[idx] = digestionRates[lastIdx]
    gutCapacities[idx] = gutCapacities[lastIdx]
    colors[idx] = colors[lastIdx]
    // Swap behavioral trait arrays
    matingSeasonPeaks[idx] = matingSeasonPeaks[lastIdx]
    matingSeasonWidths[idx] = matingSeasonWidths[lastIdx]
    herdAttractions[idx] = herdAttractions[lastIdx]
    gatheringRadii[idx] = gatheringRadii[lastIdx]
    twinRates[idx] = twinRates[lastIdx]
    maxAgeSteps[idx] = maxAgeSteps[lastIdx]
    senescenceRates[idx] = senescenceRates[lastIdx]
    
    // Swap digestion state
    digestRemaining[idx] = digestRemaining[lastIdx]
    digestEnergyRemaining[idx] = digestEnergyRemaining[lastIdx]
    
    // Swap lineage data
    lineageIds[idx] = lineageIds[lastIdx]
    parent1Ids[idx] = parent1Ids[lastIdx]
    parent2Ids[idx] = parent2Ids[lastIdx]
    generations[idx] = generations[lastIdx]
    offspringCounts[idx] = offspringCounts[lastIdx]
    
    // Swap genome reference
    genomes[idx] = genomes[lastIdx]
  }
  
  genomes[lastIdx] = null
  microbeCount--
}

/**
 * Find index by stable ID
 */
function findByStableId(id: number): number {
  for (let i = 0; i < microbeCount; i++) {
    if (stableIds[i] === id) return i
  }
  return -1
}

/**
 * Spatial hash for 2D collision detection
 */
const SEPARATION_CELL_SIZE = 12 // Max expected overlap distance
let separationGrid: Map<number, number[]> = new Map()

function hashCell(x: number, y: number): number {
  const offset = config.dishRadius + SEPARATION_CELL_SIZE
  const cx = Math.floor((x + offset) / SEPARATION_CELL_SIZE)
  const cy = Math.floor((y + offset) / SEPARATION_CELL_SIZE)
  const gridDim = Math.ceil((config.dishRadius * 2) / SEPARATION_CELL_SIZE) + 2
  return cx + cy * gridDim
}

/**
 * Separate overlapping microbes (hard constraint: no overlap)
 */
function separateMicrobes() {
  if (microbeCount < 2) return
  
  // Build spatial hash
  separationGrid.clear()
  for (let i = 0; i < microbeCount; i++) {
    const cell = hashCell(positionsX[i], positionsY[i])
    if (!separationGrid.has(cell)) {
      separationGrid.set(cell, [])
    }
    separationGrid.get(cell)!.push(i)
  }
  
  // Check each microbe against neighbors in nearby cells
  for (let i = 0; i < microbeCount; i++) {
    const xi = positionsX[i]
    const yi = positionsY[i]
    const ri = sizes[i]
    
    const offset = config.dishRadius + SEPARATION_CELL_SIZE
    const cx = Math.floor((xi + offset) / SEPARATION_CELL_SIZE)
    const cy = Math.floor((yi + offset) / SEPARATION_CELL_SIZE)
    const gridDim = Math.ceil((config.dishRadius * 2) / SEPARATION_CELL_SIZE) + 2
    
    // Check 3x3 neighboring cells
    for (let dcx = -1; dcx <= 1; dcx++) {
      for (let dcy = -1; dcy <= 1; dcy++) {
        const neighborCell = (cx + dcx) + (cy + dcy) * gridDim
        const neighbors = separationGrid.get(neighborCell)
        if (!neighbors) continue
        
        for (const j of neighbors) {
          if (j <= i) continue // Avoid double processing
          
          const dx = positionsX[j] - xi
          const dy = positionsY[j] - yi
          const distSq = dx * dx + dy * dy
          const minDist = ri + sizes[j]
          const minDistSq = minDist * minDist
          
          if (distSq < minDistSq && distSq > 0.001) {
            const dist = Math.sqrt(distSq)
            const overlap = minDist - dist
            const pushDist = overlap * 0.5
            
            // Normalize and push apart
            const nx = dx / dist
            const ny = dy / dist
            
            positionsX[i] -= nx * pushDist
            positionsY[i] -= ny * pushDist
            positionsX[j] += nx * pushDist
            positionsY[j] += ny * pushDist
          }
        }
      }
    }
  }
  
  // Re-enforce boundary after separation
  for (let i = 0; i < microbeCount; i++) {
    const dist = Math.sqrt(positionsX[i] * positionsX[i] + positionsY[i] * positionsY[i])
    if (dist > config.dishRadius) {
      const scale = config.dishRadius / dist
      positionsX[i] *= scale
      positionsY[i] *= scale
    }
  }
}

function computePackAttackMultiplier(packMates: number): number {
  // Diminishing returns: +12% per packmate, capped at +50%
  if (packMates <= 0) return 1.0
  return 1.0 + Math.min(0.5, packMates * 0.12)
}

/**
 * Run one simulation step
 */
function simulationStep() {
  const dt = config.dt
  const lightLevel = getLightLevel()
  
  const toRemove: number[] = []
  
  // Update each microbe
  for (let i = 0; i < microbeCount; i++) {
    // Reset per-step pack hunt targets
    predatorHasHuntTarget[i] = 0
    predatorHuntDirX[i] = 0
    predatorHuntDirY[i] = 0

    ages[i]++
    if (matingCooldowns[i] > 0) matingCooldowns[i]--
    
    // Periodically re-evaluate phenotype based on current conditions
    if (stepCount - lastPhenotypeUpdate[i] >= config.phenotypeUpdateInterval) {
      evaluateAndApplyPhenotype(i)
    }
    
    const isPredator = roles[i] === 1
    const debuff = getPredatorDebuff(i)
    
    // Base metabolism cost + morphology maintenance
    const tailCost = tailLengths[i] * 0.001 * dt
    const appendageCost = appendageCounts[i] * 0.002 * dt
    // Slightly lower baseline costs for predators to compensate for larger dish / vision gating.
    const predatorBaselineCostMultiplier = 0.88
    const baselineCostMultiplier = isPredator ? predatorBaselineCostMultiplier : 1.0
    energies[i] -= (metabolismRates[i] * sizes[i] + tailCost + appendageCost) * dt * baselineCostMultiplier
    
    // Senescence (old age) energy drain
    const age = ages[i]
    const maxAge = maxAgeSteps[i]
    if (age > maxAge) {
      const senescenceDrain = (age - maxAge) * senescenceRates[i] * dt
      energies[i] -= senescenceDrain
    }
    
    // Energy gain
    if (!isPredator) {
      // Phototrophs get energy from sun
      energies[i] += photosynthesisRates[i] * lightLevel * dt * 15
    } else {
      // Predators: process digestion (release energy from gut over time)
      if (digestRemaining[i] > 0 && digestEnergyRemaining[i] > 0) {
        const releaseAmount = Math.min(digestEnergyRemaining[i], digestionRates[i] * dt)
        energies[i] += releaseAmount
        digestEnergyRemaining[i] -= releaseAmount
        digestRemaining[i] -= dt
        if (digestRemaining[i] < 0) digestRemaining[i] = 0
        if (digestEnergyRemaining[i] < 0) digestEnergyRemaining[i] = 0
      }
    }
    
    // Cap energy (using heritable maxEnergy)
    if (energies[i] > maxEnergies[i]) {
      energies[i] = maxEnergies[i]
    }
    
    // Death check
    if (energies[i] <= 0) {
      toRemove.push(i)
      continue
    }
    
    // Movement
    const effectiveSpeed = speeds[i] * debuff
    const effectiveTurnRate = turnRates[i] * debuff
    
    // Wandering
    headings[i] += (workerPRNG.next() - 0.5) * effectiveTurnRate * 2
    
    // Predator behavior: hunt visible prey
    if (isPredator) {
      // Check if actively digesting - reduces hunting urgency
      const isDigesting = digestRemaining[i] > 0
      const huntingUrgency = isDigesting ? 0.3 : 1.0 // Hunt less aggressively when full
      
      let nearestDist = Infinity
      let nearestAngle = 0
      let foundTarget = false
      
      // Only actively hunt if not digesting (or hunt slowly if digesting)
      if (!isDigesting || workerPRNG.next() < 0.3) {
        // First, look for phototrophs
        for (let j = 0; j < microbeCount; j++) {
          if (i === j) continue
          if (roles[j] === 1) continue // Skip predators initially
          
          if (canSee(i, positionsX[j], positionsY[j], camouflages[j])) {
            const dx = positionsX[j] - positionsX[i]
            const dy = positionsY[j] - positionsY[i]
            const distSq = dx * dx + dy * dy
            if (distSq < nearestDist) {
              nearestDist = distSq
              nearestAngle = Math.atan2(dy, dx)
              foundTarget = true
            }
          }
        }
        
        // If starving (using heritable starveThreshold), also look at other predators
        if (!foundTarget && energies[i] < starveThresholds[i]) {
          for (let j = 0; j < microbeCount; j++) {
            if (i === j) continue
            if (roles[j] !== 1) continue
            
            if (canSee(i, positionsX[j], positionsY[j], camouflages[j])) {
              const dx = positionsX[j] - positionsX[i]
              const dy = positionsY[j] - positionsY[i]
              const distSq = dx * dx + dy * dy
              if (distSq < nearestDist) {
                nearestDist = distSq
                nearestAngle = Math.atan2(dy, dx)
                foundTarget = true
              }
            }
          }
        }
      }
      
      if (foundTarget) {
        let angleDiff = nearestAngle - headings[i]
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
        headings[i] += Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), effectiveTurnRate * huntingUrgency)

        // Store hunt direction for packmates to align with
        predatorHasHuntTarget[i] = 1
        predatorHuntDirX[i] = Math.cos(nearestAngle)
        predatorHuntDirY[i] = Math.sin(nearestAngle)
      }
    } else {
      // Phototroph behavior: flee from visible predators
      let fleeX = 0, fleeY = 0
      let threatCount = 0
      
      for (let j = 0; j < microbeCount; j++) {
        if (roles[j] !== 1) continue
        
        if (canSee(i, positionsX[j], positionsY[j], 0)) {
          const dx = positionsX[j] - positionsX[i]
          const dy = positionsY[j] - positionsY[i]
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist > 0.1) {
            fleeX -= dx / dist
            fleeY -= dy / dist
            threatCount++
          }
        }
      }
      
      if (threatCount > 0) {
        // Check if near wall - if so, flee tangentially instead of straight away
        const r = Math.sqrt(positionsX[i] * positionsX[i] + positionsY[i] * positionsY[i])
        const wallDistForFlee = config.dishRadius - r
        const fleeWallBuffer = 50
        
        if (wallDistForFlee < fleeWallBuffer && r > 0.1) {
          // Compute radial unit vector (pointing outward)
          const nx = positionsX[i] / r
          const ny = positionsY[i] / r
          
          // Compute tangent vectors (perpendicular to radial)
          const tx = -ny
          const ty = nx
          
          // Project flee direction onto tangent
          const fleeDot = fleeX * tx + fleeY * ty
          const tSign = fleeDot >= 0 ? 1 : -1
          
          // Blend between original flee and tangent based on wall proximity
          const wallFactor = 1 - (wallDistForFlee / fleeWallBuffer) // 0 at buffer, 1 at wall
          
          // Tangential component
          const tangentX = tx * tSign
          const tangentY = ty * tSign
          
          // Blend original flee with tangent (more tangent near wall)
          const fleeLen = Math.sqrt(fleeX * fleeX + fleeY * fleeY)
          if (fleeLen > 0.1) {
            fleeX = fleeX / fleeLen * (1 - wallFactor) + tangentX * wallFactor
            fleeY = fleeY / fleeLen * (1 - wallFactor) + tangentY * wallFactor
          } else {
            fleeX = tangentX
            fleeY = tangentY
          }
        }
        
        const fleeAngle = Math.atan2(fleeY, fleeX)
        let angleDiff = fleeAngle - headings[i]
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
        headings[i] += Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), effectiveTurnRate * 1.5)
      }
    }
    
    // Soft wall repulsion (continuous, ramps up near rim)
    const distFromCenter = Math.sqrt(positionsX[i] * positionsX[i] + positionsY[i] * positionsY[i])
    const wallDist = config.dishRadius - distFromCenter
    const wallBuffer = 60 // Start repelling when within 60 units of wall
    
    if (wallDist < wallBuffer && distFromCenter > 0.1) {
      // Compute radial unit vector pointing outward
      const nx = positionsX[i] / distFromCenter
      const ny = positionsY[i] / distFromCenter
      
      // Repulsion magnitude increases as we get closer to wall (quadratic)
      const wallK = 3.0 // Strength coefficient
      const normalizedDist = wallDist / wallBuffer // 1 at buffer edge, 0 at wall
      const repulseMag = wallK * Math.pow(1 - normalizedDist, 2)
      
      // Repulsion points toward center (negative of radial)
      const repulseX = -nx * repulseMag
      const repulseY = -ny * repulseMag
      
      // Blend repulsion into heading by computing desired angle
      const currentDirX = Math.cos(headings[i])
      const currentDirY = Math.sin(headings[i])
      
      // Blend current direction with repulsion
      const blendedX = currentDirX + repulseX
      const blendedY = currentDirY + repulseY
      const blendedLen = Math.sqrt(blendedX * blendedX + blendedY * blendedY)
      
      if (blendedLen > 0.1) {
        const targetAngle = Math.atan2(blendedY, blendedX)
        let angleDiff = targetAngle - headings[i]
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
        headings[i] += Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), effectiveTurnRate * 2.5)
      }
    }
    
    // Herding behavior: attracted to same-lineage microbes within gathering radius
    // Only applies when beyond loose spacing threshold (~3× body radii sum) to prevent piling
    const herdStrength = herdAttractions[i]
    if (herdStrength > 0.05) {
      const gatherRadius = gatheringRadii[i]
      const gatherRadiusSq = gatherRadius * gatherRadius
      const myLineage = lineageIds[i]
      const mySize = sizes[i]
      let herdX = 0
      let herdY = 0
      let herdCount = 0
      
      for (let j = 0; j < microbeCount; j++) {
        if (i === j) continue
        if (lineageIds[j] !== myLineage) continue
        
        const dx = positionsX[j] - positionsX[i]
        const dy = positionsY[j] - positionsY[i]
        const distSq = dx * dx + dy * dy
        
        // Only attract if within gathering radius
        if (distSq < gatherRadiusSq && distSq > 0.1) {
          const dist = Math.sqrt(distSq)
          // Loose spacing: only attract if farther than 3× (sum of radii)
          const looseThreshold = 3 * (mySize + sizes[j])
          if (dist > looseThreshold) {
            // Weight contribution by how far beyond threshold (stronger pull from farther away)
            const weight = (dist - looseThreshold) / looseThreshold
            herdX += (dx / dist) * weight
            herdY += (dy / dist) * weight
            herdCount++
          }
        }
      }
      
      if (herdCount > 0) {
        // Compute average direction to herd
        herdX /= herdCount
        herdY /= herdCount
        const herdLen = Math.sqrt(herdX * herdX + herdY * herdY)
        if (herdLen > 0.1) {
          const herdAngle = Math.atan2(herdY, herdX)
          let angleDiff = herdAngle - headings[i]
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
          // Blend toward herd proportional to herdStrength
          headings[i] += angleDiff * herdStrength * 0.1
        }
      }
    }

    // Predator packs: align hunt direction with nearby same-lineage predators
    // This makes carnivores "hunt together" without compressing (separation is the hard constraint).
    if (isPredator && herdStrength > 0.05) {
      const myLineage = lineageIds[i]
      const packRadius = Math.max(35, Math.min(120, gatheringRadii[i] * 0.75))
      const packRadiusSq = packRadius * packRadius

      let sumX = 0
      let sumY = 0
      let packTargetCount = 0

      for (let j = 0; j < microbeCount; j++) {
        if (j === i) continue
        if (roles[j] !== 1) continue
        if (lineageIds[j] !== myLineage) continue

        const dx = positionsX[j] - positionsX[i]
        const dy = positionsY[j] - positionsY[i]
        const distSq = dx * dx + dy * dy
        if (distSq > packRadiusSq) continue

        if (predatorHasHuntTarget[j]) {
          sumX += predatorHuntDirX[j]
          sumY += predatorHuntDirY[j]
          packTargetCount++
        }
      }

      // Include self target so the "leader" doesn't get overwritten by the pack
      if (predatorHasHuntTarget[i]) {
        sumX += predatorHuntDirX[i]
        sumY += predatorHuntDirY[i]
        packTargetCount++
      }

      if (packTargetCount > 0) {
        const len = Math.sqrt(sumX * sumX + sumY * sumY)
        if (len > 0.1) {
          const packAngle = Math.atan2(sumY / len, sumX / len)
          let angleDiff = packAngle - headings[i]
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2

          // Mild alignment; huntingUrgency already reduces solo chase when digesting.
          const isDigesting = digestRemaining[i] > 0
          const packUrgency = isDigesting ? 0.25 : 1.0
          headings[i] += angleDiff * herdStrength * 0.08 * packUrgency
        }
      }
    }
    
    // Apply velocity (tail affects thrust)
    const thrustMultiplier = 1 + tailLengths[i] * 0.2
    velocitiesX[i] = Math.cos(headings[i]) * effectiveSpeed * thrustMultiplier
    velocitiesY[i] = Math.sin(headings[i]) * effectiveSpeed * thrustMultiplier
    
    // Movement energy cost
    const speedSq = velocitiesX[i] * velocitiesX[i] + velocitiesY[i] * velocitiesY[i]
    const predatorMovementCostMultiplier = 0.85
    const moveCostMultiplier = isPredator ? predatorMovementCostMultiplier : 1.0
    energies[i] -= config.movementEnergyCost * speedSq * sizes[i] * dt * moveCostMultiplier
    
    // Higher cost in refuge for predators
    if (isPredator && isInRefuge(positionsX[i], positionsY[i])) {
      energies[i] -= config.movementEnergyCost * speedSq * sizes[i] * dt * 2 * moveCostMultiplier
    }
    
    // Update position
    positionsX[i] += velocitiesX[i] * dt
    positionsY[i] += velocitiesY[i] * dt
    
    // Boundary enforcement
    const newDist = Math.sqrt(positionsX[i] * positionsX[i] + positionsY[i] * positionsY[i])
    if (newDist > config.dishRadius) {
      const scale = config.dishRadius / newDist
      positionsX[i] *= scale
      positionsY[i] *= scale
      
      const nx = positionsX[i] / config.dishRadius
      const ny = positionsY[i] / config.dishRadius
      const dot = velocitiesX[i] * nx + velocitiesY[i] * ny
      velocitiesX[i] -= 2 * dot * nx
      velocitiesY[i] -= 2 * dot * ny
      headings[i] = Math.atan2(velocitiesY[i], velocitiesX[i])
    }
    
    velocitiesX[i] *= config.friction
    velocitiesY[i] *= config.friction
  }
  
  // Microbe separation (prevent overlap) - run 2-3 relaxation iterations
  separateMicrobes()
  separateMicrobes()
  
  // Predation (vision-gated contact kills)
  for (let i = 0; i < microbeCount; i++) {
    if (roles[i] !== 1) continue
    if (toRemove.includes(i)) continue
    
    const debuff = getPredatorDebuff(i)
    // Pack synergy: nearby same-lineage predators increase effective attack
    const assistRadius = Math.max(35, Math.min(100, gatheringRadii[i] * 0.6))
    const assistRadiusSq = assistRadius * assistRadius
    let packMates = 0
    const myLineage = lineageIds[i]
    for (let k = 0; k < microbeCount; k++) {
      if (k === i) continue
      if (roles[k] !== 1) continue
      if (lineageIds[k] !== myLineage) continue
      if (toRemove.includes(k)) continue

      const dxk = positionsX[k] - positionsX[i]
      const dyk = positionsY[k] - positionsY[i]
      const distSqk = dxk * dxk + dyk * dyk
      if (distSqk < assistRadiusSq) {
        packMates++
      }
    }

    const packMultiplier = computePackAttackMultiplier(packMates)
    const effectiveAttack = attackStrengths[i] * debuff * packMultiplier
    
    // Gate: cannot eat if already digesting or gut is full
    const isDigesting = digestRemaining[i] > 0
    const gutFull = digestEnergyRemaining[i] >= gutCapacities[i] * 0.9
    if (isDigesting || gutFull) continue
    
    for (let j = 0; j < microbeCount; j++) {
      if (i === j) continue
      if (toRemove.includes(j)) continue
      
      // Must see target to kill
      if (!canSee(i, positionsX[j], positionsY[j], camouflages[j])) continue
      
      const dx = positionsX[j] - positionsX[i]
      const dy = positionsY[j] - positionsY[i]
      const distSq = dx * dx + dy * dy
      const touchDist = sizes[i] + sizes[j]
      
      if (distSq < touchDist * touchDist) {
        const attackPower = effectiveAttack * sizes[i]
        const defense = armors[j] * sizes[j]
        
        // Predator-on-predator requires starving (using heritable threshold)
        if (roles[j] === 1) {
          if (energies[i] >= starveThresholds[i]) continue
          
          if (attackPower > defense * 0.9) {
            // Use heritable cannibalism efficiency
            const ingestedEnergy = energies[j] * cannibalismEfficiencies[i]
            // Queue energy for digestion instead of immediate transfer
            const spaceInGut = gutCapacities[i] - digestEnergyRemaining[i]
            const toDigest = Math.min(ingestedEnergy, spaceInGut)
            digestEnergyRemaining[i] += toDigest
            digestRemaining[i] = digestionDurations[i]
            toRemove.push(j)
            break // Only one kill per step
          }
        } else {
          // Predator vs phototroph
          if (attackPower > defense * 0.8) {
            // Use heritable digest efficiency
            const ingestedEnergy = energies[j] * digestEfficiencies[i]
            // Queue energy for digestion instead of immediate transfer
            const spaceInGut = gutCapacities[i] - digestEnergyRemaining[i]
            const toDigest = Math.min(ingestedEnergy, spaceInGut)
            digestEnergyRemaining[i] += toDigest
            digestRemaining[i] = digestionDurations[i]
            toRemove.push(j)
            break // Only one kill per step
          }
        }
      }
    }
  }
  
  // Remove dead microbes
  toRemove.sort((a, b) => b - a)
  for (const idx of toRemove) {
    removeMicrobe(idx)
  }
  
  // Reproduction (with mating season gating)
  const seasonPhase = (simTime % config.matingSeasonPeriod) / config.matingSeasonPeriod
  
  for (let i = 0; i < microbeCount; i++) {
    if (energies[i] < reproductionThresholds[i]) continue
    if (matingCooldowns[i] > 0) continue
    
    // Check if microbe i is in its mating season
    const peakI = matingSeasonPeaks[i]
    const widthI = matingSeasonWidths[i]
    let phaseDiffI = Math.abs(seasonPhase - peakI)
    if (phaseDiffI > 0.5) phaseDiffI = 1 - phaseDiffI // Wrap around
    if (phaseDiffI > widthI) continue // Not in season
    
    for (let j = i + 1; j < microbeCount; j++) {
      if (energies[j] < reproductionThresholds[j]) continue
      if (matingCooldowns[j] > 0) continue
      
      // Check if microbe j is in its mating season
      const peakJ = matingSeasonPeaks[j]
      const widthJ = matingSeasonWidths[j]
      let phaseDiffJ = Math.abs(seasonPhase - peakJ)
      if (phaseDiffJ > 0.5) phaseDiffJ = 1 - phaseDiffJ
      if (phaseDiffJ > widthJ) continue // Not in season
      
      const dx = positionsX[j] - positionsX[i]
      const dy = positionsY[j] - positionsY[i]
      const distSq = dx * dx + dy * dy
      
      if (distSq < config.matingRadius * config.matingRadius) {
        createChild(i, j)
        break
      }
    }
  }
  
  simTime += dt
  stepCount++
}

/**
 * Create a single child - internal helper
 */
function createSingleChild(parent1: number, parent2: number, genome1: DiploidGenome, genome2: DiploidGenome): number {
  if (microbeCount >= MAX_MICROBES) return -1
  
  const idx = microbeCount
  microbeCount++
  births++
  
  stableIds[idx] = nextStableId++
  
  positionsX[idx] = (positionsX[parent1] + positionsX[parent2]) / 2 + (workerPRNG.next() - 0.5) * 4
  positionsY[idx] = (positionsY[parent1] + positionsY[parent2]) / 2 + (workerPRNG.next() - 0.5) * 4
  velocitiesX[idx] = 0
  velocitiesY[idx] = 0
  headings[idx] = workerPRNG.next() * Math.PI * 2
  
  energies[idx] = config.childStartEnergy
  ages[idx] = 0
  matingCooldowns[idx] = config.matingCooldown
  lastPhenotypeUpdate[idx] = 0
  
  // Initialize digestion state (not digesting)
  digestRemaining[idx] = 0
  digestEnergyRemaining[idx] = 0
  
  // Set lineage for offspring
  parent1Ids[idx] = stableIds[parent1]
  parent2Ids[idx] = stableIds[parent2]
  generations[idx] = Math.max(generations[parent1], generations[parent2]) + 1
  // Lineage merges: use minimum lineageId so families stay connected
  lineageIds[idx] = Math.min(lineageIds[parent1], lineageIds[parent2])
  offspringCounts[idx] = 0
  // Increment offspring counts for both parents
  offspringCounts[parent1]++
  offspringCounts[parent2]++
  
  // Create offspring genome using proper recombination + mutation
  genomes[idx] = createOffspring(genome1, genome2, workerPRNG, mutationParams)
  
  // Evaluate phenotype for offspring
  evaluateAndApplyPhenotype(idx)
  
  return idx
}

/**
 * Create offspring from two parents using proper recombination
 * May create twins based on parents' twinRate trait
 */
function createChild(parent1: number, parent2: number) {
  if (microbeCount >= MAX_MICROBES) return
  
  const genome1 = genomes[parent1]
  const genome2 = genomes[parent2]
  if (!genome1 || !genome2) return
  
  // Create first child
  const child1 = createSingleChild(parent1, parent2, genome1, genome2)
  if (child1 < 0) return
  
  // Pay energy cost for first child
  energies[parent1] -= config.birthEnergyCost / 2
  energies[parent2] -= config.birthEnergyCost / 2
  matingCooldowns[parent1] = config.matingCooldown
  matingCooldowns[parent2] = config.matingCooldown
  
  // Check for twin birth (average of both parents' twin rate)
  const avgTwinRate = (twinRates[parent1] + twinRates[parent2]) / 2
  if (workerPRNG.next() < avgTwinRate && microbeCount < MAX_MICROBES) {
    // Both parents need enough energy for second child
    const canAffordTwin = energies[parent1] >= config.birthEnergyCost / 2 && 
                          energies[parent2] >= config.birthEnergyCost / 2
    if (canAffordTwin) {
      const child2 = createSingleChild(parent1, parent2, genome1, genome2)
      if (child2 >= 0) {
        // Pay energy cost for twin
        energies[parent1] -= config.birthEnergyCost / 2
        energies[parent2] -= config.birthEnergyCost / 2
      }
    }
  }
}

/**
 * Send state update to main thread
 */
function sendStateUpdate() {
  let phototrophs = 0
  let predators = 0
  let totalEnergy = 0
  
  for (let i = 0; i < microbeCount; i++) {
    if (roles[i] === 0) phototrophs++
    else predators++
    totalEnergy += energies[i]
  }
  
  const stableIdsOut = new Uint32Array(microbeCount)
  const positionsOut = new Float32Array(microbeCount * 2)
  const headingsOut = new Float32Array(microbeCount)
  const sizesOut = new Float32Array(microbeCount)
  const colorsOut = new Uint32Array(microbeCount)
  const rolesOut = new Uint8Array(microbeCount)
  const energiesOut = new Float32Array(microbeCount)
  const tailLengthsOut = new Float32Array(microbeCount)
  const appendageCountsOut = new Uint8Array(microbeCount)
  const lineageIdsOut = new Uint32Array(microbeCount)
  
  for (let i = 0; i < microbeCount; i++) {
    stableIdsOut[i] = stableIds[i]
    positionsOut[i * 2] = positionsX[i]
    positionsOut[i * 2 + 1] = positionsY[i]
    headingsOut[i] = headings[i]
    sizesOut[i] = sizes[i]
    colorsOut[i] = colors[i]
    rolesOut[i] = roles[i]
    energiesOut[i] = energies[i]
    tailLengthsOut[i] = tailLengths[i]
    appendageCountsOut[i] = appendageCounts[i]
    lineageIdsOut[i] = lineageIds[i]
  }
  
  const state: PetriSimState = {
    microbeCount,
    phototrophs,
    predators,
    stableIds: stableIdsOut,
    positions: positionsOut,
    headings: headingsOut,
    sizes: sizesOut,
    colors: colorsOut,
    roles: rolesOut,
    energies: energiesOut,
    tailLengths: tailLengthsOut,
    appendageCounts: appendageCountsOut,
    lineageIds: lineageIdsOut,
    refuges: [...refuges],
    simTime,
    lightLevel: getLightLevel(),
    dayPhase: getDayPhase(),
    avgEnergy: microbeCount > 0 ? totalEnergy / microbeCount : 0,
    births,
    deaths,
  }
  
  self.postMessage({ type: 'stateUpdate', payload: state })
  
  // If there's a selected microbe, send its detail too
  if (selectedStableId !== null) {
    const idx = findByStableId(selectedStableId)
    if (idx >= 0) {
      sendMicrobeDetailByIndex(idx)
    }
  }
}

/**
 * Send microbe detail by stable ID
 */
function sendMicrobeDetail(stableId: number) {
  const idx = findByStableId(stableId)
  if (idx < 0) return
  sendMicrobeDetailByIndex(idx)
}

function sendMicrobeDetailByIndex(idx: number) {
  const genome = genomes[idx]
  if (!genome) return
  
  const connectionCount = countConnections(genome)
  const topConnections = getTopConnections(genome, 10)
  
  const traits: MicrobeTraits = {
    speed: speeds[idx],
    turnRate: turnRates[idx],
    visionRange: visionRanges[idx],
    visionFov: visionFovs[idx],
    metabolismRate: metabolismRates[idx],
    photosynthesisRate: photosynthesisRates[idx],
    maxEnergy: maxEnergies[idx],
    attackStrength: attackStrengths[idx],
    armor: armors[idx],
    size: sizes[idx],
    tailLength: tailLengths[idx],
    appendageCount: appendageCounts[idx],
    camouflage: camouflages[idx],
    reproductionThreshold: reproductionThresholds[idx],
    digestEfficiency: digestEfficiencies[idx],
    cannibalismEfficiency: cannibalismEfficiencies[idx],
    starveThreshold: starveThresholds[idx],
    refugeResistance: refugeResistances[idx],
    digestionDuration: digestionDurations[idx],
    digestionRate: digestionRates[idx],
    gutCapacity: gutCapacities[idx],
    matingSeasonPeak: matingSeasonPeaks[idx],
    matingSeasonWidth: matingSeasonWidths[idx],
    herdAttraction: herdAttractions[idx],
    gatheringRadius: gatheringRadii[idx],
    twinRate: twinRates[idx],
    maxAgeSteps: maxAgeSteps[idx],
    senescenceRate: senescenceRates[idx],
    color: colors[idx],
  }
  
  const detail: MicrobeDetail = {
    id: stableIds[idx],
    role: roles[idx] === 0 ? 'phototroph' : 'predator',
    expressedRole: roles[idx] === 0 ? 'phototroph' : 'predator',
    x: positionsX[idx],
    y: positionsY[idx],
    vx: velocitiesX[idx],
    vy: velocitiesY[idx],
    heading: headings[idx],
    energy: energies[idx],
    maxEnergy: maxEnergies[idx],
    age: ages[idx],
    matingCooldown: matingCooldowns[idx],
    inRefuge: isInRefuge(positionsX[idx], positionsY[idx]),
    digestRemaining: digestRemaining[idx],
    digestEnergyRemaining: digestEnergyRemaining[idx],
    lineageId: lineageIds[idx],
    generation: generations[idx],
    parent1Id: parent1Ids[idx],
    parent2Id: parent2Ids[idx],
    offspringCount: offspringCounts[idx],
    traits,
    roleAllele1: genome.roleAllele1 === 0 ? 'phototroph' : 'predator',
    roleAllele2: genome.roleAllele2 === 0 ? 'phototroph' : 'predator',
    grnNodeCount: GRN_NODES,
    grnConnectionCount: connectionCount,
    topConnections,
    genome: {
      weights1: genome.weights1,
      weights2: genome.weights2,
      biases1: genome.biases1,
      biases2: genome.biases2,
      roleAllele1: genome.roleAllele1,
      roleAllele2: genome.roleAllele2,
    },
  }
  
  self.postMessage({ type: 'microbeDetail', payload: detail })
}

function simulationLoop() {
  if (!isRunning) return
  
  const stepsPerFrame = Math.max(1, Math.round(config.stepsPerFrame * speed))
  
  for (let i = 0; i < stepsPerFrame; i++) {
    simulationStep()
  }
  
  const now = performance.now()
  if (now - lastUpdateTime > 50) {
    sendStateUpdate()
    lastUpdateTime = now
  }
  
  setTimeout(simulationLoop, 0)
}

self.onmessage = (e: MessageEvent<PetriWorkerMessage>) => {
  const { type, payload } = e.data
  
  switch (type) {
    case 'init':
      init(payload as Partial<PetriConfig>)
      break
      
    case 'start':
      if ((payload as { speed?: number })?.speed !== undefined) {
        speed = (payload as { speed: number }).speed
      }
      isRunning = true
      lastUpdateTime = performance.now()
      simulationLoop()
      break
      
    case 'pause':
      isRunning = false
      sendStateUpdate()
      break
      
    case 'step':
      if (!isRunning) {
        simulationStep()
        sendStateUpdate()
      }
      break
      
    case 'reset':
      isRunning = false
      init(config)
      break
      
    case 'setSpeed':
      speed = (payload as { speed: number }).speed
      break
      
    case 'setConfig':
      config = { ...config, ...(payload as Partial<PetriConfig>) }
      break
      
    case 'selectMicrobe':
      const { id } = payload as { id: number | null }
      selectedStableId = id
      if (id !== null) {
        sendMicrobeDetail(id)
      }
      break
  }
}

export {}
