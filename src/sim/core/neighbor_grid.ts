/**
 * Spatial hashing / cell list for O(n) neighbor search with cutoff
 */

export class NeighborGrid {
  private cellSize: number
  private invCellSize: number
  private gridDim: number
  private cells: Map<number, number[]>
  private boxSize: number

  constructor(boxSize: number, cutoff: number) {
    this.boxSize = boxSize
    this.cellSize = cutoff
    this.invCellSize = 1 / cutoff
    this.gridDim = Math.ceil((boxSize * 2) / cutoff) + 2
    this.cells = new Map()
  }

  /**
   * Clear the grid
   */
  clear(): void {
    this.cells.clear()
  }

  /**
   * Hash a position to a cell index
   */
  private hash(x: number, y: number, z: number): number {
    const offset = this.boxSize + this.cellSize
    const cx = Math.floor((x + offset) * this.invCellSize)
    const cy = Math.floor((y + offset) * this.invCellSize)
    const cz = Math.floor((z + offset) * this.invCellSize)
    return cx + cy * this.gridDim + cz * this.gridDim * this.gridDim
  }

  /**
   * Insert an atom into the grid
   */
  insert(atomIndex: number, x: number, y: number, z: number): void {
    const cellIndex = this.hash(x, y, z)
    if (!this.cells.has(cellIndex)) {
      this.cells.set(cellIndex, [])
    }
    this.cells.get(cellIndex)!.push(atomIndex)
  }

  /**
   * Build the grid from positions array
   */
  build(positions: Float32Array, n: number): void {
    this.clear()
    for (let i = 0; i < n; i++) {
      const x = positions[i * 3]
      const y = positions[i * 3 + 1]
      const z = positions[i * 3 + 2]
      this.insert(i, x, y, z)
    }
  }

  /**
   * Get all neighbor pairs within cutoff
   * Returns array of [i, j] pairs where i < j
   */
  getNeighborPairs(positions: Float32Array, n: number, cutoffSq: number): [number, number][] {
    const pairs: [number, number][] = []

    for (let i = 0; i < n; i++) {
      const xi = positions[i * 3]
      const yi = positions[i * 3 + 1]
      const zi = positions[i * 3 + 2]

      // Check 27 neighboring cells (3x3x3)
      const offset = this.boxSize + this.cellSize
      const cx = Math.floor((xi + offset) * this.invCellSize)
      const cy = Math.floor((yi + offset) * this.invCellSize)
      const cz = Math.floor((zi + offset) * this.invCellSize)

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            const ncx = cx + dx
            const ncy = cy + dy
            const ncz = cz + dz
            const cellIndex = ncx + ncy * this.gridDim + ncz * this.gridDim * this.gridDim

            const cell = this.cells.get(cellIndex)
            if (!cell) continue

            for (const j of cell) {
              if (j <= i) continue // avoid double counting

              const dx = positions[j * 3] - xi
              const dy = positions[j * 3 + 1] - yi
              const dz = positions[j * 3 + 2] - zi
              const distSq = dx * dx + dy * dy + dz * dz

              if (distSq < cutoffSq) {
                pairs.push([i, j])
              }
            }
          }
        }
      }
    }

    return pairs
  }

  /**
   * Iterate over all neighbor pairs and call callback
   * More efficient than building a list when you just need to iterate once
   */
  forEachPair(
    positions: Float32Array, 
    n: number, 
    cutoffSq: number,
    callback: (i: number, j: number, dx: number, dy: number, dz: number, distSq: number) => void
  ): void {
    for (let i = 0; i < n; i++) {
      const xi = positions[i * 3]
      const yi = positions[i * 3 + 1]
      const zi = positions[i * 3 + 2]

      const offset = this.boxSize + this.cellSize
      const cx = Math.floor((xi + offset) * this.invCellSize)
      const cy = Math.floor((yi + offset) * this.invCellSize)
      const cz = Math.floor((zi + offset) * this.invCellSize)

      for (let dcx = -1; dcx <= 1; dcx++) {
        for (let dcy = -1; dcy <= 1; dcy++) {
          for (let dcz = -1; dcz <= 1; dcz++) {
            const ncx = cx + dcx
            const ncy = cy + dcy
            const ncz = cz + dcz
            const cellIndex = ncx + ncy * this.gridDim + ncz * this.gridDim * this.gridDim

            const cell = this.cells.get(cellIndex)
            if (!cell) continue

            for (const j of cell) {
              if (j <= i) continue

              const dx = positions[j * 3] - xi
              const dy = positions[j * 3 + 1] - yi
              const dz = positions[j * 3 + 2] - zi
              const distSq = dx * dx + dy * dy + dz * dz

              if (distSq < cutoffSq) {
                callback(i, j, dx, dy, dz, distSq)
              }
            }
          }
        }
      }
    }
  }
}
