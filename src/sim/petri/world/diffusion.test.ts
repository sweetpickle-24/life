/**
 * Unit tests for nutrient field diffusion
 */

import { describe, it, expect, beforeEach } from 'vitest'

const GRID_SIZE = 32 // Smaller for faster tests
const DISH_RADIUS = 100

interface DiffusionConfig {
  diffusionRate: number
  decayRate: number
  replenishRate: number
  dt: number
}

function diffuseNutrients(
  grid: Float32Array,
  config: DiffusionConfig,
  dishRadius: number,
  gridSize: number
): Float32Array {
  const D = config.diffusionRate * config.dt
  const decay = config.decayRate * config.dt
  const replenish = config.replenishRate * config.dt
  
  const newGrid = new Float32Array(grid.length)
  
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const idx = y * gridSize + x
      
      // Check if inside dish
      const wx = (x / gridSize * 2 - 1) * dishRadius
      const wy = (y / gridSize * 2 - 1) * dishRadius
      const distSq = wx * wx + wy * wy
      
      if (distSq > dishRadius * dishRadius) {
        newGrid[idx] = 0
        continue
      }
      
      // 5-point Laplacian
      let laplacian = -4 * grid[idx]
      if (x > 0) laplacian += grid[idx - 1]
      else laplacian += grid[idx] // No-flux boundary
      if (x < gridSize - 1) laplacian += grid[idx + 1]
      else laplacian += grid[idx]
      if (y > 0) laplacian += grid[idx - gridSize]
      else laplacian += grid[idx]
      if (y < gridSize - 1) laplacian += grid[idx + gridSize]
      else laplacian += grid[idx]
      
      newGrid[idx] = grid[idx] + D * laplacian - decay * grid[idx] + replenish
      newGrid[idx] = Math.max(0, Math.min(255, newGrid[idx]))
    }
  }
  
  return newGrid
}

describe('Nutrient Diffusion', () => {
  let grid: Float32Array
  let config: DiffusionConfig
  
  beforeEach(() => {
    grid = new Float32Array(GRID_SIZE * GRID_SIZE)
    config = {
      diffusionRate: 0.5,
      decayRate: 0.001,
      replenishRate: 0.002,
      dt: 0.016
    }
  })
  
  describe('diffuseNutrients', () => {
    it('should never produce negative values', () => {
      // Start with some nutrients
      for (let i = 0; i < grid.length; i++) {
        grid[i] = Math.random() * 100
      }
      
      // Run many diffusion steps
      for (let step = 0; step < 100; step++) {
        grid = diffuseNutrients(grid, config, DISH_RADIUS, GRID_SIZE)
        
        for (let i = 0; i < grid.length; i++) {
          expect(grid[i]).toBeGreaterThanOrEqual(0)
        }
      }
    })
    
    it('should smooth out spikes over time', () => {
      // Create a spike in the center
      const centerIdx = Math.floor(GRID_SIZE / 2) * GRID_SIZE + Math.floor(GRID_SIZE / 2)
      grid[centerIdx] = 200
      
      const initialSpike = grid[centerIdx]
      const initialNeighbor = grid[centerIdx + 1]
      
      // Run diffusion
      for (let step = 0; step < 50; step++) {
        grid = diffuseNutrients(grid, config, DISH_RADIUS, GRID_SIZE)
      }
      
      // Spike should have decreased
      expect(grid[centerIdx]).toBeLessThan(initialSpike)
      
      // Neighbors should have increased (if they were inside dish)
      const neighborX = (((centerIdx + 1) % GRID_SIZE) / GRID_SIZE * 2 - 1) * DISH_RADIUS
      const neighborY = (Math.floor((centerIdx + 1) / GRID_SIZE) / GRID_SIZE * 2 - 1) * DISH_RADIUS
      const neighborInside = neighborX * neighborX + neighborY * neighborY < DISH_RADIUS * DISH_RADIUS
      
      if (neighborInside && initialNeighbor === 0) {
        expect(grid[centerIdx + 1]).toBeGreaterThan(initialNeighbor)
      }
    })
    
    it('should keep values bounded to [0, 255]', () => {
      // Start with max values
      grid.fill(255)
      
      // Run with high replenish rate
      const highReplenish = { ...config, replenishRate: 1.0 }
      
      for (let step = 0; step < 20; step++) {
        grid = diffuseNutrients(grid, highReplenish, DISH_RADIUS, GRID_SIZE)
        
        for (let i = 0; i < grid.length; i++) {
          expect(grid[i]).toBeLessThanOrEqual(255)
        }
      }
    })
    
    it('should maintain zero outside dish boundary', () => {
      // Fill with nutrients everywhere
      grid.fill(100)
      
      // Run diffusion
      for (let step = 0; step < 20; step++) {
        grid = diffuseNutrients(grid, config, DISH_RADIUS, GRID_SIZE)
      }
      
      // Check corners (definitely outside circular dish)
      const corners = [
        0, // top-left
        GRID_SIZE - 1, // top-right
        (GRID_SIZE - 1) * GRID_SIZE, // bottom-left
        GRID_SIZE * GRID_SIZE - 1 // bottom-right
      ]
      
      for (const idx of corners) {
        expect(grid[idx]).toBe(0)
      }
    })
    
    it('should equilibrate toward replenish/decay balance', () => {
      // Use higher rates for faster equilibration
      const fastConfig = {
        diffusionRate: 0.1,
        decayRate: 0.1,
        replenishRate: 1.0,
        dt: 0.1
      }
      
      // Start empty
      grid.fill(0)
      
      // Run until steady state
      for (let step = 0; step < 500; step++) {
        grid = diffuseNutrients(grid, fastConfig, DISH_RADIUS, GRID_SIZE)
      }
      
      // At equilibrium: decay * N ≈ replenish
      // So N ≈ replenish / decay = 1.0 / 0.1 = 10
      const expectedEquilibrium = fastConfig.replenishRate / fastConfig.decayRate
      
      // Check center point (definitely inside dish)
      const centerIdx = Math.floor(GRID_SIZE / 2) * GRID_SIZE + Math.floor(GRID_SIZE / 2)
      
      // Should be close to equilibrium (within generous bounds due to diffusion and boundary effects)
      expect(grid[centerIdx]).toBeGreaterThan(expectedEquilibrium * 0.1)
      expect(grid[centerIdx]).toBeLessThan(expectedEquilibrium * 2.0)
    })
    
    it('should preserve total mass approximately (with low decay/replenish)', () => {
      // Set up with low decay and zero replenish
      const conservativeConfig = {
        diffusionRate: 0.5,
        decayRate: 0,
        replenishRate: 0,
        dt: 0.016
      }
      
      // Add some nutrients in center
      const centerIdx = Math.floor(GRID_SIZE / 2) * GRID_SIZE + Math.floor(GRID_SIZE / 2)
      grid[centerIdx] = 100
      grid[centerIdx + 1] = 100
      grid[centerIdx + GRID_SIZE] = 100
      grid[centerIdx + GRID_SIZE + 1] = 100
      
      const initialSum = grid.reduce((a, b) => a + b, 0)
      
      // Run diffusion
      for (let step = 0; step < 20; step++) {
        grid = diffuseNutrients(grid, conservativeConfig, DISH_RADIUS, GRID_SIZE)
      }
      
      const finalSum = grid.reduce((a, b) => a + b, 0)
      
      // Should be approximately conserved (within 10% due to boundary effects)
      expect(Math.abs(finalSum - initialSum) / initialSum).toBeLessThan(0.1)
    })
  })
})
