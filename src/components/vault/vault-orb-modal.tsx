/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { navigate } from "./vault-link";
import type { GraphData, GraphNode } from "@/lib/notes";

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

const arrows: Record<string, [number, number]> = {
  ArrowLeft: [0, -0.22],
  ArrowRight: [0, 0.22],
  ArrowUp: [-0.22, 0],
  ArrowDown: [0.22, 0],
};

const EDGE_SEGMENTS = 28;
const ORB_RADIUS = 1.05;

interface NodeScreenPos {
  id: string;
  title: string;
  x: number;
  y: number;
  opacity: number;
  isNeighbor: boolean;
}

interface HoveredInfo {
  node: GraphNode;
  degree: number;
  x: number;
  y: number;
}

/**
 * Full-screen minimal interactive 3D Three.js knowledge graph.
 * - Real note nodes & curved great-circle links are the focus (no noisy particle clutter)
 * - Labels fade in naturally as you zoom in, or on hover for neighbors + tooltip
 * - Drag any note node to move it in 3D space; drag empty space to rotate; scroll/pinch to zoom
 * - Click a note to open it; Home resets view & positions; Esc or × closes
 */
export function VaultOrbModal({
  graph,
  onClose,
}: {
  graph: GraphData;
  onClose: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  const [ready, setReady] = useState(false);
  const [hoveredInfo, setHoveredInfo] = useState<HoveredInfo | null>(null);
  const [labelItems, setLabelItems] = useState<NodeScreenPos[]>([]);

  const rotation = useRef({ x: 0.16, y: 0 });
  const targetRotation = useRef({ x: 0.16, y: 0 });
  const zoomRef = useRef(1.65);
  const targetZoomRef = useRef(1.65);
  const pointer = useRef({ x: 0, y: 0, active: false });
  const resetRef = useRef<() => void>(() => {});
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  const adjacency = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const node of graph.nodes) map.set(node.id, new Set());
    for (const edge of graph.edges) {
      map.get(edge.source)?.add(edge.target);
      map.get(edge.target)?.add(edge.source);
    }
    return map;
  }, [graph]);

  const nodeIndexById = useMemo(() => {
    return new Map(graph.nodes.map((n, i) => [n.id, i]));
  }, [graph]);

  const validEdges = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ a: number; b: number; sourceId: string; targetId: string }> = [];
    for (const edge of graph.edges) {
      const a = nodeIndexById.get(edge.source);
      const b = nodeIndexById.get(edge.target);
      if (a === undefined || b === undefined || a === b) continue;
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ a, b, sourceId: edge.source, targetId: edge.target });
    }
    return out;
  }, [graph.edges, nodeIndexById]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let stopped = false;
    let dispose = () => {};

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");

    void import("three")
      .then((T) => {
        if (stopped) return;
        let renderer: InstanceType<typeof T.WebGLRenderer>;
        try {
          renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
        } catch {
          return;
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        host.appendChild(renderer.domElement);

        const scene = new T.Scene();
        const baseFrustum = 1.6;
        const camera = new T.OrthographicCamera(
          -baseFrustum,
          baseFrustum,
          baseFrustum,
          -baseFrustum,
          0.1,
          20
        );
        camera.position.z = 5;

        const constellation = new T.Group();
        scene.add(constellation);

        // --- 0. Deep-space parallax starfield (2 depth layers, rotates & drifts slower than orb) ---
        const starLayers = [
          { count: 650, minR: 3.4, maxR: 5.8, size: 1.3, opacity: 0.34, rotScale: 0.14, drift: 0.05 },
          { count: 280, minR: 2.3, maxR: 3.9, size: 2.1, opacity: 0.52, rotScale: 0.32, drift: 0.12 },
        ].map(({ count, minR, maxR, size, opacity, rotScale, drift }, layerIdx) => {
          const pos = new Float32Array(count * 3);
          const seedArr = new Float32Array(count);
          let s = 9187 + layerIdx * 4099;
          const rand = () => {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            return s / 4294967296;
          };
          for (let i = 0; i < count; i++) {
            const z = 2 * rand() - 1;
            const r = Math.sqrt(Math.max(0, 1 - z * z));
            const theta = rand() * Math.PI * 2;
            const radius = minR + rand() * (maxR - minR);
            pos[i * 3] = Math.cos(theta) * r * radius;
            pos[i * 3 + 1] = Math.sin(theta) * r * radius;
            pos[i * 3 + 2] = z * radius;
            seedArr[i] = rand();
          }
          const geo = new T.BufferGeometry();
          geo.setAttribute("position", new T.BufferAttribute(pos, 3));
          geo.setAttribute("aSeed", new T.BufferAttribute(seedArr, 1));
          const mat = new T.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            uniforms: {
              density: { value: renderer.getPixelRatio() },
              time: { value: 0 },
              baseSize: { value: size },
              baseOpacity: { value: opacity },
            },
            vertexShader: `
              attribute float aSeed;
              uniform float density;
              uniform float time;
              uniform float baseSize;
              uniform float baseOpacity;
              varying float vAlpha;
              varying float vTint;
              void main() {
                float twinkle = 0.62 + 0.38 * sin(aSeed * 120.0 + time * (0.45 + aSeed * 1.1));
                vAlpha = baseOpacity * (0.35 + 0.65 * aSeed) * twinkle;
                vTint = aSeed;
                gl_PointSize = density * baseSize * (0.55 + aSeed * 0.9);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              varying float vAlpha;
              varying float vTint;
              void main() {
                float d = length(gl_PointCoord - 0.5) * 2.0;
                float edge = 1.0 - smoothstep(0.0, 1.0, d);
                float core = pow(edge, 2.2);
                vec3 color = mix(vec3(0.68, 0.76, 0.92), vec3(0.98, 0.98, 1.0), vTint);
                gl_FragColor = vec4(color, core * vAlpha);
              }
            `,
          });
          const points = new T.Points(geo, mat);
          scene.add(points);
          return {
            points,
            mat,
            rotScale,
            drift,
            dispose() {
              geo.dispose();
              mat.dispose();
            },
          };
        });

        // --- 1. Subtle meridian/latitude sphere wireframe (gives 3D depth without fake dots) ---
        const ringDisposables: Array<{ dispose: () => void }> = [];
        const wireMat = new T.LineBasicMaterial({
          color: 0x94a3b8,
          transparent: true,
          opacity: 0.055,
          depthWrite: false,
        });
        ringDisposables.push(wireMat);

        const buildCircle = (radius: number, y: number, segments = 96) => {
          const pts: InstanceType<typeof T.Vector3>[] = [];
          for (let i = 0; i <= segments; i++) {
            const a = (i / segments) * Math.PI * 2;
            pts.push(new T.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
          }
          const geo = new T.BufferGeometry().setFromPoints(pts);
          ringDisposables.push(geo);
          return new T.Line(geo, wireMat);
        };

        // 3 faint latitude rings
        for (const lat of [-0.45, 0, 0.45]) {
          const r = Math.sqrt(1 - lat * lat) * ORB_RADIUS;
          constellation.add(buildCircle(r, lat * ORB_RADIUS));
        }
        // 2 faint meridian rings
        for (const ry of [0, Math.PI / 2]) {
          const ring = buildCircle(ORB_RADIUS, 0);
          ring.rotation.x = Math.PI / 2;
          ring.rotation.y = ry;
          constellation.add(ring);
        }

        // --- 1. Adaptive atmospheric particle shell (scales down automatically as real notes grow) ---
        const totalNodes = graph.nodes.length;
        // 30 notes -> lush ~7,500-point shell; 350+ notes -> softly dials down so real notes dominate
        const fillFactor = clamp(1 - (totalNodes - 25) / 325, 0.14, 1.0);
        const dustCount = Math.round(clamp(7600 * fillFactor, 600, 7600));
        const dustPos = new Float32Array(dustCount * 3);
        const dustSeeds = new Float32Array(dustCount);
        let seed = 3127;
        const random = () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        for (let i = 0; i < dustCount; i++) {
          const z = 2 * random() - 1;
          const r = Math.sqrt(Math.max(0, 1 - z * z));
          const theta = random() * Math.PI * 2;
          const radius = 0.992 + random() * 0.032;
          dustPos[i * 3] = Math.cos(theta) * r * radius;
          dustPos[i * 3 + 1] = Math.sin(theta) * r * radius;
          dustPos[i * 3 + 2] = z * radius;
          dustSeeds[i] = random();
        }
        const dustGeo = new T.BufferGeometry();
        dustGeo.setAttribute("position", new T.BufferAttribute(dustPos, 3));
        dustGeo.setAttribute("aSeed", new T.BufferAttribute(dustSeeds, 1));
        const dustMat = new T.ShaderMaterial({
          uniforms: {
            density: { value: renderer.getPixelRatio() },
            time: { value: 0 },
            fillScale: { value: fillFactor },
          },
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          vertexShader: `
            attribute float aSeed;
            uniform float density;
            uniform float time;
            uniform float fillScale;
            varying float glow;
            varying float silver;
            void main() {
              vec3 p = normalize(position);
              float curl = sin(p.x * 11.0 + p.z * 7.0) * 0.54 + sin(p.z * 16.0 - p.y * 4.0) * 0.26;
              float ribbon = pow(0.5 + 0.5 * sin(p.y * 32.0 + curl * 5.0 + time * 0.65), 4.0);
              float pulse = pow(0.5 + 0.5 * sin(p.y * 9.0 - time * 1.0 + curl), 9.0);
              vec3 normal = normalize(mat3(modelMatrix) * p);
              vec3 litFrom = normalize(vec3(-0.55, 0.64, 0.72));
              float light = pow(max(0.0, dot(normal, litFrom)), 1.6);
              float front = smoothstep(-0.32, 0.58, normal.z);
              float rim = pow(1.0 - abs(normal.z), 4.0);
              float flicker = 0.84 + 0.16 * sin(aSeed * 95.0 + time * (0.7 + aSeed));
              glow = ((0.03 + light * 0.34 + ribbon * 0.32 + pulse * 0.16) * (0.16 + 0.84 * front) + rim * 0.14) * flicker * (0.35 + 0.65 * fillScale);
              silver = light * 0.5 + pulse * 0.25;
              gl_PointSize = density * (1.15 + aSeed * 1.2 + ribbon * 0.55);
              vec3 displaced = position * (1.0 + ribbon * 0.032 + pulse * 0.012);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
            }
          `,
          fragmentShader: `
            varying float glow;
            varying float silver;
            void main() {
              float d = distance(gl_PointCoord, vec2(0.5));
              float edge = 1.0 - smoothstep(0.08, 0.49, d);
              vec3 tone = mix(vec3(0.52, 0.60, 0.72), vec3(0.95, 0.97, 1.0), clamp(silver + (1.0 - d * 2.0) * 0.4, 0.0, 1.0));
              gl_FragColor = vec4(tone, edge * glow);
            }
          `,
        });
        constellation.add(new T.Points(dustGeo, dustMat));

        // --- 1b. Two tilted orbital tracks with comet trails (VaultOrb signature) ---
        const orbitConfigs = [
          { tiltX: 1.24, tiltY: -0.34, radius: 1.25, speed: 0.36, phase: 0.53 },
          { tiltX: 1.15, tiltY: 0.55, radius: 1.37, speed: -0.22, phase: 3.6 },
        ];
        const orbiters = orbitConfigs.map(({ tiltX, tiltY, radius, speed, phase }) => {
          const orbit = new T.Group();
          orbit.rotation.set(tiltX, tiltY, 0);
          constellation.add(orbit);

          const trackPts = Array.from({ length: 128 }, (_, i) => {
            const a = (i / 128) * Math.PI * 2;
            return new T.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0);
          });
          const trackGeo = new T.BufferGeometry().setFromPoints(trackPts);
          const trackMat = new T.LineBasicMaterial({
            color: 0x7a8ca8,
            transparent: true,
            opacity: 0.18,
            depthWrite: false,
          });
          orbit.add(new T.LineLoop(trackGeo, trackMat));

          const trailPos = new Float32Array(36 * 3);
          const trailAttr = new T.BufferAttribute(trailPos, 3);
          const trailGeo = new T.BufferGeometry();
          trailGeo.setAttribute("position", trailAttr);
          trailGeo.setAttribute(
            "gain",
            new T.BufferAttribute(
              Float32Array.from({ length: 36 }, (_, j) => 1 - j / 36),
              1
            )
          );
          const trailMat = new T.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            uniforms: { density: { value: renderer.getPixelRatio() } },
            vertexShader: `
              attribute float gain;
              uniform float density;
              varying float intensity;
              void main() {
                vec4 world = modelMatrix * vec4(position, 1.0);
                float clear = world.z > 0.0 ? 1.0 : smoothstep(0.99, 1.12, length(world.xy));
                intensity = pow(gain, 2.5) * clear;
                gl_PointSize = (1.1 + pow(gain, 8.0) * 8.5) * density;
                gl_Position = projectionMatrix * viewMatrix * world;
              }
            `,
            fragmentShader: `
              varying float intensity;
              void main() {
                float d = length(gl_PointCoord - 0.5) * 2.0;
                float core = 1.0 - smoothstep(0.07, 0.28, d);
                float glow = exp(-3.2 * d) * (1.0 - smoothstep(0.74, 1.0, d));
                gl_FragColor = vec4(mix(vec3(0.56, 0.70, 0.9), vec3(1.0), core), intensity * (core + glow * 0.85));
              }
            `,
          });
          const trail = new T.Points(trailGeo, trailMat);
          trail.frustumCulled = false;
          orbit.add(trail);

          return {
            update(time: number) {
              for (let j = 0; j < 36; j++) {
                const a = phase + time * speed - j * 0.011 * Math.sign(speed);
                trailAttr.setXYZ(j, radius * Math.cos(a), radius * Math.sin(a), 0);
              }
              trailAttr.needsUpdate = true;
            },
            setDensity(val: number) {
              trailMat.uniforms.density.value = val;
            },
            dispose() {
              trackGeo.dispose();
              trackMat.dispose();
              trailGeo.dispose();
              trailMat.dispose();
            },
          };
        });

        // --- 2. Real note nodes (crisp, unmistakable, scaled by degree) ---
        const goldAngle = Math.PI * (3 - Math.sqrt(5));
        const defaultPositions = graph.nodes.map((_, i) => {
          const y = totalNodes > 1 ? 1 - (2 * (i + 0.5)) / totalNodes : 0;
          const r = Math.sqrt(Math.max(0, 1 - y * y));
          return new T.Vector3(
            r * Math.cos(i * goldAngle),
            y,
            r * Math.sin(i * goldAngle)
          ).multiplyScalar(ORB_RADIUS);
        });
        const nodePositions = defaultPositions.map((p) => p.clone());
        const nodeDegrees = graph.nodes.map(
          (n) => adjacency.get(n.id)?.size ?? 0
        );

        const nodePosArr = new Float32Array(totalNodes * 3);
        const nodeSizeArr = new Float32Array(totalNodes);
        const nodeHighlightArr = new Float32Array(totalNodes);
        const maxDeg = Math.max(1, ...nodeDegrees);
        for (let i = 0; i < totalNodes; i++) {
          nodePosArr[i * 3] = nodePositions[i].x;
          nodePosArr[i * 3 + 1] = nodePositions[i].y;
          nodePosArr[i * 3 + 2] = nodePositions[i].z;
          nodeSizeArr[i] = 0.82 + (nodeDegrees[i] / maxDeg) * 0.88;
          nodeHighlightArr[i] = 1.0;
        }

        const nodeGeo = new T.BufferGeometry();
        const nodePosAttr = new T.BufferAttribute(nodePosArr, 3);
        const nodeHighlightAttr = new T.BufferAttribute(nodeHighlightArr, 1);
        nodeGeo.setAttribute("position", nodePosAttr);
        nodeGeo.setAttribute("aSize", new T.BufferAttribute(nodeSizeArr, 1));
        nodeGeo.setAttribute("aHighlight", nodeHighlightAttr);

        const nodeMat = new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          uniforms: {
            density: { value: renderer.getPixelRatio() },
          },
          vertexShader: `
            attribute float aSize;
            attribute float aHighlight;
            uniform float density;
            varying float vLight;
            varying float vHighlight;
            void main() {
              vec4 pos = modelMatrix * vec4(position, 1.0);
              vLight = 0.30 + 0.70 * smoothstep(-0.6, 0.85, pos.z);
              vHighlight = aHighlight;
              gl_Position = projectionMatrix * viewMatrix * pos;
              gl_PointSize = density * aSize * (9.5 + 6.5 * vLight + 5.5 * max(0.0, aHighlight - 1.0));
            }
          `,
          fragmentShader: `
            varying float vLight;
            varying float vHighlight;
            void main() {
              float d = length(gl_PointCoord - 0.5) * 2.0;
              float core = 1.0 - smoothstep(0.14, 0.30, d);
              float halo = exp(-4.0 * d) * (1.0 - smoothstep(0.60, 1.0, d));
              vec3 tint = mix(vec3(0.68, 0.78, 0.94), vec3(1.0), core);
              float alpha = (core + halo * 0.72) * vLight * clamp(vHighlight, 0.14, 1.3);
              gl_FragColor = vec4(tint, alpha);
            }
          `,
        });
        const nodePoints = new T.Points(nodeGeo, nodeMat);
        nodePoints.frustumCulled = false;
        constellation.add(nodePoints);

        // --- 3. Curved great-circle edges with subtle signal pulses (live-updated on drag) ---
        const vertsPerEdge = EDGE_SEGMENTS * 2;
        const edgeCount = validEdges.length;
        const edgePosArr = new Float32Array(edgeCount * vertsPerEdge * 3);
        const edgeProgressArr = new Float32Array(edgeCount * vertsPerEdge);
        const edgeOffsetArr = new Float32Array(edgeCount * vertsPerEdge);
        const edgeFocusArr = new Float32Array(edgeCount * vertsPerEdge);

        const tmpA = new T.Vector3();
        const tmpB = new T.Vector3();
        const tmpP0 = new T.Vector3();
        const tmpP1 = new T.Vector3();

        const updateEdgeGeometry = (edgeIndex: number) => {
          const { a, b } = validEdges[edgeIndex];
          const pA = nodePositions[a];
          const pB = nodePositions[b];
          const rA = pA.length();
          const rB = pB.length();
          tmpA.copy(pA).normalize();
          tmpB.copy(pB).normalize();
          const dot = clamp(tmpA.dot(tmpB), -1, 1);
          const dist = Math.acos(dot);
          const arcLift = clamp(dist * 0.11, 0.03, 0.22);
          const baseVert = edgeIndex * vertsPerEdge;

          for (let s = 0; s < EDGE_SEGMENTS; s++) {
            const t0 = s / EDGE_SEGMENTS;
            const t1 = (s + 1) / EDGE_SEGMENTS;
            if (dist < 0.001) {
              tmpP0.copy(pA).lerp(pB, t0);
              tmpP1.copy(pA).lerp(pB, t1);
            } else {
              const sinD = Math.sin(dist);
              const w0a = Math.sin((1 - t0) * dist) / sinD;
              const w0b = Math.sin(t0 * dist) / sinD;
              const rad0 = rA * (1 - t0) + rB * t0 + Math.sin(t0 * Math.PI) * arcLift;
              tmpP0
                .set(
                  tmpA.x * w0a + tmpB.x * w0b,
                  tmpA.y * w0a + tmpB.y * w0b,
                  tmpA.z * w0a + tmpB.z * w0b
                )
                .normalize()
                .multiplyScalar(rad0);

              const w1a = Math.sin((1 - t1) * dist) / sinD;
              const w1b = Math.sin(t1 * dist) / sinD;
              const rad1 = rA * (1 - t1) + rB * t1 + Math.sin(t1 * Math.PI) * arcLift;
              tmpP1
                .set(
                  tmpA.x * w1a + tmpB.x * w1b,
                  tmpA.y * w1a + tmpB.y * w1b,
                  tmpA.z * w1a + tmpB.z * w1b
                )
                .normalize()
                .multiplyScalar(rad1);
            }
            const v0 = baseVert + s * 2;
            const v1 = v0 + 1;
            edgePosArr[v0 * 3] = tmpP0.x;
            edgePosArr[v0 * 3 + 1] = tmpP0.y;
            edgePosArr[v0 * 3 + 2] = tmpP0.z;
            edgePosArr[v1 * 3] = tmpP1.x;
            edgePosArr[v1 * 3 + 1] = tmpP1.y;
            edgePosArr[v1 * 3 + 2] = tmpP1.z;
          }
        };

        for (let e = 0; e < edgeCount; e++) {
          const baseVert = e * vertsPerEdge;
          const phase = (e * 0.37) % 1;
          for (let s = 0; s < EDGE_SEGMENTS; s++) {
            const v0 = baseVert + s * 2;
            const v1 = v0 + 1;
            edgeProgressArr[v0] = s / EDGE_SEGMENTS;
            edgeProgressArr[v1] = (s + 1) / EDGE_SEGMENTS;
            edgeOffsetArr[v0] = phase;
            edgeOffsetArr[v1] = phase;
            edgeFocusArr[v0] = 1.0;
            edgeFocusArr[v1] = 1.0;
          }
          updateEdgeGeometry(e);
        }

        const edgeGeo = new T.BufferGeometry();
        const edgePosAttr = new T.BufferAttribute(edgePosArr, 3);
        const edgeFocusAttr = new T.BufferAttribute(edgeFocusArr, 1);
        edgeGeo.setAttribute("position", edgePosAttr);
        edgeGeo.setAttribute("aProgress", new T.BufferAttribute(edgeProgressArr, 1));
        edgeGeo.setAttribute("aOffset", new T.BufferAttribute(edgeOffsetArr, 1));
        edgeGeo.setAttribute("aFocus", edgeFocusAttr);

        const edgeMat = new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          uniforms: { time: { value: 0 } },
          vertexShader: `
            attribute float aProgress;
            attribute float aOffset;
            attribute float aFocus;
            varying float vProgress;
            varying float vOffset;
            varying float vFocus;
            varying float vLight;
            void main() {
              vec4 world = modelMatrix * vec4(position, 1.0);
              vProgress = aProgress;
              vOffset = aOffset;
              vFocus = aFocus;
              vLight = 0.22 + 0.78 * smoothstep(-0.55, 0.85, world.z);
              gl_Position = projectionMatrix * viewMatrix * world;
            }
          `,
          fragmentShader: `
            uniform float time;
            varying float vProgress;
            varying float vOffset;
            varying float vFocus;
            varying float vLight;
            void main() {
              float head = fract(time * 0.18 + vOffset);
              float dist = abs(vProgress - head);
              dist = min(dist, 1.0 - dist);
              float pulse = pow(max(0.0, 1.0 - dist * 5.5), 3.0);
              float baseAlpha = (0.18 + pulse * 0.52) * vLight * vFocus;
              vec3 color = mix(vec3(0.48, 0.58, 0.74), vec3(0.95, 0.98, 1.0), pulse * 0.8);
              gl_FragColor = vec4(color, clamp(baseAlpha, 0.0, 0.88));
            }
          `,
        });
        const edgeLines = new T.LineSegments(edgeGeo, edgeMat);
        edgeLines.frustumCulled = false;
        constellation.add(edgeLines);

        // --- Interaction helpers ---
        let hoveredIdx = -1;
        let draggedIdx = -1;
        let pointerDownInfo: {
          id: number;
          startX: number;
          startY: number;
          lastX: number;
          lastY: number;
          moved: boolean;
          mode: "rotate" | "dragNode";
        } | null = null;
        const dragPlane = new T.Plane();
        const raycaster = new T.Raycaster();
        const ndc = new T.Vector2();
        const worldHit = new T.Vector3();
        const projected = new T.Vector3();
        const camDir = new T.Vector3();

        const edgesForNode: number[][] = graph.nodes.map(() => []);
        validEdges.forEach((e, idx) => {
          edgesForNode[e.a].push(idx);
          edgesForNode[e.b].push(idx);
        });

        const applyFocusVisuals = () => {
          const activeId =
            draggedIdx >= 0
              ? graph.nodes[draggedIdx]?.id
              : hoveredIdx >= 0
                ? graph.nodes[hoveredIdx]?.id
                : null;
          const neighbors = activeId ? adjacency.get(activeId) : null;

          for (let i = 0; i < totalNodes; i++) {
            const id = graph.nodes[i].id;
            if (!activeId) {
              nodeHighlightArr[i] = 1.0;
            } else if (id === activeId) {
              nodeHighlightArr[i] = 1.65;
            } else if (neighbors?.has(id)) {
              nodeHighlightArr[i] = 1.25;
            } else {
              nodeHighlightArr[i] = 0.16;
            }
          }
          nodeHighlightAttr.needsUpdate = true;

          for (let e = 0; e < edgeCount; e++) {
            const edge = validEdges[e];
            let f = 1.0;
            if (activeId) {
              f = edge.sourceId === activeId || edge.targetId === activeId ? 1.85 : 0.08;
            }
            const baseVert = e * vertsPerEdge;
            for (let s = 0; s < vertsPerEdge; s++) {
              edgeFocusArr[baseVert + s] = f;
            }
          }
          edgeFocusAttr.needsUpdate = true;
        };

        const pickNode = (clientX: number, clientY: number): number => {
          const rect = host.getBoundingClientRect();
          const mx = clientX - rect.left;
          const my = clientY - rect.top;
          let bestIdx = -1;
          let bestScore = Infinity;

          for (let i = 0; i < totalNodes; i++) {
            projected.copy(nodePositions[i]).applyMatrix4(constellation.matrixWorld);
            const worldZ = projected.z;
            projected.project(camera);
            const sx = (projected.x * 0.5 + 0.5) * rect.width;
            const sy = (-projected.y * 0.5 + 0.5) * rect.height;
            const dist = Math.hypot(mx - sx, my - sy);
            const hitRadius = worldZ > -0.2 ? 24 : 15;
            if (dist < hitRadius) {
              const score = dist - worldZ * 10;
              if (score < bestScore) {
                bestScore = score;
                bestIdx = i;
              }
            }
          }
          return bestIdx;
        };

        const syncLabels = (width: number, height: number) => {
          const activeIdx = draggedIdx >= 0 ? draggedIdx : hoveredIdx;
          const activeId = activeIdx >= 0 ? graph.nodes[activeIdx]?.id : null;
          const neighbors = activeId ? adjacency.get(activeId) : null;

          if (activeIdx >= 0) {
            const node = graph.nodes[activeIdx];
            projected
              .copy(nodePositions[activeIdx])
              .applyMatrix4(constellation.matrixWorld)
              .project(camera);
            setHoveredInfo({
              node,
              degree: adjacency.get(node.id)?.size ?? 0,
              x: (projected.x * 0.5 + 0.5) * width,
              y: (-projected.y * 0.5 + 0.5) * height,
            });
          } else {
            setHoveredInfo(null);
          }

          // Labels naturally visible on open (zoom 1.65) and fade out when zoomed out
          const zoomAlpha = clamp((zoomRef.current - 1.05) / 0.45, 0, 1);
          if (zoomAlpha <= 0.01 && !activeId) {
            setLabelItems((prev) => (prev.length === 0 ? prev : []));
            return;
          }

          const items: NodeScreenPos[] = [];
          for (let i = 0; i < totalNodes; i++) {
            if (i === activeIdx) continue;
            const n = graph.nodes[i];
            const isNeighbor = !!neighbors?.has(n.id);
            if (!isNeighbor && zoomAlpha <= 0.01) continue;

            projected.copy(nodePositions[i]).applyMatrix4(constellation.matrixWorld);
            const z = projected.z;
            projected.project(camera);
            const sx = (projected.x * 0.5 + 0.5) * width;
            const sy = (-projected.y * 0.5 + 0.5) * height;
            if (sx < -80 || sx > width + 80 || sy < -40 || sy > height + 40) continue;

            const depthFade = clamp(0.28 + (z + 1) * 0.36, 0.14, 0.92);
            const opacity = isNeighbor
              ? 0.92
              : activeId
                ? zoomAlpha * depthFade * 0.25
                : zoomAlpha * depthFade;
            if (opacity < 0.04) continue;

            items.push({
              id: n.id,
              title: n.title,
              x: sx,
              y: sy,
              opacity,
              isNeighbor,
            });
          }
          setLabelItems(items);
        };

        const updateCameraProjection = () => {
          const width = host.clientWidth;
          const height = host.clientHeight;
          if (!width || !height) return;
          const aspect = width / height;
          const frustum = baseFrustum / zoomRef.current;
          camera.left = -frustum * Math.max(1, aspect);
          camera.right = -camera.left;
          camera.top = frustum / Math.min(1, aspect);
          camera.bottom = -camera.top;
          camera.updateProjectionMatrix();

          const minSide = Math.min(width, height);
          const scale = clamp((minSide / 620) * Math.pow(zoomRef.current, 0.35), 0.55, 1.55);
          const dpr = renderer.getPixelRatio();
          const scaledDensity = dpr * scale;
          dustMat.uniforms.density.value = scaledDensity;
          nodeMat.uniforms.density.value = scaledDensity;
          orbiters.forEach((o) => o.setDensity(scaledDensity));
          const starDensity = dpr * clamp(minSide / 720, 0.75, 1.25);
          starLayers.forEach((l) => {
            l.mat.uniforms.density.value = starDensity;
          });
        };

        let frame = 0;
        let last = 0;
        let elapsed = 0;
        let lastLabelUpdate = 0;
        let contextLost = false;

        const render = (now: number) => {
          frame = 0;
          if (stopped || contextLost) return;
          const delta = last ? Math.min((now - last) / 1000, 0.05) : 0;
          last = now;
          const moving = !preference.matches;
          if (moving) elapsed += delta;

          const zoomDiff = targetZoomRef.current - zoomRef.current;
          if (Math.abs(zoomDiff) > 0.0005) {
            zoomRef.current += zoomDiff * Math.min(1, delta * 10);
            updateCameraProjection();
          }

          if (!pointerDownInfo && moving) {
            targetRotation.current.y += delta * 0.065;
          }
          rotation.current.x +=
            (targetRotation.current.x - rotation.current.x) * Math.min(1, delta * 9 || 1);
          rotation.current.y +=
            (targetRotation.current.y - rotation.current.y) * Math.min(1, delta * 9 || 1);
          constellation.rotation.x = rotation.current.x;
          constellation.rotation.y = rotation.current.y;
          constellation.updateMatrixWorld();

          const parallaxDriftX = pointer.current.active ? pointer.current.x : 0;
          const parallaxDriftY = pointer.current.active ? pointer.current.y : 0;
          const starZoomScale = Math.pow(zoomRef.current, -0.18);
          starLayers.forEach((l) => {
            l.mat.uniforms.time.value = elapsed;
            l.points.rotation.x = rotation.current.x * l.rotScale - parallaxDriftY * l.drift * 0.45;
            l.points.rotation.y = rotation.current.y * l.rotScale + parallaxDriftX * l.drift * 0.45;
            l.points.scale.setScalar(starZoomScale);
          });

          dustMat.uniforms.time.value = elapsed;
          edgeMat.uniforms.time.value = elapsed;
          orbiters.forEach((o) => o.update(elapsed));

          renderer.render(scene, camera);

          if (now - lastLabelUpdate > 32) {
            lastLabelUpdate = now;
            syncLabels(host.clientWidth, host.clientHeight);
          }

          if (moving || Math.abs(zoomDiff) > 0.001 || pointerDownInfo) {
            frame = requestAnimationFrame(render);
          } else {
            last = 0;
          }
        };

        const draw = () => {
          if (!frame && !contextLost) frame = requestAnimationFrame(render);
        };

        resetRef.current = () => {
          targetRotation.current = { x: 0.16, y: 0 };
          targetZoomRef.current = 1.65;
          for (let i = 0; i < totalNodes; i++) {
            nodePositions[i].copy(defaultPositions[i]);
            nodePosArr[i * 3] = defaultPositions[i].x;
            nodePosArr[i * 3 + 1] = defaultPositions[i].y;
            nodePosArr[i * 3 + 2] = defaultPositions[i].z;
          }
          nodePosAttr.needsUpdate = true;
          for (let e = 0; e < edgeCount; e++) updateEdgeGeometry(e);
          edgePosAttr.needsUpdate = true;
          hoveredIdx = -1;
          draggedIdx = -1;
          applyFocusVisuals();
          draw();
        };

        const onPointerDown = (e: PointerEvent) => {
          if (e.button !== 0 || !e.isPrimary) return;
          const hit = pickNode(e.clientX, e.clientY);
          pointerDownInfo = {
            id: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            moved: false,
            mode: hit >= 0 ? "dragNode" : "rotate",
          };
          if (hit >= 0) {
            draggedIdx = hit;
            hoveredIdx = hit;
            const worldPos = nodePositions[hit].clone().applyMatrix4(constellation.matrixWorld);
            camera.getWorldDirection(camDir);
            dragPlane.setFromNormalAndCoplanarPoint(camDir, worldPos);
            applyFocusVisuals();
          }
          host.style.cursor = "grabbing";
          host.setPointerCapture(e.pointerId);
          draw();
        };

        const onPointerMove = (e: PointerEvent) => {
          if (!e.isPrimary) return;
          const rect = host.getBoundingClientRect();
          pointer.current = {
            x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
            y: 1 - ((e.clientY - rect.top) / rect.height) * 2,
            active: true,
          };

          if (pointerDownInfo && pointerDownInfo.id === e.pointerId) {
            const dx = e.clientX - pointerDownInfo.lastX;
            const dy = e.clientY - pointerDownInfo.lastY;
            if (Math.hypot(e.clientX - pointerDownInfo.startX, e.clientY - pointerDownInfo.startY) > 5) {
              pointerDownInfo.moved = true;
            }
            pointerDownInfo.lastX = e.clientX;
            pointerDownInfo.lastY = e.clientY;

            if (pointerDownInfo.mode === "dragNode" && draggedIdx >= 0) {
              ndc.set(pointer.current.x, pointer.current.y);
              raycaster.setFromCamera(ndc, camera);
              if (raycaster.ray.intersectPlane(dragPlane, worldHit)) {
                constellation.worldToLocal(worldHit);
                if (worldHit.length() > 2.2) worldHit.setLength(2.2);
                nodePositions[draggedIdx].copy(worldHit);
                nodePosArr[draggedIdx * 3] = worldHit.x;
                nodePosArr[draggedIdx * 3 + 1] = worldHit.y;
                nodePosArr[draggedIdx * 3 + 2] = worldHit.z;
                nodePosAttr.needsUpdate = true;

                for (const edgeIdx of edgesForNode[draggedIdx]) {
                  updateEdgeGeometry(edgeIdx);
                }
                edgePosAttr.needsUpdate = true;
              }
            } else {
              targetRotation.current.y += dx * 0.0085;
              targetRotation.current.x = clamp(
                targetRotation.current.x + dy * 0.0085,
                -Math.PI / 2,
                Math.PI / 2
              );
            }
          } else if (e.pointerType !== "touch") {
            const hit = pickNode(e.clientX, e.clientY);
            if (hit !== hoveredIdx) {
              hoveredIdx = hit;
              applyFocusVisuals();
              host.style.cursor = hit >= 0 ? "pointer" : "grab";
            }
          }
          draw();
        };

        const onPointerUp = (e: PointerEvent) => {
          const info = pointerDownInfo;
          pointerDownInfo = null;
          if (info && !info.moved && info.mode === "dragNode" && draggedIdx >= 0) {
            const slug = graph.nodes[draggedIdx]?.id;
            if (slug) {
              onClose();
              navigate(`/?p=${encodeURIComponent(slug)}`);
              return;
            }
          }
          draggedIdx = -1;
          applyFocusVisuals();
          const hit = e.pointerType !== "touch" ? pickNode(e.clientX, e.clientY) : -1;
          hoveredIdx = hit;
          host.style.cursor = hit >= 0 ? "pointer" : "grab";
          draw();
        };

        const onPointerLeave = () => {
          pointer.current.active = false;
          if (!pointerDownInfo) {
            hoveredIdx = -1;
            applyFocusVisuals();
          }
          draw();
        };

        const onWheel = (e: WheelEvent) => {
          e.preventDefault();
          const factor = Math.exp(-e.deltaY * 0.0014);
          targetZoomRef.current = clamp(targetZoomRef.current * factor, 0.55, 3.0);
          draw();
        };

        const onTouchStart = (e: TouchEvent) => {
          if (e.touches.length === 2) {
            const d = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY
            );
            pinchRef.current = { dist: d, zoom: targetZoomRef.current };
          }
        };

        const onTouchMove = (e: TouchEvent) => {
          if (e.touches.length === 2 && pinchRef.current) {
            e.preventDefault();
            const d = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY
            );
            const ratio = d / Math.max(1, pinchRef.current.dist);
            targetZoomRef.current = clamp(pinchRef.current.zoom * ratio, 0.55, 3.0);
            draw();
          }
        };

        const onTouchEnd = () => {
          pinchRef.current = null;
        };

        const onKeyDown = (e: KeyboardEvent) => {
          if (e.key === "Home") {
            resetRef.current();
          } else if (e.key === "+" || e.key === "=") {
            targetZoomRef.current = clamp(targetZoomRef.current * 1.15, 0.55, 3.0);
          } else if (e.key === "-") {
            targetZoomRef.current = clamp(targetZoomRef.current / 1.15, 0.55, 3.0);
          } else if (arrows[e.key]) {
            targetRotation.current.x += arrows[e.key][0];
            targetRotation.current.y += arrows[e.key][1];
          } else {
            return;
          }
          e.preventDefault();
          draw();
        };

        host.addEventListener("pointerdown", onPointerDown);
        host.addEventListener("pointermove", onPointerMove);
        host.addEventListener("pointerup", onPointerUp);
        host.addEventListener("pointerleave", onPointerLeave);
        host.addEventListener("lostpointercapture", onPointerLeave);
        host.addEventListener("wheel", onWheel, { passive: false });
        host.addEventListener("touchstart", onTouchStart, { passive: true });
        host.addEventListener("touchmove", onTouchMove, { passive: false });
        host.addEventListener("touchend", onTouchEnd);
        window.addEventListener("keydown", onKeyDown);

        const resize = () => {
          const width = host.clientWidth;
          const height = host.clientHeight;
          if (!width || !height) return;
          renderer.setSize(width, height);
          updateCameraProjection();
          syncLabels(width, height);
          draw();
        };
        const ro = new ResizeObserver(resize);
        ro.observe(host);

        const onContextLost = (e: Event) => {
          e.preventDefault();
          contextLost = true;
          setReady(false);
        };
        const onContextRestored = () => {
          contextLost = false;
          draw();
          setReady(true);
        };
        renderer.domElement.addEventListener("webglcontextlost", onContextLost);
        renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

        resize();
        applyFocusVisuals();
        draw();
        setReady(true);

        dispose = () => {
          cancelAnimationFrame(frame);
          ro.disconnect();
          host.removeEventListener("pointerdown", onPointerDown);
          host.removeEventListener("pointermove", onPointerMove);
          host.removeEventListener("pointerup", onPointerUp);
          host.removeEventListener("pointerleave", onPointerLeave);
          host.removeEventListener("lostpointercapture", onPointerLeave);
          host.removeEventListener("wheel", onWheel);
          host.removeEventListener("touchstart", onTouchStart);
          host.removeEventListener("touchmove", onTouchMove);
          host.removeEventListener("touchend", onTouchEnd);
          window.removeEventListener("keydown", onKeyDown);
          renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
          renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
          ringDisposables.forEach((d) => d.dispose());
          dustGeo.dispose();
          dustMat.dispose();
          nodeGeo.dispose();
          nodeMat.dispose();
          edgeGeo.dispose();
          edgeMat.dispose();
          orbiters.forEach((o) => o.dispose());
          starLayers.forEach((l) => l.dispose());
          renderer.dispose();
          renderer.domElement.remove();
          resetRef.current = () => {};
        };
      })
      .catch(() => {});

    return () => {
      stopped = true;
      dispose();
    };
  }, [graph, adjacency, validEdges, onClose]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      {/* WebGL host */}
      <div
        ref={hostRef}
        className={`absolute inset-0 cursor-grab touch-none transition-opacity duration-300 ${
          ready ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Labels: fade in naturally on zoom, neighbors highlighted on hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden font-mono"
      >
        {labelItems.map((item) => (
          <span
            key={item.id}
            style={{
              transform: `translate(${item.x}px, ${item.y}px) translate(-50%, -140%)`,
              opacity: item.opacity,
            }}
            className="absolute top-0 left-0 max-w-[160px] truncate whitespace-nowrap text-[11px] tracking-[0.01em] text-[#d4d4d8]"
          >
            {item.title}
          </span>
        ))}

        {hoveredInfo && (
          <div
            style={{
              transform: `translate(${hoveredInfo.x}px, ${hoveredInfo.y}px) translate(-50%, calc(-100% - 14px))`,
            }}
            className="absolute top-0 left-0 z-10 max-w-[260px] rounded border border-white/15 bg-black/85 px-2.5 py-1.5 backdrop-blur-sm"
          >
            <div className="truncate text-[12px] font-medium text-[#fafafa]">
              {hoveredInfo.node.title}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[10px] text-[#a1a1aa]">
              <span className="tabular-nums">
                {hoveredInfo.degree} link{hoveredInfo.degree === 1 ? "" : "s"}
              </span>
              {hoveredInfo.node.tags.length > 0 && (
                <span className="truncate text-[#71717a]">
                  #{hoveredInfo.node.tags.slice(0, 2).join(" #")}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Minimal close button only */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close graph"
        className="fixed top-4 right-5 z-20 cursor-pointer border-none bg-transparent p-2 font-mono text-3xl leading-none text-white/60 transition-colors hover:text-white"
      >
        ×
      </button>
    </div>
  );
}
