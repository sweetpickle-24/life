import { describe, it, expect, beforeEach } from 'vitest'
import { SimulationState, SimulationConfig } from './SimState'
import { integratePositions, integrateVelocities } from './integrator'

describe('Velocity Verlet Integrator', () => {
  let state: SimulationState
  const config: SimulationConfig = {
    boxSize: 100,
    dt: 0.01,
    targetTemp: 300,
    ljCutoff: 10,
    coulombCutoff: 12,
    dampingFactor: 0
  }

  beforeEach(() => {
    state = new SimulationState(config)
  })

  it('should update positions based on velocities and forces', () => {
    // Add a particle
    state.n = 1
    state.positions[0] = 0
    state.positions[1] = 0
    state.positions[2] = 0
    state.velocities[0] = 1
    state.velocities[1] = 0
    state.velocities[2] = 0
    state.forces[0] = 0
    state.forces[1] = 0
    state.forces[2] = 0
    state.masses[0] = 1

    integratePositions(state)

    // Position should move in x direction
    expect(state.positions[0]).toBeGreaterThan(0)
    expect(state.positions[1]).toBe(0)
    expect(state.positions[2]).toBe(0)
  })

  it('should conserve energy for free particle (no forces)', () => {
    state.n = 1
    state.positions[0] = 0
    state.positions[1] = 0
    state.positions[2] = 0
    state.velocities[0] = 5
    state.velocities[1] = 3
    state.velocities[2] = 2
    state.forces[0] = 0
    state.forces[1] = 0
    state.forces[2] = 0
    state.masses[0] = 2

    const initialKE = 0.5 * state.masses[0] * (
      state.velocities[0] ** 2 + 
      state.velocities[1] ** 2 + 
      state.velocities[2] ** 2
    )

    // Run several steps
    for (let i = 0; i < 100; i++) {
      integratePositions(state)
      integrateVelocities(state)
    }

    const finalKE = 0.5 * state.masses[0] * (
      state.velocities[0] ** 2 + 
      state.velocities[1] ** 2 + 
      state.velocities[2] ** 2
    )

    // Energy should be conserved (within floating point tolerance)
    expect(finalKE).toBeCloseTo(initialKE, 10)
  })

  it('should accelerate particle under constant force', () => {
    state.n = 1
    state.positions[0] = 0
    state.positions[1] = 0
    state.positions[2] = 0
    state.velocities[0] = 0
    state.velocities[1] = 0
    state.velocities[2] = 0
    state.masses[0] = 1
    
    // Constant force in x direction
    const force = 10

    // Run one step
    state.forces[0] = force
    state.forces[1] = 0
    state.forces[2] = 0
    integratePositions(state)
    
    state.forces[0] = force
    integrateVelocities(state)

    // Velocity should increase
    expect(state.velocities[0]).toBeGreaterThan(0)
    
    // For constant force: v = a*t = (F/m)*dt
    const expectedVelocity = force * config.dt
    expect(state.velocities[0]).toBeCloseTo(expectedVelocity, 5)
  })

  it('should reflect off hard boundaries', () => {
    state.n = 1
    state.masses[0] = 1
    state.forces[0] = 0
    state.forces[1] = 0
    state.forces[2] = 0

    // Put particle near +X wall and send it outward
    state.positions[0] = config.boxSize - 0.001
    state.positions[1] = 0
    state.positions[2] = 0
    state.velocities[0] = 10
    state.velocities[1] = 0
    state.velocities[2] = 0

    integratePositions(state)

    // Must be inside bounds and X velocity flipped
    expect(state.positions[0]).toBeLessThanOrEqual(config.boxSize)
    expect(state.positions[0]).toBeGreaterThanOrEqual(-config.boxSize)
    expect(state.velocities[0]).toBeLessThan(0)
  })
})
