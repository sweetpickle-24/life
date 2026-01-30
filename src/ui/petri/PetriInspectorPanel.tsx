import { PetriSimState, MicrobeDetail } from '../../sim/petri/PetriTypes'

interface PetriInspectorPanelProps {
  petriState: PetriSimState | null
  selectedMicrobeId: number | null
  microbeDetail: MicrobeDetail | null
  onSelectMicrobe: (stableId: number | null) => void
}

export function PetriInspectorPanel({ 
  petriState,
  selectedMicrobeId, 
  microbeDetail,
  onSelectMicrobe,
}: PetriInspectorPanelProps) {
  const formatDegrees = (radians: number) => `${(radians * 180 / Math.PI).toFixed(0)}deg`
  const formatPercent = (val: number) => `${(val * 100).toFixed(0)}%`
  
  // Validate that detail matches the selected ID (avoid stale data race)
  const validDetail = microbeDetail && microbeDetail.id === selectedMicrobeId ? microbeDetail : null
  const isLoading = selectedMicrobeId !== null && validDetail === null
  const canNavigate = !!petriState && petriState.microbeCount > 0

  const formatGeneArray = (arr: ArrayLike<number>, maxItems: number = 64) => {
    const len = arr.length ?? 0
    const shown = Math.min(len, maxItems)
    const out: string[] = []
    for (let i = 0; i < shown; i++) {
      const v = (arr as any)[i] as number
      out.push(Number.isFinite(v) ? v.toFixed(3) : String(v))
    }
    return `${out.join(', ')}${len > shown ? `, … (+${len - shown} more)` : ''}`
  }

  const findStableIdIndex = (stableId: number): number => {
    const ids = petriState?.stableIds
    if (!ids) return -1
    for (let i = 0; i < ids.length; i++) {
      if (ids[i] === stableId) return i
    }
    return -1
  }

  const goRelative = (delta: number) => {
    const ids = petriState?.stableIds
    if (!ids || ids.length === 0) return

    // If nothing selected, pick the first one.
    if (selectedMicrobeId === null) {
      onSelectMicrobe(ids[0])
      return
    }

    const idx = findStableIdIndex(selectedMicrobeId)
    if (idx < 0) {
      onSelectMicrobe(ids[0])
      return
    }

    const nextIdx = (idx + delta + ids.length) % ids.length
    onSelectMicrobe(ids[nextIdx])
  }

  return (
    <aside className="inspector">
      <section className="inspector-section">
        <div className="flex items-center justify-between">
          <h2 className="section-title" style={{ marginBottom: 0 }}>Selected Microbe</h2>
          <div className="flex gap-sm">
            <button
              className="btn btn-secondary btn-icon"
              onClick={() => goRelative(-1)}
              title="Previous microbe"
              disabled={!canNavigate}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                <path d="M8.8 11.8L4.4 7l4.4-4.8 1.1 1-3.5 3.8 3.5 3.8-1.1 1z" />
              </svg>
            </button>
            <button
              className="btn btn-secondary btn-icon"
              onClick={() => goRelative(1)}
              title="Next microbe"
              disabled={!canNavigate}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                <path d="M5.2 11.8l-1.1-1L7.6 7 4.1 3.2l1.1-1L9.6 7l-4.4 4.8z" />
              </svg>
            </button>
          </div>
        </div>
        {isLoading ? (
          <p className="text-secondary text-sm">Loading microbe #{selectedMicrobeId}...</p>
        ) : selectedMicrobeId !== null && validDetail ? (
          <>
            <div className="card" style={{ marginBottom: '12px' }}>
              <div className="flex items-center gap-sm" style={{ marginBottom: '8px' }}>
                <div 
                  className="element-badge" 
                  style={{ 
                    background: validDetail.role === 'phototroph' 
                      ? 'rgba(48, 209, 88, 0.3)' 
                      : 'rgba(255, 69, 58, 0.3)',
                    color: validDetail.role === 'phototroph' ? '#30D158' : '#FF453A'
                  }}
                >
                  {validDetail.role === 'phototroph' ? 'P' : 'H'}
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {validDetail.role === 'phototroph' ? 'Phototroph' : 'Predator'}
                  </div>
                  <div className="text-xs text-secondary">ID #{validDetail.id}</div>
                </div>
              </div>
              {validDetail.inRefuge && (
                <div className="text-xs" style={{ color: '#30D158', marginTop: '4px' }}>
                  In Refuge Zone
                </div>
              )}
            </div>

            <div className="stat-row">
              <span className="stat-label">Energy</span>
              <span className="stat-value">
                {validDetail.energy.toFixed(1)} / {validDetail.maxEnergy.toFixed(0)}
              </span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Age</span>
              <span className="stat-value">{validDetail.age}</span>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Position</h3>
              <div className="stat-row">
                <span className="stat-label">X, Y</span>
                <span className="stat-value">
                  {validDetail.x.toFixed(1)}, {validDetail.y.toFixed(1)}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Heading</span>
                <span className="stat-value">{formatDegrees(validDetail.heading)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Movement Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Speed</span>
                <span className="stat-value">{validDetail.traits.speed.toFixed(2)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Turn Rate</span>
                <span className="stat-value">{formatDegrees(validDetail.traits.turnRate)}/step</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Tail Length</span>
                <span className="stat-value">{validDetail.traits.tailLength.toFixed(2)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Vision Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Range</span>
                <span className="stat-value">{validDetail.traits.visionRange.toFixed(1)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">FOV</span>
                <span className="stat-value">{formatDegrees(validDetail.traits.visionFov)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Camouflage</span>
                <span className="stat-value">{formatPercent(validDetail.traits.camouflage)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Body Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Size</span>
                <span className="stat-value">{validDetail.traits.size.toFixed(2)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Appendages</span>
                <span className="stat-value">{validDetail.traits.appendageCount}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Armor</span>
                <span className="stat-value">{validDetail.traits.armor.toFixed(2)}</span>
              </div>
              {validDetail.role === 'predator' && (
                <div className="stat-row">
                  <span className="stat-label">Attack</span>
                  <span className="stat-value">{validDetail.traits.attackStrength.toFixed(2)}</span>
                </div>
              )}
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Metabolism Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Rate</span>
                <span className="stat-value">{validDetail.traits.metabolismRate.toFixed(4)}</span>
              </div>
              {validDetail.role === 'phototroph' && (
                <div className="stat-row">
                  <span className="stat-label">Photosynthesis</span>
                  <span className="stat-value">{validDetail.traits.photosynthesisRate.toFixed(3)}</span>
                </div>
              )}
              <div className="stat-row">
                <span className="stat-label">Max Energy</span>
                <span className="stat-value">{validDetail.traits.maxEnergy.toFixed(0)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Repro Threshold</span>
                <span className="stat-value">{validDetail.traits.reproductionThreshold.toFixed(0)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Mating Cooldown</span>
                <span className="stat-value">{validDetail.matingCooldown}</span>
              </div>
            </div>

            {validDetail.role === 'predator' && (
              <div style={{ marginTop: '16px' }}>
                <h3 className="section-title">Predation Traits</h3>
                <div className="stat-row">
                  <span className="stat-label">Digest Efficiency</span>
                  <span className="stat-value">{formatPercent(validDetail.traits.digestEfficiency)}</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">Cannibalism Eff.</span>
                  <span className="stat-value">{formatPercent(validDetail.traits.cannibalismEfficiency)}</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">Starve Threshold</span>
                  <span className="stat-value">{validDetail.traits.starveThreshold.toFixed(0)}</span>
                </div>
              </div>
            )}

            {validDetail.role === 'predator' && (
              <div style={{ marginTop: '16px' }}>
                <h3 className="section-title">Digestion</h3>
                <div className="stat-row">
                  <span className="stat-label">Status</span>
                  <span className="stat-value" style={{ 
                    color: validDetail.digestRemaining > 0 ? '#FFD60A' : '#30D158' 
                  }}>
                    {validDetail.digestRemaining > 0 ? 'Digesting' : 'Hungry'}
                  </span>
                </div>
                {validDetail.digestRemaining > 0 && (
                  <>
                    <div className="stat-row">
                      <span className="stat-label">Time Left</span>
                      <span className="stat-value">{validDetail.digestRemaining.toFixed(0)}s</span>
                    </div>
                    <div className="stat-row">
                      <span className="stat-label">Gut Contents</span>
                      <span className="stat-value">{validDetail.digestEnergyRemaining.toFixed(1)}</span>
                    </div>
                  </>
                )}
                <div className="stat-row">
                  <span className="stat-label">Digest Duration</span>
                  <span className="stat-value">{validDetail.traits.digestionDuration.toFixed(0)}s</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">Digest Rate</span>
                  <span className="stat-value">{validDetail.traits.digestionRate.toFixed(2)}/s</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">Gut Capacity</span>
                  <span className="stat-value">{validDetail.traits.gutCapacity.toFixed(0)}</span>
                </div>
              </div>
            )}

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Environmental Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Refuge Resistance</span>
                <span className="stat-value">{formatPercent(validDetail.traits.refugeResistance)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Genetics</h3>
              <div className="stat-row">
                <span className="stat-label">Role Alleles</span>
                <span className="stat-value">
                  {validDetail.roleAllele1 === 'phototroph' ? 'P' : 'H'}/
                  {validDetail.roleAllele2 === 'phototroph' ? 'P' : 'H'}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Expressed Role</span>
                <span className="stat-value">{validDetail.expressedRole === 'phototroph' ? 'P' : 'H'}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">GRN Nodes</span>
                <span className="stat-value">{validDetail.grnNodeCount}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Connections</span>
                <span className="stat-value">{validDetail.grnConnectionCount}</span>
              </div>
            </div>

            {validDetail.topConnections.length > 0 && (
              <div style={{ marginTop: '16px' }}>
                <h3 className="section-title">Top GRN Weights</h3>
                <div className="log-list">
                  {validDetail.topConnections.slice(0, 5).map((conn, i) => (
                    <div key={i} className="log-item">
                      <span className="text-mono">
                        {conn.from}→{conn.to}: {conn.weight > 0 ? '+' : ''}{conn.weight.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Genome</h3>
              <div className="text-secondary text-xs" style={{ marginTop: '4px' }}>
                Showing first 64 values per array.
              </div>
              <div className="card" style={{ marginTop: '8px', padding: '12px' }}>
                <div className="stat-row">
                  <span className="stat-label">Raw Alleles</span>
                  <span className="stat-value">
                    {validDetail.genome.roleAllele1}/{validDetail.genome.roleAllele2}
                  </span>
                </div>
                <details style={{ marginTop: '10px' }}>
                  <summary className="text-sm" style={{ cursor: 'pointer' }}>weights1</summary>
                  <div className="text-mono text-xs text-secondary" style={{ marginTop: '8px', whiteSpace: 'pre-wrap' }}>
                    {formatGeneArray(validDetail.genome.weights1)}
                  </div>
                </details>
                <details style={{ marginTop: '10px' }}>
                  <summary className="text-sm" style={{ cursor: 'pointer' }}>weights2</summary>
                  <div className="text-mono text-xs text-secondary" style={{ marginTop: '8px', whiteSpace: 'pre-wrap' }}>
                    {formatGeneArray(validDetail.genome.weights2)}
                  </div>
                </details>
                <details style={{ marginTop: '10px' }}>
                  <summary className="text-sm" style={{ cursor: 'pointer' }}>biases1</summary>
                  <div className="text-mono text-xs text-secondary" style={{ marginTop: '8px', whiteSpace: 'pre-wrap' }}>
                    {formatGeneArray(validDetail.genome.biases1)}
                  </div>
                </details>
                <details style={{ marginTop: '10px' }}>
                  <summary className="text-sm" style={{ cursor: 'pointer' }}>biases2</summary>
                  <div className="text-mono text-xs text-secondary" style={{ marginTop: '8px', whiteSpace: 'pre-wrap' }}>
                    {formatGeneArray(validDetail.genome.biases2)}
                  </div>
                </details>
              </div>
            </div>
          </>
        ) : (
          <p className="text-secondary text-sm">Click a microbe to inspect it</p>
        )}
      </section>
    </aside>
  )
}
