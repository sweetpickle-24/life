/**
 * Reactive bonding layer - bond formation and breaking
 */

import { SimulationState } from './SimState'
import { ELEMENTS, getBondParams } from './elements'
import { NeighborGrid } from './neighbor_grid'
import { rebuildAngleAndTorsionLists } from './forces_bonded'

export interface ReactionEvent {
  type: 'formed' | 'broken'
  atom1: number
  atom2: number
  element1: number
  element2: number
  time: number
}

/**
 * Check for potential bond formations and breakings
 */
export function updateReactiveBonds(
  state: SimulationState,
  grid: NeighborGrid,
  reactionLog: ReactionEvent[]
): boolean {
  let topologyChanged = false

  // Check for bond breaking first
  topologyChanged = checkBondBreaking(state, reactionLog) || topologyChanged

  // Check for bond formation
  topologyChanged = checkBondFormation(state, grid, reactionLog) || topologyChanged

  // Rebuild angle/torsion lists if topology changed
  if (topologyChanged) {
    rebuildAngleAndTorsionLists(state)
  }

  return topologyChanged
}

/**
 * Check for bonds that should break (overstretched)
 */
function checkBondBreaking(state: SimulationState, reactionLog: ReactionEvent[]): boolean {
  let changed = false
  const bondsToRemove: [number, number][] = []

  for (let b = 0; b < state.bonds.length; b++) {
    const [i, j] = state.bonds[b]
    const { r0 } = state.bondParams[b]

    // Calculate current distance
    const dx = state.positions[j * 3] - state.positions[i * 3]
    const dy = state.positions[j * 3 + 1] - state.positions[i * 3 + 1]
    const dz = state.positions[j * 3 + 2] - state.positions[i * 3 + 2]
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)

    // Break if stretched beyond 2x equilibrium length
    const breakThreshold = r0 * 2.5

    if (dist > breakThreshold) {
      bondsToRemove.push([i, j])
      reactionLog.push({
        type: 'broken',
        atom1: i,
        atom2: j,
        element1: state.elementIds[i],
        element2: state.elementIds[j],
        time: state.simTime
      })
      changed = true
    }
  }

  // Remove broken bonds
  for (const [i, j] of bondsToRemove) {
    state.removeBond(i, j)
  }

  return changed
}

/**
 * Check for potential bond formations
 */
function checkBondFormation(
  state: SimulationState, 
  grid: NeighborGrid,
  reactionLog: ReactionEvent[]
): boolean {
  let changed = false
  const bondsToAdd: { i: number; j: number; params: { r0: number; k: number; order: number } }[] = []

  // Use grid to find close pairs
  const formationCutoff = 3.0 // Angstroms - maximum distance for bond formation
  const cutoffSq = formationCutoff * formationCutoff

  grid.forEachPair(
    state.positions,
    state.n,
    cutoffSq,
    (i, j, dx, dy, dz, distSq) => {
      // Skip if already bonded
      if (state.areBonded(i, j)) return

      const elemI = state.elementIds[i]
      const elemJ = state.elementIds[j]
      const elementI = ELEMENTS[elemI]
      const elementJ = ELEMENTS[elemJ]

      // Skip if either element cannot bond
      if (!elementI?.canBond || !elementJ?.canBond) return

      // Check valence constraints
      const maxValenceI = elementI.valence
      const maxValenceJ = elementJ.valence
      const currentBondsI = state.bondCounts[i]
      const currentBondsJ = state.bondCounts[j]

      if (currentBondsI >= maxValenceI || currentBondsJ >= maxValenceJ) return

      // Get bond parameters for this pair
      const bondParams = getBondParams(elemI, elemJ)
      if (!bondParams) {
        // Generate default parameters
        const r0 = (elementI.radius + elementJ.radius) * 0.8
        const dist = Math.sqrt(distSq)
        
        // Only form if within reasonable distance
        if (dist > r0 * 1.3) return

        // Energy/velocity gate: check if atoms are approaching
        const vix = state.velocities[i * 3]
        const viy = state.velocities[i * 3 + 1]
        const viz = state.velocities[i * 3 + 2]
        const vjx = state.velocities[j * 3]
        const vjy = state.velocities[j * 3 + 1]
        const vjz = state.velocities[j * 3 + 2]

        // Relative velocity along separation vector
        const dvx = vjx - vix
        const dvy = vjy - viy
        const dvz = vjz - viz
        const invDist = 1 / dist
        const relVelAlongR = (dvx * dx + dvy * dy + dvz * dz) * invDist

        // Only form bond if atoms are approaching (negative relative velocity)
        // or moving slowly
        if (relVelAlongR > 2.0) return

        bondsToAdd.push({
          i, j,
          params: { r0, k: 300, order: 1 }
        })
      } else {
        const dist = Math.sqrt(distSq)
        
        // Only form if within formation threshold
        if (dist > bondParams.r0 * 1.5) return

        // Approach velocity check
        const vix = state.velocities[i * 3]
        const viy = state.velocities[i * 3 + 1]
        const viz = state.velocities[i * 3 + 2]
        const vjx = state.velocities[j * 3]
        const vjy = state.velocities[j * 3 + 1]
        const vjz = state.velocities[j * 3 + 2]

        const dvx = vjx - vix
        const dvy = vjy - viy
        const dvz = vjz - viz
        const invDist = 1 / dist
        const relVelAlongR = (dvx * dx + dvy * dy + dvz * dz) * invDist

        if (relVelAlongR > 2.0) return

        bondsToAdd.push({ i, j, params: bondParams })
      }
    }
  )

  // Add new bonds (limited per step to avoid explosion)
  const maxNewBonds = 5
  const shuffled = bondsToAdd.sort(() => Math.random() - 0.5).slice(0, maxNewBonds)

  for (const { i, j, params } of shuffled) {
    // Double-check valence (might have changed)
    const elemI = state.elementIds[i]
    const elemJ = state.elementIds[j]
    const elementI = ELEMENTS[elemI]
    const elementJ = ELEMENTS[elemJ]

    if (!elementI || !elementJ) continue
    if (state.bondCounts[i] >= elementI.valence) continue
    if (state.bondCounts[j] >= elementJ.valence) continue
    if (state.areBonded(i, j)) continue

    state.addBond(i, j, params)
    reactionLog.push({
      type: 'formed',
      atom1: i,
      atom2: j,
      element1: elemI,
      element2: elemJ,
      time: state.simTime
    })
    changed = true
  }

  return changed
}

/**
 * Apply local energy minimization after topology change
 * Simple steepest descent on affected atoms
 */
export function localRelaxation(
  state: SimulationState,
  affectedAtoms: Set<number>,
  steps: number = 20
): void {
  const stepSize = 0.01
  const originalVelocities = new Float32Array(state.n * 3)

  // Save velocities
  originalVelocities.set(state.velocities)

  // Zero velocities for minimization
  for (const atom of affectedAtoms) {
    state.velocities[atom * 3] = 0
    state.velocities[atom * 3 + 1] = 0
    state.velocities[atom * 3 + 2] = 0
  }

  // Steepest descent steps
  for (let step = 0; step < steps; step++) {
    // Calculate forces (would need full force calc here)
    // For simplicity, just move along force direction

    for (const atom of affectedAtoms) {
      const fx = state.forces[atom * 3]
      const fy = state.forces[atom * 3 + 1]
      const fz = state.forces[atom * 3 + 2]
      const fMag = Math.sqrt(fx * fx + fy * fy + fz * fz)

      if (fMag > 0.001) {
        const scale = Math.min(stepSize, stepSize * 100 / fMag)
        state.positions[atom * 3] += fx * scale
        state.positions[atom * 3 + 1] += fy * scale
        state.positions[atom * 3 + 2] += fz * scale
      }
    }
  }

  // Restore velocities (scaled down to remove energy added by relaxation)
  for (const atom of affectedAtoms) {
    state.velocities[atom * 3] = originalVelocities[atom * 3] * 0.5
    state.velocities[atom * 3 + 1] = originalVelocities[atom * 3 + 1] * 0.5
    state.velocities[atom * 3 + 2] = originalVelocities[atom * 3 + 2] * 0.5
  }
}
