/**
 * Species definitions for chemistry engine
 * Defines canonical molecular structures as graph patterns
 */

// Element-bond pattern for species matching
export interface AtomPattern {
  element: number          // atomic number (0 = any)
  minBonds?: number        // minimum bonds
  maxBonds?: number        // maximum bonds
  charge?: number          // partial charge (optional)
  label?: string           // for matching in reactions
}

export interface BondPattern {
  from: number             // index into atoms array
  to: number               // index into atoms array
  order: number            // 1, 2, 3 (single, double, triple)
  minOrder?: number        // for fuzzy matching
  maxOrder?: number
}

export interface SpeciesPattern {
  id: string               // unique identifier
  name: string             // human-readable name
  formula: string          // molecular formula
  atoms: AtomPattern[]
  bonds: BondPattern[]
  isRadical: boolean       // has unpaired electron
  isStable: boolean        // exists under normal conditions
  charge: number           // net charge
}

// Common species definitions
export const SPECIES: Record<string, SpeciesPattern> = {
  // === Diatomics ===
  H2: {
    id: 'H2',
    name: 'Hydrogen',
    formula: 'H2',
    atoms: [
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H1' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H2' },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  O2: {
    id: 'O2',
    name: 'Oxygen',
    formula: 'O2',
    atoms: [
      { element: 8, minBonds: 2, maxBonds: 2, label: 'O1' },
      { element: 8, minBonds: 2, maxBonds: 2, label: 'O2' },
    ],
    bonds: [{ from: 0, to: 1, order: 2 }],
    isRadical: false, // technically biradical but stable
    isStable: true,
    charge: 0,
  },
  
  N2: {
    id: 'N2',
    name: 'Nitrogen',
    formula: 'N2',
    atoms: [
      { element: 7, minBonds: 3, maxBonds: 3, label: 'N1' },
      { element: 7, minBonds: 3, maxBonds: 3, label: 'N2' },
    ],
    bonds: [{ from: 0, to: 1, order: 3 }],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  Cl2: {
    id: 'Cl2',
    name: 'Chlorine',
    formula: 'Cl2',
    atoms: [
      { element: 17, minBonds: 1, maxBonds: 1, label: 'Cl1' },
      { element: 17, minBonds: 1, maxBonds: 1, label: 'Cl2' },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  HCl: {
    id: 'HCl',
    name: 'Hydrogen chloride',
    formula: 'HCl',
    atoms: [
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H' },
      { element: 17, minBonds: 1, maxBonds: 1, label: 'Cl' },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  // === Water family ===
  H2O: {
    id: 'H2O',
    name: 'Water',
    formula: 'H2O',
    atoms: [
      { element: 8, minBonds: 2, maxBonds: 2, label: 'O' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H1' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H2' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
    ],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  OH: {
    id: 'OH',
    name: 'Hydroxyl radical',
    formula: 'OH',
    atoms: [
      { element: 8, minBonds: 1, maxBonds: 1, label: 'O' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H' },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
    isRadical: true,
    isStable: false,
    charge: 0,
  },
  
  // === Ammonia family ===
  NH3: {
    id: 'NH3',
    name: 'Ammonia',
    formula: 'NH3',
    atoms: [
      { element: 7, minBonds: 3, maxBonds: 3, label: 'N' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H1' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H2' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H3' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
    ],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  NH2: {
    id: 'NH2',
    name: 'Amino radical',
    formula: 'NH2',
    atoms: [
      { element: 7, minBonds: 2, maxBonds: 2, label: 'N' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H1' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H2' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
    ],
    isRadical: true,
    isStable: false,
    charge: 0,
  },
  
  // === Methane family ===
  CH4: {
    id: 'CH4',
    name: 'Methane',
    formula: 'CH4',
    atoms: [
      { element: 6, minBonds: 4, maxBonds: 4, label: 'C' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H1' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H2' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H3' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H4' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
      { from: 0, to: 4, order: 1 },
    ],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  CH3: {
    id: 'CH3',
    name: 'Methyl radical',
    formula: 'CH3',
    atoms: [
      { element: 6, minBonds: 3, maxBonds: 3, label: 'C' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H1' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H2' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H3' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
    ],
    isRadical: true,
    isStable: false,
    charge: 0,
  },
  
  // === Carbon oxides ===
  CO: {
    id: 'CO',
    name: 'Carbon monoxide',
    formula: 'CO',
    atoms: [
      { element: 6, minBonds: 3, maxBonds: 3, label: 'C' },
      { element: 8, minBonds: 3, maxBonds: 3, label: 'O' },
    ],
    bonds: [{ from: 0, to: 1, order: 3 }],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  CO2: {
    id: 'CO2',
    name: 'Carbon dioxide',
    formula: 'CO2',
    atoms: [
      { element: 6, minBonds: 4, maxBonds: 4, label: 'C' },
      { element: 8, minBonds: 2, maxBonds: 2, label: 'O1' },
      { element: 8, minBonds: 2, maxBonds: 2, label: 'O2' },
    ],
    bonds: [
      { from: 0, to: 1, order: 2 },
      { from: 0, to: 2, order: 2 },
    ],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  // === Phosphine family ===
  PH3: {
    id: 'PH3',
    name: 'Phosphine',
    formula: 'PH3',
    atoms: [
      { element: 15, minBonds: 3, maxBonds: 3, label: 'P' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H1' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H2' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H3' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
      { from: 0, to: 3, order: 1 },
    ],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  PH2: {
    id: 'PH2',
    name: 'Phosphino radical',
    formula: 'PH2',
    atoms: [
      { element: 15, minBonds: 2, maxBonds: 2, label: 'P' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H1' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H2' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
    ],
    isRadical: true,
    isStable: false,
    charge: 0,
  },
  
  // === Hydrogen sulfide family ===
  H2S: {
    id: 'H2S',
    name: 'Hydrogen sulfide',
    formula: 'H2S',
    atoms: [
      { element: 16, minBonds: 2, maxBonds: 2, label: 'S' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H1' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H2' },
    ],
    bonds: [
      { from: 0, to: 1, order: 1 },
      { from: 0, to: 2, order: 1 },
    ],
    isRadical: false,
    isStable: true,
    charge: 0,
  },
  
  HS: {
    id: 'HS',
    name: 'Mercapto radical',
    formula: 'HS',
    atoms: [
      { element: 16, minBonds: 1, maxBonds: 1, label: 'S' },
      { element: 1, minBonds: 1, maxBonds: 1, label: 'H' },
    ],
    bonds: [{ from: 0, to: 1, order: 1 }],
    isRadical: true,
    isStable: false,
    charge: 0,
  },
  
  // === Atomic species (radicals) ===
  H: {
    id: 'H',
    name: 'Hydrogen atom',
    formula: 'H',
    atoms: [{ element: 1, minBonds: 0, maxBonds: 0, label: 'H' }],
    bonds: [],
    isRadical: true,
    isStable: false,
    charge: 0,
  },
  
  O: {
    id: 'O',
    name: 'Oxygen atom',
    formula: 'O',
    atoms: [{ element: 8, minBonds: 0, maxBonds: 0, label: 'O' }],
    bonds: [],
    isRadical: true,
    isStable: false,
    charge: 0,
  },
  
  N: {
    id: 'N',
    name: 'Nitrogen atom',
    formula: 'N',
    atoms: [{ element: 7, minBonds: 0, maxBonds: 0, label: 'N' }],
    bonds: [],
    isRadical: true,
    isStable: false,
    charge: 0,
  },
  
  Cl: {
    id: 'Cl',
    name: 'Chlorine atom',
    formula: 'Cl',
    atoms: [{ element: 17, minBonds: 0, maxBonds: 0, label: 'Cl' }],
    bonds: [],
    isRadical: true,
    isStable: false,
    charge: 0,
  },
}

/**
 * Get all stable species
 */
export function getStableSpecies(): SpeciesPattern[] {
  return Object.values(SPECIES).filter(s => s.isStable)
}

/**
 * Get all radical species
 */
export function getRadicalSpecies(): SpeciesPattern[] {
  return Object.values(SPECIES).filter(s => s.isRadical)
}
