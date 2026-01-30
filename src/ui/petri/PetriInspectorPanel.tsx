import { PetriSimState, MicrobeDetail } from '../../sim/petri/PetriTypes'

interface PetriInspectorPanelProps {
  petriState: PetriSimState | null
  selectedMicrobeId: number | null
  microbeDetail: MicrobeDetail | null
}

export function PetriInspectorPanel({ 
  selectedMicrobeId, 
  microbeDetail 
}: PetriInspectorPanelProps) {
  const formatDegrees = (radians: number) => `${(radians * 180 / Math.PI).toFixed(0)}deg`
  const formatPercent = (val: number) => `${(val * 100).toFixed(0)}%`
  
  return (
    <aside className="inspector">
      <section className="inspector-section">
        <h2 className="section-title">Selected Microbe</h2>
        {selectedMicrobeId !== null && microbeDetail ? (
          <>
            <div className="card" style={{ marginBottom: '12px' }}>
              <div className="flex items-center gap-sm" style={{ marginBottom: '8px' }}>
                <div 
                  className="element-badge" 
                  style={{ 
                    background: microbeDetail.role === 'phototroph' 
                      ? 'rgba(48, 209, 88, 0.3)' 
                      : 'rgba(255, 69, 58, 0.3)',
                    color: microbeDetail.role === 'phototroph' ? '#30D158' : '#FF453A'
                  }}
                >
                  {microbeDetail.role === 'phototroph' ? 'P' : 'H'}
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {microbeDetail.role === 'phototroph' ? 'Phototroph' : 'Predator'}
                  </div>
                  <div className="text-xs text-secondary">ID #{microbeDetail.id}</div>
                </div>
              </div>
              {microbeDetail.inRefuge && (
                <div className="text-xs" style={{ color: '#30D158', marginTop: '4px' }}>
                  In Refuge Zone
                </div>
              )}
            </div>

            <div className="stat-row">
              <span className="stat-label">Energy</span>
              <span className="stat-value">
                {microbeDetail.energy.toFixed(1)} / {microbeDetail.maxEnergy.toFixed(0)}
              </span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Age</span>
              <span className="stat-value">{microbeDetail.age}</span>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Position</h3>
              <div className="stat-row">
                <span className="stat-label">X, Y</span>
                <span className="stat-value">
                  {microbeDetail.x.toFixed(1)}, {microbeDetail.y.toFixed(1)}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Heading</span>
                <span className="stat-value">{formatDegrees(microbeDetail.heading)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Movement Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Speed</span>
                <span className="stat-value">{microbeDetail.traits.speed.toFixed(2)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Turn Rate</span>
                <span className="stat-value">{formatDegrees(microbeDetail.traits.turnRate)}/step</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Tail Length</span>
                <span className="stat-value">{microbeDetail.traits.tailLength.toFixed(2)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Vision Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Range</span>
                <span className="stat-value">{microbeDetail.traits.visionRange.toFixed(1)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">FOV</span>
                <span className="stat-value">{formatDegrees(microbeDetail.traits.visionFov)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Camouflage</span>
                <span className="stat-value">{formatPercent(microbeDetail.traits.camouflage)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Body Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Size</span>
                <span className="stat-value">{microbeDetail.traits.size.toFixed(2)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Appendages</span>
                <span className="stat-value">{microbeDetail.traits.appendageCount}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Armor</span>
                <span className="stat-value">{microbeDetail.traits.armor.toFixed(2)}</span>
              </div>
              {microbeDetail.role === 'predator' && (
                <div className="stat-row">
                  <span className="stat-label">Attack</span>
                  <span className="stat-value">{microbeDetail.traits.attackStrength.toFixed(2)}</span>
                </div>
              )}
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Metabolism Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Rate</span>
                <span className="stat-value">{microbeDetail.traits.metabolismRate.toFixed(4)}</span>
              </div>
              {microbeDetail.role === 'phototroph' && (
                <div className="stat-row">
                  <span className="stat-label">Photosynthesis</span>
                  <span className="stat-value">{microbeDetail.traits.photosynthesisRate.toFixed(3)}</span>
                </div>
              )}
              <div className="stat-row">
                <span className="stat-label">Max Energy</span>
                <span className="stat-value">{microbeDetail.traits.maxEnergy.toFixed(0)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Repro Threshold</span>
                <span className="stat-value">{microbeDetail.traits.reproductionThreshold.toFixed(0)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Mating Cooldown</span>
                <span className="stat-value">{microbeDetail.matingCooldown}</span>
              </div>
            </div>

            {microbeDetail.role === 'predator' && (
              <div style={{ marginTop: '16px' }}>
                <h3 className="section-title">Predation Traits</h3>
                <div className="stat-row">
                  <span className="stat-label">Digest Efficiency</span>
                  <span className="stat-value">{formatPercent(microbeDetail.traits.digestEfficiency)}</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">Cannibalism Eff.</span>
                  <span className="stat-value">{formatPercent(microbeDetail.traits.cannibalismEfficiency)}</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">Starve Threshold</span>
                  <span className="stat-value">{microbeDetail.traits.starveThreshold.toFixed(0)}</span>
                </div>
              </div>
            )}

            {microbeDetail.role === 'predator' && (
              <div style={{ marginTop: '16px' }}>
                <h3 className="section-title">Digestion</h3>
                <div className="stat-row">
                  <span className="stat-label">Status</span>
                  <span className="stat-value" style={{ 
                    color: microbeDetail.digestRemaining > 0 ? '#FFD60A' : '#30D158' 
                  }}>
                    {microbeDetail.digestRemaining > 0 ? 'Digesting' : 'Hungry'}
                  </span>
                </div>
                {microbeDetail.digestRemaining > 0 && (
                  <>
                    <div className="stat-row">
                      <span className="stat-label">Time Left</span>
                      <span className="stat-value">{microbeDetail.digestRemaining.toFixed(0)}s</span>
                    </div>
                    <div className="stat-row">
                      <span className="stat-label">Gut Contents</span>
                      <span className="stat-value">{microbeDetail.digestEnergyRemaining.toFixed(1)}</span>
                    </div>
                  </>
                )}
                <div className="stat-row">
                  <span className="stat-label">Digest Duration</span>
                  <span className="stat-value">{microbeDetail.traits.digestionDuration.toFixed(0)}s</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">Digest Rate</span>
                  <span className="stat-value">{microbeDetail.traits.digestionRate.toFixed(2)}/s</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label">Gut Capacity</span>
                  <span className="stat-value">{microbeDetail.traits.gutCapacity.toFixed(0)}</span>
                </div>
              </div>
            )}

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Environmental Traits</h3>
              <div className="stat-row">
                <span className="stat-label">Refuge Resistance</span>
                <span className="stat-value">{formatPercent(microbeDetail.traits.refugeResistance)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Genetics</h3>
              <div className="stat-row">
                <span className="stat-label">Role Alleles</span>
                <span className="stat-value">
                  {microbeDetail.roleAllele1 === 'phototroph' ? 'P' : 'H'}/
                  {microbeDetail.roleAllele2 === 'phototroph' ? 'P' : 'H'}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">GRN Nodes</span>
                <span className="stat-value">{microbeDetail.grnNodeCount}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Connections</span>
                <span className="stat-value">{microbeDetail.grnConnectionCount}</span>
              </div>
            </div>

            {microbeDetail.topConnections.length > 0 && (
              <div style={{ marginTop: '16px' }}>
                <h3 className="section-title">Top GRN Weights</h3>
                <div className="log-list">
                  {microbeDetail.topConnections.slice(0, 5).map((conn, i) => (
                    <div key={i} className="log-item">
                      <span className="text-mono">
                        {conn.from}→{conn.to}: {conn.weight > 0 ? '+' : ''}{conn.weight.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-secondary text-sm">Click a microbe to inspect it</p>
        )}
      </section>
    </aside>
  )
}
