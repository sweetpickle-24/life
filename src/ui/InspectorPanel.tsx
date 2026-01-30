import { SimState } from '../sim/SimController'
import { ELEMENTS } from '../sim/core/elements'

interface InspectorPanelProps {
  simState: SimState | null
  selectedAtomId: number | null
}

export function InspectorPanel({ simState, selectedAtomId }: InspectorPanelProps) {
  const selectedAtom = selectedAtomId !== null && simState ? {
    id: selectedAtomId,
    elementId: simState.elementIds[selectedAtomId],
    x: simState.positions[selectedAtomId * 3],
    y: simState.positions[selectedAtomId * 3 + 1],
    z: simState.positions[selectedAtomId * 3 + 2],
    vx: simState.velocities[selectedAtomId * 3],
    vy: simState.velocities[selectedAtomId * 3 + 1],
    vz: simState.velocities[selectedAtomId * 3 + 2],
    charge: simState.charges[selectedAtomId],
    bondCount: simState.bonds.filter(([a, b]) => a === selectedAtomId || b === selectedAtomId).length,
  } : null

  const element = selectedAtom ? ELEMENTS[selectedAtom.elementId] : null

  // Get top molecule formulas
  const topMolecules = simState?.moleculeFormulas.slice(0, 10) ?? []

  return (
    <aside className="inspector">
      <section className="inspector-section">
        <h2 className="section-title">Selected Atom</h2>
        {selectedAtom && element ? (
          <>
            <div className="card" style={{ marginBottom: '12px' }}>
              <div className="flex items-center gap-sm" style={{ marginBottom: '12px' }}>
                <div 
                  className="element-badge" 
                  style={{ background: `#${element.color.toString(16).padStart(6, '0')}40` }}
                >
                  {element.symbol}
                </div>
                <div>
                  <div style={{ fontWeight: 600 }}>{element.name}</div>
                  <div className="text-xs text-secondary">Atom #{selectedAtom.id}</div>
                </div>
              </div>
            </div>

            <div className="stat-row">
              <span className="stat-label">Mass</span>
              <span className="stat-value">{element.mass.toFixed(3)} u</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Charge</span>
              <span className="stat-value">{selectedAtom.charge.toFixed(3)} e</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Valence</span>
              <span className="stat-value">{element.valence}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Bonds</span>
              <span className="stat-value">{selectedAtom.bondCount}</span>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Position</h3>
              <div className="stat-row">
                <span className="stat-label">X</span>
                <span className="stat-value">{selectedAtom.x.toFixed(3)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Y</span>
                <span className="stat-value">{selectedAtom.y.toFixed(3)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Z</span>
                <span className="stat-value">{selectedAtom.z.toFixed(3)}</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <h3 className="section-title">Velocity</h3>
              <div className="stat-row">
                <span className="stat-label">Vx</span>
                <span className="stat-value">{selectedAtom.vx.toFixed(3)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Vy</span>
                <span className="stat-value">{selectedAtom.vy.toFixed(3)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Vz</span>
                <span className="stat-value">{selectedAtom.vz.toFixed(3)}</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">|V|</span>
                <span className="stat-value">
                  {Math.sqrt(selectedAtom.vx ** 2 + selectedAtom.vy ** 2 + selectedAtom.vz ** 2).toFixed(3)}
                </span>
              </div>
            </div>
          </>
        ) : (
          <p className="text-secondary text-sm">Click an atom to inspect it</p>
        )}
      </section>

      <section className="inspector-section">
        <h2 className="section-title">Top Molecules</h2>
        {topMolecules.length > 0 ? (
          <div className="log-list">
            {topMolecules.map((formula, i) => (
              <div key={i} className="log-item">
                {formula.formula}: {formula.count}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-secondary text-sm">No molecules formed yet</p>
        )}
      </section>

      <section className="inspector-section">
        <h2 className="section-title">Reaction Log</h2>
        {simState && simState.reactionLog.length > 0 ? (
          <div className="log-list">
            {simState.reactionLog.slice(-20).reverse().map((event, i) => (
              <div 
                key={i} 
                className={`log-item ${event.type === 'formed' ? 'bond-formed' : 'bond-broken'}`}
              >
                <span className="text-mono">
                  {event.type === 'formed' ? '+' : '-'} {ELEMENTS[event.element1]?.symbol ?? '?'}-{ELEMENTS[event.element2]?.symbol ?? '?'}
                  {event.templateName && (
                    <span className="text-secondary" style={{ marginLeft: '4px', fontSize: '10px' }}>
                      ({event.templateName})
                    </span>
                  )}
                </span>
                <span className="text-secondary" style={{ marginLeft: '8px' }}>
                  t={event.time.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-secondary text-sm">No reactions yet</p>
        )}
      </section>
    </aside>
  )
}
