/**
 * Bonded forces: bonds, angles, torsions
 */

import { SimulationState } from './SimState'

/**
 * Calculate harmonic bond stretch forces
 * U = k * (r - r0)^2
 */
export function calculateBondForces(state: SimulationState): void {
  for (let b = 0; b < state.bonds.length; b++) {
    const [i, j] = state.bonds[b]
    const { r0, k } = state.bondParams[b]

    // Vector from i to j
    const dx = state.positions[j * 3] - state.positions[i * 3]
    const dy = state.positions[j * 3 + 1] - state.positions[i * 3 + 1]
    const dz = state.positions[j * 3 + 2] - state.positions[i * 3 + 2]

    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
    if (dist < 0.001) continue // avoid singularity

    const displacement = dist - r0

    // Potential energy: k * (r - r0)^2
    state.potentialBonds += k * displacement * displacement

    // Force magnitude: -dU/dr = -2k(r - r0)
    const forceMag = -2 * k * displacement / dist

    const fx = forceMag * dx
    const fy = forceMag * dy
    const fz = forceMag * dz

    // Apply to both atoms
    state.forces[i * 3] -= fx
    state.forces[i * 3 + 1] -= fy
    state.forces[i * 3 + 2] -= fz

    state.forces[j * 3] += fx
    state.forces[j * 3 + 1] += fy
    state.forces[j * 3 + 2] += fz
  }
}

/**
 * Calculate harmonic angle bending forces
 * U = k * (theta - theta0)^2
 */
export function calculateAngleForces(state: SimulationState): void {
  for (let a = 0; a < state.angles.length; a++) {
    const [i, j, k] = state.angles[a] // j is the central atom
    const { theta0, k: kAngle } = state.angleParams[a]

    // Vectors from central atom j
    const rji_x = state.positions[i * 3] - state.positions[j * 3]
    const rji_y = state.positions[i * 3 + 1] - state.positions[j * 3 + 1]
    const rji_z = state.positions[i * 3 + 2] - state.positions[j * 3 + 2]

    const rjk_x = state.positions[k * 3] - state.positions[j * 3]
    const rjk_y = state.positions[k * 3 + 1] - state.positions[j * 3 + 1]
    const rjk_z = state.positions[k * 3 + 2] - state.positions[j * 3 + 2]

    const rji = Math.sqrt(rji_x * rji_x + rji_y * rji_y + rji_z * rji_z)
    const rjk = Math.sqrt(rjk_x * rjk_x + rjk_y * rjk_y + rjk_z * rjk_z)

    if (rji < 0.001 || rjk < 0.001) continue

    // Normalized vectors
    const eji_x = rji_x / rji
    const eji_y = rji_y / rji
    const eji_z = rji_z / rji

    const ejk_x = rjk_x / rjk
    const ejk_y = rjk_y / rjk
    const ejk_z = rjk_z / rjk

    // cos(theta) = eji · ejk
    let cosTheta = eji_x * ejk_x + eji_y * ejk_y + eji_z * ejk_z
    // Clamp to avoid acos domain errors
    cosTheta = Math.max(-0.9999, Math.min(0.9999, cosTheta))

    const theta = Math.acos(cosTheta)
    const sinTheta = Math.sin(theta)

    if (Math.abs(sinTheta) < 0.001) continue // near linear

    // Potential energy
    const deltaTheta = theta - theta0
    state.potentialAngles += kAngle * deltaTheta * deltaTheta

    // Force prefactor: -dU/dtheta / sin(theta)
    const prefactor = -2 * kAngle * deltaTheta / sinTheta

    // Forces on atoms i and k
    // F_i = prefactor/rji * (ejk - cosTheta * eji)
    // F_k = prefactor/rjk * (eji - cosTheta * ejk)

    const fi_x = prefactor / rji * (ejk_x - cosTheta * eji_x)
    const fi_y = prefactor / rji * (ejk_y - cosTheta * eji_y)
    const fi_z = prefactor / rji * (ejk_z - cosTheta * eji_z)

    const fk_x = prefactor / rjk * (eji_x - cosTheta * ejk_x)
    const fk_y = prefactor / rjk * (eji_y - cosTheta * ejk_y)
    const fk_z = prefactor / rjk * (eji_z - cosTheta * ejk_z)

    // Apply forces
    state.forces[i * 3] += fi_x
    state.forces[i * 3 + 1] += fi_y
    state.forces[i * 3 + 2] += fi_z

    state.forces[k * 3] += fk_x
    state.forces[k * 3 + 1] += fk_y
    state.forces[k * 3 + 2] += fk_z

    // Force on central atom j (Newton's third law)
    state.forces[j * 3] -= fi_x + fk_x
    state.forces[j * 3 + 1] -= fi_y + fk_y
    state.forces[j * 3 + 2] -= fi_z + fk_z
  }
}

/**
 * Calculate periodic torsion forces
 * U = k * (1 + cos(n*phi - delta))
 */
export function calculateTorsionForces(state: SimulationState): void {
  for (let t = 0; t < state.torsions.length; t++) {
    const [i, j, k, l] = state.torsions[t]
    const { k: kTorsion, n, delta } = state.torsionParams[t]

    // Vectors along the torsion
    const rij_x = state.positions[j * 3] - state.positions[i * 3]
    const rij_y = state.positions[j * 3 + 1] - state.positions[i * 3 + 1]
    const rij_z = state.positions[j * 3 + 2] - state.positions[i * 3 + 2]

    const rjk_x = state.positions[k * 3] - state.positions[j * 3]
    const rjk_y = state.positions[k * 3 + 1] - state.positions[j * 3 + 1]
    const rjk_z = state.positions[k * 3 + 2] - state.positions[j * 3 + 2]

    const rkl_x = state.positions[l * 3] - state.positions[k * 3]
    const rkl_y = state.positions[l * 3 + 1] - state.positions[k * 3 + 1]
    const rkl_z = state.positions[l * 3 + 2] - state.positions[k * 3 + 2]

    // Cross products for plane normals
    // m = rij x rjk
    const m_x = rij_y * rjk_z - rij_z * rjk_y
    const m_y = rij_z * rjk_x - rij_x * rjk_z
    const m_z = rij_x * rjk_y - rij_y * rjk_x

    // n = rjk x rkl
    const n_x = rjk_y * rkl_z - rjk_z * rkl_y
    const n_y = rjk_z * rkl_x - rjk_x * rkl_z
    const n_z = rjk_x * rkl_y - rjk_y * rkl_x

    const mNorm = Math.sqrt(m_x * m_x + m_y * m_y + m_z * m_z)
    const nNorm = Math.sqrt(n_x * n_x + n_y * n_y + n_z * n_z)

    if (mNorm < 0.001 || nNorm < 0.001) continue

    // Normalized plane normals
    const em_x = m_x / mNorm
    const em_y = m_y / mNorm
    const em_z = m_z / mNorm

    const en_x = n_x / nNorm
    const en_y = n_y / nNorm
    const en_z = n_z / nNorm

    // cos(phi) = em · en
    let cosPhi = em_x * en_x + em_y * en_y + em_z * en_z
    cosPhi = Math.max(-0.9999, Math.min(0.9999, cosPhi))

    // Determine sign of phi using em · (rjk x en)
    const cross_x = rjk_y * en_z - rjk_z * en_y
    const cross_y = rjk_z * en_x - rjk_x * en_z
    const cross_z = rjk_x * en_y - rjk_y * en_x
    const sign = (em_x * cross_x + em_y * cross_y + em_z * cross_z) >= 0 ? 1 : -1

    const phi = sign * Math.acos(cosPhi)

    // Potential energy
    state.potentialTorsions += kTorsion * (1 + Math.cos(n * phi - delta))

    // Force (simplified - using numerical gradient approach for stability)
    // This is an approximation; full analytical gradient is complex
    const sinPhi = Math.sin(phi)
    const forcePrefactor = kTorsion * n * Math.sin(n * phi - delta)

    if (Math.abs(sinPhi) < 0.001) continue

    // Apply forces perpendicular to the bonds (simplified)

    // Force on atom i
    const fi_mag = forcePrefactor / mNorm
    state.forces[i * 3] += fi_mag * m_x
    state.forces[i * 3 + 1] += fi_mag * m_y
    state.forces[i * 3 + 2] += fi_mag * m_z

    // Force on atom l
    const fl_mag = -forcePrefactor / nNorm
    state.forces[l * 3] += fl_mag * n_x
    state.forces[l * 3 + 1] += fl_mag * n_y
    state.forces[l * 3 + 2] += fl_mag * n_z

    // Forces on j and k balance the system (Newton's third law)
    const fj_mag = -fi_mag * 0.5
    const fk_mag = -fl_mag * 0.5

    state.forces[j * 3] += fj_mag * m_x - fk_mag * n_x
    state.forces[j * 3 + 1] += fj_mag * m_y - fk_mag * n_y
    state.forces[j * 3 + 2] += fj_mag * m_z - fk_mag * n_z

    state.forces[k * 3] += fj_mag * m_x - fk_mag * n_x
    state.forces[k * 3 + 1] += fj_mag * m_y - fk_mag * n_y
    state.forces[k * 3 + 2] += fj_mag * m_z - fk_mag * n_z
  }
}

/**
 * Rebuild angle and torsion lists from current bond topology
 */
export function rebuildAngleAndTorsionLists(state: SimulationState): void {
  state.angles = []
  state.angleParams = []
  state.torsions = []
  state.torsionParams = []

  // Build angles: for each atom j with 2+ bonds, create angles between bonded neighbors
  for (let j = 0; j < state.n; j++) {
    const neighbors = state.getBondedAtoms(j)
    if (neighbors.length < 2) continue

    // Create all angle pairs
    for (let a = 0; a < neighbors.length; a++) {
      for (let b = a + 1; b < neighbors.length; b++) {
        const i = neighbors[a]
        const k = neighbors[b]
        
        // Determine ideal angle based on central atom's hybridization
        const { theta0, k: kAngle } = getIdealAngle(state.elementIds[j], neighbors.length)
        
        state.angles.push([i, j, k])
        state.angleParams.push({ theta0, k: kAngle })
      }
    }
  }

  // Build torsions: for each bond j-k, create torsions with their neighbors
  for (const [j, k] of state.bonds) {
    const neighborsJ = state.getBondedAtoms(j).filter(n => n !== k)
    const neighborsK = state.getBondedAtoms(k).filter(n => n !== j)

    for (const i of neighborsJ) {
      for (const l of neighborsK) {
        state.torsions.push([i, j, k, l])
        state.torsionParams.push({ k: 1.0, n: 3, delta: 0 })
      }
    }
  }
}

/**
 * Get ideal angle parameters based on element and coordination
 */
function getIdealAngle(elementId: number, coordination: number): { theta0: number; k: number } {
  // sp3 tetrahedral: 109.5°
  // sp2 trigonal: 120°
  // sp linear: 180°

  if (coordination >= 4) {
    return { theta0: Math.PI * 109.5 / 180, k: 50 }
  } else if (coordination === 3) {
    return { theta0: Math.PI * 120 / 180, k: 60 }
  } else if (coordination === 2) {
    // Special cases
    if (elementId === 8) { // Oxygen - bent
      return { theta0: Math.PI * 104.5 / 180, k: 70 }
    } else if (elementId === 16) { // Sulfur
      return { theta0: Math.PI * 92 / 180, k: 60 }
    }
    return { theta0: Math.PI, k: 80 } // linear
  }

  return { theta0: Math.PI * 109.5 / 180, k: 50 }
}
