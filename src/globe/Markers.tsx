import { Html, Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { geoDistance, geoInterpolate } from 'd3-geo'
import { useMemo, useRef, type ComponentRef } from 'react'
import {
  BackSide,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three'
import type { PinShape, TrailStyle } from '../game/profile/cosmetics'
import type { LonLat } from '../geo/coords'
import { easeOutCubic, useReducedMotion } from '../ui/motion'
import { MAX_CAMERA_DISTANCE } from './constants'
import { lonLatToVector3 } from './coords3d'
import { TARGET_COLOR, type ArcSpec, type GlobeScene, type MarkerSpec } from './scene'

const ARC_SAMPLES = 64
const UP = new Vector3(0, 1, 0)
const PIN_DROP_MS = 280
const RIPPLE_MS = 420
const ARC_DRAW_MS = 680
/** How high the beacon head/mast starts its drop, in globe radii. */
const PIN_DROP_HEIGHT = 0.045
/** Labels on the far side of the globe, or right at its edge, are hidden. */
const LABEL_MIN_FACING = 0.25
const MARKER_COLORS: Record<MarkerSpec['kind'], string> = {
  city: '#eef3fa',
  major: '#64b5f6',
  start: '#93c5fd',
  goal: TARGET_COLOR,
}
const toCamera = new Vector3()

function zoomScale(cameraDistance: number): number {
  const zoom = Math.min(1, Math.max(0, (cameraDistance - 1) / (MAX_CAMERA_DISTANCE - 1)))
  return 0.24 + 0.76 * Math.pow(zoom, 0.85)
}

/** The pins, arcs and labelled markers of a scene. */
export function Markers({
  pins,
  arcs,
  markers,
}: Pick<GlobeScene, 'pins' | 'arcs'> & { markers: MarkerSpec[] }) {
  return (
    <>
      {pins.map((pin) => (
        <Pin
          key={`pin-${pin.at.join(',')}-${pin.color}-${pin.shape}`}
          at={pin.at}
          color={pin.color}
          shape={pin.shape ?? 'classic'}
        />
      ))}
      {arcs
        .filter((arc) => geoDistance(arc.from, arc.to) > 1e-4)
        .map((arc) => (
          <Arc
            key={`arc-${arc.from.join(',')}-${arc.to.join(',')}-${arc.color}-${arc.style}`}
            {...arc}
          />
        ))}
      {markers.map((marker) => (
        <PlaceMarker key={`marker-${marker.kind}-${marker.at.join(',')}`} {...marker} />
      ))}
    </>
  )
}

/** A flat surface reticle with a sharp HUD callout tag, hidden when it turns away from the camera. */
function PlaceMarker({ at, label, kind }: MarkerSpec) {
  const group = useRef<Group>(null)
  const text = useRef<HTMLSpanElement>(null)
  const { normal, quaternion } = useMemo(() => {
    const normal = lonLatToVector3(at)
    return { normal, quaternion: new Quaternion().setFromUnitVectors(UP, normal) }
  }, [at])

  useFrame(({ camera }) => {
    group.current?.scale.setScalar(zoomScale(camera.position.length()))
    if (!text.current) return
    const facing = toCamera.copy(camera.position).normalize().dot(normal)
    text.current.style.opacity = facing > LABEL_MIN_FACING ? '1' : '0'
  })

  return (
    <group ref={group} position={normal} quaternion={quaternion}>
      {/* Dark contrast halo for legibility on bright terrain */}
      <mesh position={[0, 0.0018, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[kind === 'major' ? 0.0088 : 0.0112, 20]} />
        <meshBasicMaterial color="#050914" transparent opacity={0.68} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.0021, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={kind === 'major' ? [0.0042, 0.0074, 20] : [0.0055, 0.0094, 24]} />
        <meshBasicMaterial color={MARKER_COLORS[kind]} toneMapped={false} />
      </mesh>
      <Html position={[0, 0.02, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <span ref={text} className={`globe-label globe-label--${kind}`} data-marker={kind}>
          {label}
        </span>
      </Html>
    </group>
  )
}

/**
 * Precision HUD Beacon pin:
 * - Surface anchor reticle + center pinpoint dot marks the exact clicked lat/lon
 * - Expanding crisp shockwave ripple confirms placement
 * - Tapered mast + dark-rimmed geometric beacon head honors all cosmetic colors & shapes
 */
function Pin({ at, color, shape }: { at: LonLat; color: string; shape: PinShape }) {
  const root = useRef<Group>(null)
  const mast = useRef<Group>(null)
  const rippleMesh = useRef<Mesh>(null)
  const rippleMat = useRef<MeshBasicMaterial>(null)
  const placedAt = useRef<number | null>(null)
  const reducedMotion = useReducedMotion()
  const { normal, quaternion } = useMemo(() => {
    const normal = lonLatToVector3(at)
    return { normal, quaternion: new Quaternion().setFromUnitVectors(UP, normal) }
  }, [at])

  useFrame(({ camera, invalidate }) => {
    if (!root.current) return
    placedAt.current ??= performance.now()
    const elapsed = performance.now() - placedAt.current
    const scale = zoomScale(camera.position.length())
    root.current.scale.setScalar(scale)

    const dropT = reducedMotion ? 1 : Math.min(1, elapsed / PIN_DROP_MS)
    if (mast.current) {
      mast.current.position.y = PIN_DROP_HEIGHT * (1 - easeOutCubic(dropT))
    }

    const rippleT = reducedMotion ? 1 : Math.min(1, elapsed / RIPPLE_MS)
    if (rippleMesh.current && rippleMat.current) {
      if (rippleT >= 1) {
        rippleMesh.current.visible = false
      } else {
        rippleMesh.current.visible = true
        const eased = easeOutCubic(rippleT)
        rippleMesh.current.scale.setScalar(1 + eased * 2.2)
        rippleMat.current.opacity = 0.8 * (1 - eased)
      }
    }

    if (dropT < 1 || rippleT < 1) invalidate()
  })

  return (
    <group ref={root} position={normal} quaternion={quaternion}>
      {/* Ground precision reticle (stays anchored to exact surface coordinate) */}
      <mesh position={[0, 0.0017, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[0.0125, 24]} />
        <meshBasicMaterial color="#050914" transparent opacity={0.72} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.0021, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[0.0076, 0.0104, 24]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.0023, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[0.0026, 16]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>

      {/* One-shot placement shockwave ring */}
      <mesh
        ref={rippleMesh}
        position={[0, 0.002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <ringGeometry args={[0.0095, 0.0115, 28]} />
        <meshBasicMaterial
          ref={rippleMat}
          color={color}
          transparent
          opacity={0.8}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Tapered precision mast & contrasted HUD beacon head */}
      <group ref={mast}>
        <mesh position={[0, 0.02, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.0024, 0.0009, 0.036, 8]} />
          <meshBasicMaterial color="#050914" />
        </mesh>
        <mesh position={[0, 0.02, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.0015, 0.0005, 0.036, 8]} />
          <meshBasicMaterial color="#eef3fa" toneMapped={false} />
        </mesh>
        <PinHead shape={shape} color={color} />
      </group>
    </group>
  )
}

/** Contrasted geometric beacon head honoring all 4 cosmetic pin shapes and 7 pin colors. */
function PinHead({ shape, color }: { shape: PinShape; color: string }) {
  const core = <meshBasicMaterial color={color} toneMapped={false} side={DoubleSide} />
  const outline = <meshBasicMaterial color="#050914" side={BackSide} />

  switch (shape) {
    case 'diamond':
      return (
        <group position={[0, 0.047, 0]}>
          <mesh scale={[1.22, 1.72, 1.22]} raycast={() => null}>
            <octahedronGeometry args={[0.011]} />
            {outline}
          </mesh>
          <mesh scale={[1, 1.48, 1]} raycast={() => null}>
            <octahedronGeometry args={[0.011]} />
            {core}
          </mesh>
        </group>
      )
    case 'ring':
      return (
        <group position={[0, 0.048, 0]}>
          <mesh raycast={() => null}>
            <torusGeometry args={[0.0105, 0.0044, 10, 24]} />
            <meshBasicMaterial color="#050914" />
          </mesh>
          <mesh raycast={() => null}>
            <torusGeometry args={[0.0105, 0.0026, 10, 24]} />
            {core}
          </mesh>
          <mesh raycast={() => null}>
            <octahedronGeometry args={[0.0036]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
        </group>
      )
    case 'flag':
      return (
        <group position={[0, 0.038, 0]}>
          {/* Sharp angular pennant with dark contrast rim */}
          <mesh position={[0.012, 0, -0.0006]} raycast={() => null}>
            <planeGeometry args={[0.024, 0.014]} />
            <meshBasicMaterial color="#050914" side={DoubleSide} />
          </mesh>
          <mesh position={[0.012, 0, 0]} raycast={() => null}>
            <planeGeometry args={[0.021, 0.011]} />
            {core}
          </mesh>
        </group>
      )
    default:
      // Classic: sharp faceted HUD beacon prism with dark contrast collar
      return (
        <group position={[0, 0.044, 0]}>
          <mesh scale={1.24} raycast={() => null}>
            <octahedronGeometry args={[0.0105, 1]} />
            {outline}
          </mesh>
          <mesh raycast={() => null}>
            <octahedronGeometry args={[0.0105, 1]} />
            {core}
          </mesh>
        </group>
      )
  }
}

/**
 * Great-circle arc that lifts off the surface in proportion to its length and draws itself.
 * An arrow arc stays low and ends in an arrowhead once drawn.
 */
function Arc({ from, to, color = '#ffffff', arrow = false, style = 'solid' }: ArcSpec) {
  const line = useRef<ComponentRef<typeof Line>>(null)
  const head = useRef<Mesh>(null)
  const drawnFrom = useRef<number | null>(null)
  const reducedMotion = useReducedMotion()
  useFrame(({ invalidate }) => {
    if (!line.current) return
    drawnFrom.current ??= performance.now()
    const t = reducedMotion ? 1 : Math.min(1, (performance.now() - drawnFrom.current) / ARC_DRAW_MS)
    line.current.geometry.instanceCount = Math.max(1, Math.ceil(easeOutCubic(t) * ARC_SAMPLES))
    if (head.current) head.current.visible = t >= 1
    if (t < 1) invalidate()
  })
  useFrame(({ camera }) => {
    head.current?.scale.setScalar(zoomScale(camera.position.length()))
  })

  const { points, tip, tipQuaternion } = useMemo(() => {
    const interpolate = geoInterpolate(from, to)
    const lift = arrow ? 0.004 : Math.min(0.25, geoDistance(from, to) * 0.3)
    const points = Array.from({ length: ARC_SAMPLES + 1 }, (_, i) => {
      const t = i / ARC_SAMPLES
      return lonLatToVector3(interpolate(t), 1.004 + lift * Math.sin(Math.PI * t))
    })
    const tip = points[ARC_SAMPLES]
    const direction = tip
      .clone()
      .sub(points[ARC_SAMPLES - 1])
      .normalize()
    return { points, tip, tipQuaternion: new Quaternion().setFromUnitVectors(UP, direction) }
  }, [from, to, arrow])
  const vertexColors = useMemo(() => trailColors(style, color), [style, color])

  return (
    <>
      <Line
        ref={line}
        points={points}
        color={vertexColors ? '#ffffff' : color}
        vertexColors={vertexColors ?? undefined}
        lineWidth={style === 'comet' ? 3 : 2}
        dashed={style === 'dashed'}
        dashSize={0.02}
        gapSize={0.014}
        transparent
        opacity={0.9}
      />
      {arrow && (
        <mesh ref={head} position={tip} quaternion={tipQuaternion} raycast={() => null}>
          <coneGeometry args={[0.012, 0.03, 12]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      )}
    </>
  )
}

/** Per-point colours for the fancier trails: a comet brightens towards its head. */
function trailColors(style: TrailStyle, color: string): [number, number, number][] | null {
  if (style !== 'comet' && style !== 'rainbow') return null
  const base = new Color(color)
  return Array.from({ length: ARC_SAMPLES + 1 }, (_, i) => {
    const t = i / ARC_SAMPLES
    const point =
      style === 'comet'
        ? base.clone().multiplyScalar(0.15 + 0.85 * t)
        : new Color().setHSL(t * 0.8, 0.9, 0.62)
    return [point.r, point.g, point.b]
  })
}
