import { PetriSimState } from '../../sim/petri/PetriTypes'

interface PetriControlsPanelProps {
  isPaused: boolean
  simSpeed: number
  onSpeedChange: (speed: number) => void
  petriState: PetriSimState | null
}

export function PetriControlsPanel({
  simSpeed,
  onSpeedChange,
  petriState,
}: PetriControlsPanelProps) {
  return (
    <aside className="sidebar">
      <section className="sidebar-section">
        <h2 className="section-title">Simulation</h2>
        
        <div className="control-group">
          <label className="control-label">Speed: {simSpeed.toFixed(1)}x</label>
          <input
            type="range"
            min="0.1"
            max="5"
            step="0.1"
            value={simSpeed}
            onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
          />
        </div>
        
        <div className="stat-row">
          <span className="stat-label">Sim Time</span>
          <span className="stat-value">{petriState?.simTime.toFixed(1) ?? '0'}s</span>
        </div>
      </section>

      <section className="sidebar-section">
        <h2 className="section-title">Day/Night Cycle</h2>
        <div className="stat-row">
          <span className="stat-label">Light Level</span>
          <span className="stat-value">{((petriState?.lightLevel ?? 0) * 100).toFixed(0)}%</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Phase</span>
          <span className="stat-value">
            {petriState ? (petriState.dayPhase > 0.25 && petriState.dayPhase < 0.75 ? 'Day' : 'Night') : '-'}
          </span>
        </div>
        <div style={{ 
          height: '8px', 
          background: 'rgba(255,255,255,0.1)', 
          borderRadius: '4px',
          marginTop: '8px',
          overflow: 'hidden'
        }}>
          <div style={{
            width: `${(petriState?.lightLevel ?? 0) * 100}%`,
            height: '100%',
            background: 'linear-gradient(90deg, #FFD60A, #FF9500)',
            borderRadius: '4px',
            transition: 'width 0.3s ease'
          }} />
        </div>
      </section>

      <section className="sidebar-section">
        <h2 className="section-title">Population</h2>
        <div className="stat-row">
          <span className="stat-label">Total</span>
          <span className="stat-value">{petriState?.microbeCount ?? 0}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Phototrophs</span>
          <span className="stat-value" style={{ color: '#30D158' }}>
            {petriState?.phototrophs ?? 0}
          </span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Predators</span>
          <span className="stat-value" style={{ color: '#FF453A' }}>
            {petriState?.predators ?? 0}
          </span>
        </div>
        
        {petriState && petriState.microbeCount > 0 && (
          <div style={{ 
            height: '8px', 
            background: 'rgba(255,255,255,0.1)', 
            borderRadius: '4px',
            marginTop: '8px',
            overflow: 'hidden',
            display: 'flex'
          }}>
            <div style={{
              width: `${(petriState.phototrophs / petriState.microbeCount) * 100}%`,
              height: '100%',
              background: '#30D158',
            }} />
            <div style={{
              width: `${(petriState.predators / petriState.microbeCount) * 100}%`,
              height: '100%',
              background: '#FF453A',
            }} />
          </div>
        )}
      </section>

      <section className="sidebar-section">
        <h2 className="section-title">Energy</h2>
        <div className="stat-row">
          <span className="stat-label">Avg Energy</span>
          <span className="stat-value">{petriState?.avgEnergy.toFixed(1) ?? '0'}</span>
        </div>
      </section>

      <section className="sidebar-section">
        <h2 className="section-title">Events</h2>
        <div className="stat-row">
          <span className="stat-label">Births</span>
          <span className="stat-value" style={{ color: '#30D158' }}>
            {petriState?.births ?? 0}
          </span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Deaths</span>
          <span className="stat-value" style={{ color: '#FF453A' }}>
            {petriState?.deaths ?? 0}
          </span>
        </div>
        {petriState && petriState.births > 0 && (
          <div className="stat-row">
            <span className="stat-label">Net Growth</span>
            <span className="stat-value" style={{ 
              color: petriState.births > petriState.deaths ? '#30D158' : '#FF453A' 
            }}>
              {petriState.births > petriState.deaths ? '+' : ''}
              {petriState.births - petriState.deaths}
            </span>
          </div>
        )}
      </section>

      <section className="sidebar-section">
        <h2 className="section-title">Refuges</h2>
        <div className="stat-row">
          <span className="stat-label">Count</span>
          <span className="stat-value">{petriState?.refuges.length ?? 0}</span>
        </div>
        <p className="text-secondary text-xs" style={{ marginTop: '4px' }}>
          Green zones where predators are debuffed
        </p>
      </section>
    </aside>
  )
}
