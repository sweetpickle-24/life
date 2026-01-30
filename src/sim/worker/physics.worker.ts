/**
 * Physics simulation worker
 * Runs the molecular dynamics simulation in a separate thread
 * Enhanced with bond-order potential and chemistry engine
 */

import { SimulationState, SimulationConfig } from '../core/SimState'
import { NeighborGrid } from '../core/neighbor_grid'
import { integratePositions, integrateVelocities, applyBoundaryForces, removeCOMDrift } from '../core/integrator'
import { calculateLJForces, calculateCoulombForces } from '../core/forces_nonbonded'
import { calculateAngleForces, calculateTorsionForces } from '../core/forces_bonded'
import { applyLangevinThermostat } from '../core/thermostat'
import { applyBondOrderForces, updateBondTopology } from '../core/bond_order'
import { findMolecules, getMoleculeFormulaCounts } from '../core/molecules'
import { ChemistryEngine } from '../chem'

// Reaction event for logging
export interface ReactionEvent {
  type: 'formed' | 'broken'
  atom1: number
  atom2: number
  element1: number
  element2: number
  bondOrder: number
  time: number
  templateName?: string  // for chemistry engine
}

// Simulation state
let state: SimulationState | null = null
let grid: NeighborGrid | null = null
let chemEngine: ChemistryEngine | null = null
let isRunning = false
let speed = 1
let reactionLog: ReactionEvent[] = []
let stepCount = 0
let lastUpdateTime = 0

// Default config - reduced units style
const defaultConfig: SimulationConfig = {
  boxSize: 50,         // smaller box for denser interactions
  dt: 0.005,           // larger timestep for faster visual updates
  targetTemp: 300,
  ljCutoff: 12.0,      // slightly larger cutoff
  coulombCutoff: 12.0,
  dampingFactor: 0.1   // less damping so motion is visible
}

/**
 * Initialize simulation
 */
function init(config: Partial<SimulationConfig>) {
  const fullConfig = { ...defaultConfig, ...config }
  state = new SimulationState(fullConfig)
  grid = new NeighborGrid(fullConfig.boxSize, Math.max(fullConfig.ljCutoff, fullConfig.coulombCutoff))
  chemEngine = new ChemistryEngine({
    enabled: true,
    allowRadicals: true,
    reactionRateMultiplier: 1.0,
    maxReactionsPerStep: 3,
    templateMode: true
  })
  reactionLog = []
  stepCount = 0
  sendStateUpdate()
}

/**
 * Spawn atoms of a given element
 */
function spawnAtoms(elementId: number, count: number) {
  if (!state) return

  for (let i = 0; i < count; i++) {
    state.addAtom(elementId)
  }

  sendStateUpdate()
}

/**
 * Run one simulation step
 */
function simulationStep() {
  if (!state || !grid) return

  // Clear forces
  state.clearForces()

  // Build neighbor grid
  grid.build(state.positions, state.n)

  // Calculate forces
  // 1. Non-bonded: LJ + Coulomb (skip bonded pairs)
  calculateLJForces(state, grid)
  calculateCoulombForces(state, grid)

  // 2. Bond-order potential (smooth bonding forces)
  applyBondOrderForces(state, grid)

  // 3. Explicit bonded: angles + torsions (bonds handled by bond-order)
  calculateAngleForces(state)
  calculateTorsionForces(state)

  // 4. Boundary forces
  applyBoundaryForces(state)

  // 5. Thermostat
  applyLangevinThermostat(state)

  // Integrate (velocity Verlet)
  integratePositions(state)
  
  // CRITICAL: Rebuild neighbor grid after positions changed
  grid.build(state.positions, state.n)
  
  // Recalculate forces at new positions
  state.clearForces()
  calculateLJForces(state, grid)
  calculateCoulombForces(state, grid)
  applyBondOrderForces(state, grid)
  calculateAngleForces(state)
  calculateTorsionForces(state)
  applyBoundaryForces(state)
  
  integrateVelocities(state)

  // Update kinetic energy
  state.calculateKineticEnergy()

  // Update bond topology with hysteresis (every 5 steps)
  if (stepCount % 5 === 0) {
    const changes = updateBondTopology(state, grid)
    
    // Log topology changes from bond-order potential
    for (const change of changes) {
      reactionLog.push({
        type: change.type,
        atom1: change.i,
        atom2: change.j,
        element1: state.elementIds[change.i],
        element2: state.elementIds[change.j],
        bondOrder: change.bondOrder,
        time: state.simTime
      })
    }
  }
  
  // Run chemistry engine (every 20 steps - less frequent than topology)
  if (chemEngine && stepCount % 20 === 0) {
    const chemEvents = chemEngine.step(
      state, 
      grid, 
      state.getTemperature(),
      state.config.dt * 20  // effective dt for chemistry
    )
    
    // Log chemistry events
    for (const event of chemEvents) {
      reactionLog.push({
        type: event.deltaH < 0 ? 'formed' : 'broken',
        atom1: event.reactantAtoms[0] ?? 0,
        atom2: event.reactantAtoms[1] ?? event.reactantAtoms[0] ?? 0,
        element1: state.elementIds[event.reactantAtoms[0] ?? 0],
        element2: state.elementIds[event.reactantAtoms[1] ?? event.reactantAtoms[0] ?? 0],
        bondOrder: 1,
        time: event.time,
        templateName: event.templateId
      })
    }
  }

  // Remove COM drift periodically
  if (stepCount % 100 === 0) {
    removeCOMDrift(state)
  }

  // Update simulation time
  state.simTime += state.config.dt
  stepCount++
}

/**
 * Send state update to main thread
 */
function sendStateUpdate() {
  if (!state) return

  // Find molecules
  const molecules = findMolecules(state)
  const moleculeFormulas = getMoleculeFormulaCounts(molecules)

  // Create transferable data
  const positions = new Float32Array(state.n * 3)
  const velocities = new Float32Array(state.n * 3)
  const elementIds = new Uint8Array(state.n)
  const charges = new Float32Array(state.n)

  for (let i = 0; i < state.n; i++) {
    positions[i * 3] = state.positions[i * 3]
    positions[i * 3 + 1] = state.positions[i * 3 + 1]
    positions[i * 3 + 2] = state.positions[i * 3 + 2]

    velocities[i * 3] = state.velocities[i * 3]
    velocities[i * 3 + 1] = state.velocities[i * 3 + 1]
    velocities[i * 3 + 2] = state.velocities[i * 3 + 2]

    elementIds[i] = state.elementIds[i]
    charges[i] = state.charges[i]
  }

  // Copy bonds
  const bonds: [number, number][] = state.bonds.map(([a, b]) => [a, b])

  // Trim reaction log to last 100 events
  if (reactionLog.length > 100) {
    reactionLog = reactionLog.slice(-100)
  }

  self.postMessage({
    type: 'stateUpdate',
    payload: {
      atomCount: state.n,
      positions,
      velocities,
      elementIds,
      charges,
      bonds,
      energy: {
        kinetic: state.kineticEnergy,
        potentialLJ: state.potentialLJ,
        potentialCoulomb: state.potentialCoulomb,
        potentialBonds: state.potentialBonds,
        potentialAngles: state.potentialAngles,
        potentialTorsions: state.potentialTorsions,
        total: state.getTotalEnergy()
      },
      temperature: state.getTemperature(),
      simTime: state.simTime,
      moleculeCount: molecules.length,
      moleculeFormulas,
      reactionLog: reactionLog.slice(-50)
    }
  })
}

/**
 * Main simulation loop
 */
function simulationLoop() {
  if (!isRunning || !state) return

  const stepsPerFrame = Math.max(1, Math.round(10 * speed))
  
  for (let i = 0; i < stepsPerFrame; i++) {
    simulationStep()
  }

  // Send update every ~50ms
  const now = performance.now()
  if (now - lastUpdateTime > 50) {
    sendStateUpdate()
    lastUpdateTime = now
  }

  // Schedule next iteration
  setTimeout(simulationLoop, 0)
}

/**
 * Message handler
 */
self.onmessage = (e: MessageEvent) => {
  const { type, payload } = e.data

  switch (type) {
    case 'init':
      init(payload)
      break

    case 'start':
      if (payload?.speed !== undefined) {
        speed = payload.speed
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
      state?.reset()
      reactionLog = []
      stepCount = 0
      sendStateUpdate()
      break

    case 'spawn':
      spawnAtoms(payload.elementId, payload.count)
      break

    case 'setSpeed':
      speed = payload.speed
      break

    case 'setTemp':
      if (state) {
        state.config.targetTemp = payload.temp
      }
      break

    case 'setChemConfig':
      if (chemEngine) {
        chemEngine.setConfig({
          enabled: payload.enabled,
          allowRadicals: payload.allowRadicals,
          reactionRateMultiplier: payload.rateMultiplier
        })
      }
      break
  }
}

// Export for TypeScript
export {}
