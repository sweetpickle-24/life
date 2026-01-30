/**
 * PetriController - manages communication between main thread and petri worker
 */

import { 
  PetriConfig, 
  PetriSimState, 
  MicrobeDetail,
  PetriWorkerMessage,
  PetriWorkerMessageType,
  DEFAULT_PETRI_CONFIG 
} from './PetriTypes'

export class PetriController {
  private worker: Worker | null = null
  private isRunning = false
  private speed = 1
  private config: PetriConfig = { ...DEFAULT_PETRI_CONFIG }
  
  onStateUpdate: ((state: PetriSimState) => void) | null = null
  onMicrobeDetail: ((detail: MicrobeDetail) => void) | null = null

  async init(config?: Partial<PetriConfig>): Promise<void> {
    if (config) {
      this.config = { ...this.config, ...config }
    }

    // Create worker
    this.worker = new Worker(
      new URL('./worker/petri.worker.ts', import.meta.url),
      { type: 'module' }
    )

    this.worker.onmessage = (e: MessageEvent<PetriWorkerMessage>) => {
      if (e.data.type === 'stateUpdate' && this.onStateUpdate) {
        this.onStateUpdate(e.data.payload as PetriSimState)
      } else if (e.data.type === 'microbeDetail' && this.onMicrobeDetail) {
        this.onMicrobeDetail(e.data.payload as MicrobeDetail)
      }
    }

    // Initialize simulation
    this.send('init', this.config)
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

  setConfig(config: Partial<PetriConfig>): void {
    this.config = { ...this.config, ...config }
    this.send('setConfig', config)
  }

  selectMicrobe(id: number | null): void {
    this.send('selectMicrobe', { id })
  }

  getIsRunning(): boolean {
    return this.isRunning
  }

  private send(type: PetriWorkerMessageType, payload: unknown): void {
    this.worker?.postMessage({ type, payload })
  }
}
