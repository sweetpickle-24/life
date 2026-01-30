import { ReactNode } from 'react'
import { SimState } from '../../sim/SimController'
import { PetriSimState } from '../../sim/petri/PetriTypes'

export type TabId = 'atoms' | 'petri'

interface AppShellProps {
  children: ReactNode
  activeTab: TabId
  onTabChange: (tab: TabId) => void
  isPaused: boolean
  onPlayPause: () => void
  onStep: () => void
  onReset: () => void
  simState: SimState | null
  petriState: PetriSimState | null
}

export function AppShell({ 
  children, 
  activeTab,
  onTabChange,
  isPaused, 
  onPlayPause, 
  onStep, 
  onReset,
  simState,
  petriState
}: AppShellProps) {
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="tab-switcher">
            <button 
              className={`tab-btn ${activeTab === 'atoms' ? 'active' : ''}`}
              onClick={() => onTabChange('atoms')}
            >
              Atoms
            </button>
            <button 
              className={`tab-btn ${activeTab === 'petri' ? 'active' : ''}`}
              onClick={() => onTabChange('petri')}
            >
              Petri Dish
            </button>
          </div>
        </div>
        <div className="topbar-controls">
          {activeTab === 'atoms' ? (
            <>
              <span className="text-sm text-secondary text-mono">
                {simState ? `${simState.atomCount} atoms` : '0 atoms'}
              </span>
              <span className="text-sm text-secondary">|</span>
              <span className="text-sm text-secondary text-mono">
                {simState ? `${simState.moleculeCount} molecules` : '0 molecules'}
              </span>
              <span className="text-sm text-secondary">|</span>
              <span className="text-sm text-secondary text-mono">
                T: {simState ? simState.temperature.toFixed(1) : '0'} K
              </span>
            </>
          ) : (
            <>
              <span className="text-sm text-secondary text-mono">
                {petriState ? `${petriState.microbeCount} microbes` : '0 microbes'}
              </span>
              <span className="text-sm text-secondary">|</span>
              <span className="text-sm text-secondary text-mono">
                {petriState ? `${petriState.phototrophs} photo` : '0 photo'}
              </span>
              <span className="text-sm text-secondary">|</span>
              <span className="text-sm text-secondary text-mono">
                {petriState ? `${petriState.predators} pred` : '0 pred'}
              </span>
              <span className="text-sm text-secondary">|</span>
              <span className="text-sm text-secondary text-mono">
                {petriState ? (petriState.dayPhase > 0.25 && petriState.dayPhase < 0.75 ? 'Day' : 'Night') : 'Day'} {petriState ? `${(petriState.lightLevel * 100).toFixed(0)}%` : '0%'}
              </span>
            </>
          )}
          <div className="flex gap-sm" style={{ marginLeft: '16px' }}>
            <button className="btn btn-secondary btn-icon" onClick={onPlayPause} title={isPaused ? 'Play' : 'Pause'}>
              {isPaused ? (
                <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                  <path d="M3 1.5v11l9-5.5L3 1.5z"/>
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                  <rect x="2" y="1" width="3.5" height="12" rx="1"/>
                  <rect x="8.5" y="1" width="3.5" height="12" rx="1"/>
                </svg>
              )}
            </button>
            <button className="btn btn-secondary btn-icon" onClick={onStep} title="Step" disabled={!isPaused}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                <path d="M2 1.5v11l6-5.5L2 1.5z"/>
                <rect x="10" y="1" width="2" height="12" rx="0.5"/>
              </svg>
            </button>
            <button className="btn btn-secondary btn-icon" onClick={onReset} title="Reset">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                <path d="M7 1a6 6 0 1 0 6 6h-1.5A4.5 4.5 0 1 1 7 2.5V5l3.5-2.5L7 0v1z"/>
              </svg>
            </button>
          </div>
        </div>
      </header>
      {children}
    </div>
  )
}
