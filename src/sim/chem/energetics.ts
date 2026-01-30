/**
 * Energetics module - handle energy changes during reactions
 */

import { SimulationState } from '../core/SimState'

/**
 * Apply reaction enthalpy change to the system
 * 
 * For exothermic reactions (deltaH < 0): release energy as kinetic energy
 * For endothermic reactions (deltaH > 0): absorb energy from kinetic energy
 * 
 * Energy is distributed to the product atoms, conserving momentum
 */
export function applyReactionEnthalpy(
  state: SimulationState,
  productAtomIndices: number[],
  deltaH: number
): void {
  if (productAtomIndices.length === 0) return
  if (Math.abs(deltaH) < 0.001) return
  
  // Calculate total mass and center of mass velocity
  let totalMass = 0
  let comVx = 0, comVy = 0, comVz = 0
  
  for (const idx of productAtomIndices) {
    const mass = state.masses[idx]
    totalMass += mass
    comVx += state.velocities[idx * 3] * mass
    comVy += state.velocities[idx * 3 + 1] * mass
    comVz += state.velocities[idx * 3 + 2] * mass
  }
  
  comVx /= totalMass
  comVy /= totalMass
  comVz /= totalMass
  
  // Calculate current kinetic energy in COM frame
  let keRelative = 0
  for (const idx of productAtomIndices) {
    const mass = state.masses[idx]
    const dvx = state.velocities[idx * 3] - comVx
    const dvy = state.velocities[idx * 3 + 1] - comVy
    const dvz = state.velocities[idx * 3 + 2] - comVz
    keRelative += 0.5 * mass * (dvx * dvx + dvy * dvy + dvz * dvz)
  }
  
  // New relative KE after energy change
  // Exothermic: keNew = keOld + |deltaH| (add energy)
  // Endothermic: keNew = max(0, keOld - deltaH)
  let keNew: number
  if (deltaH < 0) {
    // Exothermic - release energy
    keNew = keRelative + Math.abs(deltaH)
  } else {
    // Endothermic - absorb energy
    keNew = Math.max(0.01, keRelative - deltaH)
  }
  
  // Scale factor for velocities in COM frame
  const scaleFactor = keRelative > 0.001 ? Math.sqrt(keNew / keRelative) : 1.0
  
  // Apply scaled velocities while preserving COM velocity
  for (const idx of productAtomIndices) {
    const dvx = state.velocities[idx * 3] - comVx
    const dvy = state.velocities[idx * 3 + 1] - comVy
    const dvz = state.velocities[idx * 3 + 2] - comVz
    
    state.velocities[idx * 3] = comVx + dvx * scaleFactor
    state.velocities[idx * 3 + 1] = comVy + dvy * scaleFactor
    state.velocities[idx * 3 + 2] = comVz + dvz * scaleFactor
  }
}

/**
 * Check if there's enough kinetic energy for an endothermic reaction
 */
export function hasEnoughEnergy(
  state: SimulationState,
  atomIndices: number[],
  requiredEnergy: number
): boolean {
  if (requiredEnergy <= 0) return true
  
  let ke = 0
  for (const idx of atomIndices) {
    const mass = state.masses[idx]
    const vx = state.velocities[idx * 3]
    const vy = state.velocities[idx * 3 + 1]
    const vz = state.velocities[idx * 3 + 2]
    ke += 0.5 * mass * (vx * vx + vy * vy + vz * vz)
  }
  
  return ke >= requiredEnergy * 0.5  // require at least 50% of deltaH as KE
}

/**
 * Calculate local temperature from atom kinetic energies
 */
export function localTemperature(
  state: SimulationState,
  atomIndices: number[]
): number {
  if (atomIndices.length === 0) return 0
  
  let ke = 0
  for (const idx of atomIndices) {
    const mass = state.masses[idx]
    const vx = state.velocities[idx * 3]
    const vy = state.velocities[idx * 3 + 1]
    const vz = state.velocities[idx * 3 + 2]
    ke += 0.5 * mass * (vx * vx + vy * vy + vz * vz)
  }
  
  // T = 2*KE / (3*N*kB), with kB = 1 in reduced units
  const dof = 3 * atomIndices.length
  return (2 * ke) / dof
}

/**
 * Add random thermal energy to atoms (e.g., after a dissociation)
 */
export function addThermalEnergy(
  state: SimulationState,
  atomIndices: number[],
  energy: number
): void {
  if (atomIndices.length === 0 || energy <= 0) return
  
  // Distribute energy equally among atoms
  const energyPerAtom = energy / atomIndices.length
  
  for (const idx of atomIndices) {
    const mass = state.masses[idx]
    const speed = Math.sqrt(2 * energyPerAtom / mass)
    
    // Random direction
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    
    const dvx = speed * Math.sin(phi) * Math.cos(theta)
    const dvy = speed * Math.sin(phi) * Math.sin(theta)
    const dvz = speed * Math.cos(phi)
    
    state.velocities[idx * 3] += dvx
    state.velocities[idx * 3 + 1] += dvy
    state.velocities[idx * 3 + 2] += dvz
  }
}
