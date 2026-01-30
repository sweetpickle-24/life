/**
 * Reaction templates for chemistry engine
 * Defines allowed reactions with kinetics and thermodynamics
 */

// Reaction template definition
export interface ReactionTemplate {
  id: string                    // unique identifier
  name: string                  // human-readable name
  
  // Reactants (species IDs or patterns)
  reactants: string[]           // species IDs from SPECIES
  
  // Products
  products: string[]            // species IDs
  
  // Kinetics
  activationEnergy: number      // Ea in reduced units (roughly kcal/mol scale)
  preExponential: number        // A factor (frequency factor)
  
  // Thermodynamics
  deltaH: number                // enthalpy change (negative = exothermic)
  
  // Constraints
  minDistance?: number          // minimum distance between reactants
  maxDistance?: number          // maximum distance for reaction
  requireApproaching?: boolean  // reactants must be approaching each other
  
  // Flags
  isReversible: boolean
  isEnabled: boolean
}

// Curated reaction set for H/C/N/O/P/S/Cl chemistry
export const REACTIONS: Record<string, ReactionTemplate> = {
  // === Hydrogen chemistry ===
  'H+H->H2': {
    id: 'H+H->H2',
    name: 'Hydrogen formation',
    reactants: ['H', 'H'],
    products: ['H2'],
    activationEnergy: 0.1,       // very low barrier
    preExponential: 1e10,
    deltaH: -4.5,                // exothermic
    maxDistance: 3.0,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  'H2->H+H': {
    id: 'H2->H+H',
    name: 'Hydrogen dissociation',
    reactants: ['H2'],
    products: ['H', 'H'],
    activationEnergy: 4.5,       // high barrier (bond energy)
    preExponential: 1e13,
    deltaH: 4.5,                 // endothermic
    isReversible: true,
    isEnabled: true,
  },
  
  // === Water chemistry ===
  'H+OH->H2O': {
    id: 'H+OH->H2O',
    name: 'Water formation from H + OH',
    reactants: ['H', 'OH'],
    products: ['H2O'],
    activationEnergy: 0.2,
    preExponential: 1e10,
    deltaH: -5.0,
    maxDistance: 3.0,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  'H2O->H+OH': {
    id: 'H2O->H+OH',
    name: 'Water dissociation',
    reactants: ['H2O'],
    products: ['H', 'OH'],
    activationEnergy: 5.0,
    preExponential: 1e13,
    deltaH: 5.0,
    isReversible: true,
    isEnabled: true,
  },
  
  'O+H2->OH+H': {
    id: 'O+H2->OH+H',
    name: 'O + H2 -> OH + H',
    reactants: ['O', 'H2'],
    products: ['OH', 'H'],
    activationEnergy: 1.0,
    preExponential: 1e9,
    deltaH: 0.8,
    maxDistance: 4.0,
    isReversible: true,
    isEnabled: true,
  },
  
  'OH+H2->H2O+H': {
    id: 'OH+H2->H2O+H',
    name: 'OH + H2 -> H2O + H',
    reactants: ['OH', 'H2'],
    products: ['H2O', 'H'],
    activationEnergy: 0.5,
    preExponential: 1e9,
    deltaH: -1.5,
    maxDistance: 4.0,
    isReversible: true,
    isEnabled: true,
  },
  
  // === Oxygen chemistry ===
  'O+O->O2': {
    id: 'O+O->O2',
    name: 'Oxygen formation',
    reactants: ['O', 'O'],
    products: ['O2'],
    activationEnergy: 0.1,
    preExponential: 1e10,
    deltaH: -5.1,
    maxDistance: 3.5,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  // === Nitrogen chemistry ===
  'N+N->N2': {
    id: 'N+N->N2',
    name: 'Nitrogen formation',
    reactants: ['N', 'N'],
    products: ['N2'],
    activationEnergy: 0.1,
    preExponential: 1e10,
    deltaH: -9.8,               // very strong triple bond
    maxDistance: 3.0,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  // === Ammonia chemistry ===
  'NH2+H->NH3': {
    id: 'NH2+H->NH3',
    name: 'Ammonia formation from NH2 + H',
    reactants: ['NH2', 'H'],
    products: ['NH3'],
    activationEnergy: 0.2,
    preExponential: 1e10,
    deltaH: -4.5,
    maxDistance: 3.5,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  'NH3->NH2+H': {
    id: 'NH3->NH2+H',
    name: 'Ammonia dissociation',
    reactants: ['NH3'],
    products: ['NH2', 'H'],
    activationEnergy: 4.5,
    preExponential: 1e13,
    deltaH: 4.5,
    isReversible: true,
    isEnabled: true,
  },
  
  'N+H2->NH+H': {
    id: 'N+H2->NH+H',
    name: 'N + H2 -> NH + H (first step)',
    reactants: ['N', 'H2'],
    products: ['NH2'],          // simplified: skip NH intermediate
    activationEnergy: 2.0,
    preExponential: 1e8,
    deltaH: 1.0,
    maxDistance: 4.0,
    isReversible: true,
    isEnabled: true,
  },
  
  // === Methane chemistry ===
  'CH3+H->CH4': {
    id: 'CH3+H->CH4',
    name: 'Methane formation from CH3 + H',
    reactants: ['CH3', 'H'],
    products: ['CH4'],
    activationEnergy: 0.1,
    preExponential: 1e10,
    deltaH: -4.5,
    maxDistance: 3.5,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  'CH4->CH3+H': {
    id: 'CH4->CH3+H',
    name: 'Methane C-H dissociation',
    reactants: ['CH4'],
    products: ['CH3', 'H'],
    activationEnergy: 4.5,
    preExponential: 1e13,
    deltaH: 4.5,
    isReversible: true,
    isEnabled: true,
  },
  
  // === CO chemistry ===
  'C+O->CO': {
    id: 'C+O->CO',
    name: 'Carbon monoxide formation',
    reactants: ['C', 'O'],
    products: ['CO'],
    activationEnergy: 0.5,
    preExponential: 1e9,
    deltaH: -11.0,
    maxDistance: 3.5,
    isReversible: true,
    isEnabled: false,           // disabled - C atom not in our species set
  },
  
  // === HCl chemistry ===
  'H+Cl->HCl': {
    id: 'H+Cl->HCl',
    name: 'HCl formation',
    reactants: ['H', 'Cl'],
    products: ['HCl'],
    activationEnergy: 0.1,
    preExponential: 1e10,
    deltaH: -4.4,
    maxDistance: 3.0,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  'HCl->H+Cl': {
    id: 'HCl->H+Cl',
    name: 'HCl dissociation',
    reactants: ['HCl'],
    products: ['H', 'Cl'],
    activationEnergy: 4.4,
    preExponential: 1e13,
    deltaH: 4.4,
    isReversible: true,
    isEnabled: true,
  },
  
  'Cl+Cl->Cl2': {
    id: 'Cl+Cl->Cl2',
    name: 'Chlorine formation',
    reactants: ['Cl', 'Cl'],
    products: ['Cl2'],
    activationEnergy: 0.1,
    preExponential: 1e10,
    deltaH: -2.5,
    maxDistance: 3.5,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  // === Phosphine chemistry ===
  'PH2+H->PH3': {
    id: 'PH2+H->PH3',
    name: 'Phosphine formation from PH2 + H',
    reactants: ['PH2', 'H'],
    products: ['PH3'],
    activationEnergy: 0.3,
    preExponential: 1e10,
    deltaH: -3.5,
    maxDistance: 3.5,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  'PH3->PH2+H': {
    id: 'PH3->PH2+H',
    name: 'Phosphine P-H dissociation',
    reactants: ['PH3'],
    products: ['PH2', 'H'],
    activationEnergy: 3.5,
    preExponential: 1e13,
    deltaH: 3.5,
    isReversible: true,
    isEnabled: true,
  },
  
  // === H2S chemistry ===
  'HS+H->H2S': {
    id: 'HS+H->H2S',
    name: 'H2S formation from HS + H',
    reactants: ['HS', 'H'],
    products: ['H2S'],
    activationEnergy: 0.2,
    preExponential: 1e10,
    deltaH: -3.7,
    maxDistance: 3.5,
    requireApproaching: true,
    isReversible: true,
    isEnabled: true,
  },
  
  'H2S->HS+H': {
    id: 'H2S->HS+H',
    name: 'H2S S-H dissociation',
    reactants: ['H2S'],
    products: ['HS', 'H'],
    activationEnergy: 3.7,
    preExponential: 1e13,
    deltaH: 3.7,
    isReversible: true,
    isEnabled: true,
  },
  
  'S+H2->HS+H': {
    id: 'S+H2->HS+H',
    name: 'S + H2 -> HS + H',
    reactants: ['S', 'H2'],
    products: ['HS', 'H'],
    activationEnergy: 1.5,
    preExponential: 1e9,
    deltaH: 1.0,
    maxDistance: 4.0,
    isReversible: true,
    isEnabled: false,          // S atom not fully defined
  },
}

/**
 * Get all enabled reactions
 */
export function getEnabledReactions(): ReactionTemplate[] {
  return Object.values(REACTIONS).filter(r => r.isEnabled)
}

/**
 * Get reactions involving a specific species
 */
export function getReactionsFor(speciesId: string): ReactionTemplate[] {
  return Object.values(REACTIONS).filter(r => 
    r.isEnabled && (r.reactants.includes(speciesId) || r.products.includes(speciesId))
  )
}

/**
 * Get bimolecular reactions (2 reactants)
 */
export function getBimolecularReactions(): ReactionTemplate[] {
  return Object.values(REACTIONS).filter(r => 
    r.isEnabled && r.reactants.length === 2
  )
}

/**
 * Get unimolecular reactions (1 reactant, dissociation)
 */
export function getUnimolecularReactions(): ReactionTemplate[] {
  return Object.values(REACTIONS).filter(r => 
    r.isEnabled && r.reactants.length === 1
  )
}
