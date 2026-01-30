/**
 * Chemistry module exports
 */

export { SPECIES, getStableSpecies, getRadicalSpecies } from './species'
export type { SpeciesPattern, AtomPattern, BondPattern } from './species'

export { REACTIONS, getEnabledReactions, getReactionsFor, getBimolecularReactions, getUnimolecularReactions } from './reactions'
export type { ReactionTemplate } from './reactions'

export { findSpeciesMatches, findReactionSites, classifyMolecules } from './matcher'
export type { SpeciesMatch, ReactionSiteMatch } from './matcher'

export { calculateRateConstant, calculateReactionProbability, fullReactionProbability, shouldReact, collisionFactor } from './kinetics'
export { applyReactionEnthalpy, hasEnoughEnergy, localTemperature, addThermalEnergy } from './energetics'

export { ChemistryEngine } from './engine'
export type { ChemistryConfig, ChemReactionEvent } from './engine'
