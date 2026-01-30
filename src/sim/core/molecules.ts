/**
 * Molecule detection via connected components
 */

import { SimulationState } from './SimState'
import { ELEMENTS } from './elements'

export interface MoleculeInfo {
  atoms: number[]
  formula: string
  elementCounts: Map<number, number>
}

/**
 * Find all molecules (connected components in bond graph)
 */
export function findMolecules(state: SimulationState): MoleculeInfo[] {
  const visited = new Set<number>()
  const molecules: MoleculeInfo[] = []

  for (let i = 0; i < state.n; i++) {
    if (visited.has(i)) continue

    // BFS to find all atoms in this molecule
    const atoms: number[] = []
    const queue: number[] = [i]

    while (queue.length > 0) {
      const current = queue.shift()!
      if (visited.has(current)) continue

      visited.add(current)
      atoms.push(current)

      // Add bonded neighbors to queue
      for (const neighbor of state.getBondedAtoms(current)) {
        if (!visited.has(neighbor)) {
          queue.push(neighbor)
        }
      }
    }

    // Calculate molecular formula
    const elementCounts = new Map<number, number>()
    for (const atom of atoms) {
      const elem = state.elementIds[atom]
      elementCounts.set(elem, (elementCounts.get(elem) ?? 0) + 1)
    }

    const formula = generateFormula(elementCounts)

    molecules.push({
      atoms,
      formula,
      elementCounts
    })
  }

  return molecules
}

/**
 * Generate molecular formula string from element counts
 * Uses Hill system: C first, H second, then alphabetical
 */
function generateFormula(elementCounts: Map<number, number>): string {
  if (elementCounts.size === 0) return ''

  const parts: string[] = []

  // Carbon first
  if (elementCounts.has(6)) {
    const count = elementCounts.get(6)!
    parts.push('C' + (count > 1 ? count : ''))
    elementCounts.delete(6)
  }

  // Hydrogen second (if C present)
  if (parts.length > 0 && elementCounts.has(1)) {
    const count = elementCounts.get(1)!
    parts.push('H' + (count > 1 ? count : ''))
    elementCounts.delete(1)
  }

  // Rest alphabetically
  const remaining = Array.from(elementCounts.entries())
    .sort((a, b) => {
      const symA = ELEMENTS[a[0]]?.symbol ?? ''
      const symB = ELEMENTS[b[0]]?.symbol ?? ''
      return symA.localeCompare(symB)
    })

  for (const [elem, count] of remaining) {
    const symbol = ELEMENTS[elem]?.symbol ?? '?'
    parts.push(symbol + (count > 1 ? count : ''))
  }

  return parts.join('')
}

/**
 * Get molecule counts by formula
 */
export function getMoleculeFormulaCounts(molecules: MoleculeInfo[]): { formula: string; count: number }[] {
  const counts = new Map<string, number>()

  for (const mol of molecules) {
    counts.set(mol.formula, (counts.get(mol.formula) ?? 0) + 1)
  }

  return Array.from(counts.entries())
    .map(([formula, count]) => ({ formula, count }))
    .sort((a, b) => b.count - a.count)
}

/**
 * Get the molecule containing a specific atom
 */
export function getMoleculeForAtom(state: SimulationState, atomIndex: number): MoleculeInfo | null {
  const visited = new Set<number>()
  const atoms: number[] = []
  const queue: number[] = [atomIndex]

  while (queue.length > 0) {
    const current = queue.shift()!
    if (visited.has(current)) continue

    visited.add(current)
    atoms.push(current)

    for (const neighbor of state.getBondedAtoms(current)) {
      if (!visited.has(neighbor)) {
        queue.push(neighbor)
      }
    }
  }

  const elementCounts = new Map<number, number>()
  for (const atom of atoms) {
    const elem = state.elementIds[atom]
    elementCounts.set(elem, (elementCounts.get(elem) ?? 0) + 1)
  }

  return {
    atoms,
    formula: generateFormula(new Map(elementCounts)),
    elementCounts
  }
}
