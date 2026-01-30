/**
 * SimController - manages communication between main thread and physics worker
 */

export interface EnergyState {
  kinetic: number
  potentialLJ: number
  potentialCoulomb: number
  potentialBonds: number
  potentialAngles: number
  potentialTorsions: number
  total: number
}

export interface ReactionEvent {
  type: 'formed' | 'broken'
  atom1: number
  atom2: number
  element1: number
  element2: number
  bondOrder: number
  time: number
  templateName?: string  // for chemistry engine reactions
}

export interface MoleculeFormula {
  formula: string
  count: number
}

export interface SimState {
  atomCount: number
  positions: Float32Array
  velocities: Float32Array
  elementIds: Uint8Array
  charges: Float32Array
  bonds: [number, number][]
  energy: EnergyState
  temperature: number
  simTime: number
  moleculeCount: number
  moleculeFormulas: MoleculeFormula[]
  reactionLog: ReactionEvent[]
}

type WorkerMessageType = 
  | 'init'
  | 'start'
  | 'pause'
  | 'step'
  | 'reset'
  | 'spawn'
  | 'setSpeed'
  | 'setTemp'
  | 'setChemConfig'
  | 'stateUpdate'

interface WorkerMessage {
  type: WorkerMessageType
  payload?: unknown
}

export class SimController {
  private worker: Worker | null = null
  private isRunning = false
  private speed = 1
  private targetTemp = 300
  
  onStateUpdate: ((state: SimState) => void) | null = null

  async init(): Promise<void> {
    // Create worker
    this.worker = new Worker(
      new URL('./worker/physics.worker.ts', import.meta.url),
      { type: 'module' }
    )

    this.worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
      if (e.data.type === 'stateUpdate' && this.onStateUpdate) {
        this.onStateUpdate(e.data.payload as SimState)
      }
    }

    // Initialize simulation
    this.send('init', { 
      boxSize: 100,
      targetTemp: this.targetTemp,
    })
  }

  destroy(): void {
    this.worker?.terminate()
    this.worker = null
  }

  start(): void {
    this.isRunning = true
    this.send('start', { speed: this.speed })
  }

  pause(): void {
    this.isRunning = false
    this.send('pause', {})
  }

  step(): void {
    this.send('step', {})
  }

  reset(): void {
    this.isRunning = false
    this.send('reset', {})
  }

  setSpeed(speed: number): void {
    this.speed = speed
    if (this.isRunning) {
      this.send('setSpeed', { speed })
    }
  }

  setTargetTemperature(temp: number): void {
    this.targetTemp = temp
    this.send('setTemp', { temp })
  }

  spawnAtoms(elementId: number, count: number): void {
    this.send('spawn', { elementId, count })
  }

  setChemistryConfig(config: { enabled: boolean; allowRadicals: boolean; rateMultiplier: number }): void {
    this.send('setChemConfig', config)
  }

  private send(type: WorkerMessageType, payload: unknown): void {
    this.worker?.postMessage({ type, payload })
  }
}
