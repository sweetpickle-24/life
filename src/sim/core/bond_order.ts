/**
 * Bond-order potential for smooth bond formation/breaking
 * Inspired by Tersoff/Brenner/ReaxFF style potentials but simplified
 */

import { SimulationState, BondType } from './SimState'
import { ELEMENTS } from './elements'
import { NeighborGrid } from './neighbor_grid'

// Bond-order parameters for element pairs
export interface BondOrderParams {
  r0: number       // equilibrium distance
  rCut: number     // cutoff for bonding interaction
  De: number       // bond dissociation energy (well depth)
  beta: number     // Morse parameter controlling width
  n: number        // coordination correction exponent
}

// Default parameters for common element pairs (keyed by "Z1-Z2" with Z1 <= Z2)
const BOND_ORDER_PARAMS: Record<string, BondOrderParams> = {
  // H-H
  '1-1': { r0: 0.74, rCut: 2.0, De: 4.5, beta: 1.9, n: 1.0 },
  // H-C
  '1-6': { r0: 1.09, rCut: 2.5, De: 4.3, beta: 1.8, n: 1.0 },
  // H-N
  '1-7': { r0: 1.01, rCut: 2.3, De: 4.0, beta: 2.0, n: 1.0 },
  // H-O
  '1-8': { r0: 0.96, rCut: 2.2, De: 4.8, beta: 2.1, n: 1.0 },
  // H-P
  '1-15': { r0: 1.42, rCut: 2.8, De: 3.1, beta: 1.5, n: 1.0 },
  // H-S
  '1-16': { r0: 1.34, rCut: 2.6, De: 3.7, beta: 1.6, n: 1.0 },
  // H-Cl
  '1-17': { r0: 1.27, rCut: 2.5, De: 4.4, beta: 1.8, n: 1.0 },
  // C-C
  '6-6': { r0: 1.54, rCut: 3.0, De: 3.6, beta: 1.5, n: 0.8 },
  // C-N
  '6-7': { r0: 1.47, rCut: 2.8, De: 3.0, beta: 1.6, n: 0.8 },
  // C-O
  '6-8': { r0: 1.43, rCut: 2.7, De: 3.7, beta: 1.7, n: 0.8 },
  // C-Cl
  '6-17': { r0: 1.77, rCut: 3.2, De: 3.5, beta: 1.4, n: 0.8 },
  // N-N
  '7-7': { r0: 1.45, rCut: 2.8, De: 1.6, beta: 1.8, n: 0.8 },
  // N-O
  '7-8': { r0: 1.40, rCut: 2.6, De: 2.0, beta: 1.7, n: 0.8 },
  // O-O
  '8-8': { r0: 1.48, rCut: 2.8, De: 1.5, beta: 1.6, n: 0.8 },
  // P-P
  '15-15': { r0: 2.21, rCut: 3.5, De: 2.0, beta: 1.2, n: 0.7 },
  // S-S
  '16-16': { r0: 2.05, rCut: 3.3, De: 2.7, beta: 1.3, n: 0.7 },
  // Cl-Cl
  '17-17': { r0: 1.99, rCut: 3.2, De: 2.5, beta: 1.4, n: 0.7 },
}

/**
 * Get bond-order parameters for an element pair
 */
export function getBondOrderParams(z1: number, z2: number): BondOrderParams | null {
  const key = z1 <= z2 ? `${z1}-${z2}` : `${z2}-${z1}`
  const params = BOND_ORDER_PARAMS[key]
  
  if (params) return params
  
  // Generate default params based on element radii
  const elem1 = ELEMENTS[z1]
  const elem2 = ELEMENTS[z2]
  if (!elem1?.canBond || !elem2?.canBond) return null
  
  const r0 = (elem1.radius + elem2.radius) * 0.6
  return {
    r0,
    rCut: r0 * 2.0,
    De: 2.5,
    beta: 1.5,
    n: 0.8
  }
}

/**
 * Calculate raw bond order from distance using smooth cutoff
 */
export function calculateRawBondOrder(r: number, params: BondOrderParams): number {
  if (r >= params.rCut) return 0
  if (r <= 0.5) return 1 // prevent singularity
  
  // Morse-like bond order function
  const x = (r - params.r0) / params.r0
  const bo = Math.exp(-params.beta * x * x)
  
  // Smooth cutoff near rCut
  const rRatio = r / params.rCut
  const cutoff = rRatio < 0.9 ? 1.0 : 
                 0.5 * (1 + Math.cos(Math.PI * (rRatio - 0.9) / 0.1))
  
  return bo * cutoff
}

/**
 * Calculate coordination-corrected bond order
 * Reduces bond order when atom is already heavily coordinated
 */
export function calculateCorrectedBondOrder(
  rawBO: number,
  coordI: number,
  coordJ: number,
  maxValenceI: number,
  maxValenceJ: number,
  params: BondOrderParams
): number {
  // Overbonding penalty
  const overI = Math.max(0, coordI - maxValenceI + 1)
  const overJ = Math.max(0, coordJ - maxValenceJ + 1)
  
  const penalty = Math.exp(-params.n * (overI + overJ))
  
  return rawBO * penalty
}

/**
 * Bond-order based energy (Morse-like)
 * E = De * (1 - bo)^2 - De  (so minimum at bo=1 is -De)
 */
export function bondOrderEnergy(bo: number, De: number): number {
  const x = 1 - bo
  return De * x * x - De
}

/**
 * Bond-order based force magnitude
 * F = -dE/dr = -dE/dbo * dbo/dr
 */
export function bondOrderForce(r: number, bo: number, params: BondOrderParams): number {
  if (bo < 0.001) return 0
  
  // dE/dbo = 2 * De * (1 - bo) * (-1) = -2 * De * (1 - bo)
  const dEdbo = -2 * params.De * (1 - bo)
  
  // dbo/dr (derivative of Gaussian-like function)
  const x = (r - params.r0) / params.r0
  const dbodx = -2 * params.beta * x * bo
  const dxdr = 1 / params.r0
  const dbodr = dbodx * dxdr
  
  // F = -dE/dr
  return -dEdbo * dbodr
}

/**
 * Hysteresis thresholds for topology changes
 */
export const BOND_FORM_THRESHOLD = 0.5   // bo must exceed this to form discrete bond
export const BOND_BREAK_THRESHOLD = 0.15  // bo must drop below this to break bond

/**
 * Calculate all bond orders and apply bond-order potential forces
 */
export function applyBondOrderForces(
  state: SimulationState,
  grid: NeighborGrid
): void {
  const bondingCutoff = 4.0  // max distance to consider bonding
  const bondingCutoffSq = bondingCutoff * bondingCutoff
  
  // Track candidate bond orders for topology updates
  const candidateBondOrders: Map<string, { i: number; j: number; bo: number; params: BondOrderParams }> = new Map()
  
  grid.forEachPair(
    state.positions,
    state.n,
    bondingCutoffSq,
    (i, j, dx, dy, dz, distSq) => {
      const zi = state.elementIds[i]
      const zj = state.elementIds[j]
      
      const params = getBondOrderParams(zi, zj)
      if (!params) return // elements can't bond
      
      const r = Math.sqrt(distSq)
      if (r >= params.rCut) return
      
      // Get current coordination (bond count)
      const coordI = state.bondCounts[i]
      const coordJ = state.bondCounts[j]
      
      // Raw and corrected bond order
      const rawBO = calculateRawBondOrder(r, params)
      const bo = calculateCorrectedBondOrder(
        rawBO, coordI, coordJ,
        state.maxValence[i], state.maxValence[j],
        params
      )
      
      // Store candidate for topology update
      const key = i < j ? `${i}-${j}` : `${j}-${i}`
      candidateBondOrders.set(key, { i, j, bo, params })
      
      // Calculate force
      const forceMag = bondOrderForce(r, bo, params)
      
      if (Math.abs(forceMag) > 0.001) {
        const invR = 1 / r
        const fx = forceMag * dx * invR
        const fy = forceMag * dy * invR
        const fz = forceMag * dz * invR
        
        state.forces[i * 3] -= fx
        state.forces[i * 3 + 1] -= fy
        state.forces[i * 3 + 2] -= fz
        
        state.forces[j * 3] += fx
        state.forces[j * 3 + 1] += fy
        state.forces[j * 3 + 2] += fz
      }
      
      // Add to potential energy
      state.potentialBonds += bondOrderEnergy(bo, params.De)
    }
  )
  
  return // topology updates handled separately by chemistry engine
}

/**
 * Update topology based on bond orders (with hysteresis)
 * Returns list of topology changes for the chemistry engine
 */
export interface TopologyChange {
  type: 'formed' | 'broken'
  i: number
  j: number
  bondOrder: number
}

export function updateBondTopology(
  state: SimulationState,
  grid: NeighborGrid
): TopologyChange[] {
  const changes: TopologyChange[] = []
  const bondingCutoff = 4.0
  const bondingCutoffSq = bondingCutoff * bondingCutoff
  
  // Check for bonds to break (existing bonds with low bond order)
  for (let b = state.bondData.length - 1; b >= 0; b--) {
    const bond = state.bondData[b]
    if (!bond.isReactive) continue
    
    // Calculate current distance
    const dx = state.positions[bond.j * 3] - state.positions[bond.i * 3]
    const dy = state.positions[bond.j * 3 + 1] - state.positions[bond.i * 3 + 1]
    const dz = state.positions[bond.j * 3 + 2] - state.positions[bond.i * 3 + 2]
    const r = Math.sqrt(dx * dx + dy * dy + dz * dz)
    
    const zi = state.elementIds[bond.i]
    const zj = state.elementIds[bond.j]
    const params = getBondOrderParams(zi, zj)
    
    if (!params || r >= params.rCut * 1.5) {
      // Way beyond cutoff - break immediately
      state.removeBond(bond.i, bond.j)
      changes.push({ type: 'broken', i: bond.i, j: bond.j, bondOrder: 0 })
      continue
    }
    
    const rawBO = calculateRawBondOrder(r, params)
    const coordI = state.bondCounts[bond.i]
    const coordJ = state.bondCounts[bond.j]
    const bo = calculateCorrectedBondOrder(
      rawBO, coordI, coordJ,
      state.maxValence[bond.i], state.maxValence[bond.j],
      params
    )
    
    // Update stored bond order
    state.updateBondOrder(bond.i, bond.j, bo)
    
    // Check for breaking (with hysteresis)
    if (bo < BOND_BREAK_THRESHOLD) {
      state.removeBond(bond.i, bond.j)
      changes.push({ type: 'broken', i: bond.i, j: bond.j, bondOrder: bo })
    }
  }
  
  // Check for bonds to form (close unbonded pairs with high bond order)
  const processedPairs = new Set<string>()
  
  grid.forEachPair(
    state.positions,
    state.n,
    bondingCutoffSq,
    (i, j, _dx, _dy, _dz, distSq) => {
      // Skip if already bonded
      if (state.areBonded(i, j)) return
      
      const key = i < j ? `${i}-${j}` : `${j}-${i}`
      if (processedPairs.has(key)) return
      processedPairs.add(key)
      
      const zi = state.elementIds[i]
      const zj = state.elementIds[j]
      const elemI = ELEMENTS[zi]
      const elemJ = ELEMENTS[zj]
      
      // Check if elements can bond
      if (!elemI?.canBond || !elemJ?.canBond) return
      
      // Check valence constraints
      if (state.bondCounts[i] >= state.maxValence[i]) return
      if (state.bondCounts[j] >= state.maxValence[j]) return
      
      const params = getBondOrderParams(zi, zj)
      if (!params) return
      
      const r = Math.sqrt(distSq)
      if (r >= params.rCut) return
      
      const rawBO = calculateRawBondOrder(r, params)
      const coordI = state.bondCounts[i]
      const coordJ = state.bondCounts[j]
      const bo = calculateCorrectedBondOrder(
        rawBO, coordI, coordJ,
        state.maxValence[i], state.maxValence[j],
        params
      )
      
      // Check for formation (with hysteresis)
      if (bo >= BOND_FORM_THRESHOLD) {
        const bondType: BondType = bo >= 0.9 ? 'single' : 'partial'
        state.addBondData({
          i, j,
          order: bo,
          type: bondType,
          r0: params.r0,
          k: params.De * 100, // approximate force constant
          isReactive: true
        })
        changes.push({ type: 'formed', i, j, bondOrder: bo })
      }
    }
  )
  
  return changes
}
