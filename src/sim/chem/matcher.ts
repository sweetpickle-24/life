/**
 * Subgraph pattern matcher for finding species and reaction sites
 */

import { SimulationState } from '../core/SimState'
import { SPECIES, SpeciesPattern } from './species'

// Match result for a species
export interface SpeciesMatch {
  speciesId: string
  atomIndices: number[]       // simulation atom indices mapping to pattern
  centerOfMass: [number, number, number]
}

// Match result for a reaction site (bimolecular)
export interface ReactionSiteMatch {
  reactionId: string
  reactant1: SpeciesMatch
  reactant2: SpeciesMatch
  distance: number
  relativeVelocity: number    // along separation axis
}

/**
 * Find all instances of a species pattern in the simulation
 */
export function findSpeciesMatches(
  state: SimulationState,
  pattern: SpeciesPattern
): SpeciesMatch[] {
  const matches: SpeciesMatch[] = []
  
  if (pattern.atoms.length === 1) {
    // Atomic species: just find isolated atoms of that element
    return findAtomicSpecies(state, pattern)
  }
  
  // Molecular species: need subgraph matching
  // Start from first atom in pattern and try to match the full graph
  const targetElement = pattern.atoms[0].element
  
  for (let startAtom = 0; startAtom < state.n; startAtom++) {
    if (state.elementIds[startAtom] !== targetElement) continue
    
    // Try to match pattern starting from this atom
    const match = tryMatchPattern(state, pattern, startAtom)
    if (match) {
      // Check if this match is already found (different starting point, same molecule)
      const matchKey = [...match.atomIndices].sort().join('-')
      const isDuplicate = matches.some(m => 
        [...m.atomIndices].sort().join('-') === matchKey
      )
      if (!isDuplicate) {
        matches.push(match)
      }
    }
  }
  
  return matches
}

/**
 * Find isolated atoms (single-atom species)
 */
function findAtomicSpecies(
  state: SimulationState,
  pattern: SpeciesPattern
): SpeciesMatch[] {
  const matches: SpeciesMatch[] = []
  const targetElement = pattern.atoms[0].element
  const minBonds = pattern.atoms[0].minBonds ?? 0
  const maxBonds = pattern.atoms[0].maxBonds ?? 0
  
  for (let i = 0; i < state.n; i++) {
    if (state.elementIds[i] !== targetElement) continue
    
    const bondCount = state.bondCounts[i]
    if (bondCount < minBonds || bondCount > maxBonds) continue
    
    matches.push({
      speciesId: pattern.id,
      atomIndices: [i],
      centerOfMass: [
        state.positions[i * 3],
        state.positions[i * 3 + 1],
        state.positions[i * 3 + 2]
      ]
    })
  }
  
  return matches
}

/**
 * Try to match a pattern starting from a specific atom
 */
function tryMatchPattern(
  state: SimulationState,
  pattern: SpeciesPattern,
  startAtom: number
): SpeciesMatch | null {
  // mapping[patternIdx] = simAtomIdx
  const mapping: number[] = new Array(pattern.atoms.length).fill(-1)
  const used = new Set<number>()
  
  // Recursive backtracking matcher
  if (!matchAtom(state, pattern, 0, startAtom, mapping, used)) {
    return null
  }
  
  // Verify all bonds match
  for (const bond of pattern.bonds) {
    const simI = mapping[bond.from]
    const simJ = mapping[bond.to]
    
    if (!state.areBonded(simI, simJ)) {
      return null
    }
    
    // Check bond order if specified
    const bondData = state.getBond(simI, simJ)
    if (bondData && bond.order > 0) {
      // Allow some tolerance for bond order matching
      if (Math.abs(bondData.order - bond.order) > 0.5) {
        // Bond order doesn't match closely enough
        // For now, be lenient
      }
    }
  }
  
  // Calculate center of mass
  let comX = 0, comY = 0, comZ = 0, totalMass = 0
  for (const atomIdx of mapping) {
    const mass = state.masses[atomIdx]
    comX += state.positions[atomIdx * 3] * mass
    comY += state.positions[atomIdx * 3 + 1] * mass
    comZ += state.positions[atomIdx * 3 + 2] * mass
    totalMass += mass
  }
  
  return {
    speciesId: pattern.id,
    atomIndices: mapping,
    centerOfMass: [comX / totalMass, comY / totalMass, comZ / totalMass]
  }
}

/**
 * Recursive atom matching with backtracking
 */
function matchAtom(
  state: SimulationState,
  pattern: SpeciesPattern,
  patternIdx: number,
  simAtom: number,
  mapping: number[],
  used: Set<number>
): boolean {
  const atomPattern = pattern.atoms[patternIdx]
  
  // Check element match
  if (atomPattern.element !== 0 && state.elementIds[simAtom] !== atomPattern.element) {
    return false
  }
  
  // Check bond count constraints
  const bondCount = state.bondCounts[simAtom]
  if (atomPattern.minBonds !== undefined && bondCount < atomPattern.minBonds) {
    return false
  }
  if (atomPattern.maxBonds !== undefined && bondCount > atomPattern.maxBonds) {
    return false
  }
  
  // Check if already used
  if (used.has(simAtom)) {
    return false
  }
  
  // Assign this mapping
  mapping[patternIdx] = simAtom
  used.add(simAtom)
  
  // If this is the last atom in pattern, we're done
  if (patternIdx === pattern.atoms.length - 1) {
    return true
  }
  
  // Find next atom to match based on bond connectivity in pattern
  const nextPatternIdx = patternIdx + 1
  const nextAtomPattern = pattern.atoms[nextPatternIdx]
  
  // Find bonds from already-matched atoms to this next pattern atom
  const bondsToNext = pattern.bonds.filter(b => 
    (b.to === nextPatternIdx && mapping[b.from] !== -1) ||
    (b.from === nextPatternIdx && mapping[b.to] !== -1)
  )
  
  if (bondsToNext.length > 0) {
    // Next atom must be bonded to one of the already-matched atoms
    const mustBeBondedTo = bondsToNext.map(b => 
      b.to === nextPatternIdx ? mapping[b.from] : mapping[b.to]
    )
    
    // Get candidates: atoms bonded to required atom(s) with correct element
    const candidates: number[] = []
    for (const reqAtom of mustBeBondedTo) {
      for (const neighbor of state.getBondedAtoms(reqAtom)) {
        if (used.has(neighbor)) continue
        if (nextAtomPattern.element !== 0 && state.elementIds[neighbor] !== nextAtomPattern.element) continue
        if (!candidates.includes(neighbor)) {
          candidates.push(neighbor)
        }
      }
    }
    
    // Try each candidate
    for (const candidate of candidates) {
      // Check that candidate is bonded to ALL required atoms
      const bondedToAll = mustBeBondedTo.every(req => state.areBonded(req, candidate))
      if (!bondedToAll) continue
      
      if (matchAtom(state, pattern, nextPatternIdx, candidate, mapping, used)) {
        return true
      }
    }
    
    // No candidate worked - backtrack
    mapping[patternIdx] = -1
    used.delete(simAtom)
    return false
  } else {
    // Next atom has no bond constraint yet - search all atoms
    for (let candidate = 0; candidate < state.n; candidate++) {
      if (used.has(candidate)) continue
      if (nextAtomPattern.element !== 0 && state.elementIds[candidate] !== nextAtomPattern.element) continue
      
      if (matchAtom(state, pattern, nextPatternIdx, candidate, mapping, used)) {
        return true
      }
    }
    
    // No candidate worked
    mapping[patternIdx] = -1
    used.delete(simAtom)
    return false
  }
}

/**
 * Identify all molecules in the simulation and classify them
 */
export function classifyMolecules(state: SimulationState): Map<string, SpeciesMatch[]> {
  const result = new Map<string, SpeciesMatch[]>()
  const assignedAtoms = new Set<number>()
  
  // Try to match each species pattern
  for (const [speciesId, pattern] of Object.entries(SPECIES)) {
    const matches = findSpeciesMatches(state, pattern)
    
    // Filter out matches that overlap with already-assigned atoms
    const validMatches = matches.filter(match => {
      const isOverlapping = match.atomIndices.some(idx => assignedAtoms.has(idx))
      if (!isOverlapping) {
        match.atomIndices.forEach(idx => assignedAtoms.add(idx))
        return true
      }
      return false
    })
    
    if (validMatches.length > 0) {
      result.set(speciesId, validMatches)
    }
  }
  
  return result
}

/**
 * Find potential bimolecular reaction sites
 */
export function findReactionSites(
  state: SimulationState,
  reactant1Id: string,
  reactant2Id: string,
  maxDistance: number
): ReactionSiteMatch[] {
  const sites: ReactionSiteMatch[] = []
  
  const pattern1 = SPECIES[reactant1Id]
  const pattern2 = SPECIES[reactant2Id]
  if (!pattern1 || !pattern2) return sites
  
  const matches1 = findSpeciesMatches(state, pattern1)
  const matches2 = findSpeciesMatches(state, pattern2)
  
  // Check all pairs
  for (const m1 of matches1) {
    for (const m2 of matches2) {
      // Skip if overlapping (same atoms in both matches)
      const overlap = m1.atomIndices.some(idx => m2.atomIndices.includes(idx))
      if (overlap) continue
      
      // Calculate distance between centers of mass
      const dx = m2.centerOfMass[0] - m1.centerOfMass[0]
      const dy = m2.centerOfMass[1] - m1.centerOfMass[1]
      const dz = m2.centerOfMass[2] - m1.centerOfMass[2]
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz)
      
      if (distance > maxDistance) continue
      
      // Calculate relative velocity along separation axis
      const v1 = getAverageVelocity(state, m1.atomIndices)
      const v2 = getAverageVelocity(state, m2.atomIndices)
      
      const dvx = v2[0] - v1[0]
      const dvy = v2[1] - v1[1]
      const dvz = v2[2] - v1[2]
      
      const invDist = 1 / Math.max(distance, 0.1)
      const relVel = (dvx * dx + dvy * dy + dvz * dz) * invDist
      
      sites.push({
        reactionId: `${reactant1Id}+${reactant2Id}`,
        reactant1: m1,
        reactant2: m2,
        distance,
        relativeVelocity: relVel
      })
    }
  }
  
  return sites
}

/**
 * Get average velocity of a set of atoms
 */
function getAverageVelocity(state: SimulationState, atomIndices: number[]): [number, number, number] {
  let vx = 0, vy = 0, vz = 0, totalMass = 0
  
  for (const idx of atomIndices) {
    const mass = state.masses[idx]
    vx += state.velocities[idx * 3] * mass
    vy += state.velocities[idx * 3 + 1] * mass
    vz += state.velocities[idx * 3 + 2] * mass
    totalMass += mass
  }
  
  return [vx / totalMass, vy / totalMass, vz / totalMass]
}
