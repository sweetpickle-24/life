/**
 * Langevin thermostat for temperature control
 */

import { SimulationState } from './SimState'

/**
 * Apply Langevin thermostat
 * Adds friction and random noise to maintain target temperature
 */
export function applyLangevinThermostat(state: SimulationState): void {
  const dt = state.config.dt
  const targetTemp = state.config.targetTemp
  const gamma = state.config.dampingFactor // friction coefficient
  const kB = 0.00198720425 // kcal/(mol·K)

  for (let i = 0; i < state.n; i++) {
    const mass = state.masses[i]
    
    // Friction force: -gamma * m * v
    // Random force: sqrt(2 * gamma * kB * T * m / dt) * eta
    // where eta is Gaussian random with mean 0, variance 1

    const frictionCoeff = gamma * mass
    const randomCoeff = Math.sqrt(2 * gamma * kB * targetTemp * mass / dt)

    for (let d = 0; d < 3; d++) {
      const idx = i * 3 + d
      
      // Friction
      state.forces[idx] -= frictionCoeff * state.velocities[idx]
      
      // Random thermal force
      state.forces[idx] += randomCoeff * gaussianRandom()
    }
  }
}

/**
 * Velocity rescaling thermostat (alternative, simpler)
 * Rescales velocities to match target temperature
 */
export function applyVelocityRescaling(state: SimulationState, tau: number = 0.1): void {
  const currentTemp = state.getTemperature()
  const targetTemp = state.config.targetTemp

  if (currentTemp < 0.01) return // avoid division by zero

  // Berendsen-style scaling
  const dt = state.config.dt
  const scale = Math.sqrt(1 + (dt / tau) * (targetTemp / currentTemp - 1))

  for (let i = 0; i < state.n; i++) {
    state.velocities[i * 3] *= scale
    state.velocities[i * 3 + 1] *= scale
    state.velocities[i * 3 + 2] *= scale
  }
}

/**
 * Initialize velocities from Maxwell-Boltzmann distribution
 */
export function initializeVelocities(state: SimulationState): void {
  const kB = 0.00198720425 // kcal/(mol·K)
  const targetTemp = state.config.targetTemp

  for (let i = 0; i < state.n; i++) {
    const sigma = Math.sqrt(kB * targetTemp / state.masses[i])
    
    state.velocities[i * 3] = gaussianRandom() * sigma
    state.velocities[i * 3 + 1] = gaussianRandom() * sigma
    state.velocities[i * 3 + 2] = gaussianRandom() * sigma
  }
}

// Box-Muller transform for Gaussian random numbers
function gaussianRandom(): number {
  let u = 0, v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
}
