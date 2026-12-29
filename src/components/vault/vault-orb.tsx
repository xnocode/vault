/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { GraphData } from "@/lib/notes";

const FALLBACK_SRC = "/portrait.jpg";
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
const arrows: Record<string, [number, number]> = {
  ArrowLeft: [0, -0.22],
  ArrowRight: [0, 0.22],
  ArrowUp: [-0.22, 0],
  ArrowDown: [0.22, 0],
};

/**
 * Interactive 3D vault constellation orb powered by Three.js (lazy-loaded).
 * - 8,200 shimmering particles with animated curl ribbons, pulses & hover hotspot
 * - Live vault note nodes & curved great-circle signal edges
 * - Two tilted orbital tracks with dynamic comet trails (back-occluded)
 * - Drag or use arrow keys to rotate; Home resets; click opens graph modal
 */
export function VaultOrb({
  graph,
  onOpenGraph,
}: {
  graph?: GraphData;
  onOpenGraph?: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rotation = useRef({ x: 0, y: 0 });
  const pointer = useRef({ x: 0, y: 0, active: false });
  const allowMotion = useRef(true);
  const redraw = useRef(() => {});
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const [ready, setReady] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let stopped = false;
    let dispose = () => {};
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => {
      redraw.current();
    };
    preference.addEventListener("change", updatePreference);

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
        const camera = new T.OrthographicCamera(
          -1.58,
          1.58,
          1.58,
          -1.58,
          0.1,
          20
        );
        camera.position.z = 5;

        const count = 8200;
        const positions = new Float32Array(count * 3);
        const seeds = new Float32Array(count);
        let seed = 3127;
        const random = () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        for (let i = 0; i < count; i++) {
          const z = 2 * random() - 1;
          const angle = i * 2.399963 + random() * 0.09;
          const ring = Math.sqrt(1 - z * z);
          const radius = 0.97 + random() * 0.042;
          positions.set(
            [
              Math.cos(angle) * ring * radius,
              Math.sin(angle) * ring * radius,
              z * radius,
            ],
            i * 3
          );
          seeds[i] = random();
        }

        const geometry = new T.BufferGeometry();
        geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
        geometry.setAttribute("aSeed", new T.BufferAttribute(seeds, 1));

        const material = new T.ShaderMaterial({
          uniforms: {
            density: { value: renderer.getPixelRatio() },
            time: { value: 0 },
            hover: { value: new T.Vector3() },
          },
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          vertexShader: `
            attribute float aSeed;
            uniform float density;
            uniform float time;
            uniform vec3 hover;
            varying float glow;
            varying float silver;
            void main() {
              vec3 p = normalize(position);
              float curl = sin(p.x * 11.0 + p.z * 7.0) * 0.54 + sin(p.z * 16.0 - p.y * 4.0) * 0.26;
              float ribbon = pow(0.5 + 0.5 * sin(p.y * 32.0 + curl * 5.0 + time * 0.75), 4.0);
              float pulse = pow(0.5 + 0.5 * sin(p.y * 9.0 - time * 1.15 + curl), 9.0);
              vec3 normal = normalize(mat3(modelMatrix) * p);
              vec3 litFrom = normalize(vec3(-0.55, 0.64, 0.72));
              float light = pow(max(0.0, dot(normal, litFrom)), 1.6);
              float front = smoothstep(-0.30, 0.55, normal.z);
              float rim = pow(1.0 - abs(normal.z), 4.0);
              float hotspot = exp(-6.0 * distance(normal.xy, hover.xy)) * hover.z * front;
              float flicker = 0.82 + 0.18 * sin(aSeed * 95.0 + time * (0.7 + aSeed));
              glow = ((0.035 + light * 0.46 + ribbon * 0.42 + pulse * 0.2) * (0.15 + 0.85 * front) + rim * 0.16 + hotspot * 0.72) * flicker;
              silver = light * 0.5 + pulse * 0.25 + hotspot * 0.5;
              gl_PointSize = density * (1.2 + aSeed * 1.35 + ribbon * 0.65 + hotspot);
              vec3 displaced = position * (1.0 + ribbon * 0.042 + pulse * 0.017);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
            }
          `,
          fragmentShader: `
            varying float glow;
            varying float silver;
            void main() {
              float d = distance(gl_PointCoord, vec2(0.5));
              float edge = 1.0 - smoothstep(0.08, 0.49, d);
              vec3 tone = mix(vec3(0.54, 0.61, 0.72), vec3(0.98, 0.99, 1.0), clamp(silver + (1.0 - d * 2.0) * 0.48, 0.0, 1.0));
              gl_FragColor = vec4(tone, edge * glow);
            }
          `,
        });

        const sphere = new T.Points(geometry, material);
        const constellation = new T.Group();
        constellation.add(sphere);
        scene.add(constellation);

        const graphNodes = graph?.nodes ?? [];
        const graphEdges = graph?.edges ?? [];
        const totalNodes = Math.max(graphNodes.length, 30);
        const goldAngle = Math.PI * (3 - Math.sqrt(5));
        const nodes = Array.from({ length: totalNodes }, (_, index) => {
          const y = 1 - (2 * (index + 0.5)) / totalNodes;
          const r = Math.sqrt(1 - y * y);
          return new T.Vector3(
            r * Math.cos(index * goldAngle),
            y,
            r * Math.sin(index * goldAngle)
          ).multiplyScalar(1.047);
        });

        const dotsGeometry = new T.BufferGeometry().setFromPoints(nodes);
        const dotsMaterial = new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          uniforms: { density: { value: renderer.getPixelRatio() } },
          vertexShader: `
            uniform float density;
            varying float light;
            void main() {
              vec4 pos = modelMatrix * vec4(position, 1.0);
              light = 0.15 + 0.85 * smoothstep(-0.12, 0.82, pos.z);
              gl_Position = projectionMatrix * viewMatrix * pos;
              gl_PointSize = density * (4.0 + 5.0 * light);
            }`,
          fragmentShader: `
            varying float light;
            void main() {
              float d = length(gl_PointCoord - 0.5) * 2.0;
              float core = 1.0 - smoothstep(0.12, 0.3, d);
              float halo = exp(-4.5 * d) * (1.0 - smoothstep(0.65, 1.0, d));
              gl_FragColor = vec4(mix(vec3(0.6, 0.7, 0.86), vec3(1.0), core), (core + halo * 0.78) * light);
            }`,
        });
        constellation.add(new T.Points(dotsGeometry, dotsMaterial));

        const indexBySlug = new Map(
          graphNodes.map((note, index) => [note.id, index])
        );
        const paths: InstanceType<typeof T.Vector3>[] = [];
        const drawn = new Set<string>();
        for (const edge of graphEdges) {
          const i = indexBySlug.get(edge.source);
          const j = indexBySlug.get(edge.target);
          if (i === undefined || j === undefined || i === j) continue;
          const key = `${Math.min(i, j)}/${Math.max(i, j)}`;
          if (drawn.has(key)) continue;
          drawn.add(key);
          const a = nodes[i];
          const b = nodes[j];
          if (a.dot(b) < -0.65 || a.dot(b) > 0.94) continue;
          const at = (n: number) =>
            a
              .clone()
              .lerp(b, n)
              .normalize()
              .multiplyScalar(1.047 + 0.024 * Math.sin(n * Math.PI));
          for (let step = 0; step < 20; step++) {
            paths.push(at(step / 20), at((step + 1) / 20));
          }
        }

        const pathGeometry = new T.BufferGeometry().setFromPoints(paths);
        const pathMaterial = new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          uniforms: { time: { value: 0 } },
          vertexShader: `
            varying float front;
            varying vec3 point;
            void main() {
              vec4 world = modelMatrix * vec4(position, 1.0);
              point = position;
              front = smoothstep(-0.15, 0.85, world.z);
              gl_Position = projectionMatrix * viewMatrix * world;
            }`,
          fragmentShader: `
            uniform float time;
            varying float front;
            varying vec3 point;
            void main() {
              float signal = pow(0.5 + 0.5 * sin(point.y * 13.0 + point.z * 6.0 - time * 2.4), 10.0);
              gl_FragColor = vec4(0.65, 0.72, 0.82, front * (0.13 + 0.65 * signal));
            }`,
        });
        constellation.add(new T.LineSegments(pathGeometry, pathMaterial));

        const orbitLayer = new T.Group();
        scene.add(orbitLayer);
        const orbiters = [
          [1.21, 1.08, -0.42, 0.29],
          [1.38, 1.19, 0.68, -0.19],
        ].map(([radius, tilt, slant, speed], i) => {
          const orbit = new T.Group();
          orbit.rotation.set(tilt, 0, slant);
          orbitLayer.add(orbit);

          const track = new T.BufferGeometry().setFromPoints(
            Array.from({ length: 128 }, (_, index) => {
              const a = (index * Math.PI * 2) / 128;
              return new T.Vector3(radius * Math.cos(a), radius * Math.sin(a), 0);
            })
          );
          const trackMaterial = new T.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            vertexShader: `
              varying vec3 point;
              void main() {
                vec4 world = modelMatrix * vec4(position, 1.0);
                point = world.xyz;
                gl_Position = projectionMatrix * viewMatrix * world;
              }`,
            fragmentShader: `
              varying vec3 point;
              void main() {
                float clearance = point.z > 0.0 ? 1.0 : smoothstep(0.99, 1.13, length(point.xy));
                gl_FragColor = vec4(0.64, 0.72, 0.85, clearance * (0.12 + 0.32 * smoothstep(-0.4, 0.7, point.z)));
              }`,
          });
          orbit.add(new T.LineLoop(track, trackMaterial));

          const trailGeometry = new T.BufferGeometry();
          const trailPositions = new Float32Array(36 * 3);
          const trailAttribute = new T.BufferAttribute(
            trailPositions,
            3
          ).setUsage(T.DynamicDrawUsage);
          trailGeometry.setAttribute("position", trailAttribute);
          trailGeometry.setAttribute(
            "gain",
            new T.BufferAttribute(
              Float32Array.from({ length: 36 }, (_, j) => 1 - j / 36),
              1
            )
          );
          const trailMaterial = new T.ShaderMaterial({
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
                float clear = world.z > 0.0 ? 1.0 : smoothstep(0.99, 1.10, length(world.xy));
                intensity = pow(gain, 2.5) * clear;
                gl_PointSize = (1.25 + pow(gain, 8.0) * 10.5) * density;
                gl_Position = projectionMatrix * viewMatrix * world;
              }`,
            fragmentShader: `
              varying float intensity;
              void main() {
                float d = length(gl_PointCoord - 0.5) * 2.0;
                float core = 1.0 - smoothstep(0.07, 0.28, d);
                float glow = exp(-3.2 * d) * (1.0 - smoothstep(0.74, 1.0, d));
                gl_FragColor = vec4(mix(vec3(0.56, 0.70, 0.9), vec3(1.0), core), intensity * (core + glow * 0.92));
              }`,
          });
          const trail = new T.Points(trailGeometry, trailMaterial);
          trail.frustumCulled = false;
          orbit.add(trail);

          return {
            update(time: number) {
              for (let j = 0; j < 36; j++) {
                const a =
                  (i === 0 ? 0.53 : 3.6) +
                  time * speed -
                  j * 0.011 * Math.sign(speed);
                trailAttribute.setXYZ(
                  j,
                  radius * Math.cos(a),
                  radius * Math.sin(a),
                  0
                );
              }
              trailAttribute.needsUpdate = true;
            },
            dispose() {
              track.dispose();
              trackMaterial.dispose();
              trailGeometry.dispose();
              trailMaterial.dispose();
            },
          };
        });

        let frame = 0;
        let last = 0;
        let elapsed = 0;
        let visible = true;
        let contextLost = false;
        const eased = { x: 0, y: 0 };

        function render(now: number) {
          frame = 0;
          if (contextLost) return;
          const moving =
            allowMotion.current &&
            !preference.matches &&
            !drag.current &&
            visible &&
            !document.hidden;
          const step = last ? Math.min((now - last) / 1000, 0.05) : 0;
          last = moving ? now : 0;
          if (moving) elapsed += step;
          const responsive = pointer.current.active && !preference.matches;
          const aimX = responsive ? pointer.current.x : 0;
          const aimY = responsive ? pointer.current.y : 0;
          eased.x = moving ? eased.x + (aimX - eased.x) * 0.085 : aimX;
          eased.y = moving ? eased.y + (aimY - eased.y) * 0.085 : aimY;
          constellation.rotation.set(
            rotation.current.x + Math.sin(elapsed * 0.37) * 0.09 - eased.y * 0.18,
            elapsed * 0.19 + rotation.current.y + eased.x * 0.23,
            -0.24
          );
          orbitLayer.rotation.set(
            rotation.current.x * 0.45 - eased.y * 0.13,
            rotation.current.y * 0.35 + eased.x * 0.16,
            Math.sin(elapsed * 0.26) * 0.1
          );
          material.uniforms.hover.value.set(
            clamp(eased.x * 1.5, -1, 1),
            clamp(eased.y * 1.5, -1, 1),
            responsive ? 1 : 0
          );
          material.uniforms.time.value = elapsed;
          pathMaterial.uniforms.time.value = elapsed;
          orbiters.forEach((orbiter) => orbiter.update(elapsed));
          renderer.render(scene, camera);
          if (moving) frame = requestAnimationFrame(render);
        }

        const draw = () => {
          if (!frame && !contextLost) frame = requestAnimationFrame(render);
        };
        redraw.current = draw;

        const resize = () => {
          const width = host.clientWidth;
          const height = host.clientHeight;
          if (!width || !height) return;
          const aspect = width / height;
          camera.left = -1.58 * Math.max(1, aspect);
          camera.right = -camera.left;
          camera.top = 1.58 / Math.min(1, aspect);
          camera.bottom = -camera.top;
          camera.updateProjectionMatrix();
          renderer.setSize(width, height);
          draw();
        };
        const resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);

        const visibility = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          draw();
        });
        visibility.observe(host);

        document.addEventListener("visibilitychange", draw);
        const lost = (event: Event) => {
          event.preventDefault();
          contextLost = true;
          setReady(false);
        };
        const restored = () => {
          contextLost = false;
          draw();
          setReady(true);
        };
        renderer.domElement.addEventListener("webglcontextlost", lost);
        renderer.domElement.addEventListener("webglcontextrestored", restored);

        resize();
        draw();
        setReady(true);

        dispose = () => {
          cancelAnimationFrame(frame);
          resizeObserver.disconnect();
          visibility.disconnect();
          document.removeEventListener("visibilitychange", draw);
          renderer.domElement.removeEventListener("webglcontextlost", lost);
          renderer.domElement.removeEventListener(
            "webglcontextrestored",
            restored
          );
          geometry.dispose();
          material.dispose();
          dotsGeometry.dispose();
          dotsMaterial.dispose();
          pathGeometry.dispose();
          pathMaterial.dispose();
          orbiters.forEach((orbiter) => orbiter.dispose());
          renderer.dispose();
          renderer.domElement.remove();
          redraw.current = () => {};
        };
      })
      .catch(() => {});

    return () => {
      stopped = true;
      dispose();
      preference.removeEventListener("change", updatePreference);
    };
  }, [graph]);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[320px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_48%_51%,#222632_0%,#111318_26%,transparent_66%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,#666a783d_0.7px,transparent_0.9px)] bg-[length:13px_13px] [mask-image:radial-gradient(ellipse,#000_19%,transparent_82%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[7%] rounded-full border border-dashed border-[#9098ab22]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[3%] rounded-full border border-[#9098ab13]"
      />

      {!imageFailed ? (
        <img
          src={FALLBACK_SRC}
          alt="Vault constellation preview"
          onClick={() => onOpenGraph?.()}
          onError={() => setImageFailed(true)}
          className={`absolute inset-0 size-full cursor-pointer object-contain mix-blend-screen ${
            ready ? "invisible" : ""
          }`}
        />
      ) : (
        !ready && (
          <span
            aria-hidden="true"
            className="absolute inset-[16%] rounded-full border border-[var(--line)] bg-[radial-gradient(circle_at_30%_28%,#b0b0ba,#2b2b30_38%,#09090a_68%,#000_77%)]"
          />
        )
      )}

      <div
        ref={hostRef}
        role={ready ? "group" : undefined}
        aria-label={
          ready
            ? "3D vault constellation. Drag or use arrow keys to rotate, Home to reset, click to open graph."
            : undefined
        }
        aria-hidden={ready ? undefined : true}
        tabIndex={ready ? 0 : -1}
        title="Drag to rotate · Click to open graph"
        className={`absolute inset-0 grid place-items-center overflow-hidden focus-visible:outline-offset-[-3px] ${
          ready ? "cursor-grab touch-pan-y active:cursor-grabbing" : "invisible"
        }`}
        onKeyDown={(event) => {
          if (event.key === "Home") {
            rotation.current = { x: 0, y: 0 };
          } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpenGraph?.();
            return;
          } else {
            const delta = arrows[event.key];
            if (!delta) return;
            rotation.current.x += delta[0];
            rotation.current.y += delta[1];
          }
          event.preventDefault();
          redraw.current();
        }}
        onPointerDown={(event) => {
          if (!ready || event.button !== 0 || !event.isPrimary) return;
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            startX: event.clientX,
            startY: event.clientY,
            moved: false,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!event.isPrimary) return;
          if (event.pointerType !== "touch") {
            const rect = event.currentTarget.getBoundingClientRect();
            pointer.current = {
              x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
              y: 1 - ((event.clientY - rect.top) / rect.height) * 2,
              active: true,
            };
          }
          const point = drag.current;
          if (point && point.id === event.pointerId) {
            const dx = event.clientX - point.x;
            const dy = event.clientY - point.y;
            if (
              Math.hypot(
                event.clientX - point.startX,
                event.clientY - point.startY
              ) > 5
            ) {
              point.moved = true;
            }
            rotation.current.y += dx * 0.013;
            rotation.current.x += dy * 0.013;
            point.x = event.clientX;
            point.y = event.clientY;
          }
          redraw.current();
        }}
        onPointerLeave={() => {
          pointer.current.active = false;
          redraw.current();
        }}
        onPointerUp={() => {
          const point = drag.current;
          drag.current = null;
          if (point && !point.moved) {
            onOpenGraph?.();
          }
          redraw.current();
        }}
        onLostPointerCapture={() => {
          drag.current = null;
          redraw.current();
        }}
      />
    </div>
  );
}
