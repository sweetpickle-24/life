/**
 * Chemistry Engine - orchestrates reaction detection and execution
 */

import { SimulationState } from '../core/SimState'
import { NeighborGrid } from '../core/neighbor_grid'
import { SPECIES } from './species'
import { ReactionTemplate, getBimolecularReactions, getUnimolecularReactions } from './reactions'
import { findSpeciesMatches, findReactionSites, SpeciesMatch } from './matcher'
import { fullReactionProbability, shouldReact, calculateReactionProbability } from './kinetics'
import { applyReactionEnthalpy, hasEnoughEnergy, localTemperature } from './energetics'
import { rebuildAngleAndTorsionLists } from '../core/forces_bonded'
import { getBondOrderParams } from '../core/bond_order'

// Chemistry engine configuration
export interface ChemistryConfig {
  enabled: boolean
  allowRadicals: boolean
  reactionRateMultiplier: number  // scales all activation energies
  maxReactionsPerStep: number
  templateMode: boolean           // only allow template reactions
}

// Reaction event for logging
export interface ChemReactionEvent {
  templateId: string
  reactantSpecies: string[]
  productSpecies: string[]
  reactantAtoms: number[]
  productAtoms: number[]
  deltaH: number
  time: number
}

const DEFAULT_CONFIG: ChemistryConfig = {
  enabled: true,
  allowRadicals: true,
  reactionRateMultiplier: 1.0,
  maxReactionsPerStep: 3,
  templateMode: true
}

/**
 * Main chemistry engine class
 */
export class ChemistryEngine {
  private config: ChemistryConfig
  private reactionLog: ChemReactionEvent[] = []
  
  constructor(config: Partial<ChemistryConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }
  
  /**
   * Update chemistry configuration
   */
  setConfig(config: Partial<ChemistryConfig>): void {
    this.config = { ...this.config, ...config }
  }
  
  /**
   * Get reaction log
   */
  getReactionLog(): ChemReactionEvent[] {
    return this.reactionLog
  }
  
  /**
   * Clear reaction log
   */
  clearLog(): void {
    this.reactionLog = []
  }
  
  /**
   * Run one chemistry step
   * Called periodically from physics worker (not every physics step)
   */
  step(
    state: SimulationState,
    grid: NeighborGrid,
    temperature: number,
    dt: number
  ): ChemReactionEvent[] {
    if (!this.config.enabled) return []
    
    const events: ChemReactionEvent[] = []
    let reactionsThisStep = 0
    
    // 1. Try bimolecular reactions (A + B -> products)
    const bimolecular = getBimolecularReactions()
    for (const reaction of bimolecular) {
      if (reactionsThisStep >= this.config.maxReactionsPerStep) break
      
      const executed = this.tryBimolecularReaction(state, grid, reaction, temperature, dt)
      if (executed) {
        events.push(executed)
        reactionsThisStep++
      }
    }
    
    // 2. Try unimolecular reactions (A -> products, dissociation)
    const unimolecular = getUnimolecularReactions()
    for (const reaction of unimolecular) {
      if (reactionsThisStep >= this.config.maxReactionsPerStep) break
      
      const executed = this.tryUnimolecularReaction(state, reaction, temperature, dt)
      if (executed) {
        events.push(executed)
        reactionsThisStep++
      }
    }
    
    // 3. Rebuild angle/torsion lists if any reactions occurred
    if (events.length > 0) {
      rebuildAngleAndTorsionLists(state)
    }
    
    // Add to log
    this.reactionLog.push(...events)
    if (this.reactionLog.length > 200) {
      this.reactionLog = this.reactionLog.slice(-200)
    }
    
    return events
  }
  
  /**
   * Try to execute a bimolecular reaction
   */
  private tryBimolecularReaction(
    state: SimulationState,
    _grid: NeighborGrid,
    reaction: ReactionTemplate,
    temperature: number,
    dt: number
  ): ChemReactionEvent | null {
    const [r1Id, r2Id] = reaction.reactants
    const maxDist = reaction.maxDistance ?? 5.0
    
    // Find reaction sites
    const sites = findReactionSites(state, r1Id, r2Id, maxDist)
    if (sites.length === 0) return null
    
    // Shuffle to avoid bias
    sites.sort(() => Math.random() - 0.5)
    
    for (const site of sites) {
      // Calculate reaction probability
      const prob = fullReactionProbability(
        reaction,
        temperature * this.config.reactionRateMultiplier,
        dt,
        site.distance,
        site.relativeVelocity
      )
      
      if (!shouldReact(prob)) continue
      
      // Check radical constraints
      if (!this.config.allowRadicals) {
        const producesRadical = reaction.products.some(p => SPECIES[p]?.isRadical)
        if (producesRadical) continue
      }
      
      // Execute reaction
      const event = this.executeBimolecularReaction(state, reaction, site)
      if (event) {
        event.time = state.simTime
        return event
      }
    }
    
    return null
  }
  
  /**
   * Try to execute a unimolecular reaction (dissociation)
   */
  private tryUnimolecularReaction(
    state: SimulationState,
    reaction: ReactionTemplate,
    temperature: number,
    dt: number
  ): ChemReactionEvent | null {
    const reactantId = reaction.reactants[0]
    const pattern = SPECIES[reactantId]
    if (!pattern) return null
    
    // Find all instances of this species
    const matches = findSpeciesMatches(state, pattern)
    if (matches.length === 0) return null
    
    // Shuffle
    matches.sort(() => Math.random() - 0.5)
    
    for (const match of matches) {
      // Check if there's enough local energy for endothermic reactions
      if (reaction.deltaH > 0) {
        if (!hasEnoughEnergy(state, match.atomIndices, reaction.deltaH)) {
          continue
        }
      }
      
      // Calculate probability (use local temperature if significantly different)
      const localTemp = localTemperature(state, match.atomIndices)
      const effectiveTemp = (temperature + localTemp) / 2
      
      const prob = calculateReactionProbability(
        reaction,
        effectiveTemp * this.config.reactionRateMultiplier,
        dt
      )
      
      if (!shouldReact(prob)) continue
      
      // Check radical constraints
      if (!this.config.allowRadicals) {
        const producesRadical = reaction.products.some(p => SPECIES[p]?.isRadical)
        if (producesRadical) continue
      }
      
      // Execute reaction
      const event = this.executeUnimolecularReaction(state, reaction, match)
      if (event) {
        event.time = state.simTime
        return event
      }
    }
    
    return null
  }
  
  /**
   * Execute a bimolecular reaction
   */
  private executeBimolecularReaction(
    state: SimulationState,
    reaction: ReactionTemplate,
    site: { reactant1: SpeciesMatch; reactant2: SpeciesMatch; distance: number }
  ): ChemReactionEvent | null {
    const allReactantAtoms = [
      ...site.reactant1.atomIndices,
      ...site.reactant2.atomIndices
    ]
    
    // Remove existing bonds between reactant atoms (if any)
    // Then create new bonds according to product topology
    
    // For simplicity, handle common cases directly
    const productIds = reaction.products
    
    if (productIds.length === 1) {
      // Association: A + B -> AB
      // Create bond between closest atoms from each reactant
      const { i, j } = findClosestAtomPair(
        state, 
        site.reactant1.atomIndices, 
        site.reactant2.atomIndices
      )
      
      const zi = state.elementIds[i]
      const zj = state.elementIds[j]
      const params = getBondOrderParams(zi, zj)
      
      if (params && !state.areBonded(i, j)) {
        state.addBond(i, j, { r0: params.r0, k: params.De * 100, order: 1 })
      }
    } else if (productIds.length === 2) {
      // Exchange reaction or abstraction: A + BC -> AB + C
      // This is more complex - need to break one bond and form another
      // For now, handle specific cases or use heuristics
      
      // Find the bond to break and bond to form based on product patterns
      this.handleExchangeReaction(state, reaction, site.reactant1, site.reactant2)
    }
    
    // Apply enthalpy change
    applyReactionEnthalpy(state, allReactantAtoms, reaction.deltaH)
    
    return {
      templateId: reaction.id,
      reactantSpecies: reaction.reactants,
      productSpecies: reaction.products,
      reactantAtoms: allReactantAtoms,
      productAtoms: allReactantAtoms, // same atoms, different topology
      deltaH: reaction.deltaH,
      time: 0
    }
  }
  
  /**
   * Execute a unimolecular reaction (dissociation)
   */
  private executeUnimolecularReaction(
    state: SimulationState,
    reaction: ReactionTemplate,
    match: SpeciesMatch
  ): ChemReactionEvent | null {
    // For dissociation: break one or more bonds
    // Identify which bonds to break based on products
    
    if (match.atomIndices.length < 2) return null
    
    // Find the weakest bond (or any bond for simple dissociation)
    const atoms = match.atomIndices
    let bondToBreak: [number, number] | null = null
    
    for (let i = 0; i < atoms.length; i++) {
      for (let j = i + 1; j < atoms.length; j++) {
        if (state.areBonded(atoms[i], atoms[j])) {
          bondToBreak = [atoms[i], atoms[j]]
          break
        }
      }
      if (bondToBreak) break
    }
    
    if (!bondToBreak) return null
    
    // Break the bond
    state.removeBond(bondToBreak[0], bondToBreak[1])
    
    // Apply enthalpy (add kinetic energy for endothermic dissociation)
    applyReactionEnthalpy(state, atoms, reaction.deltaH)
    
    return {
      templateId: reaction.id,
      reactantSpecies: reaction.reactants,
      productSpecies: reaction.products,
      reactantAtoms: atoms,
      productAtoms: atoms,
      deltaH: reaction.deltaH,
      time: 0
    }
  }
  
  /**
   * Handle exchange reactions (A + BC -> AB + C)
   */
  private handleExchangeReaction(
    state: SimulationState,
    _reaction: ReactionTemplate,
    reactant1: SpeciesMatch,
    reactant2: SpeciesMatch
  ): void {
    // Find the atom from reactant1 that will bond with reactant2
    // and the atom in reactant2 that will be released
    
    // For now, use a simple heuristic:
    // - Find closest atoms between reactants
    // - If one is already bonded, break that bond
    // - Form new bond between closest unbonded pair
    
    const { i, j } = findClosestAtomPair(
      state,
      reactant1.atomIndices,
      reactant2.atomIndices
    )
    
    // Find what j is bonded to and break one of those bonds
    const jBonds = state.getBondedAtoms(j)
    if (jBonds.length > 0) {
      // Break the bond to the first non-i atom
      const toBreak = jBonds.find(b => b !== i && !reactant1.atomIndices.includes(b))
      if (toBreak !== undefined) {
        state.removeBond(j, toBreak)
      }
    }
    
    // Form bond between i and j if not already bonded
    if (!state.areBonded(i, j)) {
      const zi = state.elementIds[i]
      const zj = state.elementIds[j]
      const params = getBondOrderParams(zi, zj)
      
      if (params) {
        state.addBond(i, j, { r0: params.r0, k: params.De * 100, order: 1 })
      }
    }
  }
}

/**
 * Find the closest pair of atoms between two sets
 */
function findClosestAtomPair(
  state: SimulationState,
  set1: number[],
  set2: number[]
): { i: number; j: number; distance: number } {
  let minDist = Infinity
  let bestI = set1[0]
  let bestJ = set2[0]
  
  for (const i of set1) {
    for (const j of set2) {
      const dx = state.positions[j * 3] - state.positions[i * 3]
      const dy = state.positions[j * 3 + 1] - state.positions[i * 3 + 1]
      const dz = state.positions[j * 3 + 2] - state.positions[i * 3 + 2]
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
      
      if (dist < minDist) {
        minDist = dist
        bestI = i
        bestJ = j
      }
    }
  }
  
  return { i: bestI, j: bestJ, distance: minDist }
}
