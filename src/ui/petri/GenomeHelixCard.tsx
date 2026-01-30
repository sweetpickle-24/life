import { useState, useMemo } from 'react'

interface GenomeHelixCardProps {
  genome: {
    weights1: Float32Array
    weights2: Float32Array
    biases1: Float32Array
    biases2: Float32Array
    roleAllele1: number
    roleAllele2: number
  }
}

type DatasetKey = 'weights1' | 'weights2' | 'biases1' | 'biases2'

const DATASETS: { key: DatasetKey; label: string }[] = [
  { key: 'weights1', label: 'W1' },
  { key: 'weights2', label: 'W2' },
  { key: 'biases1', label: 'B1' },
  { key: 'biases2', label: 'B2' },
]

const NODE_LABELS: string[] = [
  // Inputs (0-5)
  'BIAS',
  'LIGHT',
  'ENERGY_FRAC',
  'IN_REFUGE',
  'ROLE',
  'THREAT',
  // Outputs (6-33)
  'SPEED',
  'TURN_RATE',
  'VISION_RANGE',
  'VISION_FOV',
  'METABOLISM',
  'PHOTOSYNTHESIS',
  'MAX_ENERGY',
  'ATTACK',
  'ARMOR',
  'SIZE',
  'TAIL_LENGTH',
  'APPENDAGES',
  'CAMOUFLAGE',
  'REPRO_THRESHOLD',
  'DIGEST_EFF',
  'CANNIBAL_EFF',
  'STARVE_THRESHOLD',
  'REFUGE_RESIST',
  'DIGESTION_DURATION',
  'DIGESTION_RATE',
  'GUT_CAPACITY',
  'MATING_PEAK',
  'MATING_WIDTH',
  'HERD_ATTRACTION',
  'GATHER_RADIUS',
  'TWIN_RATE',
  'MAX_AGE',
  'SENESCENCE',
]

function formatSignedFixed(val: number, digits: number = 3): string {
  const sign = val >= 0 ? '+' : ''
  return `${sign}${val.toFixed(digits)}`
}

// Map a value to a color: negative = blue/cyan, positive = orange/red, zero = neutral
function valueToColor(val: number): string {
  const clamped = Math.max(-1.5, Math.min(1.5, val))
  const normalized = (clamped + 1.5) / 3 // 0 to 1

  // More contrast than the old RGB ramp: vivid ends, clean neutral midpoint.
  // Negative side: deep-ish cyan/blue -> near-white.
  // Positive side: near-white -> saturated orange/red.
  if (normalized < 0.5) {
    const t = normalized * 2 // 0..1
    const sat = 88
    const hue = 205
    const light = 52 + t * 44 // 52..96
    return `hsl(${hue} ${sat}% ${light}%)`
  }

  const t = (normalized - 0.5) * 2 // 0..1
  const sat = 92
  const hue = 18
  const light = 96 - t * 44 // 96..52
  return `hsl(${hue} ${sat}% ${light}%)`
}

// Sample data to show on helix (don't show all 729 values)
function sampleData(arr: ArrayLike<number>, maxSamples: number = 40): { value: number; idx: number }[] {
  const len = arr.length
  if (len <= maxSamples) {
    return Array.from({ length: len }, (_, i) => ({ value: arr[i], idx: i }))
  }
  
  const step = len / maxSamples
  const result: { value: number; idx: number }[] = []
  for (let i = 0; i < maxSamples; i++) {
    const idx = Math.floor(i * step)
    result.push({ value: arr[idx], idx })
  }
  return result
}

export function GenomeHelixCard({ genome }: GenomeHelixCardProps) {
  const [activeDataset, setActiveDataset] = useState<DatasetKey>('weights1')
  const [showRaw, setShowRaw] = useState(false)
  const [hovered, setHovered] = useState<{ text: string; x: number; y: number } | null>(null)
  
  const data = genome[activeDataset]
  const samples = useMemo(() => sampleData(data, 40), [data])

  const legendLeft = valueToColor(-1.5)
  const legendMid = valueToColor(0)
  const legendRight = valueToColor(1.5)
  
  // SVG dimensions
  const width = 240
  const height = 280
  const helixHeight = 260
  const centerX = width / 2
  const amplitude = 45
  const verticalSpacing = helixHeight / samples.length
  
  // Generate helix paths
  const strand1Points: string[] = []
  const strand2Points: string[] = []
  const rungs: { y: number; x1: number; x2: number; color: string; value: number; idx: number }[] = []
  
  const datasetLabel = DATASETS.find(d => d.key === activeDataset)?.label ?? activeDataset
  const isWeights = activeDataset === 'weights1' || activeDataset === 'weights2'
  const isBiases = activeDataset === 'biases1' || activeDataset === 'biases2'
  
  const tooltipFor = (sampleIdx: number, value: number): string => {
    if (isWeights) {
      // Weight matrix is indexed as [to * GRN_NODES + from]
      const GRN_NODES = 34
      const to = Math.floor(sampleIdx / GRN_NODES)
      const from = sampleIdx % GRN_NODES
      const toLabel = NODE_LABELS[to] ?? `NODE_${to}`
      const fromLabel = NODE_LABELS[from] ?? `NODE_${from}`
      return `${fromLabel} → ${toLabel}: ${formatSignedFixed(value)} (${datasetLabel} #${sampleIdx})`
    }
    if (isBiases) {
      const nodeLabel = NODE_LABELS[sampleIdx] ?? `NODE_${sampleIdx}`
      return `${nodeLabel} bias: ${formatSignedFixed(value)} (${datasetLabel} #${sampleIdx})`
    }
    return `${datasetLabel} #${sampleIdx}: ${formatSignedFixed(value)}`
  }
  
  samples.forEach((sample, i) => {
    const y = 10 + i * verticalSpacing
    const phase = (i / samples.length) * Math.PI * 4
    
    // Two strands offset by PI
    const x1 = centerX + Math.sin(phase) * amplitude
    const x2 = centerX + Math.sin(phase + Math.PI) * amplitude
    
    strand1Points.push(`${x1},${y}`)
    strand2Points.push(`${x2},${y}`)
    
    // Only draw rungs where strands are far enough apart (visual clarity)
    const dist = Math.abs(x1 - x2)
    if (dist > amplitude * 0.6) {
      rungs.push({
        y,
        x1: Math.min(x1, x2),
        x2: Math.max(x1, x2),
        color: valueToColor(sample.value),
        value: sample.value,
        idx: sample.idx,
      })
    }
  })
  
  const formatGeneArray = (arr: ArrayLike<number>, maxItems: number = 64) => {
    const len = arr.length ?? 0
    const shown = Math.min(len, maxItems)
    const out: string[] = []
    for (let i = 0; i < shown; i++) {
      const v = arr[i]
      out.push(Number.isFinite(v) ? v.toFixed(3) : String(v))
    }
    return `${out.join(', ')}${len > shown ? `, … (+${len - shown} more)` : ''}`
  }
  
  return (
    <div className="card" style={{ marginTop: '8px', padding: '12px' }}>
      <div className="stat-row">
        <span className="stat-label">Raw Alleles</span>
        <span className="stat-value">
          {genome.roleAllele1}/{genome.roleAllele2}
        </span>
      </div>
      
      {/* Segmented control for dataset selection */}
      <div style={{ 
        display: 'flex', 
        gap: '2px', 
        marginTop: '12px',
        background: 'var(--tahoe-bg)',
        borderRadius: 'var(--tahoe-radius-sm)',
        padding: '2px',
      }}>
        {DATASETS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveDataset(key)}
            style={{
              flex: 1,
              padding: '6px 8px',
              border: 'none',
              borderRadius: 'calc(var(--tahoe-radius-sm) - 2px)',
              background: activeDataset === key ? 'var(--tahoe-panel-solid)' : 'transparent',
              color: activeDataset === key ? 'var(--tahoe-text)' : 'var(--tahoe-text-secondary)',
              fontSize: '11px',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'var(--tahoe-transition)',
            }}
          >
            {label}
          </button>
        ))}
      </div>
      
      {/* DNA Helix visualization */}
      <div style={{ 
        marginTop: '12px', 
        display: 'flex', 
        justifyContent: 'center',
        background: 'var(--tahoe-bg)',
        borderRadius: 'var(--tahoe-radius-md)',
        padding: '8px',
        position: 'relative',
      }}>
        <svg 
          width={width} 
          height={height} 
          viewBox={`0 0 ${width} ${height}`}
          style={{ overflow: 'visible' }}
          onPointerLeave={() => setHovered(null)}
        >
          {/* Gradient defs for strands */}
          <defs>
            <linearGradient id="strand1Grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(48, 209, 88, 0.8)" />
              <stop offset="100%" stopColor="rgba(10, 132, 255, 0.8)" />
            </linearGradient>
            <linearGradient id="strand2Grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255, 69, 58, 0.8)" />
              <stop offset="100%" stopColor="rgba(255, 159, 10, 0.8)" />
            </linearGradient>
          </defs>
          
          {/* Rungs (base pairs) - visible layer */}
          {rungs.map((rung, i) => (
            <line
              key={`rung-${i}`}
              x1={rung.x1}
              y1={rung.y}
              x2={rung.x2}
              y2={rung.y}
              stroke={rung.color}
              strokeWidth={3}
              strokeLinecap="round"
              opacity={0.85}
              pointerEvents="none"
            />
          ))}
          
          {/* Strand 1 - no pointer events so rungs can be hovered */}
          <polyline
            points={strand1Points.join(' ')}
            fill="none"
            stroke="url(#strand1Grad)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            pointerEvents="none"
          />
          
          {/* Strand 2 - no pointer events so rungs can be hovered */}
          <polyline
            points={strand2Points.join(' ')}
            fill="none"
            stroke="url(#strand2Grad)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            pointerEvents="none"
          />
          
          {/* Invisible hit targets for rungs - drawn on top to catch pointer events */}
          {rungs.map((rung, i) => (
            <line
              key={`hit-${i}`}
              x1={rung.x1}
              y1={rung.y}
              x2={rung.x2}
              y2={rung.y}
              stroke="transparent"
              strokeWidth={14}
              strokeLinecap="round"
              style={{ cursor: 'pointer' }}
              onPointerEnter={(e) => {
                const rect = (e.target as SVGLineElement).ownerSVGElement?.getBoundingClientRect()
                if (rect) {
                  setHovered({
                    text: tooltipFor(rung.idx, rung.value),
                    x: (rung.x1 + rung.x2) / 2,
                    y: rung.y,
                  })
                }
              }}
              onPointerLeave={() => setHovered(null)}
            />
          ))}
          
          {/* Value labels at top and bottom */}
          <text x={10} y={height - 4} fontSize="9" fill="var(--tahoe-text-tertiary)" pointerEvents="none">
            {data.length} values • sampled {samples.length}
          </text>
        </svg>
        
        {/* Tahoe-styled tooltip */}
        {hovered && (
          <div
            style={{
              position: 'absolute',
              left: hovered.x + 8,
              top: hovered.y + 8,
              transform: 'translateX(-50%)',
              background: 'var(--tahoe-panel)',
              backdropFilter: 'blur(12px)',
              border: '1px solid var(--tahoe-border)',
              borderRadius: 'var(--tahoe-radius-sm)',
              padding: '6px 10px',
              fontSize: '11px',
              color: 'var(--tahoe-text)',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              zIndex: 10,
              boxShadow: 'var(--tahoe-shadow-md)',
            }}
          >
            {hovered.text}
          </div>
        )}
      </div>
      
      {/* Color legend */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        gap: '8px',
        marginTop: '8px',
        fontSize: '10px',
        color: 'var(--tahoe-text-secondary)',
      }}>
        <span style={{ color: legendLeft }}>-1.5</span>
        <div style={{
          width: '80px',
          height: '8px',
          borderRadius: '9999px',
          background: `linear-gradient(to right, ${legendLeft}, ${legendMid}, ${legendRight})`,
          boxShadow: '0 0 0 1px var(--tahoe-border-strong), inset 0 1px 0 rgba(255,255,255,0.10)',
        }} />
        <span style={{ color: legendRight }}>+1.5</span>
      </div>
      
      {/* Raw data toggle */}
      <details 
        style={{ marginTop: '12px' }}
        open={showRaw}
        onToggle={(e) => setShowRaw((e.target as HTMLDetailsElement).open)}
      >
        <summary 
          className="text-sm" 
          style={{ 
            cursor: 'pointer', 
            color: 'var(--tahoe-text-secondary)',
            userSelect: 'none',
          }}
        >
          Raw values
        </summary>
        <div 
          className="text-mono text-xs text-secondary" 
          style={{ 
            marginTop: '8px', 
            whiteSpace: 'pre-wrap',
            maxHeight: '120px',
            overflowY: 'auto',
          }}
        >
          {formatGeneArray(data)}
        </div>
      </details>
    </div>
  )
}
