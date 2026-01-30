/**
 * Velocity Verlet integrator for molecular dynamics
 */

import { SimulationState } from './SimState'

/**
 * Velocity Verlet integration - first half step
 * Updates velocities by half step, then positions by full step
 */
export function integratePositions(state: SimulationState): void {
  const dt = state.config.dt
  const halfDt = dt * 0.5
  const boxSize = state.config.boxSize
  const n = state.n

  for (let i = 0; i < n; i++) {
    const idx = i * 3
    const invMass = 1 / state.masses[i]

    // Half step velocity update: v(t + dt/2) = v(t) + a(t) * dt/2
    state.velocities[idx] += state.forces[idx] * invMass * halfDt
    state.velocities[idx + 1] += state.forces[idx + 1] * invMass * halfDt
    state.velocities[idx + 2] += state.forces[idx + 2] * invMass * halfDt

    // Full step position update: x(t + dt) = x(t) + v(t + dt/2) * dt
    state.positions[idx] += state.velocities[idx] * dt
    state.positions[idx + 1] += state.velocities[idx + 1] * dt
    state.positions[idx + 2] += state.velocities[idx + 2] * dt

    // Hard reflective boundaries (cannot escape the box).
    // If an atom crosses a wall, reflect position back inside and flip
    // the corresponding velocity component (perfectly elastic).
    reflectInBox(state, idx, boxSize)
  }
}

/**
 * Velocity Verlet integration - second half step
 * Updates velocities using new forces
 */
export function integrateVelocities(state: SimulationState): void {
  const dt = state.config.dt
  const halfDt = dt * 0.5
  const n = state.n

  for (let i = 0; i < n; i++) {
    const idx = i * 3
    const invMass = 1 / state.masses[i]

    // Second half step velocity update: v(t + dt) = v(t + dt/2) + a(t + dt) * dt/2
    state.velocities[idx] += state.forces[idx] * invMass * halfDt
    state.velocities[idx + 1] += state.forces[idx + 1] * invMass * halfDt
    state.velocities[idx + 2] += state.forces[idx + 2] * invMass * halfDt
  }
}

/**
 * Apply soft wall boundary conditions
 * Pushes atoms back into box with a spring force
 */
export function applyBoundaryForces(state: SimulationState): void {
  const boxSize = state.config.boxSize
  const k = 10.0 // wall spring constant
  const n = state.n

  for (let i = 0; i < n; i++) {
    const idx = i * 3

    for (let d = 0; d < 3; d++) {
      const pos = state.positions[idx + d]
      
      if (pos > boxSize) {
        const penetration = pos - boxSize
        state.forces[idx + d] -= k * penetration
      } else if (pos < -boxSize) {
        const penetration = -boxSize - pos
        state.forces[idx + d] += k * penetration
      }
    }
  }
}

/**
 * Remove center of mass drift
 */
export function removeCOMDrift(state: SimulationState): void {
  if (state.n === 0) return

  let totalMass = 0
  let comVx = 0, comVy = 0, comVz = 0

  for (let i = 0; i < state.n; i++) {
    const m = state.masses[i]
    totalMass += m
    comVx += m * state.velocities[i * 3]
    comVy += m * state.velocities[i * 3 + 1]
    comVz += m * state.velocities[i * 3 + 2]
  }

  comVx /= totalMass
  comVy /= totalMass
  comVz /= totalMass

  for (let i = 0; i < state.n; i++) {
    state.velocities[i * 3] -= comVx
    state.velocities[i * 3 + 1] -= comVy
    state.velocities[i * 3 + 2] -= comVz
  }
}

function reflectInBox(state: SimulationState, idx: number, boxSize: number): void {
  // Handle extreme overshoot robustly (multiple wall crossings in one step)
  for (let d = 0; d < 3; d++) {
    let pos = state.positions[idx + d]
    let vel = state.velocities[idx + d]

    // Fast path: inside
    if (pos <= boxSize && pos >= -boxSize) continue

    // Reflect until inside
    while (pos > boxSize || pos < -boxSize) {
      if (pos > boxSize) {
        pos = 2 * boxSize - pos
        vel = -vel
      } else if (pos < -boxSize) {
        pos = -2 * boxSize - pos
        vel = -vel
      }
    }

    state.positions[idx + d] = pos
    state.velocities[idx + d] = vel
  }
}
