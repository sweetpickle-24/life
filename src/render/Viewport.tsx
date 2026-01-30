import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { SimState } from '../sim/SimController'
import { ELEMENTS } from '../sim/core/elements'

interface ViewportProps {
  simState: SimState | null
  selectedAtomId: number | null
  onAtomSelect: (atomId: number | null) => void
}

export function Viewport({ simState, selectedAtomId, onAtomSelect }: ViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const atomMeshRef = useRef<THREE.InstancedMesh | null>(null)
  const bondMeshRef = useRef<THREE.InstancedMesh | null>(null)
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster())
  const mouseRef = useRef<THREE.Vector2>(new THREE.Vector2())
  const animationIdRef = useRef<number>(0)

  // Stable ref for click handler
  const onAtomSelectRef = useRef(onAtomSelect)
  onAtomSelectRef.current = onAtomSelect

  // Pointer tracking for drag-threshold picking
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null)
  const DRAG_THRESHOLD = 5 // pixels

  // Initialize Three.js scene
  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current
    const width = container.clientWidth
    const height = container.clientHeight

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height)
    renderer.setClearColor(0x0B0B0C, 1)
    container.appendChild(renderer.domElement)
    rendererRef.current = renderer

    // Scene
    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x0B0B0C, 200, 800)
    sceneRef.current = scene

    // Camera
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 2000)
    camera.position.set(0, 50, 150)
    cameraRef.current = camera

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.05
    controls.minDistance = 20
    controls.maxDistance = 500
    controls.target.set(0, 0, 0)
    controlsRef.current = controls

    // Helper: raycast atoms, return closest hit's instanceId or null
    const pickAtom = (clientX: number, clientY: number): number | null => {
      if (!atomMeshRef.current) return null
      
      const rect = renderer.domElement.getBoundingClientRect()
      mouseRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1
      mouseRef.current.y = -((clientY - rect.top) / rect.height) * 2 + 1
      
      raycasterRef.current.setFromCamera(mouseRef.current, camera)
      const intersects = raycasterRef.current.intersectObject(atomMeshRef.current)
      
      if (intersects.length > 0 && intersects[0].instanceId !== undefined) {
        return intersects[0].instanceId
      }
      return null
    }

    // Pointer-based picking with drag threshold
    const handlePointerDown = (event: PointerEvent) => {
      if (event.button === 0) { // Left button only
        pointerDownPos.current = { x: event.clientX, y: event.clientY }
      }
    }
    
    const handlePointerUp = (event: PointerEvent) => {
      if (event.button !== 0 || !pointerDownPos.current) return
      
      const dx = event.clientX - pointerDownPos.current.x
      const dy = event.clientY - pointerDownPos.current.y
      const dist = Math.sqrt(dx * dx + dy * dy)
      
      pointerDownPos.current = null
      
      // Only pick if this wasn't a drag
      if (dist < DRAG_THRESHOLD) {
        const instanceIdx = pickAtom(event.clientX, event.clientY)
        if (instanceIdx !== null) {
          onAtomSelectRef.current(instanceIdx)
        } else {
          onAtomSelectRef.current(null)
        }
      }
    }
    
    // Hover cursor using pointer events
    const handlePointerMove = (event: PointerEvent) => {
      const instanceIdx = pickAtom(event.clientX, event.clientY)
      renderer.domElement.style.cursor = instanceIdx !== null ? 'pointer' : 'default'
    }
    
    renderer.domElement.addEventListener('pointerdown', handlePointerDown)
    renderer.domElement.addEventListener('pointerup', handlePointerUp)
    renderer.domElement.addEventListener('pointermove', handlePointerMove)

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404050, 0.8)
    scene.add(ambientLight)

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2)
    directionalLight.position.set(50, 100, 50)
    scene.add(directionalLight)

    const fillLight = new THREE.DirectionalLight(0x4488ff, 0.4)
    fillLight.position.set(-50, -20, -50)
    scene.add(fillLight)

    // Starfield background
    const starGeometry = new THREE.BufferGeometry()
    const starCount = 2000
    const starPositions = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount * 3; i += 3) {
      starPositions[i] = (Math.random() - 0.5) * 1500
      starPositions[i + 1] = (Math.random() - 0.5) * 1500
      starPositions[i + 2] = (Math.random() - 0.5) * 1500
    }
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
    const starMaterial = new THREE.PointsMaterial({ 
      color: 0xffffff, 
      size: 0.8, 
      transparent: true, 
      opacity: 0.6 
    })
    const stars = new THREE.Points(starGeometry, starMaterial)
    scene.add(stars)

    // Atoms instanced mesh (max 2000 atoms)
    const atomGeometry = new THREE.SphereGeometry(1, 24, 16)
    const atomMaterial = new THREE.MeshPhysicalMaterial({
      metalness: 0.1,
      roughness: 0.4,
      clearcoat: 0.3,
      clearcoatRoughness: 0.2,
    })
    const atomMesh = new THREE.InstancedMesh(atomGeometry, atomMaterial, 2000)
    atomMesh.count = 0
    atomMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(atomMesh)
    atomMeshRef.current = atomMesh

    // Bond instanced mesh (max 4000 bonds)
    const bondGeometry = new THREE.CylinderGeometry(0.15, 0.15, 1, 8, 1)
    bondGeometry.translate(0, 0.5, 0)
    bondGeometry.rotateX(Math.PI / 2)
    const bondMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x666688,
      metalness: 0.3,
      roughness: 0.5,
      transparent: true,
      opacity: 0.7,
    })
    const bondMesh = new THREE.InstancedMesh(bondGeometry, bondMaterial, 4000)
    bondMesh.count = 0
    bondMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(bondMesh)
    bondMeshRef.current = bondMesh

    // Bounding box helper (simulation boundary)
    const boxSize = 100
    const boxGeometry = new THREE.BoxGeometry(boxSize * 2, boxSize * 2, boxSize * 2)
    const boxEdges = new THREE.EdgesGeometry(boxGeometry)
    const boxLine = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: 0x333344, transparent: true, opacity: 0.3 })
    )
    scene.add(boxLine)

    // Animation loop
    const animate = () => {
      animationIdRef.current = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    // Resize handler
    const handleResize = () => {
      const w = container.clientWidth
      const h = container.clientHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener('resize', handleResize)

    return () => {
      cancelAnimationFrame(animationIdRef.current)
      window.removeEventListener('resize', handleResize)
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown)
      renderer.domElement.removeEventListener('pointerup', handlePointerUp)
      renderer.domElement.removeEventListener('pointermove', handlePointerMove)
      container.removeChild(renderer.domElement)
      renderer.dispose()
      atomGeometry.dispose()
      atomMaterial.dispose()
      bondGeometry.dispose()
      bondMaterial.dispose()
    }
  }, [])

  // Update atoms from simulation state
  useEffect(() => {
    if (!simState || !atomMeshRef.current || !bondMeshRef.current) return

    const atomMesh = atomMeshRef.current
    const bondMesh = bondMeshRef.current
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()

    // Update atom instances
    atomMesh.count = simState.atomCount
    for (let i = 0; i < simState.atomCount; i++) {
      const x = simState.positions[i * 3]
      const y = simState.positions[i * 3 + 1]
      const z = simState.positions[i * 3 + 2]
      const elementId = simState.elementIds[i]
      const element = ELEMENTS[elementId]
      const radius = element?.radius ?? 1

      dummy.position.set(x, y, z)
      dummy.scale.setScalar(radius)
      dummy.updateMatrix()
      atomMesh.setMatrixAt(i, dummy.matrix)

      // Color by element
      const elementColor = element?.color ?? 0xcccccc
      color.setHex(elementColor)
      if (selectedAtomId === i) {
        color.lerp(new THREE.Color(0x00ff88), 0.5)
      }
      atomMesh.setColorAt(i, color)
    }
    atomMesh.instanceMatrix.needsUpdate = true
    if (atomMesh.instanceColor) atomMesh.instanceColor.needsUpdate = true

    // Update bond instances
    bondMesh.count = simState.bonds.length
    const pos1 = new THREE.Vector3()
    const pos2 = new THREE.Vector3()
    const direction = new THREE.Vector3()
    const quaternion = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 0, 1)

    for (let i = 0; i < simState.bonds.length; i++) {
      const [a1, a2] = simState.bonds[i]
      pos1.set(
        simState.positions[a1 * 3],
        simState.positions[a1 * 3 + 1],
        simState.positions[a1 * 3 + 2]
      )
      pos2.set(
        simState.positions[a2 * 3],
        simState.positions[a2 * 3 + 1],
        simState.positions[a2 * 3 + 2]
      )

      direction.subVectors(pos2, pos1)
      const length = direction.length()
      direction.normalize()

      dummy.position.copy(pos1)
      quaternion.setFromUnitVectors(up, direction)
      dummy.quaternion.copy(quaternion)
      dummy.scale.set(1, 1, length)
      dummy.updateMatrix()
      bondMesh.setMatrixAt(i, dummy.matrix)
    }
    bondMesh.instanceMatrix.needsUpdate = true
  }, [simState, selectedAtomId])

  return (
    <div 
      ref={containerRef} 
      className="viewport"
    />
  )
}
