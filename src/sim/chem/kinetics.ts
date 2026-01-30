/**
 * Kinetics module - Arrhenius-based reaction rate calculations
 */

import { ReactionTemplate } from './reactions'

// Reduced units: kB = 1
const KB = 1.0

/**
 * Calculate Arrhenius rate constant
 * k = A * exp(-Ea / (kB * T))
 */
export function calculateRateConstant(
  reaction: ReactionTemplate,
  temperature: number
): number {
  if (temperature <= 0) return 0
  
  const exponent = -reaction.activationEnergy / (KB * temperature)
  
  // Cap exponent to prevent numerical issues
  if (exponent < -50) return reaction.preExponential
  if (exponent > 50) return 0
  
  return reaction.preExponential * Math.exp(exponent)
}

/**
 * Calculate probability of reaction occurring in one timestep
 * P = 1 - exp(-k * dt)
 * 
 * For rare events (small k*dt), this is approximately k*dt
 */
export function calculateReactionProbability(
  reaction: ReactionTemplate,
  temperature: number,
  dt: number
): number {
  const k = calculateRateConstant(reaction, temperature)
  const kdt = k * dt
  
  // For very small rates, use linear approximation
  if (kdt < 0.001) return kdt
  
  // For larger rates, use exact formula
  if (kdt > 10) return 1.0  // saturates at 1
  
  return 1 - Math.exp(-kdt)
}

/**
 * Calculate collision probability modifier based on distance and velocity
 * Reactions are more likely when:
 * - Reactants are close (within reaction radius)
 * - Reactants are approaching each other
 */
export function collisionFactor(
  distance: number,
  maxDistance: number,
  relativeVelocity: number,
  requireApproaching: boolean
): number {
  // Distance factor: 1 at r=0, 0 at r=maxDistance
  if (distance >= maxDistance) return 0
  const distFactor = 1 - (distance / maxDistance) ** 2
  
  // Velocity factor: higher probability when approaching
  let velFactor = 1.0
  if (requireApproaching) {
    // relativeVelocity < 0 means approaching
    if (relativeVelocity > 0) {
      // Moving apart - reduce probability
      velFactor = Math.exp(-relativeVelocity * 0.5)
    } else {
      // Approaching - increase probability
      velFactor = 1 + Math.min(Math.abs(relativeVelocity) * 0.2, 1.0)
    }
  }
  
  return distFactor * velFactor
}

/**
 * Full reaction probability combining kinetics and collision factors
 * Clamped to [0, 1]
 */
export function fullReactionProbability(
  reaction: ReactionTemplate,
  temperature: number,
  dt: number,
  distance: number,
  relativeVelocity: number
): number {
  const baseProb = calculateReactionProbability(reaction, temperature, dt)
  const maxDist = reaction.maxDistance ?? 5.0
  const collisionMod = collisionFactor(
    distance, 
    maxDist, 
    relativeVelocity, 
    reaction.requireApproaching ?? false
  )
  
  return Math.min(1, baseProb * collisionMod)
}

/**
 * Decide if a reaction should occur (stochastic)
 */
export function shouldReact(probability: number): boolean {
  return Math.random() < probability
}

/**
 * Scale activation energy by a factor (for reaction rate control)
 */
export function scaleActivationEnergy(
  reaction: ReactionTemplate,
  scaleFactor: number
): ReactionTemplate {
  return {
    ...reaction,
    activationEnergy: reaction.activationEnergy * scaleFactor
  }
}
