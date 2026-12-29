/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
"use client";

import { useEffect, useRef, useState } from "react";

const FALLBACK_SRC = "/portrait.jpg";

/**
 * Interactive 3D particle sphere powered by Three.js (lazy-loaded on demand).
 * - Drag to rotate smoothly.
 * - Click (without dragging) to open the knowledge graph modal.
 * - Auto-pauses when scrolled offscreen, tab hidden, or reduced-motion is set.
 * - Falls back cleanly to /portrait.jpg if WebGL is unavailable.
 */
export function VaultOrb({ onOpenGraph }: { onOpenGraph?: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rotation = useRef({ x: 0, y: 0 });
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
        const camera = new T.OrthographicCamera(-1.25, 1.25, 1.25, -1.25, 0.1, 20);
        camera.position.z = 5;

        const count = 4800;
        const positions = new Float32Array(count * 3);
        const seeds = new Float32Array(count);
        let seed = 3127;
        const random = () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        for (let i = 0; i < count; i++) {
          const z = 2 * random() - 1;
          const angle = random() * Math.PI * 2;
          const ring = Math.sqrt(1 - z * z);
          const radius = 0.95 + random() * 0.035;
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
          },
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          vertexShader: `
            attribute float aSeed;
            uniform float density;
            uniform float time;
            varying float glow;
            void main() {
              vec3 normal = normalize(mat3(modelMatrix) * position);
              float light = pow(max(0.0, dot(normal, normalize(vec3(-0.52, 0.76, 0.56)))), 1.65);
              float front = smoothstep(-0.4, 0.45, normal.z);
              float flicker = 0.84 + 0.16 * sin(aSeed * 95.0 + time * (0.6 + aSeed));
              glow = (0.025 + light * 0.96) * (0.28 + 0.72 * front) * flicker;
              gl_PointSize = density * (1.05 + aSeed * 1.2);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            varying float glow;
            void main() {
              float edge = 1.0 - smoothstep(0.08, 0.49, distance(gl_PointCoord, vec2(0.5)));
              gl_FragColor = vec4(vec3(0.91, 0.93, 1.0), edge * glow);
            }
          `,
        });

        const sphere = new T.Points(geometry, material);
        scene.add(sphere);

        let frame = 0;
        let last = 0;
        let elapsed = 0;
        let visible = true;
        let contextLost = false;

        function render(now: number) {
          frame = 0;
          if (contextLost) return;
          const moving =
            !preference.matches &&
            !drag.current &&
            visible &&
            !document.hidden;
          const step = last ? Math.min((now - last) / 1000, 0.05) : 0;
          last = moving ? now : 0;
          if (moving) elapsed += step;
          sphere.rotation.set(
            rotation.current.x + (moving ? Math.sin(elapsed * 0.37) * 0.1 : 0),
            elapsed * 0.19 + rotation.current.y,
            -0.18
          );
          material.uniforms.time.value = elapsed;
          renderer.render(scene, camera);
          if (moving) frame = requestAnimationFrame(render);
        }

        const draw = () => {
          if (!frame && !contextLost) frame = requestAnimationFrame(render);
        };
        redraw.current = draw;

        const resize = () => {
          renderer.setSize(host.clientWidth, host.clientHeight);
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
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-[272px]">
      <div className="relative mx-auto aspect-square w-full max-w-[260px]">
        {!imageFailed ? (
          <img
            src={FALLBACK_SRC}
            alt="Knowledge graph preview — click to open."
            onClick={() => onOpenGraph?.()}
            onError={() => setImageFailed(true)}
            className={`absolute inset-0 h-full w-full cursor-pointer rounded-[4px] object-cover ${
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
          role="button"
          tabIndex={0}
          aria-label="Open knowledge graph (drag to rotate sphere)"
          title="Drag to rotate · Click to open graph"
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpenGraph?.();
            }
          }}
          className={`absolute inset-0 grid place-items-center overflow-hidden rounded-[4px] ${
            ready
              ? "cursor-grab touch-pan-y active:cursor-grabbing"
              : "invisible"
          }`}
          onPointerDown={(event) => {
            if (!ready || event.button !== 0) return;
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
            const point = drag.current;
            if (!point || point.id !== event.pointerId) return;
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
    </div>
  );
}
