/**
 * Element data for Z=1-20 (Hydrogen to Calcium)
 * Parameters are simplified UFF-like values
 */

export interface ElementData {
  symbol: string
  name: string
  mass: number          // atomic mass units
  radius: number        // van der Waals radius (Angstroms, scaled for viz)
  color: number         // hex color for rendering
  valence: number       // max covalent bonds
  electronegativity: number
  sigma: number         // LJ sigma parameter
  epsilon: number       // LJ epsilon parameter (kcal/mol equivalent)
  charge: number        // default partial charge (0 for neutral atoms)
  canBond: boolean      // whether this element forms covalent bonds
  hybridizations: ('s' | 'sp' | 'sp2' | 'sp3' | 'sp3d' | 'sp3d2')[]
}

export const ELEMENTS: Record<number, ElementData> = {
  // Period 1
  1: {
    symbol: 'H',
    name: 'Hydrogen',
    mass: 1.008,
    radius: 1.2,
    color: 0xffffff,
    valence: 1,
    electronegativity: 2.20,
    sigma: 2.886,
    epsilon: 0.044,
    charge: 0,
    canBond: true,
    hybridizations: ['s'],
  },
  2: {
    symbol: 'He',
    name: 'Helium',
    mass: 4.003,
    radius: 1.4,
    color: 0xd9ffff,
    valence: 0,
    electronegativity: 0,
    sigma: 2.362,
    epsilon: 0.056,
    charge: 0,
    canBond: false,
    hybridizations: [],
  },

  // Period 2
  3: {
    symbol: 'Li',
    name: 'Lithium',
    mass: 6.941,
    radius: 1.82,
    color: 0xcc80ff,
    valence: 1,
    electronegativity: 0.98,
    sigma: 2.451,
    epsilon: 0.025,
    charge: 0.9, // tends to be Li+
    canBond: false, // ionic
    hybridizations: [],
  },
  4: {
    symbol: 'Be',
    name: 'Beryllium',
    mass: 9.012,
    radius: 1.53,
    color: 0xc2ff00,
    valence: 2,
    electronegativity: 1.57,
    sigma: 2.745,
    epsilon: 0.085,
    charge: 0,
    canBond: true,
    hybridizations: ['sp', 'sp2', 'sp3'],
  },
  5: {
    symbol: 'B',
    name: 'Boron',
    mass: 10.81,
    radius: 1.92,
    color: 0xffb5b5,
    valence: 3,
    electronegativity: 2.04,
    sigma: 4.083,
    epsilon: 0.180,
    charge: 0,
    canBond: true,
    hybridizations: ['sp', 'sp2', 'sp3'],
  },
  6: {
    symbol: 'C',
    name: 'Carbon',
    mass: 12.011,
    radius: 1.7,
    color: 0x404040,
    valence: 4,
    electronegativity: 2.55,
    sigma: 3.851,
    epsilon: 0.105,
    charge: 0,
    canBond: true,
    hybridizations: ['sp', 'sp2', 'sp3'],
  },
  7: {
    symbol: 'N',
    name: 'Nitrogen',
    mass: 14.007,
    radius: 1.55,
    color: 0x3050f8,
    valence: 3,
    electronegativity: 3.04,
    sigma: 3.660,
    epsilon: 0.069,
    charge: 0,
    canBond: true,
    hybridizations: ['sp', 'sp2', 'sp3'],
  },
  8: {
    symbol: 'O',
    name: 'Oxygen',
    mass: 15.999,
    radius: 1.52,
    color: 0xff0d0d,
    valence: 2,
    electronegativity: 3.44,
    sigma: 3.500,
    epsilon: 0.060,
    charge: 0,
    canBond: true,
    hybridizations: ['sp2', 'sp3'],
  },
  9: {
    symbol: 'F',
    name: 'Fluorine',
    mass: 18.998,
    radius: 1.47,
    color: 0x90e050,
    valence: 1,
    electronegativity: 3.98,
    sigma: 3.364,
    epsilon: 0.050,
    charge: 0,
    canBond: true,
    hybridizations: ['sp3'],
  },
  10: {
    symbol: 'Ne',
    name: 'Neon',
    mass: 20.180,
    radius: 1.54,
    color: 0xb3e3f5,
    valence: 0,
    electronegativity: 0,
    sigma: 3.243,
    epsilon: 0.042,
    charge: 0,
    canBond: false,
    hybridizations: [],
  },

  // Period 3
  11: {
    symbol: 'Na',
    name: 'Sodium',
    mass: 22.990,
    radius: 2.27,
    color: 0xab5cf2,
    valence: 1,
    electronegativity: 0.93,
    sigma: 2.983,
    epsilon: 0.030,
    charge: 0.9, // Na+
    canBond: false, // ionic
    hybridizations: [],
  },
  12: {
    symbol: 'Mg',
    name: 'Magnesium',
    mass: 24.305,
    radius: 1.73,
    color: 0x8aff00,
    valence: 2,
    electronegativity: 1.31,
    sigma: 3.021,
    epsilon: 0.111,
    charge: 0,
    canBond: false, // mostly ionic
    hybridizations: [],
  },
  13: {
    symbol: 'Al',
    name: 'Aluminum',
    mass: 26.982,
    radius: 1.84,
    color: 0xbfa6a6,
    valence: 3,
    electronegativity: 1.61,
    sigma: 4.499,
    epsilon: 0.505,
    charge: 0,
    canBond: true,
    hybridizations: ['sp2', 'sp3'],
  },
  14: {
    symbol: 'Si',
    name: 'Silicon',
    mass: 28.086,
    radius: 2.10,
    color: 0xf0c8a0,
    valence: 4,
    electronegativity: 1.90,
    sigma: 4.295,
    epsilon: 0.402,
    charge: 0,
    canBond: true,
    hybridizations: ['sp3'],
  },
  15: {
    symbol: 'P',
    name: 'Phosphorus',
    mass: 30.974,
    radius: 1.80,
    color: 0xff8000,
    valence: 3,
    electronegativity: 2.19,
    sigma: 4.147,
    epsilon: 0.305,
    charge: 0,
    canBond: true,
    hybridizations: ['sp3', 'sp3d'],
  },
  16: {
    symbol: 'S',
    name: 'Sulfur',
    mass: 32.065,
    radius: 1.80,
    color: 0xffff30,
    valence: 2,
    electronegativity: 2.58,
    sigma: 4.035,
    epsilon: 0.274,
    charge: 0,
    canBond: true,
    hybridizations: ['sp2', 'sp3'],
  },
  17: {
    symbol: 'Cl',
    name: 'Chlorine',
    mass: 35.453,
    radius: 1.75,
    color: 0x1ff01f,
    valence: 1,
    electronegativity: 3.16,
    sigma: 3.947,
    epsilon: 0.227,
    charge: 0,
    canBond: true,
    hybridizations: ['sp3'],
  },
  18: {
    symbol: 'Ar',
    name: 'Argon',
    mass: 39.948,
    radius: 1.88,
    color: 0x80d1e3,
    valence: 0,
    electronegativity: 0,
    sigma: 3.868,
    epsilon: 0.185,
    charge: 0,
    canBond: false,
    hybridizations: [],
  },

  // Period 4 (just K and Ca)
  19: {
    symbol: 'K',
    name: 'Potassium',
    mass: 39.098,
    radius: 2.75,
    color: 0x8f40d4,
    valence: 1,
    electronegativity: 0.82,
    sigma: 3.812,
    epsilon: 0.035,
    charge: 0.9, // K+
    canBond: false, // ionic
    hybridizations: [],
  },
  20: {
    symbol: 'Ca',
    name: 'Calcium',
    mass: 40.078,
    radius: 2.31,
    color: 0x3dff00,
    valence: 2,
    electronegativity: 1.00,
    sigma: 3.399,
    epsilon: 0.238,
    charge: 0,
    canBond: false, // mostly ionic
    hybridizations: [],
  },
}

// Bond parameters (equilibrium length, force constant)
export interface BondParams {
  r0: number    // equilibrium bond length (Angstroms)
  k: number     // force constant
  order: number // bond order (1, 2, 3)
}

// Simplified bond parameters for common pairs
export function getBondParams(element1: number, element2: number): BondParams | null {
  const e1 = Math.min(element1, element2)
  const e2 = Math.max(element1, element2)
  const key = `${e1}-${e2}`

  const bondTable: Record<string, BondParams> = {
    // H-X bonds
    '1-1': { r0: 0.74, k: 500, order: 1 },   // H-H
    '1-6': { r0: 1.09, k: 400, order: 1 },   // C-H
    '1-7': { r0: 1.01, k: 450, order: 1 },   // N-H
    '1-8': { r0: 0.96, k: 500, order: 1 },   // O-H
    '1-9': { r0: 0.92, k: 550, order: 1 },   // F-H
    '1-16': { r0: 1.34, k: 350, order: 1 },  // S-H
    '1-17': { r0: 1.27, k: 400, order: 1 },  // Cl-H

    // C-X bonds
    '6-6': { r0: 1.54, k: 350, order: 1 },   // C-C single
    '6-7': { r0: 1.47, k: 380, order: 1 },   // C-N
    '6-8': { r0: 1.43, k: 400, order: 1 },   // C-O
    '6-9': { r0: 1.35, k: 450, order: 1 },   // C-F
    '6-17': { r0: 1.77, k: 320, order: 1 },  // C-Cl

    // N-X bonds
    '7-7': { r0: 1.45, k: 380, order: 1 },   // N-N single
    '7-8': { r0: 1.40, k: 400, order: 1 },   // N-O

    // O-X bonds
    '8-8': { r0: 1.48, k: 350, order: 1 },   // O-O single

    // Other common bonds
    '14-14': { r0: 2.35, k: 250, order: 1 }, // Si-Si
    '15-15': { r0: 2.21, k: 280, order: 1 }, // P-P
    '16-16': { r0: 2.05, k: 300, order: 1 }, // S-S
  }

  return bondTable[key] ?? null
}

// Angle parameters
export interface AngleParams {
  theta0: number  // equilibrium angle (radians)
  k: number       // force constant
}

// Get ideal angle based on hybridization
export function getAngleParams(centralElement: number, bondCount: number): AngleParams {
  const element = ELEMENTS[centralElement]
  if (!element) {
    return { theta0: Math.PI * 109.5 / 180, k: 50 }
  }

  // Infer hybridization from bond count
  if (bondCount === 4) {
    // sp3 - tetrahedral
    return { theta0: Math.PI * 109.5 / 180, k: 50 }
  } else if (bondCount === 3) {
    // sp2 - trigonal planar
    return { theta0: Math.PI * 120 / 180, k: 60 }
  } else if (bondCount === 2) {
    // Could be sp (linear) or sp2/sp3 with lone pairs
    if (centralElement === 8) { // Oxygen - bent
      return { theta0: Math.PI * 104.5 / 180, k: 70 }
    } else if (centralElement === 16) { // Sulfur - bent
      return { theta0: Math.PI * 92 / 180, k: 60 }
    } else {
      // Default to linear for other elements
      return { theta0: Math.PI, k: 80 }
    }
  }

  return { theta0: Math.PI * 109.5 / 180, k: 50 }
}
