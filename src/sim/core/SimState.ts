/**
 * Core simulation state - all arrays for N particles
 * Enhanced with bond-order tracking for chemistry engine
 */

import { ELEMENTS } from './elements'

export const MAX_ATOMS = 2000
export const MAX_BONDS = 4000

export interface SimulationConfig {
  boxSize: number
  dt: number
  targetTemp: number
  ljCutoff: number
  coulombCutoff: number
  dampingFactor: number
}

// Bond types for chemistry
export type BondType = 'single' | 'double' | 'triple' | 'aromatic' | 'partial'

// Enhanced bond data structure
export interface BondData {
  i: number              // atom index 1
  j: number              // atom index 2
  order: number          // continuous bond order [0,3] for bond-order potential
  type: BondType         // discrete bond type for chemistry
  r0: number             // equilibrium length
  k: number              // force constant
  isReactive: boolean    // can this bond break/form?
}

// Adjacency entry with bond metadata
export interface AdjacencyEntry {
  neighbor: number
  bondIndex: number      // index into bonds array
  bondOrder: number      // cached for fast lookup
}

export class SimulationState {
  // Particle counts
  n: number = 0

  // Per-atom arrays (sized to MAX_ATOMS)
  positions: Float32Array      // x, y, z for each atom
  velocities: Float32Array     // vx, vy, vz for each atom
  forces: Float32Array         // fx, fy, fz for each atom
  masses: Float32Array         // mass per atom
  charges: Float32Array        // charge per atom
  elementIds: Uint8Array       // element atomic number
  radii: Float32Array          // van der Waals radius
  sigmas: Float32Array         // LJ sigma parameter
  epsilons: Float32Array       // LJ epsilon parameter
  bondCounts: Uint8Array       // current number of bonds
  maxValence: Uint8Array       // max bonds allowed per atom

  // Enhanced bond storage
  bondData: BondData[] = []
  
  // Legacy compatibility (derived from bondData)
  get bonds(): [number, number][] {
    return this.bondData.map(b => [b.i, b.j])
  }
  get bondParams(): { r0: number; k: number; order: number }[] {
    return this.bondData.map(b => ({ r0: b.r0, k: b.k, order: b.order }))
  }

  // Angle storage (derived from bonds)
  angles: [number, number, number][] = []  // [atom1, center, atom2]
  angleParams: { theta0: number; k: number }[] = []

  // Torsion storage (derived from bonds)
  torsions: [number, number, number, number][] = []
  torsionParams: { k: number; n: number; delta: number }[] = []

  // Fast adjacency with metadata: adjacencyMap[i] = Map<j, AdjacencyEntry>
  adjacencyMap: Map<number, AdjacencyEntry>[] = []
  
  // Legacy adjacency (for backward compat)
  get adjacency(): Set<number>[] {
    const result: Set<number>[] = []
    for (let i = 0; i < MAX_ATOMS; i++) {
      result[i] = new Set(this.adjacencyMap[i]?.keys() ?? [])
    }
    return result
  }

  // Energy tracking
  kineticEnergy: number = 0
  potentialLJ: number = 0
  potentialCoulomb: number = 0
  potentialBonds: number = 0
  potentialAngles: number = 0
  potentialTorsions: number = 0

  // Config
  config: SimulationConfig

  // Simulation time
  simTime: number = 0

  constructor(config: SimulationConfig) {
    this.config = config

    // Initialize arrays
    this.positions = new Float32Array(MAX_ATOMS * 3)
    this.velocities = new Float32Array(MAX_ATOMS * 3)
    this.forces = new Float32Array(MAX_ATOMS * 3)
    this.masses = new Float32Array(MAX_ATOMS)
    this.charges = new Float32Array(MAX_ATOMS)
    this.elementIds = new Uint8Array(MAX_ATOMS)
    this.radii = new Float32Array(MAX_ATOMS)
    this.sigmas = new Float32Array(MAX_ATOMS)
    this.epsilons = new Float32Array(MAX_ATOMS)
    this.bondCounts = new Uint8Array(MAX_ATOMS)
    this.maxValence = new Uint8Array(MAX_ATOMS)

    // Initialize adjacency maps
    for (let i = 0; i < MAX_ATOMS; i++) {
      this.adjacencyMap[i] = new Map()
    }
  }

  /**
   * Add a new atom at a random position with thermal velocity
   */
  addAtom(elementId: number): number {
    if (this.n >= MAX_ATOMS) return -1

    const element = ELEMENTS[elementId]
    if (!element) return -1

    const idx = this.n
    this.n++

    // Random position within a smaller spawn region (40% of box) so atoms interact
    const spawnRadius = this.config.boxSize * 0.4
    this.positions[idx * 3] = (Math.random() - 0.5) * spawnRadius * 2
    this.positions[idx * 3 + 1] = (Math.random() - 0.5) * spawnRadius * 2
    this.positions[idx * 3 + 2] = (Math.random() - 0.5) * spawnRadius * 2

    // Thermal velocity (Maxwell-Boltzmann with scaling for visible motion)
    // Using reduced-unit-like scaling: sqrt(T/m) with T in "simulation K" 
    const velocityScale = 0.5 // tunable for visualization
    const sigma = velocityScale * Math.sqrt(this.config.targetTemp / element.mass)
    this.velocities[idx * 3] = gaussianRandom() * sigma
    this.velocities[idx * 3 + 1] = gaussianRandom() * sigma
    this.velocities[idx * 3 + 2] = gaussianRandom() * sigma

    // Set element properties
    this.elementIds[idx] = elementId
    this.masses[idx] = element.mass
    this.charges[idx] = element.charge
    this.radii[idx] = element.radius
    this.sigmas[idx] = element.sigma
    this.epsilons[idx] = element.epsilon
    this.bondCounts[idx] = 0
    this.maxValence[idx] = element.valence

    return idx
  }

  /**
   * Add a bond between two atoms (enhanced)
   */
  addBond(i: number, j: number, params: { r0: number; k: number; order: number }): boolean {
    if (this.bondData.length >= MAX_BONDS) return false
    if (this.adjacencyMap[i].has(j)) return false // already bonded

    const bondIndex = this.bondData.length
    const bondType: BondType = params.order >= 2.5 ? 'triple' : 
                               params.order >= 1.5 ? 'double' : 'single'
    
    const bond: BondData = {
      i, j,
      order: params.order,
      type: bondType,
      r0: params.r0,
      k: params.k,
      isReactive: true
    }
    
    this.bondData.push(bond)
    
    // Update adjacency maps
    this.adjacencyMap[i].set(j, { neighbor: j, bondIndex, bondOrder: params.order })
    this.adjacencyMap[j].set(i, { neighbor: i, bondIndex, bondOrder: params.order })
    
    this.bondCounts[i]++
    this.bondCounts[j]++

    return true
  }

  /**
   * Add a bond with full BondData
   */
  addBondData(bond: BondData): boolean {
    if (this.bondData.length >= MAX_BONDS) return false
    if (this.adjacencyMap[bond.i].has(bond.j)) return false

    const bondIndex = this.bondData.length
    this.bondData.push(bond)
    
    this.adjacencyMap[bond.i].set(bond.j, { neighbor: bond.j, bondIndex, bondOrder: bond.order })
    this.adjacencyMap[bond.j].set(bond.i, { neighbor: bond.i, bondIndex, bondOrder: bond.order })
    
    this.bondCounts[bond.i]++
    this.bondCounts[bond.j]++

    return true
  }

  /**
   * Remove a bond between two atoms
   */
  removeBond(i: number, j: number): boolean {
    const entry = this.adjacencyMap[i].get(j)
    if (!entry) return false

    const idx = entry.bondIndex
    
    // Remove from bondData (swap with last for O(1))
    const lastIdx = this.bondData.length - 1
    if (idx !== lastIdx) {
      // Swap with last bond
      const lastBond = this.bondData[lastIdx]
      this.bondData[idx] = lastBond
      
      // Update adjacency for swapped bond
      this.adjacencyMap[lastBond.i].get(lastBond.j)!.bondIndex = idx
      this.adjacencyMap[lastBond.j].get(lastBond.i)!.bondIndex = idx
    }
    this.bondData.pop()
    
    // Remove from adjacency
    this.adjacencyMap[i].delete(j)
    this.adjacencyMap[j].delete(i)
    
    this.bondCounts[i]--
    this.bondCounts[j]--

    return true
  }

  /**
   * Get bond data between two atoms
   */
  getBond(i: number, j: number): BondData | null {
    const entry = this.adjacencyMap[i].get(j)
    if (!entry) return null
    return this.bondData[entry.bondIndex]
  }

  /**
   * Update bond order (for bond-order potential)
   */
  updateBondOrder(i: number, j: number, newOrder: number): void {
    const entry = this.adjacencyMap[i].get(j)
    if (!entry) return
    
    this.bondData[entry.bondIndex].order = newOrder
    entry.bondOrder = newOrder
    this.adjacencyMap[j].get(i)!.bondOrder = newOrder
  }

  /**
   * Check if two atoms are bonded
   */
  areBonded(i: number, j: number): boolean {
    return this.adjacencyMap[i].has(j)
  }

  /**
   * Get all atoms bonded to atom i
   */
  getBondedAtoms(i: number): number[] {
    return Array.from(this.adjacencyMap[i].keys())
  }

  /**
   * Get adjacency entries for atom i (with bond metadata)
   */
  getAdjacencyEntries(i: number): AdjacencyEntry[] {
    return Array.from(this.adjacencyMap[i].values())
  }

  /**
   * Get remaining valence capacity for an atom
   */
  getRemainingValence(i: number): number {
    return this.maxValence[i] - this.bondCounts[i]
  }

  /**
   * Reset all forces to zero
   */
  clearForces(): void {
    this.forces.fill(0)
    this.potentialLJ = 0
    this.potentialCoulomb = 0
    this.potentialBonds = 0
    this.potentialAngles = 0
    this.potentialTorsions = 0
  }

  /**
   * Calculate kinetic energy
   */
  calculateKineticEnergy(): number {
    let ke = 0
    for (let i = 0; i < this.n; i++) {
      const vx = this.velocities[i * 3]
      const vy = this.velocities[i * 3 + 1]
      const vz = this.velocities[i * 3 + 2]
      ke += 0.5 * this.masses[i] * (vx * vx + vy * vy + vz * vz)
    }
    this.kineticEnergy = ke
    return ke
  }

  /**
   * Get temperature from kinetic energy
   */
  getTemperature(): number {
    if (this.n === 0) return 0
    const kB = 0.00198720425 // kcal/(mol·K)
    return (2 * this.kineticEnergy) / (3 * this.n * kB)
  }

  /**
   * Get total energy
   */
  getTotalEnergy(): number {
    return this.kineticEnergy + this.potentialLJ + this.potentialCoulomb + 
           this.potentialBonds + this.potentialAngles + this.potentialTorsions
  }

  /**
   * Reset simulation
   */
  reset(): void {
    this.n = 0
    this.bondData = []
    this.angles = []
    this.angleParams = []
    this.torsions = []
    this.torsionParams = []
    this.simTime = 0
    for (let i = 0; i < MAX_ATOMS; i++) {
      this.adjacencyMap[i].clear()
    }
    this.bondCounts.fill(0)
    this.maxValence.fill(0)
  }

  /**
   * Get all bonds as simple pairs (for rendering/export)
   */
  getBondPairs(): [number, number][] {
    return this.bondData.map(b => [b.i, b.j])
  }
}

// Box-Muller transform for Gaussian random numbers
function gaussianRandom(): number {
  let u = 0, v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
}
