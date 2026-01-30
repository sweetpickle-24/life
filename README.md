# Atom Simulator

A browser-based 3D molecular dynamics simulation with classical physics (no quantum mechanics).

## Features

- **Classical Molecular Dynamics**: Velocity Verlet integration with fixed timestep
- **Non-bonded Forces**: Lennard-Jones potential + Coulomb electrostatics (DSF method)
- **Bonded Forces**: Harmonic bond stretch, angle bending, and periodic torsions
- **Reactive Bonding**: Dynamic bond formation/breaking with valence enforcement
- **Elements Z=1-20**: Hydrogen through Calcium with UFF-like parameters
- **Thermostat**: Langevin thermostat for temperature control
- **3D Visualization**: Three.js with instanced rendering for performance
- **Real-time UI**: Spawn atoms, adjust temperature, inspect molecules

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

Open http://localhost:5173 in your browser.

## Architecture

```
src/
├── app/           # React app shell and layout
├── render/        # Three.js viewport and rendering
├── sim/
│   ├── core/      # Simulation engine modules
│   │   ├── SimState.ts        # Particle state arrays
│   │   ├── integrator.ts      # Velocity Verlet
│   │   ├── forces_nonbonded.ts # LJ + Coulomb
│   │   ├── forces_bonded.ts   # Bonds/angles/torsions
│   │   ├── neighbor_grid.ts   # Spatial hashing
│   │   ├── thermostat.ts      # Langevin thermostat
│   │   ├── reactive.ts        # Bond formation/breaking
│   │   ├── molecules.ts       # Connected components
│   │   └── elements.ts        # Element parameters
│   ├── worker/    # Web Worker for physics
│   └── SimController.ts       # Main thread controller
├── ui/            # React UI components
└── styles/        # Tahoe design system CSS
```

## Physics Model

### Forces

- **Lennard-Jones**: `U = 4ε[(σ/r)¹² - (σ/r)⁶]` with Lorentz-Berthelot mixing
- **Coulomb**: Damped shifted force (Wolf method) for accurate cutoff
- **Bond Stretch**: Harmonic `U = k(r - r₀)²`
- **Angle Bend**: Harmonic around equilibrium angle
- **Torsion**: Periodic dihedral potential

### Reactive Layer

- Bond formation when atoms are close + approaching + have open valence
- Bond breaking when stretched beyond threshold (2.5× equilibrium)
- Valence enforcement per element (H=1, C=4, N=3, O=2, etc.)
- Angle/torsion lists rebuilt after topology changes

### Elements Supported

| Z | Symbol | Valence | Bonding |
|---|--------|---------|---------|
| 1 | H | 1 | Covalent |
| 2 | He | 0 | Noble gas |
| 3 | Li | 1 | Ionic |
| 4 | Be | 2 | Covalent |
| 5 | B | 3 | Covalent |
| 6 | C | 4 | Covalent |
| 7 | N | 3 | Covalent |
| 8 | O | 2 | Covalent |
| 9 | F | 1 | Covalent |
| 10 | Ne | 0 | Noble gas |
| 11 | Na | 1 | Ionic |
| 12 | Mg | 2 | Ionic |
| 13 | Al | 3 | Covalent |
| 14 | Si | 4 | Covalent |
| 15 | P | 3 | Covalent |
| 16 | S | 2 | Covalent |
| 17 | Cl | 1 | Covalent |
| 18 | Ar | 0 | Noble gas |
| 19 | K | 1 | Ionic |
| 20 | Ca | 2 | Ionic |

## Controls

- **Play/Pause**: Start or stop simulation
- **Step**: Advance one frame when paused
- **Reset**: Clear all atoms
- **Temperature**: Thermostat target (10-1000 K)
- **Speed**: Simulation speed multiplier
- **Spawn**: Add atoms of selected element
- **Click atom**: Select and inspect

## Accuracy Notes

This is a classical approximation. Molecular shapes emerge from the energy minimization of bonded + nonbonded potentials:

- ✅ Correct geometry for H₂, H₂O (bent), CH₄ (tetrahedral), NH₃ (pyramidal)
- ✅ Reasonable bond lengths and angles
- ⚠️ Metals (Li, Na, K, Mg, Ca) treated as ions, not realistic metallic bonding
- ⚠️ Noble gases don't bond (correct)
- ⚠️ No quantum effects (electron orbitals, tunneling, etc.)

## License

MIT
