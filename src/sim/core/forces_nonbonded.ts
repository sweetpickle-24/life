/**
 * Non-bonded forces: Lennard-Jones and Coulomb
 */

import { SimulationState } from './SimState'
import { NeighborGrid } from './neighbor_grid'

/**
 * Calculate Lennard-Jones forces between all non-bonded pairs
 * Uses Lorentz-Berthelot mixing rules
 */
export function calculateLJForces(
  state: SimulationState, 
  grid: NeighborGrid
): void {
  const cutoff = state.config.ljCutoff
  const cutoffSq = cutoff * cutoff

  grid.forEachPair(
    state.positions, 
    state.n, 
    cutoffSq,
    (i, j, dx, dy, dz, distSq) => {
      // Skip bonded pairs - they use bond forces instead
      if (state.areBonded(i, j)) return

      // Lorentz-Berthelot mixing rules
      const sigmaI = state.sigmas[i]
      const sigmaJ = state.sigmas[j]
      const epsilonI = state.epsilons[i]
      const epsilonJ = state.epsilons[j]

      const sigma = (sigmaI + sigmaJ) * 0.5
      const epsilon = Math.sqrt(epsilonI * epsilonJ)

      // Avoid division by zero for very close atoms
      if (distSq < 0.01) distSq = 0.01

      const sigmaSq = sigma * sigma
      const sr2 = sigmaSq / distSq
      const sr6 = sr2 * sr2 * sr2
      const sr12 = sr6 * sr6

      // LJ potential: 4ε[(σ/r)^12 - (σ/r)^6]
      const potential = 4 * epsilon * (sr12 - sr6)
      state.potentialLJ += potential

      // LJ force magnitude: 24ε/r * [2(σ/r)^12 - (σ/r)^6]
      const dist = Math.sqrt(distSq)
      const forceMag = 24 * epsilon / dist * (2 * sr12 - sr6)

      // Force direction (from i to j, so positive forceMag means repulsion)
      const invDist = 1 / dist
      const fx = forceMag * dx * invDist
      const fy = forceMag * dy * invDist
      const fz = forceMag * dz * invDist

      // Apply Newton's third law
      state.forces[i * 3] -= fx
      state.forces[i * 3 + 1] -= fy
      state.forces[i * 3 + 2] -= fz

      state.forces[j * 3] += fx
      state.forces[j * 3 + 1] += fy
      state.forces[j * 3 + 2] += fz
    }
  )
}

/**
 * Calculate Coulomb forces with damped shifted force (DSF) method
 * This reduces artifacts at the cutoff compared to simple truncation
 */
export function calculateCoulombForces(
  state: SimulationState,
  grid: NeighborGrid
): void {
  const cutoff = state.config.coulombCutoff
  const cutoffSq = cutoff * cutoff
  
  // Coulomb constant in kcal·Å/(mol·e²)
  const kCoulomb = 332.0637

  // Damping parameter for DSF (Wolf method)
  const alpha = 0.2 // inverse screening length

  // Precompute cutoff terms for DSF
  const erfcAlphaRc = erfc(alpha * cutoff)
  const expTerm = Math.exp(-alpha * alpha * cutoff * cutoff)
  const DSF_shift = erfcAlphaRc / cutoff + 
                    2 * alpha * expTerm / Math.sqrt(Math.PI)

  grid.forEachPair(
    state.positions,
    state.n,
    cutoffSq,
    (i, j, dx, dy, dz, distSq) => {
      // Skip bonded pairs (1-2 interactions excluded)
      if (state.areBonded(i, j)) return

      const qi = state.charges[i]
      const qj = state.charges[j]

      // Skip if both charges are zero
      if (qi === 0 && qj === 0) return

      const dist = Math.sqrt(distSq)
      
      // DSF Coulomb potential
      const erfcAlphaR = erfc(alpha * dist)
      const expTermR = Math.exp(-alpha * alpha * distSq)
      
      const potential = kCoulomb * qi * qj * (
        erfcAlphaR / dist - 
        erfcAlphaRc / cutoff +
        DSF_shift * (dist - cutoff)
      )
      state.potentialCoulomb += potential

      // DSF Force
      const forceMag = kCoulomb * qi * qj * (
        erfcAlphaR / distSq +
        2 * alpha * expTermR / (dist * Math.sqrt(Math.PI)) -
        DSF_shift
      ) / dist

      const fx = forceMag * dx
      const fy = forceMag * dy
      const fz = forceMag * dz

      state.forces[i * 3] -= fx
      state.forces[i * 3 + 1] -= fy
      state.forces[i * 3 + 2] -= fz

      state.forces[j * 3] += fx
      state.forces[j * 3 + 1] += fy
      state.forces[j * 3 + 2] += fz
    }
  )
}

/**
 * Complementary error function approximation
 * Uses Horner's method for polynomial approximation
 */
function erfc(x: number): number {
  const a1 =  0.254829592
  const a2 = -0.284496736
  const a3 =  1.421413741
  const a4 = -1.453152027
  const a5 =  1.061405429
  const p  =  0.3275911

  const sign = x < 0 ? -1 : 1
  x = Math.abs(x)

  const t = 1.0 / (1.0 + p * x)
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x)

  return sign === 1 ? y : 2 - y
}
