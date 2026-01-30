import { useEffect, useRef, useState, useCallback } from 'react'
import { AppShell, TabId } from './layout/AppShell'
import { Viewport } from '../render/Viewport'
import { PetriViewport } from '../render/PetriViewport'
import { SimController, SimState } from '../sim/SimController'
import { PetriController } from '../sim/petri/PetriController'
import { PetriSimState, MicrobeDetail } from '../sim/petri/PetriTypes'
import { ControlsPanel, ChemistrySettings } from '../ui/ControlsPanel'
import { InspectorPanel } from '../ui/InspectorPanel'
import { PetriControlsPanel } from '../ui/petri/PetriControlsPanel'
import { PetriInspectorPanel } from '../ui/petri/PetriInspectorPanel'

export default function App() {
  // Tab state
  const [activeTab, setActiveTab] = useState<TabId>('petri')
  
  // Atom sim state
  const simRef = useRef<SimController | null>(null)
  const [simState, setSimState] = useState<SimState | null>(null)
  const [atomsPaused, setAtomsPaused] = useState(true)
  const [selectedAtomId, setSelectedAtomId] = useState<number | null>(null)
  const [simSpeed, setSimSpeed] = useState(1)
  const [targetTemp, setTargetTemp] = useState(300)
  const [chemSettings, setChemSettings] = useState<ChemistrySettings>({
    enabled: true,
    allowRadicals: true,
    rateMultiplier: 1.0
  })

  // Petri sim state
  const petriRef = useRef<PetriController | null>(null)
  const [petriState, setPetriState] = useState<PetriSimState | null>(null)
  const [petriPaused, setPetriPaused] = useState(true)
  const [selectedMicrobeId, setSelectedMicrobeId] = useState<number | null>(null)
  const [selectedMicrobeDetail, setSelectedMicrobeDetail] = useState<MicrobeDetail | null>(null)
  const [petriSpeed, setPetriSpeed] = useState(1)
  
  // Derive lineageId from selected microbe detail for highlighting relatives
  const selectedLineageId = selectedMicrobeDetail?.lineageId ?? null

  // Derived paused state based on active tab
  const isPaused = activeTab === 'atoms' ? atomsPaused : petriPaused

  // Initialize Atom sim
  useEffect(() => {
    const sim = new SimController()
    simRef.current = sim

    sim.onStateUpdate = (state) => {
      setSimState(state)
    }

    sim.init().then(() => {
      // Spawn initial atoms
      sim.spawnAtoms(1, 200) // 200 Hydrogen
      sim.spawnAtoms(6, 50)  // 50 Carbon
      sim.spawnAtoms(7, 30)  // 30 Nitrogen
      sim.spawnAtoms(8, 50)  // 50 Oxygen
    })

    return () => {
      sim.destroy()
    }
  }, [])

  // Initialize Petri sim
  useEffect(() => {
    const petri = new PetriController()
    petriRef.current = petri

    petri.onStateUpdate = (state) => {
      setPetriState(state)
    }

    petri.onMicrobeDetail = (detail) => {
      setSelectedMicrobeDetail(detail)
    }

    petri.init()

    return () => {
      petri.destroy()
    }
  }, [])

  // Tab switching pauses inactive sim
  const handleTabChange = useCallback((tab: TabId) => {
    // Pause the current tab's sim when switching away
    if (activeTab === 'atoms' && !atomsPaused) {
      simRef.current?.pause()
      setAtomsPaused(true)
    } else if (activeTab === 'petri' && !petriPaused) {
      petriRef.current?.pause()
      setPetriPaused(true)
    }
    setActiveTab(tab)
  }, [activeTab, atomsPaused, petriPaused])

  // Atom sim handlers
  const handleAtomsPlayPause = useCallback(() => {
    if (!simRef.current) return
    if (atomsPaused) {
      simRef.current.start()
    } else {
      simRef.current.pause()
    }
    setAtomsPaused(!atomsPaused)
  }, [atomsPaused])

  const handleAtomsStep = useCallback(() => {
    simRef.current?.step()
  }, [])

  const handleAtomsReset = useCallback(() => {
    simRef.current?.reset()
    setAtomsPaused(true)
    setSelectedAtomId(null)
  }, [])

  const handleSpeedChange = useCallback((speed: number) => {
    setSimSpeed(speed)
    simRef.current?.setSpeed(speed)
  }, [])

  const handleTempChange = useCallback((temp: number) => {
    setTargetTemp(temp)
    simRef.current?.setTargetTemperature(temp)
  }, [])

  const handleSpawnAtoms = useCallback((elementId: number, count: number) => {
    simRef.current?.spawnAtoms(elementId, count)
  }, [])

  const handleAtomSelect = useCallback((atomId: number | null) => {
    setSelectedAtomId(atomId)
  }, [])

  const handleChemSettingsChange = useCallback((settings: ChemistrySettings) => {
    setChemSettings(settings)
    simRef.current?.setChemistryConfig(settings)
  }, [])

  // Petri sim handlers
  const handlePetriPlayPause = useCallback(() => {
    if (!petriRef.current) return
    if (petriPaused) {
      petriRef.current.start()
    } else {
      petriRef.current.pause()
    }
    setPetriPaused(!petriPaused)
  }, [petriPaused])

  const handlePetriStep = useCallback(() => {
    petriRef.current?.step()
  }, [])

  const handlePetriReset = useCallback(() => {
    petriRef.current?.reset()
    setPetriPaused(true)
    setSelectedMicrobeId(null)
    setSelectedMicrobeDetail(null)
  }, [])

  const handlePetriSpeedChange = useCallback((speed: number) => {
    setPetriSpeed(speed)
    petriRef.current?.setSpeed(speed)
  }, [])

  const handleMicrobeSelect = useCallback((microbeId: number | null) => {
    setSelectedMicrobeId(microbeId)
    // Clear stale detail immediately to show loading state, then request new detail
    setSelectedMicrobeDetail(null)
    petriRef.current?.selectMicrobe(microbeId)
  }, [])

  // Unified play/pause/step/reset based on active tab
  const handlePlayPause = activeTab === 'atoms' ? handleAtomsPlayPause : handlePetriPlayPause
  const handleStep = activeTab === 'atoms' ? handleAtomsStep : handlePetriStep
  const handleReset = activeTab === 'atoms' ? handleAtomsReset : handlePetriReset

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      isPaused={isPaused}
      onPlayPause={handlePlayPause}
      onStep={handleStep}
      onReset={handleReset}
      simState={simState}
      petriState={petriState}
    >
      {activeTab === 'atoms' ? (
        <>
          <ControlsPanel
            isPaused={atomsPaused}
            simSpeed={simSpeed}
            targetTemp={targetTemp}
            chemSettings={chemSettings}
            onSpeedChange={handleSpeedChange}
            onTempChange={handleTempChange}
            onSpawnAtoms={handleSpawnAtoms}
            onChemSettingsChange={handleChemSettingsChange}
            simState={simState}
          />
          <Viewport
            simState={simState}
            selectedAtomId={selectedAtomId}
            onAtomSelect={handleAtomSelect}
          />
          <InspectorPanel
            simState={simState}
            selectedAtomId={selectedAtomId}
          />
        </>
      ) : (
        <>
          <PetriControlsPanel
            isPaused={petriPaused}
            simSpeed={petriSpeed}
            onSpeedChange={handlePetriSpeedChange}
            petriState={petriState}
          />
          <PetriViewport
            petriState={petriState}
            selectedMicrobeId={selectedMicrobeId}
            selectedLineageId={selectedLineageId}
            onMicrobeSelect={handleMicrobeSelect}
          />
          <PetriInspectorPanel
            petriState={petriState}
            selectedMicrobeId={selectedMicrobeId}
            microbeDetail={selectedMicrobeDetail}
            onSelectMicrobe={handleMicrobeSelect}
          />
        </>
      )}
    </AppShell>
  )
}
