import { useState } from 'react'
import { SimState } from '../sim/SimController'
import { ELEMENTS } from '../sim/core/elements'

export interface ChemistrySettings {
  enabled: boolean
  allowRadicals: boolean
  rateMultiplier: number
}

interface ControlsPanelProps {
  isPaused: boolean
  simSpeed: number
  targetTemp: number
  chemSettings: ChemistrySettings
  onSpeedChange: (speed: number) => void
  onTempChange: (temp: number) => void
  onSpawnAtoms: (elementId: number, count: number) => void
  onChemSettingsChange: (settings: ChemistrySettings) => void
  simState: SimState | null
}

export function ControlsPanel({
  simSpeed,
  targetTemp,
  chemSettings,
  onSpeedChange,
  onTempChange,
  onSpawnAtoms,
  onChemSettingsChange,
  simState,
}: ControlsPanelProps) {
  const [spawnElement, setSpawnElement] = useState(1)
  const [spawnCount, setSpawnCount] = useState(10)

  const handleSpawn = () => {
    onSpawnAtoms(spawnElement, spawnCount)
  }

  // Get available elements (1-20)
  const elementOptions = Object.entries(ELEMENTS)
    .filter(([id]) => Number(id) >= 1 && Number(id) <= 20)
    .map(([id, elem]) => ({
      id: Number(id),
      symbol: elem.symbol,
      name: elem.name,
    }))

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

        <div className="control-group">
          <label className="control-label">Target Temperature: {targetTemp} K</label>
          <input
            type="range"
            min="10"
            max="1000"
            step="10"
            value={targetTemp}
            onChange={(e) => onTempChange(parseInt(e.target.value))}
          />
        </div>
      </section>

      <section className="sidebar-section">
        <h2 className="section-title">Spawn Atoms</h2>
        
        <div className="control-group">
          <label className="control-label">Element</label>
          <select
            value={spawnElement}
            onChange={(e) => setSpawnElement(parseInt(e.target.value))}
          >
            {elementOptions.map((elem) => (
              <option key={elem.id} value={elem.id}>
                {elem.symbol} - {elem.name}
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label className="control-label">Count</label>
          <input
            type="number"
            min="1"
            max="100"
            value={spawnCount}
            onChange={(e) => setSpawnCount(parseInt(e.target.value) || 1)}
          />
        </div>

        <button className="btn btn-primary" onClick={handleSpawn} style={{ width: '100%' }}>
          Spawn {spawnCount} {ELEMENTS[spawnElement]?.symbol ?? '?'}
        </button>
      </section>

      <section className="sidebar-section">
        <h2 className="section-title">Energy</h2>
        <div className="stat-row">
          <span className="stat-label">Kinetic</span>
          <span className="stat-value">{simState?.energy.kinetic.toFixed(2) ?? '0.00'}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Potential (LJ)</span>
          <span className="stat-value">{simState?.energy.potentialLJ.toFixed(2) ?? '0.00'}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Potential (Coulomb)</span>
          <span className="stat-value">{simState?.energy.potentialCoulomb.toFixed(2) ?? '0.00'}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Potential (Bonds)</span>
          <span className="stat-value">{simState?.energy.potentialBonds.toFixed(2) ?? '0.00'}</span>
        </div>
        <div className="stat-row" style={{ borderTop: '1px solid var(--tahoe-border)', paddingTop: '8px', marginTop: '8px' }}>
          <span className="stat-label">Total</span>
          <span className="stat-value">{simState?.energy.total.toFixed(2) ?? '0.00'}</span>
        </div>
      </section>

      <section className="sidebar-section">
        <h2 className="section-title">Chemistry</h2>
        
        <div className="control-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="checkbox"
            id="chem-enabled"
            checked={chemSettings.enabled}
            onChange={(e) => onChemSettingsChange({ ...chemSettings, enabled: e.target.checked })}
          />
          <label htmlFor="chem-enabled" className="control-label" style={{ margin: 0 }}>
            Template Reactions
          </label>
        </div>
        
        <div className="control-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="checkbox"
            id="chem-radicals"
            checked={chemSettings.allowRadicals}
            onChange={(e) => onChemSettingsChange({ ...chemSettings, allowRadicals: e.target.checked })}
          />
          <label htmlFor="chem-radicals" className="control-label" style={{ margin: 0 }}>
            Allow Radicals
          </label>
        </div>
        
        <div className="control-group">
          <label className="control-label">Reaction Rate: {chemSettings.rateMultiplier.toFixed(1)}x</label>
          <input
            type="range"
            min="0.1"
            max="5"
            step="0.1"
            value={chemSettings.rateMultiplier}
            onChange={(e) => onChemSettingsChange({ ...chemSettings, rateMultiplier: parseFloat(e.target.value) })}
          />
        </div>
      </section>

      <section className="sidebar-section">
        <h2 className="section-title">Statistics</h2>
        <div className="stat-row">
          <span className="stat-label">Atoms</span>
          <span className="stat-value">{simState?.atomCount ?? 0}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Bonds</span>
          <span className="stat-value">{simState?.bonds.length ?? 0}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Molecules</span>
          <span className="stat-value">{simState?.moleculeCount ?? 0}</span>
        </div>
        <div className="stat-row">
          <span className="stat-label">Sim Time</span>
          <span className="stat-value">{simState?.simTime.toFixed(2) ?? '0.00'} ps</span>
        </div>
      </section>
    </aside>
  )
}
