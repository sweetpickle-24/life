import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { PetriSimState } from '../sim/petri/PetriTypes'

interface PetriViewportProps {
  petriState: PetriSimState | null
  selectedMicrobeId: number | null // This is now stable ID
  selectedLineageId: number | null // For highlighting relatives
  onMicrobeSelect: (stableId: number | null) => void
}

export function PetriViewport({ petriState, selectedMicrobeId, selectedLineageId, onMicrobeSelect }: PetriViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const microbeMeshRef = useRef<THREE.InstancedMesh | null>(null)
  const tailMeshRef = useRef<THREE.InstancedMesh | null>(null)
  const refugeMeshesRef = useRef<THREE.Mesh[]>([])
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster())
  const mouseRef = useRef<THREE.Vector2>(new THREE.Vector2())
  const animationIdRef = useRef<number>(0)
  
  // Store the current stable IDs array for click lookup
  const stableIdsRef = useRef<Uint32Array | null>(null)

  // Stable ref for click handler
  const onMicrobeSelectRef = useRef(onMicrobeSelect)
  onMicrobeSelectRef.current = onMicrobeSelect

  // Pointer tracking for drag-threshold picking
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null)
  const DRAG_THRESHOLD = 5 // pixels

  const DISH_RADIUS = 300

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
    sceneRef.current = scene

    // Camera - adjusted for larger dish
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 3000)
    camera.position.set(0, 450, 350)
    camera.lookAt(0, 0, 0)
    cameraRef.current = camera

    // Controls - adjusted for larger dish
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.05
    controls.minDistance = 100
    controls.maxDistance = 1200
    controls.maxPolarAngle = Math.PI / 2.2
    controls.target.set(0, 0, 0)
    controlsRef.current = controls

    // Helper: raycast both body and tail meshes, return closest hit's instanceId or null
    const pickMicrobe = (clientX: number, clientY: number): number | null => {
      if (!stableIdsRef.current) return null
      
      const rect = renderer.domElement.getBoundingClientRect()
      mouseRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1
      mouseRef.current.y = -((clientY - rect.top) / rect.height) * 2 + 1
      
      raycasterRef.current.setFromCamera(mouseRef.current, camera)
      
      // Check both body and tail meshes
      const meshesToCheck: THREE.Object3D[] = []
      if (microbeMeshRef.current) meshesToCheck.push(microbeMeshRef.current)
      if (tailMeshRef.current) meshesToCheck.push(tailMeshRef.current)
      
      if (meshesToCheck.length === 0) return null
      
      const intersects = raycasterRef.current.intersectObjects(meshesToCheck, false)
      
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
        const instanceIdx = pickMicrobe(event.clientX, event.clientY)
        if (instanceIdx !== null && stableIdsRef.current) {
          const stableId = stableIdsRef.current[instanceIdx]
          onMicrobeSelectRef.current(stableId)
        } else {
          onMicrobeSelectRef.current(null)
        }
      }
    }
    
    // Hover cursor using pointer events
    const handlePointerMove = (event: PointerEvent) => {
      const instanceIdx = pickMicrobe(event.clientX, event.clientY)
      renderer.domElement.style.cursor = instanceIdx !== null ? 'pointer' : 'default'
    }
    
    renderer.domElement.addEventListener('pointerdown', handlePointerDown)
    renderer.domElement.addEventListener('pointerup', handlePointerUp)
    renderer.domElement.addEventListener('pointermove', handlePointerMove)

    // Lighting - adjusted for larger dish
    const ambientLight = new THREE.AmbientLight(0x404050, 0.6)
    scene.add(ambientLight)

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0)
    directionalLight.position.set(150, 400, 150)
    scene.add(directionalLight)

    const fillLight = new THREE.DirectionalLight(0x4488ff, 0.3)
    fillLight.position.set(-150, 150, -150)
    scene.add(fillLight)

    // Dish base - increased segments for larger radius
    const dishGeometry = new THREE.CircleGeometry(DISH_RADIUS, 128)
    const dishMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x111118,
      metalness: 0.1,
      roughness: 0.3,
      clearcoat: 0.5,
      transparent: true,
      opacity: 0.95,
    })
    const dishMesh = new THREE.Mesh(dishGeometry, dishMaterial)
    dishMesh.rotation.x = -Math.PI / 2
    dishMesh.position.y = -0.5
    scene.add(dishMesh)

    // Dish rim - thicker for larger dish
    const rimGeometry = new THREE.TorusGeometry(DISH_RADIUS, 4, 16, 128)
    const rimMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x334455,
      metalness: 0.2,
      roughness: 0.2,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.6,
    })
    const rimMesh = new THREE.Mesh(rimGeometry, rimMaterial)
    rimMesh.rotation.x = -Math.PI / 2
    rimMesh.position.y = 1
    scene.add(rimMesh)

    // Microbe body mesh (instanced spheres)
    const microbeGeometry = new THREE.SphereGeometry(1, 16, 12)
    const microbeMaterial = new THREE.MeshPhysicalMaterial({
      metalness: 0.1,
      roughness: 0.5,
      clearcoat: 0.2,
    })
    const microbeMesh = new THREE.InstancedMesh(microbeGeometry, microbeMaterial, 2000)
    microbeMesh.count = 0
    microbeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    microbeMesh.frustumCulled = false
    microbeMesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), DISH_RADIUS * 2)
    scene.add(microbeMesh)
    microbeMeshRef.current = microbeMesh

    // Tail mesh (instanced tapered cylinders)
    const tailGeometry = new THREE.ConeGeometry(0.3, 1, 8)
    tailGeometry.translate(0, -0.5, 0)
    tailGeometry.rotateX(Math.PI / 2)
    const tailMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x888899,
      metalness: 0.05,
      roughness: 0.6,
      transparent: true,
      opacity: 0.8,
    })
    const tailMesh = new THREE.InstancedMesh(tailGeometry, tailMaterial, 2000)
    tailMesh.count = 0
    tailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    tailMesh.frustumCulled = false
    scene.add(tailMesh)
    tailMeshRef.current = tailMesh

    // Animation loop
    const animate = () => {
      animationIdRef.current = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    // Resize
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
      dishGeometry.dispose()
      dishMaterial.dispose()
      rimGeometry.dispose()
      rimMaterial.dispose()
      microbeGeometry.dispose()
      microbeMaterial.dispose()
      tailGeometry.dispose()
      tailMaterial.dispose()
    }
  }, [])

  // Update refuges when they change
  useEffect(() => {
    if (!sceneRef.current || !petriState) return
    
    const scene = sceneRef.current
    
    // Remove old refuges
    for (const mesh of refugeMeshesRef.current) {
      scene.remove(mesh)
      mesh.geometry.dispose()
      if (mesh.material instanceof THREE.Material) {
        mesh.material.dispose()
      }
    }
    refugeMeshesRef.current = []
    
    // Add new refuges
    for (const refuge of petriState.refuges) {
      const geometry = new THREE.CircleGeometry(refuge.radius, 32)
      const material = new THREE.MeshBasicMaterial({
        color: 0x30D158,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide,
      })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.set(refuge.x, 0.1, -refuge.y)
      scene.add(mesh)
      refugeMeshesRef.current.push(mesh)
      
      // Add ring outline
      const ringGeometry = new THREE.RingGeometry(refuge.radius - 0.5, refuge.radius, 32)
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: 0x30D158,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
      })
      const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial)
      ringMesh.rotation.x = -Math.PI / 2
      ringMesh.position.set(refuge.x, 0.15, -refuge.y)
      scene.add(ringMesh)
      refugeMeshesRef.current.push(ringMesh)
    }
  }, [petriState?.refuges])

  // Update microbes from sim state
  useEffect(() => {
    if (!petriState || !microbeMeshRef.current || !tailMeshRef.current) return

    // Store stable IDs for click lookup
    stableIdsRef.current = petriState.stableIds

    const microbeMesh = microbeMeshRef.current
    const tailMesh = tailMeshRef.current
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    const selectedHighlight = new THREE.Color(0x00ffff)
    const lineageHighlight = new THREE.Color(0xAF52DE) // macOS purple

    // Update microbe bodies
    microbeMesh.count = petriState.microbeCount
    for (let i = 0; i < petriState.microbeCount; i++) {
      const x = petriState.positions[i * 2]
      const y = petriState.positions[i * 2 + 1]
      const size = petriState.sizes[i]
      const colorVal = petriState.colors[i]
      const role = petriState.roles[i]
      const stableId = petriState.stableIds[i]
      const lineageId = petriState.lineageIds[i]

      dummy.position.set(x, size * 0.5 + 0.5, -y)
      dummy.scale.setScalar(size)
      dummy.updateMatrix()
      microbeMesh.setMatrixAt(i, dummy.matrix)

      // Color by role
      const baseColor = role === 0 ? 0x30D158 : 0xFF453A
      color.setHex(baseColor)
      const biomeColor = new THREE.Color(colorVal)
      color.lerp(biomeColor, 0.3)

      // Highlight selected microbe (high-contrast cyan)
      if (selectedMicrobeId === stableId) {
        color.copy(selectedHighlight)
      } 
      // Highlight same-lineage living relatives (purple) if a microbe is selected
      else if (selectedLineageId !== null && lineageId === selectedLineageId) {
        // Keep a touch of the underlying color, but make it pop
        color.lerp(lineageHighlight, 0.78)
      }

      microbeMesh.setColorAt(i, color)
    }
    microbeMesh.instanceMatrix.needsUpdate = true
    if (microbeMesh.instanceColor) microbeMesh.instanceColor.needsUpdate = true

    // Update tails
    tailMesh.count = petriState.microbeCount
    for (let i = 0; i < petriState.microbeCount; i++) {
      const x = petriState.positions[i * 2]
      const y = petriState.positions[i * 2 + 1]
      const size = petriState.sizes[i]
      const heading = petriState.headings[i]
      const tailLength = petriState.tailLengths[i]
      const role = petriState.roles[i]

      // Position tail behind microbe body
      const tailX = x - Math.cos(heading) * (size + tailLength * 0.3)
      const tailY = y - Math.sin(heading) * (size + tailLength * 0.3)

      dummy.position.set(tailX, size * 0.3 + 0.3, -tailY)
      dummy.rotation.set(0, -heading + Math.PI / 2, 0)
      dummy.scale.set(size * 0.4, tailLength, size * 0.4)
      dummy.updateMatrix()
      tailMesh.setMatrixAt(i, dummy.matrix)

      // Tail color matches body
      const baseColor = role === 0 ? 0x25a347 : 0xcc3a30
      color.setHex(baseColor)
      tailMesh.setColorAt(i, color)
    }
    tailMesh.instanceMatrix.needsUpdate = true
    if (tailMesh.instanceColor) tailMesh.instanceColor.needsUpdate = true

  }, [petriState, selectedMicrobeId, selectedLineageId])

  return (
    <div 
      ref={containerRef} 
      className="viewport"
    />
  )
}
