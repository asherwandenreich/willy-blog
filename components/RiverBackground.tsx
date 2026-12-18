"use client";

// The stream behind /blogs, ported from the AquaPlot about page (~/Documents/aquaplot/src/aquaplot/
// static/about.html). It's one small world drawn by shaders with no images: a channel deeper and faster in
// the middle, with pebbles and caustics on the bed, boulders the current foams around, reeds on the banks
// and leaves riding the surface. Restyled after a Chinese mountain stream: jade water, mossy boulders,
// bonsai-like trees, stone lanterns and a red pavilion upstream in the mist.
// The page scroll flies the camera, as on AquaPlot: a low view up the stream and its scenery (#river-hero),
// rising to look straight down on it. From above, the river runs down the channels the posts leave free
// (#river-flow .ch, see app/blogs/timeline.css), bending from one to the next, and scrolls exactly with the
// page so the bends stay beside the posts they go round. The trees, lanterns, bridge and pavilion belong to
// the low view and fade out as the camera rises.
// Decorative: if WebGL is missing the soft gradient behind the canvas stays.

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useDarkMode } from "./darkmode";

const LEN = 140; // length of the stretch of world kept around the camera
const ROCKS = 14;
const TOP_FOV = 30; // the camera's field of view looking straight down
// The low view's reach: haze [near, far] for the shaders and for the lit objects (trees, koi...), where the world
// fades out at either end [start, end], and the stretch of world reeds, rocks and koi live in [from, length]. Far
// enough to see the rocks and bamboo deep upstream; the world strip (LEN) has to outlast EDGE.
const HAZE = [14, 50], LIT_HAZE = [14, 58], EDGE = [58, 68], WIN = [-55, 75];
const BRIDGE_Z = -0.5; // where the red bridge crosses, just ahead of the camera
const f = (v: number) => v.toFixed(5);
const X_AXIS = new THREE.Vector3(1, 0, 0), Y_UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v)), ease = (v: number) => v * v * (3 - 2 * v);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

// The low view's gentle meander: centre and half-width at z (the shaders' river() below is the same curve)
const heroRiver = (z: number) => [0.35 * Math.sin(z * 0.11) + 0.2 * Math.sin(z * 0.23 + 1.3), 3.0 + 0.2 * Math.sin(z * 0.07 + 2.0)];
const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bankHeight = (d: number) => { const k = smoothstep(0.95, 1.4, d); return (-1.05 + 0.7 * d * d) * (1 - k) + 0.42 * k; }; // d: 1 at the water's edge
// Rolling hills rising behind the banks, beyond where the bankside trees stand (the shaders' hills() is the same
// formula, so what's placed on them sits on the ground)
const hills = (x: number, z: number) => Math.max(0, 1.5 + 0.8 * Math.sin(z * 0.19 + x * 0.07) + 0.5 * Math.sin(z * 0.43 - x * 0.13 + 1.7) + 0.3 * Math.sin(x * 0.31 + z * 0.11));
const HILL_FROM = 3.4, HILL_FULL = 5.5; // across the stream (1 = the water's edge)
// In the low view the land fades into the page between these (across the stream, as above): far enough out that
// a wide screen sees the far woods dissolve into the haze rather than bare slopes ending in nothing. The ground
// reaches GROUND_W either side of the river to carry it.
const BANK_FADE = [8, 17], GROUND_W = 60;
const flowSpeed = (a: number) => 0.25 + 1.5 * Math.max(0, 1 - a * a);

const COMMON = `
    uniform sampler2D uPath; uniform vec2 uPathRange; uniform float uPathMix;
    float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33);
                         return fract((q.xx + q.yz) * q.zy); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash1(i), hash1(i + vec2(1.0, 0.0)), u.x), mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float s = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
      return s / 0.9375;
    }
    vec2 river(float z) {  // centre and half-width of the channel at z: the meander, becoming the page's path
      vec2 hero = vec2(0.35 * sin(z * 0.11) + 0.2 * sin(z * 0.23 + 1.3), 3.0 + 0.2 * sin(z * 0.07 + 2.0));
      if (uPathMix <= 0.0) return hero;
      return mix(hero, texture2D(uPath, vec2((z - uPathRange.x) * uPathRange.y, 0.5)).rg, uPathMix);
    }
    float across(vec2 p) { vec2 r = river(p.y); return (p.x - r.x) / r.y; }   // 0 mid-channel, 1 at the edge
    float hills(vec2 p) {
      return max(0.0, 1.5 + 0.8 * sin(p.y * 0.19 + p.x * 0.07) + 0.5 * sin(p.y * 0.43 - p.x * 0.13 + 1.7) + 0.3 * sin(p.x * 0.31 + p.y * 0.11));
    }
    float ground(vec2 p) {   // the bed, deepest in the middle, rising into the banks and then into hills
      float d = abs(across(p));
      float h = mix(-1.05 + 0.7 * d * d, 0.42, smoothstep(0.95, 1.4, d));
      h += (vnoise(p * 0.45) - 0.5) * 0.5 * smoothstep(1.3, 2.2, d);
      h += smoothstep(${HILL_FROM.toFixed(2)}, ${HILL_FULL.toFixed(2)}, d) * hills(p);
      h += (vnoise(p * 2.3) - 0.5) * 0.07;
      return h;
    }
    float flowSpeed(vec2 p) { float a = across(p); return 0.25 + 1.5 * max(0.0, 1.0 - a * a); }`;
// Patches of colour across the grass, shared by the banks and the blades standing on them, so the blades
// match the ground they grow from: the two greens, sunny yellow-green and cool blue-green drifts, darker clumps.
const MEADOW = `
    uniform vec3 uGrassA, uGrassB, uGrassC, uGrassD;
    float crag(vec2 p, float h) {  // where bare rock breaks through the banks (low down, near the water)
      return smoothstep(0.48, 0.66, fbm(p * 0.33 + 7.0)) * (1.0 - smoothstep(0.35, 0.6, h));
    }
    vec3 meadow(vec2 p) {
      vec3 g = mix(uGrassA, uGrassB, fbm(p * 0.8));
      g = mix(g, uGrassC, smoothstep(0.42, 0.68, fbm(p * 0.45 + 5.3)));
      g = mix(g, uGrassD, smoothstep(0.48, 0.72, fbm(p * 0.55 + 17.0)) * 0.9);
      return g * mix(0.68, 1.08, smoothstep(0.25, 0.6, vnoise(p * 0.6 + 3.1)));
    }`;
// Fading into the page: by distance from the camera (haze), towards both ends of the world, and away from the river
const FADE = `
    uniform float uFogNear, uFogFar, uAnchor; uniform vec2 uEdge, uBank, uWin;
    float fadeAt(vec3 w) {
      float f = smoothstep(uFogNear, uFogFar, length(cameraPosition - w));
      return max(f, smoothstep(uEdge.x, uEdge.y, abs(w.z - uAnchor)));
    }
    float bankFade(vec2 p) { return smoothstep(uBank.x, uBank.y, abs(across(p))); }
    float wrapZ(float z) { return uAnchor + uWin.x + mod(z - uAnchor - uWin.x, uWin.y); }  // keep things near the camera`;

// Small waves running downstream (+z). One table drives the surface shader and the leaves.
const WAVES = [ // direction x, direction z, wavenumber, amplitude, speed
    [0.15, 1.0, 1.1, 0.05, 1.2],
    [-0.45, 1.0, 2.0, 0.028, 1.9],
    [0.8, 0.6, 3.2, 0.014, 2.5],
    [1.0, 0.15, 4.7, 0.007, 3.2],
].map(([x, z, k, a, s]) => { const l = Math.hypot(x, z); return [x / l, z / l, k, a, s]; });
const WAVE_GLSL = `vec3 waves(vec2 p, float t) {  // height, d/dx, d/dz
    vec3 r = vec3(0.0); float ph;
    ${WAVES.map(([x, z, k, a, s]) => `ph = dot(vec2(${f(x)}, ${f(z)}), p) * ${f(k)} - t * ${f(s)};
    r += vec3(${f(a)} * sin(ph), ${f(a * k * x)} * cos(ph), ${f(a * k * z)} * cos(ph));`).join("\n    ")}
    return r;
  }`;
function wavesAt(x: number, z: number, t: number) {
    let h = 0, dx = 0, dz = 0;
    for (const [wx, wz, k, a, s] of WAVES) {
        const ph = (wx * x + wz * z) * k - t * s;
        h += a * Math.sin(ph); dx += a * k * wx * Math.cos(ph); dz += a * k * wz * Math.cos(ph);
    }
    return [h, dx, dz];
}
const VORONOI_GLSL = `
    vec3 voronoi(vec2 x) {  // nearest distance, second-nearest distance, cell id
      vec2 n = floor(x), fr = fract(x); float d1 = 8.0, d2 = 8.0; vec2 cell = vec2(0.0);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j)); vec2 r = g + hash2(n + g) - fr; float d = dot(r, r);
        if (d < d1) { d2 = d1; d1 = d; cell = n + g; } else if (d < d2) { d2 = d; }
      }
      return vec3(sqrt(d1), sqrt(d2), hash1(cell));
    }`;
// Tileable water caustics (after Dave Hoskins' well-known Shadertoy pattern): bright, wandering filaments.
const CAUSTIC_GLSL = `
    float caustic(vec2 uv, float t) {
      vec2 p = mod(uv * 6.28318, 6.28318) - 250.0, i = p;
      float c = 1.0, inten = 0.005;
      for (int n = 0; n < 5; n++) {
        float tt = t * (1.0 - 3.5 / float(n + 1));
        i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
        c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
      }
      c = 1.17 - pow(c / 5.0, 1.4);
      return pow(abs(c), 8.0);
    }`;

// Builds the scene on `canvas` (sized to `host`), flying over `hero` into a river round `flow`'s channels.
// Returns setDark(), start() and a cleanup.
function start(canvas: HTMLCanvasElement, host: HTMLElement, hero: HTMLElement, flow: HTMLElement) {
    let renderer: THREE.WebGLRenderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 1.5 });
    } catch {
        return null;
    }
    const small = matchMedia("(max-width: 700px)").matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); // a soft background; the text over it stays sharp

    const world = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 600);
    const color = () => new THREE.Color();
    const blankPath = new THREE.DataTexture(new Uint16Array(4), 2, 1, THREE.RGFormat, THREE.HalfFloatType);
    blankPath.needsUpdate = true;
    const uniforms: Record<string, THREE.IUniform> = {
        uTime: { value: 0 }, uAnchor: { value: 0 }, uFogNear: { value: HAZE[0] }, uFogFar: { value: HAZE[1] },
        uEdge: { value: new THREE.Vector2(EDGE[0], EDGE[1]) }, uBank: { value: new THREE.Vector2(BANK_FADE[0], BANK_FADE[1]) },
        uWin: { value: new THREE.Vector2(WIN[0], WIN[1]) },
        uPath: { value: blankPath }, uPathRange: { value: new THREE.Vector2(0, 1) }, uPathMix: { value: 0 },
        uTrail: { value: Array.from({ length: 32 }, () => new THREE.Vector2(0, 1e4)) }, // the stone paths, 16 points each (PATHS)
        uNight: { value: 0 }, uPointK: { value: 7 }, uDpr: { value: renderer.getPixelRatio() }, uReflect: { value: 0.8 }, uSpread: { value: 1 },
        uDeep: { value: color() }, uShallow: { value: color() }, uSky: { value: color() }, uSun: { value: color() },
        uFog: { value: color() }, uFoam: { value: color() }, uCaustic: { value: color() },
        uBedA: { value: color() }, uBedB: { value: color() }, uGap: { value: color() },
        uGrassA: { value: color() }, uGrassB: { value: color() }, uGrassC: { value: color() }, uGrassD: { value: color() }, uEarth: { value: color() }, uFlower: { value: color() },
        uReedA: { value: color() }, uReedB: { value: color() }, uRock: { value: color() },
        // A low sun upstream: its glitter lies on the far water, never in the reader's lap.
        uLight: { value: new THREE.Vector3(-0.3, 0.5, -1.0).normalize() },
        uRocks: { value: Array.from({ length: ROCKS }, () => new THREE.Vector4()) },
    };
    // The river's shape. In the low view, the meander; from above, the path measured from the page, stored
    // in a small texture every shader reads. pathMix blends one into the other as the camera rises.
    let path: { n: number; xs: Float32Array; ws: Float32Array; z0: number; dz: number } | null = null, pathMix = 0;
    const river = (z: number) => { // [centre, half-width] at z, exactly as the shaders see it
        const [hx, hw] = heroRiver(z);
        if (!path || pathMix <= 0) return [hx, hw];
        const u = Math.min(path.n - 1, Math.max(0, (z - path.z0) / path.dz - 0.5));
        const i = Math.min(Math.floor(u), path.n - 2), k = u - i;
        return [mix(hx, mix(path.xs[i], path.xs[i + 1], k), pathMix), mix(hw, mix(path.ws[i], path.ws[i + 1], k), pathMix)];
    };
    // A strip along z whose columns are offsets from the river's centre, packed towards it
    const strip = (w: number, segX: number, segZ: number, curve: number) => {
        const g = new THREE.PlaneGeometry(2, LEN, segX, segZ).rotateX(-Math.PI / 2);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) { const u = pos.getX(i); pos.setX(i, Math.sign(u) * Math.pow(Math.abs(u), curve) * w); }
        return g;
    };

    // ---- the ground: the bed under the water and the banks either side, one surface
    const groundSeg: [number, number] = small ? [140, 220] : [220, 340]; // packed harder (curve 2) to keep the banks as fine
    const terrain = new THREE.Mesh(strip(GROUND_W, ...groundSeg, 2), new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `uniform float uSpread; varying vec3 vWorld; varying vec3 vN;
      ${COMMON}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.x = river(w.z).x + position.x * uSpread;
        w.y = ground(w.xz);
        float e = 0.15;
        vN = normalize(vec3(ground(w.xz - vec2(e, 0.0)) - ground(w.xz + vec2(e, 0.0)), 2.0 * e,
                            ground(w.xz - vec2(0.0, e)) - ground(w.xz + vec2(0.0, e))));
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
        fragmentShader: `uniform float uTime, uNight; uniform vec3 uBedA, uBedB, uGap, uCaustic, uDeep, uFog, uEarth, uFlower, uLight;
      varying vec3 vWorld; varying vec3 vN;
      ${COMMON} ${MEADOW} ${FADE} ${VORONOI_GLSL} ${CAUSTIC_GLSL}
      void main() {
        vec2 p = vWorld.xz; float h = vWorld.y;
        float fade = max(fadeAt(vWorld), bankFade(p));
        if (fade > 0.995) {
          gl_FragColor = vec4(uFog, 1.0);
          #include <colorspace_fragment>
          return;
        }
        float depth = max(-h, 0.0);
        // Stone on the bed, along the waterline and in outcrops up the banks: pebbles over big slabs split by dark
        // cracks, streaked like ink texture strokes, wobbled under water by the moving surface above them.
        vec3 stone = uBedA; float pebble = 0.0;
        if (h < 0.6) {
          vec2 q = p + vec2(sin(p.y * 1.7 + uTime * 1.3), cos(p.x * 1.9 + uTime * 1.1)) * 0.035 * smoothstep(0.0, 0.3, depth);
          vec3 v = voronoi(q * 3.2);
          pebble = smoothstep(0.02, 0.16, v.y - v.x);
          stone = mix(uBedA, uBedB, v.z) * (0.8 + 0.28 * (1.0 - smoothstep(0.0, 0.8, v.x)));
          vec3 v2 = voronoi(q * 9.0 + 3.7);  // small grit between the pebbles
          stone *= mix(0.84, 1.04, smoothstep(0.02, 0.1, v2.y - v2.x)) * (0.9 + 0.2 * vnoise(q * 11.0));
          vec3 big = voronoi(q * 0.8 + 11.0);
          stone *= mix(0.5, 1.0, smoothstep(0.02, 0.1, big.y - big.x)) * (0.82 + 0.36 * big.z);
          stone *= 0.86 + 0.24 * vnoise(vec2(q.x * 8.0, q.y * 1.6));
          stone = mix(stone, uGrassA * 0.8, smoothstep(0.55, 0.8, fbm(q * 1.3)) * 0.35);  // patches of algae
        }
        vec3 bed = vec3(0.0), bank = vec3(0.0);
        if (h < 0.03) {
          bed = mix(mix(uGap, stone, 0.45), stone, pebble * mix(0.8, 0.35, smoothstep(0.1, 0.9, depth)));
          bed = mix(bed, uDeep, smoothstep(0.0, 1.0, depth) * 0.6);
          if (depth > 0.05) bed += uCaustic * caustic(p * 0.3 - vec2(0.0, uTime * 0.09), uTime * 0.45) * 0.32 * smoothstep(0.05, 0.4, depth);
        }
        if (h > -0.03) {  // wet earth and stones at the edge, then grass
          float g = fbm(p * 0.8);
          vec3 grass = meadow(p) * (0.82 + 0.22 * vnoise(p * 7.0) + 0.14 * vnoise(vec2(p.x * 40.0, p.y * 9.0)));
          bank = mix(mix(uEarth, stone, pebble * 0.7), grass, smoothstep(0.1, 0.32, h + (g - 0.5) * 0.3));
          bank = mix(bank, stone, crag(p, h));  // bare rock
          bank *= mix(0.7, 1.0, smoothstep(0.0, 0.16, h));
          bank *= 0.66 + 0.44 * max(dot(normalize(vN), uLight), 0.0);
        }
        vec3 col = mix(bed, bank, smoothstep(-0.03, 0.03, h));
        gl_FragColor = vec4(mix(col, uFog, fade), 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    terrain.frustumCulled = false;
    world.add(terrain);

    // ---- the surface: waves, ripples and foam carried by the current, a fresnel reflection and glints
    const waterSeg: [number, number] = small ? [40, 260] : [64, 400];
    const water = new THREE.Mesh(strip(1, ...waterSeg, 1.0), new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        vertexShader: `uniform float uTime; varying vec3 vWorld; varying vec3 vNormal;
      ${COMMON} ${WAVE_GLSL}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec2 r = river(w.z);
        w.x = r.x + position.x * r.y * 1.45;  // just wider than the water
        vec3 h = waves(w.xz, uTime) * smoothstep(0.0, 0.45, -ground(w.xz));  // calmer in the shallows
        w.y += h.x; vWorld = w.xyz;
        vNormal = normalize(vec3(-h.y, 1.0, -h.z));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
        fragmentShader: `uniform float uTime, uReflect; uniform vec3 uDeep, uShallow, uSky, uSun, uFog, uLight, uFoam;
      uniform vec4 uRocks[${ROCKS}];
      varying vec3 vWorld; varying vec3 vNormal;
      ${COMMON} ${FADE}
      vec2 ripple(vec2 q) {  // slope of the small ripples, in the water's own moving frame
        vec2 g = vec2(0.2, 1.0) * cos(dot(q, vec2(0.2, 1.0)) * 5.0) * 0.5
               + vec2(-0.6, 0.8) * cos(dot(q, vec2(-0.6, 0.8)) * 8.3 + 1.7) * 0.3
               + vec2(0.9, 0.45) * cos(dot(q, vec2(0.9, 0.45)) * 11.9 + 4.1) * 0.22;
        float n0 = vnoise(q * 2.6);
        return g + vec2(vnoise(q * 2.6 + vec2(0.08, 0.0)) - n0, vnoise(q * 2.6 + vec2(0.0, 0.08)) - n0) * 2.2;
      }
      float streaks(vec2 q) { return vnoise(vec2(q.x * 3.2, q.y * 0.7)) * 0.6 + vnoise(vec2(q.x * 7.0, q.y * 1.6)) * 0.4; }
      float foamAt(vec2 p, float depth, float st) {
        float f = (1.0 - smoothstep(0.0, 0.14, depth)) * 0.9;   // lace along the shallows
        float wake = 0.0;
        for (int i = 0; i < ${ROCKS}; i++) {                     // a collar round each rock, and its wake
          vec4 r = uRocks[i];
          vec2 d = p - r.xy;
          f += (1.0 - smoothstep(0.0, 0.18 + r.z * 0.35, length(d) - r.z)) * r.w;
          float down = max(d.y, 0.0);
          wake += exp(-down * 1.1) * (1.0 - smoothstep(r.z * 0.1, r.z * 0.55 + down * 0.05, abs(d.x)))
                * smoothstep(-0.2, 0.3, d.y) * r.w;
        }
        f = clamp(f, 0.0, 1.0);
        float foam = f * smoothstep(0.25, 0.75, st * (0.6 + 0.6 * f));
        float threads = vnoise(vec2(p.x * 9.0, p.y * 1.2 - uTime * 1.5));
        return clamp(foam + min(wake, 1.0) * smoothstep(0.62, 0.92, threads) * 0.3, 0.0, 1.0);
      }
      void main() {
        vec2 p = vWorld.xz; float t = uTime;
        float depth = vWorld.y - ground(p);
        if (depth < 0.0) discard;
        // The current carries ripples and foam downstream, fastest mid-channel. Two copies half a
        // cycle apart are blended, so the pattern keeps moving without ever smearing out.
        float spd = flowSpeed(p), c1 = fract(t * 0.2), c2 = fract(t * 0.2 + 0.5), blend = abs(c1 * 2.0 - 1.0);
        vec2 q1 = p - vec2(0.0, spd * c1 * 5.0), q2 = p - vec2(0.0, spd * c2 * 5.0) + vec2(0.31, 0.57);
        vec2 slope = mix(ripple(q1), ripple(q2), blend);
        float st = mix(streaks(q1), streaks(q2), blend);
        vec3 n = normalize(normalize(vNormal) + vec3(slope.x, 0.0, slope.y) * 0.06);
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = mix(0.03, 1.0, pow(1.0 - max(dot(n, V), 0.0), 4.0));
        float nh = max(dot(n, normalize(uLight + V)), 0.0);
        float spec = (pow(nh, 900.0) * 2.2 + pow(nh, 90.0) * 0.04) * smoothstep(9.0, 17.0, length(cameraPosition - vWorld));
        float deep = smoothstep(0.02, 0.95, depth);
        float foam = foamAt(p, depth, st);
        vec3 col = mix(mix(uShallow, uDeep, deep), uSky, fres * uReflect) + uSun * spec * (1.0 - foam);
        col = mix(col, uFoam, foam);
        float alpha = max(mix(0.28, 0.9, deep), max(fres * 0.9, foam));
        float fade = fadeAt(vWorld);
        gl_FragColor = vec4(mix(col, uFog, fade), mix(alpha, 1.0, fade));
        #include <colorspace_fragment>
      }`,
    }));
    water.renderOrder = 2;
    water.frustumCulled = false;
    world.add(water);

    // ---- specks drifting just under the surface
    const MOTES = small ? 160 : 280;
    const motePos = new Float32Array(MOTES * 3), moteSeed = new Float32Array(MOTES);
    for (let i = 0; i < MOTES; i++) {
        motePos.set([Math.random() * 2 - 1, -0.1 - Math.random() * 0.6, Math.random()], i * 3);
        moteSeed[i] = Math.random();
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    moteGeo.setAttribute("seed", new THREE.BufferAttribute(moteSeed, 1));
    const motes = new THREE.Points(moteGeo, new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        vertexShader: `uniform float uTime, uPointK, uDpr; attribute float seed; varying float vAlpha;
      ${COMMON} ${FADE}
      void main() {
        float z = wrapZ(position.z * uWin.y + uTime * (0.35 + seed * 0.5));
        vec2 r = river(z);
        vec3 w = vec3(r.x + position.x * r.y * 0.85, position.y + sin(uTime * (0.6 + seed) + seed * 40.0) * 0.05, z);
        vec4 mv = viewMatrix * vec4(w, 1.0);
        gl_PointSize = (2.0 + seed * 3.5) * (uPointK / -mv.z) * uDpr;
        vAlpha = (0.25 + seed * 0.35) * (1.0 - fadeAt(w));
        gl_Position = projectionMatrix * mv;
      }`,
        fragmentShader: `uniform vec3 uCaustic; varying float vAlpha;
      void main() {
        gl_FragColor = vec4(uCaustic, vAlpha * smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)));
        #include <colorspace_fragment>
      }`,
    }));
    motes.renderOrder = 1;
    motes.frustumCulled = false;
    world.add(motes);

    // ---- long grass along both banks, thick near the water and thinning out, swaying
    const blade = new THREE.BufferGeometry();
    blade.setAttribute("position", new THREE.Float32BufferAttribute(
        [-1, 0, 0, 1, 0, 0, -0.72, 0.33, 0, 0.72, 0.33, 0, -0.42, 0.66, 0, 0.42, 0.66, 0, 0, 1, 0], 3));
    blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
    const REEDS = small ? 10000 : 20000;
    const reedGeo = new THREE.InstancedBufferGeometry();
    reedGeo.index = blade.index;
    reedGeo.setAttribute("position", blade.getAttribute("position"));
    const spot = new Float32Array(REEDS * 4), size = new Float32Array(REEDS * 2);
    for (let i = 0; i < REEDS; i++) {
        const out = Math.random() ** 1.6; // most of them close to the water
        spot.set([Math.random() < 0.5 ? -1 : 1, 1.05 + out * 2.0, Math.random(), Math.random()], i * 4);
        size.set([0.035 + Math.random() * 0.045, (0.35 + Math.random() * 0.5) * (1.25 - out * 0.5)], i * 2);
    }
    reedGeo.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spot, 4));
    reedGeo.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 2));
    reedGeo.instanceCount = REEDS;
    const reeds = new THREE.Mesh(reedGeo, new THREE.ShaderMaterial({
        uniforms, side: THREE.DoubleSide,
        vertexShader: `uniform float uTime; uniform vec2 uTrail[32]; attribute vec4 aSpot; attribute vec2 aSize; varying float vV, vFade; varying vec3 vCol;
      ${COMMON} ${MEADOW} ${FADE}
      float trail(vec2 p) {  // how far p is from the stone paths: two lines of 16 points
        float d = 1e3;
        for (int i = 0; i < 31; i++) {
          if (i == 15) continue;  // the gap between the two paths
          vec2 a = uTrail[i], ab = uTrail[i + 1] - a;
          d = min(d, length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0)));
        }
        return d;
      }
      void main() {
        float z = wrapZ(aSpot.z * uWin.y);
        vec2 r = river(z);
        vec2 base = vec2(r.x + aSpot.x * aSpot.y * r.y, z);
        float v = position.y, a = aSpot.w * 6.2831;
        vec3 w = vec3(base.x, ground(base), base.y);
        w.xz += vec2(cos(a), sin(a)) * position.x * aSize.x;
        float tall = aSize.y * smoothstep(0.35, 0.7, trail(base));  // trodden flat on the paths
        w.y += v * tall * (1.0 - 0.95 * crag(base, w.y));  // only a few tufts on the bare rock
        w.xz += (vec2(aSpot.x * 0.12, 0.08) + vec2(0.0, sin(uTime * 1.7 + aSpot.w * 30.0) * 0.1)) * v * v * tall * 2.0;
        vV = v;
        float j = fract(aSpot.w * 7.31);  // and each blade leans a little warmer or cooler than its patch
        vCol = mix(meadow(base), j < 0.5 ? uGrassC : uGrassD, 0.45 * fract(aSpot.w * 3.97)) * (0.8 + 0.4 * fract(aSpot.w * 13.7));
        vFade = max(fadeAt(w), bankFade(base));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
        fragmentShader: `uniform vec3 uReedA, uReedB, uFog; varying float vV, vFade; varying vec3 vCol;
      void main() {  // shaded at the root, catching the light at the tip
        vec3 col = mix(mix(uReedA, vCol * 0.6, 0.6), mix(uReedB, vCol * 1.15, 0.75), vV);
        gl_FragColor = vec4(mix(col, uFog, vFade), 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    reeds.frustumCulled = false;
    world.add(reeds);

    // ---- boulders: low-poly stones, wet below the waterline, the same ones on every visit
    const seeded = (seed: number) => () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let rng = seeded(20260930); // swapped out for scenery added later, so the earlier layout stays as it was
    world.add(new THREE.HemisphereLight(0xffffff, 0x445544, 1.0));
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.1);
    sunLight.position.copy(uniforms.uLight.value).multiplyScalar(10);
    world.add(sunLight);
    const rockMat = new THREE.ShaderMaterial({
        uniforms, vertexColors: true,
        vertexShader: `varying vec3 vWorld; varying vec3 vColor;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vColor = color;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
        fragmentShader: `uniform vec3 uRock, uDeep, uShallow, uFog, uLight, uGrassA; varying vec3 vWorld; varying vec3 vColor;
      ${COMMON} ${FADE}
      void main() {
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));  // faceted, like cut stone
        float lit = 0.45 + 0.75 * max(dot(n, uLight), 0.0) + 0.15 * max(n.y, 0.0);
        vec3 col = uRock * vColor * lit;
        // thick moss on the upward faces, patchy
        float moss = smoothstep(0.25, 0.7, n.y) * smoothstep(0.3, 0.6, vnoise(vWorld.xz * 2.5) + 0.25 * n.y);
        col = mix(col, uGrassA * 1.25 * lit, moss * 0.9);
        col = mix(col, mix(uShallow, uDeep, 0.6), smoothstep(0.0, 0.4, -vWorld.y) * 0.85);
        gl_FragColor = vec4(mix(col, uFog, fadeAt(vWorld)), 1.0);
        #include <colorspace_fragment>
      }`,
    });
    const v3 = new THREE.Vector3();
    const rocks = Array.from({ length: ROCKS }, (_, i) => {
        const sx = 0.35 + rng() * 0.6, sy = 0.3 + rng() * 0.3, sz = sx * (0.8 + rng() * 0.5);
        const top = -0.12 + rng() * 0.42, yc = top - sy;
        const geo = new THREE.IcosahedronGeometry(1, 2);
        const pos = geo.attributes.position, colors: number[] = [];
        const bumps = Array.from({ length: 4 }, () => [rng() * 6.28, rng() * 6.28, 1.5 + rng() * 2.5, 0.06 + rng() * 0.08]);
        for (let k = 0; k < pos.count; k++) {
            v3.fromBufferAttribute(pos, k).normalize();
            let s = 1;
            for (const [a, b, n, amp] of bumps) s += amp * Math.sin(n * v3.x + a) * Math.cos(n * v3.z + b);
            v3.multiplyScalar(s);
            if (v3.y < 0) v3.y *= 0.65; // flatter underneath, so less of it shows through the water
            pos.setXYZ(k, v3.x, v3.y, v3.z);
            const wet = yc + v3.y * sy < 0.06, moss = v3.y > 0.6;
            colors.push(wet ? 0.72 : moss ? 0.86 : 1, wet ? 0.75 : 1, wet ? 0.75 : moss ? 0.8 : 1);
        }
        geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, rockMat);
        mesh.rotation.y = rng() * Math.PI;
        // Where the rock meets the surface, for the foam: a collar if it breaks the water, a boil if not
        const breaks = top > 0;
        let z = -30 + ((i + rng() * 0.8) / ROCKS) * 48;
        if (z > 0 && z < 12) z -= 14; // none right under the camera, where one fills the view
        if (Math.abs(z - BRIDGE_Z) < 2.5) z -= 5; // nor under the bridge
        // placed every frame (draw), in a window round the camera, scaled with the river they sit in
        mesh.userData = { z, off: (rng() * 2 - 1) * 0.72, size: [sx, sy, sz], yc,
            r: breaks ? sx * Math.sqrt(1 - (yc / sy) ** 2) : sx * 0.7, strength: breaks ? 1 : 0.35 };
        world.add(mesh);
        return mesh;
    });

    // Solid shapes in one colour each, merged into one mesh per object (vertex colours, no textures)
    // Solid shapes in one colour each (vertex colours, no textures). Timber passes `wood`: the direction its grain
    // runs and how strongly it shows, stored per vertex as [along the grain, across it, strength] for woodify().
    const painted = (g: THREE.BufferGeometry, hex: string, wood?: { axis: THREE.Vector3; amount: number }) => {
        const out = g.index ? g.toNonIndexed() : g;
        out.deleteAttribute("uv");
        const c = new THREE.Color(hex), pos = out.attributes.position, n = pos.count, col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
        out.setAttribute("color", new THREE.BufferAttribute(col, 3));
        out.setAttribute("flutter", new THREE.BufferAttribute(new Float32Array(n), 1)); // still (leaves set 1: see clump)
        const grain = new Float32Array(n * 3);
        if (wood) {
            const ax = wood.axis.clone().normalize(), a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3();
            a.crossVectors(ax, Math.abs(ax.y) < 0.9 ? Y_UP : X_AXIS).normalize();
            b.crossVectors(ax, a);
            for (let i = 0; i < n; i++) { // "across" runs over every face of a beam, whichever way it faces
                p.fromBufferAttribute(pos, i);
                grain.set([p.dot(ax), p.dot(a) + p.dot(b), wood.amount], i * 3);
            }
        }
        out.setAttribute("aWood", new THREE.BufferAttribute(grain, 3));
        return out;
    };
    // Wood grain on a material's timber (see painted): long fibres along the grain, boards a shade apart, weathered
    // patches. Paint-lacquered timber passes a lower strength than bare planks.
    const woodify = (mat: THREE.MeshLambertMaterial) => {
        mat.onBeforeCompile = (shader) => {
            shader.vertexShader = "attribute vec3 aWood;\nvarying vec3 vWood;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWood = aWood;");
            shader.fragmentShader = `varying vec3 vWood;
              float wHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
              float wNoise(vec2 p) {
                vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
                return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x), u.y);
              }
              ` + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
              if (vWood.z > 0.0) {
                float a = vWood.x, c = vWood.y;
                float fibre = wNoise(vec2(a * 0.9, c * 40.0)) * 0.6 + wNoise(vec2(a * 3.0, c * 110.0)) * 0.4;
                float board = wHash(vec2(floor(c * 3.0), 7.0));
                float wear = wNoise(vec2(a * 2.2, c * 2.2));
                float wood = (0.7 + 0.55 * fibre) * (0.9 + 0.2 * board) * (0.86 + 0.24 * wear);
                diffuseColor.rgb *= mix(1.0, wood, vWood.z);
              }`);
        };
    };
    // A clump of leaves, like the home page's trees rather than a solid lump: a small dim core, so it reads as
    // dense, inside a cloud of pointed leaf cards at every angle, so its edge breaks up and light gets through.
    // Leaves get their own random numbers, so the shapes and layout drawn from rng stay as they were.
    const leafRng = seeded(424242), LEAVES = small ? 50 : 90;
    const DIAMOND = [[-0.5, 0], [0, -0.22], [0.5, 0], [-0.5, 0], [0.5, 0], [0, 0.22]]; // two triangles
    const eul = new THREE.Euler(), rot = new THREE.Matrix4(), corner = new THREE.Vector3(), facing = new THREE.Vector3();
    function clump(at: THREE.Vector3, rx: number, ry: number, rz: number, base: THREE.Color) {
        const core = painted(new THREE.IcosahedronGeometry(1, 1).scale(rx * 0.5, ry * 0.5, rz * 0.5).translate(at.x, at.y, at.z),
            "#" + base.clone().multiplyScalar(0.5).getHexString());
        const n = LEAVES * 6, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
        const c = new THREE.Color();
        for (let i = 0; i < LEAVES; i++) {
            const u = leafRng() * 2 - 1, phi = leafRng() * 6.28, rad = Math.sqrt(1 - u * u), f = 0.5 + 0.5 * Math.sqrt(leafRng());
            const cx = at.x + Math.cos(phi) * rad * rx * f, cy = at.y + u * ry * f, cz = at.z + Math.sin(phi) * rad * rz * f;
            const size = Math.max(rx, rz) * (0.32 + leafRng() * 0.22);
            rot.makeRotationFromEuler(eul.set(leafRng() * Math.PI, leafRng() * Math.PI, leafRng() * Math.PI));
            facing.set(0, 0, 1).applyMatrix4(rot);
            c.copy(base).multiplyScalar((0.82 + leafRng() * 0.32) * (0.88 + 0.22 * u)); // the upper leaves catch more light
            DIAMOND.forEach(([x, y], k) => {
                corner.set(x * size, y * size, 0).applyMatrix4(rot);
                const j = (i * 6 + k) * 3;
                pos.set([cx + corner.x, cy + corner.y, cz + corner.z], j);
                nor.set([facing.x, facing.y, facing.z], j);
                col.set([c.r, c.g, c.b], j);
            });
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
        g.setAttribute("color", new THREE.BufferAttribute(col, 3));
        g.setAttribute("flutter", new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
        g.setAttribute("aWood", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        return [core, g];
    }
    // The low view's scenery (trees, lanterns, bridge, pavilion), faded out as the camera rises (draw).
    // Its materials are always transparent, so fading never recompiles a shader.
    const decor = new THREE.Group(), decorMats: THREE.Material[] = [];
    world.add(decor);
    const solid = () => {
        const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, transparent: true });
        decorMats.push(m);
        return m;
    };
    // things whose colours dim at night: [material, how bright at night]
    const dimmed: [THREE.MeshLambertMaterial, number][] = [];

    // ---- trees: bonsai-like pines in a few classic styles, Japanese maples, the odd golden ginkgo, and
    // clumps of bamboo. Each kind is built a few times with different seeds, then scattered as instances,
    // each slightly re-tinted so no two side by side look the same.
    const BARK = ["#4e4036", "#5b4a3a", "#3f3a35", "#6a5847"];
    const FOLIAGE = {
        pine: ["#2f5a2c", "#3b6a32", "#2a4f2e", "#466f36", "#35603a", "#52783e"],
        maple: ["#a8321e", "#c2481f", "#d9692a", "#8f2a1c", "#b8551f", "#e08a3a"],
        ginkgo: ["#c9a73a", "#d8b84a", "#b8932e", "#e2c65a"],
        jade: ["#3f8f78", "#4c9c82", "#2f7262", "#5a9f80", "#3a7a5c", "#56865a"], // the painting's teal canopies
    };
    const pick = <T,>(list: T[]) => list[Math.floor(rng() * list.length)];
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    // A branch or trunk that narrows from r0 to r1 along its length
    function limb(points: THREE.Vector3[], r0: number, r1: number, color: string, segs = 12) {
        const curve = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(curve, segs, r0, 6);
        const pos = g.attributes.position, ring = 7, c = new THREE.Vector3(), p = new THREE.Vector3();
        for (let i = 0; i <= segs; i++) {
            curve.getPointAt(i / segs, c);
            const k = (r0 + (r1 - r0) * (i / segs)) / r0;
            for (let j = 0; j < ring; j++) {
                const idx = i * ring + j;
                p.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c);
                pos.setXYZ(idx, p.x, p.y, p.z);
            }
        }
        return painted(g, color);
    }
    // A flat cloud of leaves: lumps spread in a disc, the top ones catching more light
    function pad(parts: THREE.BufferGeometry[], at: THREE.Vector3, r: number, colors: string[], flat = 0.36) {
        const lumps = 5 + Math.floor(rng() * 3);
        for (let k = 0; k < lumps; k++) {
            const a = rng() * 6.28, d = k ? r * (0.35 + rng() * 0.5) : 0, rr = r * (k ? 0.45 + rng() * 0.3 : 0.75);
            const centre = new THREE.Vector3(at.x + Math.cos(a) * d, at.y + (k ? (rng() - 0.3) * r * 0.25 : r * 0.08), at.z + Math.sin(a) * d);
            const col = new THREE.Color(pick(colors)).multiplyScalar(k ? 0.9 + rng() * 0.2 : 1.12);
            parts.push(...clump(centre, rr, rr * Math.max(flat, 0.45), rr, col));
        }
    }
    // style: how the trunk grows. upright (straight, tiered), informal (an S-curve), slant (leaning hard),
    // windswept (every branch blown to one side)
    function tree(style: "upright" | "informal" | "slant" | "windswept", leaves: string[], flat = 0.36) {
        const parts: THREE.BufferGeometry[] = [], bark = pick(BARK);
        const H = 1.9 + rng() * 1.3, lean = style === "slant" ? 0.7 + rng() * 0.4 : style === "upright" ? 0.08 : (rng() - 0.5) * 0.8;
        const wig = style === "informal" ? 0.4 : 0.12;
        const pts = [v(0, -0.2, 0), v(lean * 0.25 + (rng() - 0.5) * wig, H * 0.3, (rng() - 0.5) * wig),
            v(lean * 0.55 - (rng() - 0.5) * wig, H * 0.62, (rng() - 0.5) * wig), v(lean, H, (rng() - 0.5) * 0.2)];
        const trunk = new THREE.CatmullRomCurve3(pts);
        parts.push(limb(pts, 0.12, 0.045, bark, 16));
        for (let r = 0; r < 4; r++) { // roots gripping the bank
            const a = (r / 4) * 6.28 + rng() * 0.8, len = 0.25 + rng() * 0.2;
            parts.push(limb([v(0, 0.02, 0), v(Math.cos(a) * len * 0.5, -0.01, Math.sin(a) * len * 0.5), v(Math.cos(a) * len, -0.12, Math.sin(a) * len)], 0.05, 0.012, bark, 6));
        }
        const wind = rng() * 6.28, branches = style === "upright" ? 4 : 2 + Math.floor(rng() * 3);
        for (let b = 0; b < branches; b++) {
            const from = trunk.getPoint(0.4 + (b / branches) * 0.5);
            const a = style === "windswept" ? wind + (rng() - 0.5) * 0.7 : style === "upright" ? (b / branches) * 6.28 + rng() : rng() * 6.28;
            const len = (style === "upright" ? 0.75 - (b / branches) * 0.4 : 0.45 + rng() * 0.5) * (style === "windswept" ? 1.3 : 1);
            const to = from.clone().add(v(Math.cos(a) * len, 0.08 + rng() * 0.22, Math.sin(a) * len));
            const mid = from.clone().lerp(to, 0.5).add(v(0, -0.08, 0)); // droops a little, then lifts
            parts.push(limb([from, mid, to], 0.04, 0.015, bark, 8));
            if (rng() < 0.5) { // a twig off the branch, with its own small pad
                const tw = mid.clone().add(v((rng() - 0.5) * 0.4, 0.12 + rng() * 0.1, (rng() - 0.5) * 0.4));
                parts.push(limb([mid, tw], 0.018, 0.008, bark, 4));
                pad(parts, tw.add(v(0, 0.04, 0)), 0.18 + rng() * 0.1, leaves, flat);
            }
            pad(parts, to.add(v(0, 0.06, 0)), (style === "upright" ? 0.42 - (b / branches) * 0.15 : 0.32 + rng() * 0.22), leaves, flat);
        }
        pad(parts, trunk.getPoint(1).add(v(0, 0.08, 0)), 0.45 + rng() * 0.25, leaves, flat); // the crown
        return mergeGeometries(parts)!;
    }
    // A clump of bamboo: tall jointed canes leaning out a little, with sprays of thin leaves near the top
    function bamboo() {
        const parts: THREE.BufferGeometry[] = [], canes = 6 + Math.floor(rng() * 6);
        for (let c = 0; c < canes; c++) {
            const bx = (rng() - 0.5) * 0.5, bz = (rng() - 0.5) * 0.5, H = 2.2 + rng() * 1.6;
            const tip = v(bx * 2.2 + (rng() - 0.5) * 0.3, H, bz * 2.2 + (rng() - 0.5) * 0.3), base = v(bx, -0.1, bz);
            const green = pick(["#6f8f3c", "#5f8436", "#7d9a45", "#88a052"]);
            parts.push(limb([base, base.clone().lerp(tip, 0.5), tip], 0.03, 0.018, green, 6));
            for (let n = 1; n < 8; n++) { // the joints
                const p = base.clone().lerp(tip, n / 8);
                parts.push(painted(new THREE.CylinderGeometry(0.034, 0.034, 0.025, 6).translate(p.x, p.y, p.z), "#556f30"));
            }
            for (let l = 0; l < 7; l++) { // leaves: long thin blades hanging from the upper canes
                const p = base.clone().lerp(tip, 0.6 + rng() * 0.4), a = rng() * 6.28;
                const leaf = new THREE.ConeGeometry(0.028, 0.32, 3).rotateZ(Math.PI / 2 + 0.5).rotateY(a).scale(1, 0.35, 1)
                    .translate(p.x + Math.cos(a) * 0.14, p.y - 0.04, p.z - Math.sin(a) * 0.14);
                parts.push(painted(leaf, pick(["#4f7d36", "#5f8e3e", "#3f6c30", "#6a9a46"])));
            }
        }
        return mergeGeometries(parts)!;
    }

    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), at = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    // where the pavilion stands (built further down): on the right bank upstream, beside the page's card
    const PAV_Z = -8, PAV_X = river(PAV_Z)[0] + 2.3 * river(PAV_Z)[1];
    // The trees and bushes keep clear of where it used to stand, further upstream, so every random draw (and so
    // the whole layout) stays as it was; the few that would grow through it where it is now are hidden instead.
    const CLEAR_Z = -11, CLEAR_X = river(CLEAR_Z)[0] + 2.5 * river(CLEAR_Z)[1];
    const inPavilion = (x: number, z: number, r: number) => Math.hypot(x - PAV_X, z - PAV_Z) < r;
    // A stepping-stone path off each end of the bridge (laid further down): on the right up to the pavilion's
    // steps, on the left away upstream into the trees. Sampled here so the trees and bushes can keep off it.
    const BX = river(BRIDGE_Z)[0];
    const PATHS = [
        [[BX + 4.5, BRIDGE_Z], [BX + 5.4, -2.6], [PAV_X - 0.9, -5], [PAV_X - 0.3, PAV_Z + 1.4]],
        [[BX - 4.5, BRIDGE_Z], [BX - 5.6, -2.8], [BX - 6.6, -6.5], [BX - 6.1, -11], [BX - 7.2, -16]],
    ].map((pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))));
    const pathPts = PATHS.flatMap((c) => c.getSpacedPoints(80));
    const onPath = (x: number, z: number, r: number) => pathPts.some((p) => Math.hypot(x - p.x, z - p.z) < r);
    // Where each bank tree stands, so bamboo added later can make room for it (see fill); bamboo clumps are told
    // apart by their geometry.
    const trunks: { mesh: THREE.InstancedMesh; i: number; x: number; y: number; z: number; q: THREE.Quaternion; s: THREE.Vector3 }[] = [];
    const canes = new Set<THREE.BufferGeometry>();
    const cane = () => { const g = bamboo(); canes.add(g); return g; };
    PATHS.forEach((c, k) => c.getSpacedPoints(15).forEach((p, i) => uniforms.uTrail.value[k * 16 + i].set(p.x, p.z))); // the grass keeps off them
    const treeMat = solid();
    treeMat.onBeforeCompile = (shader) => { // the leaves flutter in a light breeze, each tree out of step
        shader.uniforms.uTime = uniforms.uTime;
        shader.vertexShader = "uniform float uTime;\nattribute float flutter;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          float ph = uTime * 1.8 + dot(position, vec3(3.1, 2.3, 2.7)) + float(gl_InstanceID) * 2.4;
          transformed += vec3(sin(ph), sin(ph * 1.3 + 1.0) * 0.6, cos(ph * 0.9)) * 0.02 * flutter;`);
    };
    dimmed.push([treeMat, 0.3]);
    // [geometry, how many, nearest to the water (1 = the edge), how far back]
    const kinds: [THREE.BufferGeometry, number, number, number][] = [
        [tree("informal", FOLIAGE.pine), 7, 1.45, 1.5], [tree("informal", FOLIAGE.pine), 6, 1.45, 1.5],
        [tree("upright", FOLIAGE.pine, 0.3), 6, 1.6, 1.5], [tree("slant", FOLIAGE.pine), 5, 1.4, 1.2],
        [tree("windswept", FOLIAGE.pine), 5, 1.5, 1.4], [tree("informal", FOLIAGE.maple, 0.5), 5, 1.5, 1.5],
        [tree("upright", FOLIAGE.maple, 0.55), 4, 1.6, 1.4], [tree("slant", FOLIAGE.ginkgo, 0.5), 3, 1.6, 1.4],
        [cane(), 6, 1.9, 1.4], [cane(), 6, 1.9, 1.4],
    ];
    const tint = new THREE.Color();
    for (const [geo, n, near, spread] of kinds) {
        const count = Math.max(1, Math.round(n * (small ? 0.6 : 1))), mesh = new THREE.InstancedMesh(geo, treeMat, count);
        for (let i = 0; i < count; i++) {
            let z = 0, side = 1, d = 0, cx = 0, w = 0;
            do { // anywhere on the banks, but leave the pavilion clear
                z = -3 - rng() * 40; side = rng() < 0.5 ? -1 : 1; d = near + rng() * spread;
                [cx, w] = river(z);
            } while (Math.hypot(cx + side * d * w - CLEAR_X, z - CLEAR_Z) < 2.8);
            q.setFromAxisAngle(Y, rng() * 6.28);
            const k = 0.75 + rng() * 0.6, hide = inPavilion(cx + side * d * w, z, 1.9) || onPath(cx + side * d * w, z, 0.9) ? 0 : 1;
            mesh.setMatrixAt(i, m4.compose(at.set(cx + side * d * w, bankHeight(Math.min(d, 1.4)) - 0.05, z), q, sc.set(k, k * (0.9 + rng() * 0.25), k).multiplyScalar(hide)));
            if (hide && !canes.has(geo)) trunks.push({ mesh, i, x: at.x, y: at.y, z, q: q.clone(), s: sc.clone() });
            const shade = 0.85 + rng() * 0.25; // each one a touch lighter or darker, warmer or cooler
            mesh.setColorAt(i, tint.setRGB(shade * (0.97 + rng() * 0.06), shade, shade * (0.95 + rng() * 0.08)));
        }
        decor.add(mesh);
    }

    // ---- tall broadleaf trees with heavy, clustered canopies, standing back on the banks and framing the
    // stream, like the trees overhanging a gorge in a landscape painting (their own seed: see rng)
    const mainRng = rng;
    rng = seeded(31337);
    function tall(leaves: string[]) {
        const parts: THREE.BufferGeometry[] = [], bark = pick(BARK);
        const H = 4.6 + rng() * 2.4, lean = (rng() - 0.5) * 0.7;
        const pts = [v(0, -0.2, 0), v(lean * 0.3 + (rng() - 0.5) * 0.25, H * 0.35, (rng() - 0.5) * 0.25),
            v(lean * 0.7 + (rng() - 0.5) * 0.2, H * 0.7, (rng() - 0.5) * 0.25), v(lean, H, 0)];
        const trunk = new THREE.CatmullRomCurve3(pts);
        parts.push(limb(pts, 0.2, 0.06, bark, 18));
        for (let r = 0; r < 5; r++) { // buttress roots
            const a = (r / 5) * 6.28 + rng() * 0.6, len = 0.4 + rng() * 0.3;
            parts.push(limb([v(0, 0.1, 0), v(Math.cos(a) * len * 0.5, 0, Math.sin(a) * len * 0.5), v(Math.cos(a) * len, -0.15, Math.sin(a) * len)], 0.09, 0.02, bark, 6));
        }
        const branches = 5 + Math.floor(rng() * 3);
        for (let b = 0; b < branches; b++) {
            const from = trunk.getPoint(0.45 + (b / branches) * 0.45), a = rng() * 6.28, len = 0.7 + rng() * 0.7;
            const to = from.clone().add(v(Math.cos(a) * len, 0.3 + rng() * 0.5, Math.sin(a) * len));
            parts.push(limb([from, from.clone().lerp(to, 0.5).add(v(0, -0.1, 0)), to], 0.07, 0.025, bark, 8));
            pad(parts, to.add(v(0, 0.1, 0)), 0.55 + rng() * 0.35, leaves, 0.55);
        }
        pad(parts, trunk.getPoint(1).add(v(0, 0.2, 0)), 0.85 + rng() * 0.35, leaves, 0.55); // the crown
        pad(parts, trunk.getPoint(0.85).add(v((rng() - 0.5) * 0.6, 0, (rng() - 0.5) * 0.6)), 0.7, leaves, 0.6);
        return mergeGeometries(parts)!;
    }
    for (const geo of [tall(FOLIAGE.jade), tall(FOLIAGE.jade), tall(FOLIAGE.pine)]) {
        const count = small ? 3 : 5, mesh = new THREE.InstancedMesh(geo, treeMat, count);
        for (let i = 0; i < count; i++) {
            let z = 0, side = 1, d = 0, cx = 0, w = 0;
            do {
                z = -2 - rng() * 42; side = rng() < 0.5 ? -1 : 1; d = 1.75 + rng() * 1.5;
                [cx, w] = river(z);
            } while (Math.hypot(cx + side * d * w - CLEAR_X, z - CLEAR_Z) < 3.5);
            q.setFromAxisAngle(Y, rng() * 6.28);
            const k = 0.85 + rng() * 0.35, hide = inPavilion(cx + side * d * w, z, 2.3) || onPath(cx + side * d * w, z, 1.1) ? 0 : 1;
            mesh.setMatrixAt(i, m4.compose(at.set(cx + side * d * w, bankHeight(1.4) - 0.05, z), q, sc.set(k, k * (0.9 + rng() * 0.2), k).multiplyScalar(hide)));
            if (hide) trunks.push({ mesh, i, x: at.x, y: at.y, z, q: q.clone(), s: sc.clone() });
            const shade = 0.85 + rng() * 0.2;
            mesh.setColorAt(i, tint.setRGB(shade * 0.97, shade, shade));
        }
        decor.add(mesh);
    }

    // ---- boulders and ledges along both waterlines: dark wet stone, moss on top, half in the water
    const boulderMat = solid();
    dimmed.push([boulderMat, 0.35]);
    function boulder() {
        const g = new THREE.IcosahedronGeometry(1, 1), pos = g.attributes.position, p = new THREE.Vector3(), colors: number[] = [];
        const bumps = Array.from({ length: 4 }, () => [rng() * 6.28, rng() * 6.28, 1.5 + rng() * 2.5, 0.08 + rng() * 0.1]);
        for (let k = 0; k < pos.count; k++) {
            p.fromBufferAttribute(pos, k).normalize();
            let s = 1;
            for (const [a, b, n, amp] of bumps) s += amp * Math.sin(n * p.x + a) * Math.cos(n * p.z + b);
            p.multiplyScalar(s);
            if (p.y < 0) p.y *= 0.5;
            pos.setXYZ(k, p.x, p.y, p.z);
            const tone = 0.9 + rng() * 0.15;
            if (p.y > 0.55) colors.push(0.3 * tone, 0.42 * tone, 0.3 * tone); // moss
            else if (p.y < 0.05) colors.push(0.17 * tone, 0.19 * tone, 0.19 * tone); // wet
            else colors.push(0.3 * tone, 0.3 * tone, 0.29 * tone); // ink-grey stone
        }
        g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        return g;
    }
    for (const geo of [boulder(), boulder(), boulder()]) {
        const count = small ? 16 : 26, mesh = new THREE.InstancedMesh(geo, boulderMat, count);
        for (let i = 0; i < count; i++) {
            let z = 4 - rng() * 55;
            if (Math.abs(z - BRIDGE_Z) < 1.2) z -= 2.5; // clear of the bridge's feet
            const side = rng() < 0.5 ? -1 : 1, d = 0.92 + rng() * 0.28, [cx, w] = river(z), r = 0.35 + rng() * 0.6;
            q.setFromAxisAngle(Y, rng() * 6.28);
            mesh.setMatrixAt(i, m4.compose(at.set(cx + side * d * w, bankHeight(d) - 0.08, z), q,
                sc.set(r * (1 + rng() * 0.8), r * (0.5 + rng() * 0.5), r * (0.8 + rng() * 0.6))));
        }
        decor.add(mesh);
    }

    // ---- bushes on the banks and up the hills, and trees on the slopes, so the sides fall back in layers:
    // round clumps of leaves in muted greens, some azaleas in flower
    function bush(leaves: string[], flowers?: string[]) {
        const parts: THREE.BufferGeometry[] = [], lumps = 7 + Math.floor(rng() * 5);
        for (let k = 0; k < lumps; k++) {
            const a = rng() * 6.28, d = k ? 0.2 + rng() * 0.35 : 0, r = k ? 0.22 + rng() * 0.18 : 0.38;
            const y = k ? 0.12 + rng() * 0.25 - d * 0.25 : 0.3;
            parts.push(...clump(new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d), r, r * 0.8, r,
                new THREE.Color(pick(leaves)).multiplyScalar(0.85 + rng() * 0.25)));
        }
        for (let k = 0; flowers && k < 26; k++) { // blossoms dotted over the top
            const a = rng() * 6.28, d = rng() * 0.45, f = 0.045 + rng() * 0.03;
            parts.push(painted(new THREE.IcosahedronGeometry(f, 0).translate(Math.cos(a) * d, 0.42 + (0.45 - d) * 0.35, Math.sin(a) * d), pick(flowers)));
        }
        return mergeGeometries(parts)!;
    }
    const SHRUB = ["#3f5f3a", "#4a6b40", "#35553a", "#56724a", "#3d6650"];
    const groundAt = (x: number, z: number, d: number) => bankHeight(Math.min(d, 1.4)) + smoothstep(HILL_FROM, HILL_FULL, d) * hills(x, z);
    // [geometry, how many, nearest (1 = the water's edge), how far back, how big]
    const sides: [THREE.BufferGeometry, number, number, number, number][] = [
        [bush(SHRUB), 22, 1.3, 2.0, 1], [bush(FOLIAGE.jade), 18, 1.3, 2.0, 1], [bush(SHRUB, ["#d9788a", "#e59aa8", "#c95f74"]), 12, 1.35, 1.9, 0.9],
        [bush(SHRUB, ["#f1ece0", "#e6dcc8"]), 8, 1.35, 1.9, 0.9],
        [bush(SHRUB), 26, HILL_FROM, 4.5, 1.6], [bush(FOLIAGE.jade), 22, HILL_FROM, 4.5, 1.6],
        [tree("upright", FOLIAGE.pine, 0.3), 12, HILL_FROM + 0.4, 4.0, 1.5], [tree("windswept", FOLIAGE.pine), 8, HILL_FROM + 0.4, 4.0, 1.5],
        [tall(FOLIAGE.jade), 8, HILL_FROM + 0.6, 4.0, 1.2],
    ];
    for (const [geo, n, near, spread, size] of sides) {
        const count = Math.max(1, Math.round(n * (small ? 0.6 : 1))), mesh = new THREE.InstancedMesh(geo, treeMat, count);
        for (let i = 0; i < count; i++) {
            let z = 0, side = 1, d = 0, cx = 0, w = 0;
            do { // anywhere on the sides, but leave the pavilion clear
                z = 3 - rng() * 52; side = rng() < 0.5 ? -1 : 1; d = near + rng() * spread;
                [cx, w] = river(z);
            } while (Math.hypot(cx + side * d * w - CLEAR_X, z - CLEAR_Z) < 2.6);
            const x = cx + side * d * w, k = size * (0.6 + rng() * 0.6), hide = inPavilion(x, z, 1.5 + 0.4 * size) || onPath(x, z, 0.5 + 0.35 * size) ? 0 : 1;
            q.setFromAxisAngle(Y, rng() * 6.28);
            mesh.setMatrixAt(i, m4.compose(at.set(x, groundAt(x, z, d) - 0.2, z), q, sc.set(k, k * (0.8 + rng() * 0.4), k).multiplyScalar(hide)));
            const shade = 0.82 + rng() * 0.25;
            mesh.setColorAt(i, tint.setRGB(shade * (0.96 + rng() * 0.06), shade, shade * (0.95 + rng() * 0.08)));
        }
        decor.add(mesh);
    }

    // ---- filling in behind the bank trees: big round bushes packed along the banks and up the slopes, and more
    // bamboo, so there's foliage behind every trunk instead of bare ground. Their own random numbers.
    rng = seeded(1618);
    const fill: [THREE.BufferGeometry, number, number, number, number][] = [ // like sides: geometry, how many, nearest, how far back, how big
        [bush(SHRUB), 26, 1.45, 3.6, 1.9], [bush(FOLIAGE.jade), 22, 1.45, 3.6, 1.9], [bush(FOLIAGE.pine), 22, 1.6, 3.8, 2.1],
        [bush(SHRUB, ["#d9788a", "#e59aa8", "#c95f74"]), 8, 1.45, 2.4, 1.6],
        [bush(SHRUB), 24, 4.0, 4.0, 2.7], [bush(FOLIAGE.jade), 24, 4.0, 4.0, 2.7], // up the hills, so they fill in higher behind the trunks
        [cane(), 14, 1.6, 3.0, 1.35], [cane(), 14, 1.6, 3.0, 1.35], [cane(), 10, 3.5, 2.5, 1.5],
    ];
    for (const [geo, n, near, spread, size] of fill) {
        const count = Math.max(1, Math.round(n * (small ? 0.6 : 1))), mesh = new THREE.InstancedMesh(geo, treeMat, count);
        for (let i = 0; i < count; i++) {
            const z = 1 - rng() * 50, side = rng() < 0.5 ? -1 : 1, d = near + rng() * spread, [cx, w] = river(z), x = cx + side * d * w;
            const k = size * (0.7 + rng() * 0.6);
            let hide = inPavilion(x, z, 1.6 + 0.4 * size) || onPath(x, z, 0.5 + 0.35 * size) ? 0 : 1;
            const tree = canes.has(geo) && hide ? trunks.find((t) => Math.hypot(x - t.x, z - t.z) < 1.2) : undefined;
            if (tree) { // bamboo growing through a tree: the tree steps forward, in front of it (towards the camera)
                const nz = z + 1.6;
                if (onPath(tree.x, nz, 1.0) || inPavilion(tree.x, nz, 2.3)) hide = 0; // nowhere for it to go: no bamboo here
                else { tree.z = nz; tree.mesh.setMatrixAt(tree.i, m4.compose(at.set(tree.x, tree.y, nz), tree.q, tree.s)); }
            }
            q.setFromAxisAngle(Y, rng() * 6.28);
            mesh.setMatrixAt(i, m4.compose(at.set(x, groundAt(x, z, d) - 0.2, z), q, sc.set(k, k * (0.8 + rng() * 0.35), k).multiplyScalar(hide)));
            const shade = 0.8 + rng() * 0.25;
            mesh.setColorAt(i, tint.setRGB(shade * (0.96 + rng() * 0.06), shade, shade * (0.95 + rng() * 0.08)));
        }
        decor.add(mesh);
    }

    // ---- a far band of woods on the hills beyond, so a wide screen sees forest fading into the haze rather than
    // bare slopes: plain low-detail broadleaf crowns, as they only ever stand far off (cone pines here looked
    // blocky once the camera looked up at them). Their own random numbers, so everything above stays where it was.
    rng = seeded(5150);
    function farTree() {
        const parts: THREE.BufferGeometry[] = [], bark = pick(BARK), H = 2.4 + rng() * 1.4;
        parts.push(painted(new THREE.CylinderGeometry(0.07, 0.13, H * 0.6, 5).translate(0, H * 0.3, 0), bark));
        for (let k = 0; k < 5; k++) { // a crown of lumps round a middle one
            const a = rng() * 6.28, d = k ? 0.45 + rng() * 0.3 : 0, r = k ? 0.55 + rng() * 0.3 : 0.85;
            parts.push(painted(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.8, 1)
                .translate(Math.cos(a) * d, H * (k ? 0.75 + rng() * 0.2 : 0.95), Math.sin(a) * d), pick(FOLIAGE.jade)));
        }
        return mergeGeometries(parts)!;
    }
    for (const [geo, n] of [[farTree(), 55], [farTree(), 45], [farTree(), 55], [farTree(), 45]] as const) {
        const count = Math.round(n * (small ? 0.5 : 1)), mesh = new THREE.InstancedMesh(geo, treeMat, count);
        for (let i = 0; i < count; i++) {
            const z = 8 - rng() * 75, side = rng() < 0.5 ? -1 : 1, d = 6.5 + rng() * 8, [cx, w] = river(z), x = cx + side * d * w;
            const k = 0.8 + rng() * 0.7;
            q.setFromAxisAngle(Y, rng() * 6.28);
            mesh.setMatrixAt(i, m4.compose(at.set(x, groundAt(x, z, d) - 0.15, z), q, sc.set(k, k * (0.85 + rng() * 0.35), k)));
            const shade = 0.75 + rng() * 0.25;
            mesh.setColorAt(i, tint.setRGB(shade * 0.96, shade, shade));
        }
        decor.add(mesh);
    }
    rng = mainRng;

    // The bridge, lanterns and pavilion are built in Blender (scripts/blender): one mesh each, every part's
    // colour with ambient occlusion baked in, and the wood grain's aWood as painted() would set it (exported as
    // _AWOOD). They're drawn with the scene's own materials, so they fade, dim at night and show grain as before.
    const loadModel = (url: string, use: (geo: THREE.BufferGeometry) => void) => new GLTFLoader().load(url, (gltf) => {
        if (disposed) return;
        let src: THREE.Mesh | undefined;
        gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
        if (!src) return;
        const geo = src.geometry;
        geo.setAttribute("aWood", geo.getAttribute("_awood"));
        geo.deleteAttribute("_awood");
        geo.computeVertexNormals(); // the files leave them out: the materials shade flat
        use(geo);
    });

    // ---- stone lanterns on the banks (scripts/blender/lantern.py), each with a paper lamp box in its light
    // box that glows at night
    const lanternMat = solid();
    dimmed.push([lanternMat, 0.4]);
    const lampMat = new THREE.MeshBasicMaterial({ color: "#e9dcc0", transparent: true }); // paper windows, lit from inside at night
    decorMats.push(lampMat);
    const glowTexture = (() => {
        const c = document.createElement("canvas");
        c.width = c.height = 64;
        const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, "rgba(255,190,110,0.85)");
        r.addColorStop(0.35, "rgba(255,160,80,0.25)");
        r.addColorStop(1, "rgba(255,150,70,0)");
        g.fillStyle = r;
        g.fillRect(0, 0, 64, 64);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
    })();
    const glowMat = new THREE.SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false, opacity: 0 });
    const lanterns: THREE.Group[] = [];
    for (const [side, d, z] of [[-1, 1.28, BRIDGE_Z - 1.4], [1, 1.3, -6.5], [-1, 1.32, -11.5]]) {
        const [cx, w] = river(z), x = cx + side * d * w, y = bankHeight(d) - 0.04;
        const stone = new THREE.Group(); // the stone itself joins it once loaded
        lanterns.push(stone);
        stone.position.set(x, y, z);
        stone.scale.setScalar(1.25);
        stone.rotation.y = rng();
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.17, 0.14), lampMat);
        lamp.position.set(0, 0.78, 0);
        const glow = new THREE.Sprite(glowMat);
        glow.position.set(0, 0.78, 0);
        glow.scale.setScalar(1.6);
        stone.add(lamp, glow);
        decor.add(stone);
    }
    loadModel("/models/lantern/lantern.glb", (geo) => { for (const stone of lanterns) stone.add(new THREE.Mesh(geo, lanternMat)); });

    // ---- a red arched bridge (taiko-bashi) across the stream (scripts/blender/bridge.py): a plank deck on
    // vermilion side beams and braced piers, balustrades with bronze caps, and onion-shaped giboshi on the end
    // posts. Its arch spans 9.4 along x, rising 0.95 above the banks.
    const bridgeMat = solid();
    woodify(bridgeMat);
    dimmed.push([bridgeMat, 0.35]);
    const bridge = new THREE.Group(); // placed now, while river() is still the hero view's stream
    bridge.position.set(river(BRIDGE_Z)[0], 0, BRIDGE_Z);
    bridge.rotation.y = Math.atan2(river(BRIDGE_Z + 0.5)[0] - river(BRIDGE_Z - 0.5)[0], 1); // square across the current
    decor.add(bridge);
    loadModel("/models/bridge/bridge.glb", (geo) => { bridge.add(new THREE.Mesh(geo, bridgeMat)); });

    // ---- the paths off the bridge (PATHS): packed earth, ragged at the edges, with flat stones laid in pairs
    rng = seeded(2718);
    const pathMat = solid();
    dimmed.push([pathMat, 0.35]);
    const pathY = (x: number, z: number) => { const [cx, w] = river(z), d = Math.abs(x - cx) / w; return groundAt(x, z, d); };
    const pathParts: THREE.BufferGeometry[] = [];
    for (const curve of PATHS) {
        const N = 60, pos: number[] = [], idx: number[] = [], P = new THREE.Vector3(), T = new THREE.Vector3();
        for (let i = 0; i <= N; i++) { // the earth: a ribbon about a metre wide
            curve.getPointAt(i / N, P); curve.getTangentAt(i / N, T);
            const nx = -T.z, nz = T.x, half = 0.55 + (rng() - 0.5) * 0.18;
            for (const s of [-1, 1]) {
                const x = P.x + nx * half * s, z = P.z + nz * half * s;
                pos.push(x, pathY(x, z) + 0.03, z);
            }
            if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        }
        const earth = new THREE.BufferGeometry();
        earth.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        earth.setIndex(idx);
        earth.computeVertexNormals(); // the stones have normals, and merged parts must all match
        pathParts.push(painted(earth, "#7a6a52"));
        const len = curve.getLength();
        for (let u = 0.25; u < len; u += 0.46) { // the stones, two abreast, each a little askew
            curve.getPointAt(u / len, P); curve.getTangentAt(u / len, T);
            for (const s of [-1, 1]) {
                const off = s * (0.22 + rng() * 0.05), x = P.x - T.z * off + (rng() - 0.5) * 0.06, z = P.z + T.x * off + (rng() - 0.5) * 0.06;
                const r = 0.17 + rng() * 0.06, g = new THREE.IcosahedronGeometry(1, 0).scale(r * (1 + rng() * 0.3), 0.045, r).rotateY(rng() * 6.28);
                pathParts.push(painted(g.translate(x, pathY(x, z) + 0.06, z), pick(["#9a9890", "#8a8a82", "#a7a296", "#7f8079"])));
            }
        }
    }
    const pathMesh = new THREE.Mesh(mergeGeometries(pathParts)!, pathMat);
    pathMesh.renderOrder = -1; // under the grass and anything standing on the bank
    decor.add(pathMesh);
    rng = mainRng;

    // ---- a red double-eaved pavilion upstream on the far bank, half lost in the mist
    // (scripts/blender/pavilion.py). Its steps face the camera.
    const pavilionMat = solid();
    woodify(pavilionMat);
    dimmed.push([pavilionMat, 0.3]);
    loadModel("/models/pavilion/pavilion.glb", (geo) => {
        const pavilion = new THREE.Mesh(geo, pavilionMat);
        pavilion.position.set(PAV_X, 0.42, PAV_Z);
        pavilion.scale.setScalar(0.75);
        pavilion.rotation.y = -0.3;
        decor.add(pavilion);
    });

    // ---- mountains far upstream, after Chinese landscape painting: tall, round-topped karst peaks in three
    // ridges, each further one paler, their feet lost in the mist. They stand beyond the haze and the world's
    // edge, so neither touches them; each has its own colour, fading to the mist towards the bottom.
    const RIDGES = [ // distance upstream, tallest peak, how many peaks, colour [light, dark]
        { z: -150, h: 17, n: 11, color: ["#b3c2b9", "#141c1b"] },
        { z: -115, h: 12.5, n: 14, color: ["#93a89c", "#19231f"] },
        { z: -85, h: 8, n: 18, color: ["#728a7d", "#1f2b27"] },
    ];
    const show = { value: 1 }; // the ridges fade out with the rest of the low view's scenery (draw)
    const ridgeMats = RIDGES.map(({ z, h, n }, k) => {
        const hill = seeded(808 + k), W = 460, SAMPLES = 480;
        const peaks = Array.from({ length: n }, () => ({ c: (hill() - 0.5) * W, w: (6 + hill() * 12) * (h / 12), h: h * (0.45 + hill() * 0.55) }));
        const pos: number[] = [], t: number[] = [], idx: number[] = [];
        for (let i = 0; i <= SAMPLES; i++) {
            const x = (i / SAMPLES - 0.5) * W;
            let y = h * (0.18 + 0.04 * Math.sin(x * 0.05 + k)); // a low ridge joining the peaks
            for (const p of peaks) { // steep sides, rounded tops
                const u = (x - p.c) / p.w;
                if (Math.abs(u) < 1) y = Math.max(y, p.h * Math.pow(1 - u * u, 0.35));
            }
            y += Math.sin(x * 1.3 + k * 5) * 0.12 + Math.sin(x * 3.1) * 0.06; // a ragged skyline
            pos.push(x, -4, z, x, y, z);
            t.push(-4 / h, y / h);
            if (i < SAMPLES) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute("aT", new THREE.Float32BufferAttribute(t, 1));
        geo.setIndex(idx);
        const mat = new THREE.ShaderMaterial({
            uniforms: { uColor: { value: new THREE.Color() }, uFog: uniforms.uFog, uShow: show },
            transparent: true, depthWrite: false,
            vertexShader: `attribute float aT; varying float vT;
      void main() { vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
            fragmentShader: `uniform vec3 uColor, uFog; uniform float uShow; varying float vT;
      void main() {
        gl_FragColor = vec4(mix(uFog, uColor, smoothstep(0.08, 0.7, vT)), uShow);  // mist in the valleys
        #include <colorspace_fragment>
      }`,
        });
        decor.add(new THREE.Mesh(geo, mat));
        return mat;
    });

    // ---- koi swimming slowly upstream, weaving a little, just under the surface. The fish is
    // "IkanKoi3D_032" by nurulaini on Sketchfab (CC-BY-4.0, credited on the page), shrunk for the web; it
    // loads after the rest of the scene. It has no animation, so the vertex shader swims it: a wave runs
    // down the body, growing towards the tail.
    const KOI = small ? 7 : 11, KOI_LENGTH = 0.7;
    const koiMat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.88 }); // a little see-through, as if under water
    koiMat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = uniforms.uTime;
        shader.vertexShader = "uniform float uTime;\n" + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          float tailward = clamp(transformed.z / ${KOI_LENGTH.toFixed(2)} + 0.5, 0.0, 1.0);  // 0 at the nose, 1 at the tail
          transformed.x += sin(transformed.z * 8.0 - uTime * 7.0 + float(gl_InstanceID) * 1.9) * (0.015 + 0.07 * tailward * tailward);`);
    };
    dimmed.push([koiMat, 0.45]);
    const koi = Array.from({ length: KOI }, () => {
        const z = -24 + rng() * 30;
        // a: across the stream (0 mid-channel, ±1 at the edges), so they stay in the water wherever it goes
        return { a: (rng() * 2 - 1) * 0.5, z, heading: (rng() - 0.5) * 2.4 + (rng() < 0.25 ? Math.PI : 0), // mostly upstream
            speed: 0.3 + rng() * 0.35, ph: rng() * 6.28, size: 0.8 + rng() * 0.5 };
    });
    const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    let school: THREE.InstancedMesh | null = null;
    const toFloat = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { // the file is quantized; undo it before transforming
        const out = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
        return new THREE.BufferAttribute(out, a.itemSize);
    };
    // The model is posed mid-turn, bent into a C seen from above. Unbend it so the shader's swimming wave
    // starts from a straight fish: find the spine (the middle of the body in slices along z), then turn each
    // slice so the spine runs straight down z, keeping each vertex's distance from it.
    function straighten(geo: THREE.BufferGeometry) {
        const pos = geo.attributes.position as THREE.BufferAttribute, nor = geo.attributes.normal as THREE.BufferAttribute;
        geo.computeBoundingBox();
        const { min, max } = geo.boundingBox!, BINS = 24, len = max.z - min.z;
        const sum = new Float64Array(BINS), count = new Float64Array(BINS);
        const bin = (z: number) => Math.min(BINS - 1, Math.max(0, Math.floor(((z - min.z) / len) * BINS)));
        for (let i = 0; i < pos.count; i++) { const b = bin(pos.getZ(i)); sum[b] += pos.getX(i); count[b]++; }
        const raw = Array.from(sum, (v, b) => (count[b] ? v / count[b] : NaN));
        raw.forEach((v, b) => { if (Number.isNaN(v)) raw[b] = raw[b - 1] ?? 0; });
        const spine = raw.map((v, b) => (raw[b - 1] ?? v) * 0.25 + v * 0.5 + (raw[b + 1] ?? v) * 0.25); // smoothed
        const step = len / BINS, zAt = (b: number) => min.z + (b + 0.5) * step;
        const angle = spine.map((_, b) => Math.atan2((spine[Math.min(b + 1, BINS - 1)] - spine[Math.max(b - 1, 0)]),
            (Math.min(b + 1, BINS - 1) - Math.max(b - 1, 0)) * step));
        const arc = [0]; // distance along the spine to each slice's centre
        for (let b = 1; b < BINS; b++) arc.push(arc[b - 1] + Math.hypot(spine[b] - spine[b - 1], step));
        const sample = (list: number[], z: number) => { // linear between slice centres
            const u = Math.min(BINS - 1, Math.max(0, (z - min.z) / step - 0.5)), b = Math.min(Math.floor(u), BINS - 2), k = u - b;
            return list[b] + (list[b + 1] - list[b]) * k;
        };
        for (let i = 0; i < pos.count; i++) {
            const z = pos.getZ(i), dx = pos.getX(i) - sample(spine, z), th = sample(angle, z), c = Math.cos(th), sn = Math.sin(th);
            pos.setXYZ(i, dx * c, pos.getY(i), zAt(0) + sample(arc, z) + dx * sn);
            const nx = nor.getX(i), nz = nor.getZ(i);
            nor.setXYZ(i, nx * c - nz * sn, nor.getY(i), nx * sn + nz * c);
        }
        pos.needsUpdate = nor.needsUpdate = true;
    }
    let disposed = false;
    new GLTFLoader().load("/models/koi/koi.glb", (gltf) => {
        if (disposed) return;
        let src: THREE.Mesh | undefined;
        gltf.scene.updateMatrixWorld(true);
        gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
        if (!src) return;
        const geo = new THREE.BufferGeometry();
        for (const name of ["position", "normal", "uv"]) geo.setAttribute(name, toFloat(src.geometry.getAttribute(name)));
        geo.setIndex(src.geometry.index);
        // the model lies along z with its tail at -z; turn it to face -z, centre it, straighten it and size it
        geo.applyMatrix4(src.matrixWorld).rotateY(Math.PI).center();
        straighten(geo);
        geo.center();
        geo.computeBoundingBox();
        const box = geo.boundingBox!;
        geo.scale(KOI_LENGTH / (box.max.z - box.min.z), KOI_LENGTH / (box.max.z - box.min.z), KOI_LENGTH / (box.max.z - box.min.z));
        koiMat.map = (src.material as THREE.MeshStandardMaterial).map;
        koiMat.needsUpdate = true;
        school = new THREE.InstancedMesh(geo, koiMat, KOI);
        school.renderOrder = 3; // drawn after the water, so they show through it
        school.frustumCulled = false;
        world.add(school);
    });
    const swim = new THREE.Quaternion();
    // Heading 0 is upstream (-z). Each fish drifts left and right on its own slow rhythm, and near a bank
    // turns back towards the middle of the stream, so they wander rather than march in step.
    function placeKoi(t: number, dt: number, wrap: (z: number) => number) {
        if (!school) return;
        koi.forEach((k, i) => {
            const w = river(k.z)[1];
            k.heading += (0.5 * Math.sin(t * 0.35 + k.ph) + 0.3 * Math.sin(t * 0.83 + k.ph * 2.3)) * dt;
            if (Math.abs(k.a) > 0.45) { // steer back towards the middle, keeping up- or downstream
                const ahead = Math.cos(k.heading) >= 0 ? -2 : 2;
                k.heading += wrapAngle(Math.atan2(k.a * w, -ahead) - k.heading) * Math.min(1, (Math.abs(k.a) - 0.45) * 6) * dt * 1.5;
            }
            const speed = k.speed * (0.75 + 0.25 * Math.sin(t * 0.5 + k.ph)); // easing off and picking up
            k.a -= (Math.sin(k.heading) * speed * dt) / w;
            k.z = wrap(k.z - Math.cos(k.heading) * speed * dt); // round again from the other end of the window
            const [cx, w2] = river(k.z);
            swim.setFromAxisAngle(Y, k.heading);
            school!.setMatrixAt(i, m4.compose(at.set(cx + k.a * w2, -0.12, k.z), swim, sc.setScalar(k.size * Math.min(1, w2 / 2.8))));
        });
        school.instanceMatrix.needsUpdate = true;
    }

    // ---- leaves riding the current
    const leafShape = new THREE.Shape();
    leafShape.moveTo(-0.32, 0);
    leafShape.bezierCurveTo(-0.18, 0.2, 0.14, 0.2, 0.34, 0);
    leafShape.bezierCurveTo(0.14, -0.2, -0.18, -0.2, -0.32, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 10).rotateX(-Math.PI / 2);
    const leaves = ["#6f8f3a", "#8a9a3c", "#b0892f", "#9c6b2c", "#5f7f36", "#a47a34", "#7d8f3e", "#8f7a33", "#6a8a40",
        "#a88a3a", "#7f6a2e", "#94a045", "#c0703a", "#8f9d3a", "#b4572e", "#6b8c3c", "#a9963f", "#7a5a2a",
        "#98a64a", "#c28a3c", "#5d7a34", "#a0682e", "#86983e", "#b8a04a"].map((c, i) => {
        const leaf = new THREE.Mesh(leafGeo, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
        const off = (rng() * 2 - 1) * 0.8;
        leaf.userData = { off, z: -30 + ((i + rng() * 0.5) / 24) * 48, speed: flowSpeed(off) * (0.85 + rng() * 0.3),
            yaw: rng() * Math.PI * 2, spin: (rng() - 0.5) * 0.4, size: 0.45 + rng() * 0.4 };
        world.add(leaf);
        return leaf;
    });
    const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3(), tilt = new THREE.Quaternion(), yaw = new THREE.Quaternion();

    // ---- clouds the camera climbs through between the two views: soft billows strewn round its path (draw
    // places them and fades them in mid-climb, so neither view has any)
    const puffTexture = (() => {
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const g = c.getContext("2d")!;
        for (let i = 0; i < 7; i++) { // a few soft blobs overlapping into one billow
            const x = 64 + (Math.random() - 0.5) * 44, y = 64 + (Math.random() - 0.5) * 28, r = 18 + Math.random() * 16;
            const grad = g.createRadialGradient(x, y, 0, x, y, r);
            grad.addColorStop(0, "rgba(255,255,255,0.55)");
            grad.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = grad;
            g.fillRect(0, 0, 128, 128);
        }
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
    })();
    const cloudMat = new THREE.SpriteMaterial({ map: puffTexture, transparent: true, depthWrite: false, fog: false, opacity: 0 });
    const clouds = Array.from({ length: small ? 26 : 44 }, () => {
        const puff = new THREE.Sprite(cloudMat);
        puff.userData = { u: Math.random(), x: Math.random() * 2 - 1, z: Math.random() * 2 - 1, size: 0.7 + Math.random() * 0.8 };
        puff.renderOrder = 5;
        world.add(puff);
        return puff;
    });

    // ---- slow clouds drifting across the sky behind the mountains, in the low view only (draw moves them and fades
    // them out with the rest of its scenery as the camera rises)
    const SKY_W = 150; // they wrap round at ±SKY_W, well outside even a wide screen's view
    const skyTexture = (() => { // a long, flat-bottomed billow, shaded grey underneath so it stands out on the pale mist
        const c = document.createElement("canvas");
        c.width = 256; c.height = 128;
        const g = c.getContext("2d")!;
        for (let i = 0; i < 18; i++) {
            const x = 40 + Math.random() * 176, y = 58 + (Math.random() - 0.3) * 30 - (1 - Math.abs(x - 128) / 128) * 18, r = 16 + Math.random() * 22;
            const grad = g.createRadialGradient(x, y, 0, x, y, r);
            grad.addColorStop(0, "rgba(255,255,255,0.95)");
            grad.addColorStop(0.55, "rgba(255,255,255,0.7)");
            grad.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = grad;
            g.fillRect(0, 0, 256, 128);
        }
        g.globalCompositeOperation = "source-atop"; // shade only where there's cloud
        const under = g.createLinearGradient(0, 30, 0, 100);
        under.addColorStop(0, "rgba(150,164,160,0)");
        under.addColorStop(1, "rgba(150,164,160,0.75)");
        g.fillStyle = under;
        g.fillRect(0, 0, 256, 128);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
    })();
    const skyMat = new THREE.SpriteMaterial({ map: skyTexture, transparent: true, depthWrite: false, fog: false });
    const skyClouds = Array.from({ length: 16 }, () => { // sprites cost next to nothing, and a phone's narrow view needs them all
        const puff = new THREE.Sprite(skyMat), w = 28 + Math.random() * 34;
        puff.scale.set(w, w * (0.4 + Math.random() * 0.15), 1); // the texture is 2:1, a little squashed
        puff.position.set((Math.random() * 2 - 1) * SKY_W, 18 + Math.random() * 20, -110 - Math.random() * 50);
        puff.userData.speed = 0.3 + Math.random() * 0.45; // world units a second: a slow drift
        world.add(puff);
        return puff;
    });

    // ---- colours: AquaPlot's teal water on this site's white (or near-black) page
    const fog = new THREE.Fog("#d9e0da", LIT_HAZE[0], LIT_HAZE[1]);
    world.fog = fog;
    let night = false;
    function setDark(dark: boolean) {
        const bg = new THREE.Color(dark ? "#0a0a0a" : "#d9e0da"); // mist
        const accent = new THREE.Color(dark ? "#3f9c8e" : "#1d6b62"); // jade
        const u = uniforms, c = (hex: string) => new THREE.Color(hex), set = (name: string, value: THREE.Color) => u[name].value.copy(value);
        if (dark) {
            set("uDeep", c("#04201c")); set("uShallow", accent.clone().lerp(c("#0b3832"), 0.6));
            set("uSky", bg.clone().lerp(accent, 0.3)); set("uSun", c("#d9f6f8").multiplyScalar(0.22));
            set("uBedA", c("#3a4a4c")); set("uBedB", c("#5d5a4e")); set("uGap", c("#1a2426")); set("uCaustic", c("#8fe3ea"));
            set("uFoam", c("#b9dfe3")); set("uGrassA", c("#1d2b22")); set("uGrassB", c("#2d3d2c")); set("uGrassC", c("#3b4622")); set("uGrassD", c("#1c3631")); set("uEarth", c("#2b2822"));
            set("uFlower", c("#6d7a5a")); set("uReedA", c("#1b281f")); set("uReedB", c("#4a6743"));
            set("uRock", c("#5b6466")); u.uReflect.value = 0.8;
        } else {
            set("uDeep", accent); set("uShallow", accent.clone().lerp(c("#5fb3a0"), 0.6));
            set("uSky", bg.clone().lerp(accent, 0.25)); set("uSun", c("#ffffff").multiplyScalar(0.35));
            set("uBedA", c("#7c7a70")); set("uBedB", c("#5f5d55")); set("uGap", c("#3d3c36")); set("uCaustic", c("#cdeee4"));
            set("uFoam", c("#eef6f2")); set("uGrassA", c("#3d6636")); set("uGrassB", c("#587c43")); set("uGrassC", c("#879a58")); set("uGrassD", c("#3d7a68")); set("uEarth", c("#4f4334"));
            set("uFlower", c("#f4efd0")); set("uReedA", c("#2c4f2c")); set("uReedB", c("#5f8150"));
            set("uRock", c("#858175")); u.uReflect.value = 0.35;
        }
        set("uFog", bg);
        fog.color.copy(bg);
        u.uNight.value = dark ? 1 : 0;
        for (const [mat, k] of dimmed) mat.color.setScalar(dark ? k : 1);
        lampMat.color.set(dark ? "#ffc27a" : "#e9dcc0");
        ridgeMats.forEach((m, k) => m.uniforms.uColor.value.set(RIDGES[k].color[dark ? 1 : 0]));
        cloudMat.color.set(dark ? "#3a4448" : "#ffffff");
        skyMat.color.set(dark ? "#2c3638" : "#ffffff");
        night = dark; // the lanterns' glow (draw)
        renderer.setClearColor(bg);
        if (!running) draw(0);
    }

    // ---- reading the page: where the posts leave room for the river (AquaPlot's measure())
    let wpp = 0.024, topH = 30, win = WIN, pathTex: THREE.DataTexture | null = null;
    type Chan = { top: number; bottom: number; c: number; h: number };
    // The river's centre: alongside a row, the middle of the channel its posts leave free; between two rows,
    // a smooth bend from one channel to the next, begun a little before the first row ends and finished a
    // little after the next begins.
    function centreAt(chans: Chan[], y: number) {
        for (let k = 0; k + 1 < chans.length; k++) {
            const a = chans[k], b = chans[k + 1];
            // long enough to bend gently, never so long it runs into the next bend on a short row
            const reach = Math.max(16, Math.min(Math.max((b.top - a.bottom) * 1.6, Math.abs(b.c - a.c) * 1.5),
                (a.bottom - a.top) / 2, (b.bottom - b.top) / 2));
            const from = a.bottom - reach, to = b.top + reach;
            if (y < from) break;
            if (y > to) continue;
            return mix(a.c, b.c, ease(clamp01((y - from) / (to - from))));
        }
        return (chans.find((q) => y <= q.bottom) || chans[chans.length - 1]).c;
    }
    function measure() {
        const W = host.clientWidth, H = host.clientHeight;
        if (!W || !H) return;
        const chans = [...flow.querySelectorAll(".ch")].map((el) => {
            const r = el.getBoundingClientRect();
            return { top: r.top + scrollY, bottom: r.bottom + scrollY, c: (r.left + r.right) / 2, h: r.width / 2 };
        }).filter((q) => q.bottom > q.top && q.h > 4);
        // From above, 5.6 world units either side of the middle fill a typical channel; everything else, rocks
        // and koi included, is sized in world units, so this sets the scale of the whole scene.
        const typical = chans.length ? chans.map((q) => q.h * 2).sort((a, b) => a - b)[chans.length >> 1] : W * 0.3;
        const across = Math.min(34, Math.max(14, (2 * 5.6 * W) / typical));
        wpp = across / W;
        topH = across / (2 * Math.tan(THREE.MathUtils.degToRad(TOP_FOV / 2)) * (W / H));
        const reach = (across * H) / W / 2; // world visible above and below the middle of the screen
        win = [-Math.max(-WIN[0], reach + 6), Math.max(-WIN[0], reach + 6) + Math.max(WIN[1] + WIN[0], reach + 6)];
        uniforms.uWin.value.set(win[0], win[1]);
        uniforms.uEdge.value.set(Math.max(EDGE[0], reach + 5), Math.max(EDGE[1], reach + 12));
        if (!chans.length) { path = null; return; }

        // Page y to world z: the middle of the screen, once the first screen has scrolled away, is z = 0.
        const zOf = (y: number) => (y - hero.offsetHeight - H / 2) * wpp;
        const y0 = chans[0].top - H, y1 = chans[chans.length - 1].bottom + H;
        const n = Math.min(4096, Math.max(2, Math.ceil((y1 - y0) / 4))), step = (y1 - y0) / n;
        // First the centre line, then one width for the whole river: as wide as its tightest place beside the
        // posts allows. A river that narrows and swells round every bend looks pinched.
        const xs = new Float32Array(n), ws = new Float32Array(n), data = new Uint16Array(n * 2);
        // The river also meanders inside the channels, so it curves even beside a single row. The bends reach a
        // third of the way from the channel's middle to its edge, and the water narrows to fit beside them.
        const amp = typical * 0.17, TAU = Math.PI * 2;
        const centre = (y: number) => centreAt(chans, y) + amp * (0.65 * Math.sin((y / 1100) * TAU) + 0.35 * Math.sin((y / 520) * TAU + 1.7));
        let room = Infinity;
        for (let i = 0; i < n; i++) {
            const y = y0 + (i + 0.5) * step, c = centre(y);
            xs[i] = (c - W / 2) * wpp;
            for (const q of chans) if (y >= q.top && y <= q.bottom) room = Math.min(room, c - (q.c - q.h), q.c + q.h - c);
        }
        const width = Math.max(0.35, ((Math.min(room, typical / 2) - 8) * wpp) / 1.72); // banks gone 8px before the posts
        const shore = (1.12 * width) / wpp; // px from the middle to the waterline (ground() crosses 0 at about 1.12 across)
        ws.fill(width);
        for (let i = 0; i < n; i++) {
            data[i * 2] = THREE.DataUtils.toHalfFloat(xs[i]);
            data[i * 2 + 1] = THREE.DataUtils.toHalfFloat(width);
        }
        pathTex?.dispose();
        pathTex = new THREE.DataTexture(data, n, 1, THREE.RGFormat, THREE.HalfFloatType);
        pathTex.magFilter = pathTex.minFilter = THREE.LinearFilter;
        pathTex.needsUpdate = true;
        path = { n, xs, ws, z0: zOf(y0), dz: step * wpp };
        uniforms.uPath.value = pathTex;
        uniforms.uPathRange.value.set(path.z0, 1 / (n * path.dz));

        // Each post's line runs level with its title to the water's edge (app/blogs/timeline.css; 30 is
        // its top there). Layout offsets, not getBoundingClientRect: a post may be mid drift-in, moved by a transform.
        for (const el of flow.querySelectorAll<HTMLElement>(".river-row > .reveal")) {
            const parent = (el.offsetParent as HTMLElement | null)?.getBoundingClientRect();
            if (!parent) continue;
            const left = parent.left + el.offsetLeft, right = left + el.offsetWidth, c = centre(parent.top + scrollY + el.offsetTop + 30);
            const toRight = c > (left + right) / 2;
            el.dataset.river = toRight ? "right" : "left";
            const edge = toRight ? c - shore : c + shore;
            el.style.setProperty("--reach", `${Math.round(Math.max(0, toRight ? edge - right : left - edge))}px`);
        }
    }

    // ---- the camera: low down looking up the stream to the far scenery, leaning a little towards the pointer;
    // rising as you scroll to look straight down on the river beside the posts
    const lean = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointer = (e: PointerEvent) => {
        lean.tx = (e.clientX / innerWidth - 0.5) * 1.4;
        lean.ty = (e.clientY / innerHeight - 0.5) * 0.5;
    };
    addEventListener("pointermove", onPointer, { passive: true });
    const aim = new THREE.Vector3(), eye0 = new THREE.Vector3(), eye1 = new THREE.Vector3(), NORTH = new THREE.Vector3(0, 0, -1);
    const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
    const snap = (z: number, step: number) => Math.round(z / step) * step;

    let t = 8, last = performance.now(), running = false, frame = 0, eased = scrollY;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    function draw(dt: number) {
        t += dt;
        eased = still.matches ? scrollY : eased + (scrollY - eased) * (1 - Math.exp(-dt * 8));
        const heroH = Math.max(hero.offsetHeight, 1);
        const p = clamp01(eased / heroH), e = ease(p), banks = ease(clamp01((p - 0.15) / 0.65)), gone = ease(clamp01((p - 0.05) / 0.5));
        pathMix = path ? ease(clamp01((p - 0.15) / 0.7)) : 0;
        const haze = Math.sin(Math.PI * clamp01((p - 0.06) / 0.88)) ** 1.5; // 0 in either view, 1 mid-climb
        // locked to the page, not eased: the bends have to stay beside the posts they go round
        const zc = Math.max(0, scrollY - heroH) * wpp;
        const tall = camera.aspect < 1, heroFov = tall ? 53 : 45; // tall screens see more height, so the scenery fills them
        lean.x += (lean.tx - lean.x) * Math.min(1, dt * 2.5);
        lean.y += (lean.ty - lean.y) * Math.min(1, dt * 2.5);

        eye0.set(lean.x, 2.7 - lean.y, zc + 6.5); // high enough to see over the bridge onto the far bank and its paths,
        q0.setFromRotationMatrix(m4.lookAt(eye0, aim.set(lean.x * 0.4, tall ? 1.6 : 1.3, zc - 4), up)); // gazing nearly level up the stream
        eye1.set(0, topH, zc);
        q1.setFromRotationMatrix(m4.lookAt(eye1, aim.set(0, 0, zc), NORTH));
        camera.position.lerpVectors(eye0, eye1, e);
        camera.quaternion.slerpQuaternions(q0, q1, e);
        camera.fov = mix(heroFov, TOP_FOV, e);
        camera.updateProjectionMatrix();

        const u = uniforms;
        u.uTime.value = t; u.uAnchor.value = zc; u.uPathMix.value = pathMix;
        const thick = 1 - 0.75 * haze, thin = 1 - 0.55 * haze; // the mist closes in while the camera is in the clouds
        u.uFogNear.value = mix(HAZE[0], topH * 2.5, e) * thick; u.uFogFar.value = mix(HAZE[1], topH * 5, e) * thin;
        fog.near = mix(LIT_HAZE[0], topH * 2.5, e) * thick; fog.far = mix(LIT_HAZE[1], topH * 5, e) * thin;
        u.uBank.value.set(mix(BANK_FADE[0], 1.32, banks), mix(BANK_FADE[1], 1.72, banks));
        // From above the banks have faded to the page's colour a few units out, and the clear colour is that
        // colour too: no need to shade the land beyond them.
        u.uSpread.value = Math.min(1, (u.uBank.value.y * Math.max(3.2, path ? path.ws[0] : 0) * 1.15) / GROUND_W);
        u.uPointK.value = mix(7, topH * 0.3, e);
        terrain.position.z = snap(zc, LEN / groundSeg[1]);
        water.position.z = snap(zc, LEN / waterSeg[1]);
        decor.visible = gone < 1;
        for (const m of decorMats) m.opacity = 1 - gone;
        show.value = 1 - gone;
        glowMat.opacity = night ? 1 - gone : 0;
        cloudMat.opacity = haze * 0.85;
        cloudMat.visible = haze > 0.001;
        skyMat.opacity = 1 - gone;
        for (const puff of skyClouds) {
            puff.visible = gone < 1;
            if (!still.matches) puff.position.x += puff.userData.speed * dt;
            if (puff.position.x > SKY_W) puff.position.x -= 2 * SKY_W;
        }
        for (const puff of clouds) { // each at its own height, beside where the camera is when it gets there
            const d = puff.userData, y = mix(4, topH * 0.85, d.u), k = clamp01((y - 2.1) / (topH - 2.1)), spread = 3 + y * 0.5;
            puff.position.set(d.x * spread, y, zc + 6.5 * (1 - k) - 4 * (1 - k) + d.z * spread);
            puff.scale.setScalar((5 + y * 0.45) * d.size);
        }

        // Rocks, koi and leaves live in a window round the camera, and scale with the river they sit in.
        const lo = zc + win[0], wrap = (z: number) => lo + ((((z - lo) % win[1]) + win[1]) % win[1]);
        rocks.forEach((rock, i) => {
            const d = rock.userData;
            d.z = wrap(d.z);
            const [cx, w] = river(d.z), k = Math.min(1.1, w / 3), x = cx + d.off * w;
            rock.scale.set(d.size[0] * k, d.size[1] * k, d.size[2] * k);
            rock.position.set(x, d.yc * k, d.z);
            u.uRocks.value[i].set(x, d.z, d.r * k, d.strength);
        });
        placeKoi(t, dt, wrap);
        for (const leaf of leaves) { // drift downstream
            const d = leaf.userData;
            d.z = wrap(d.z + d.speed * dt);
            d.yaw += d.spin * dt;
            const [cx, w] = river(d.z), x = cx + d.off * w;
            const [h, dx, dz] = wavesAt(x, d.z, t);
            leaf.scale.setScalar(d.size * Math.min(1.1, Math.max(0.45, w / 3)));
            leaf.position.set(x, h + 0.05, d.z);
            tilt.setFromUnitVectors(up, normal.set(-dx, 1, -dz).normalize());
            yaw.setFromAxisAngle(up, d.yaw);
            leaf.quaternion.copy(tilt).multiply(yaw);
        }
        renderer.render(world, camera);
        canvas.classList.add("opacity-100");
    }
    function loop(now: number) {
        if (!running) return;
        draw(Math.min((now - last) / 1000, 0.05));
        last = now;
        frame = requestAnimationFrame(loop);
    }
    function update() { // pause when hidden; with motion reduced, a still frame instead
        const go = !document.hidden && !still.matches;
        if (go && !running) { running = true; last = performance.now(); frame = requestAnimationFrame(loop); }
        if (!go) { running = false; cancelAnimationFrame(frame); }
        if (still.matches) draw(0);
    }
    let pending = false;
    const onScroll = () => { // with motion reduced, a still frame for each scroll position
        if (running || pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; draw(0); });
    };
    addEventListener("scroll", onScroll, { passive: true });
    const relayout = () => { measure(); if (!running) draw(0); };
    const resize = new ResizeObserver(() => {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        relayout();
    });
    resize.observe(host);
    const reflow = new ResizeObserver(relayout); // cover images loading, posts added or removed, fonts
    reflow.observe(flow);
    document.addEventListener("visibilitychange", update);
    still.addEventListener("change", update);

    return {
        setDark,
        start: update,
        stop() {
            running = false;
            disposed = true;
            cancelAnimationFrame(frame);
            resize.disconnect();
            reflow.disconnect();
            removeEventListener("pointermove", onPointer);
            removeEventListener("scroll", onScroll);
        removeEventListener("resize", onScroll);
            document.removeEventListener("visibilitychange", update);
            still.removeEventListener("change", update);
            world.traverse((o) => {
                if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
                    o.geometry.dispose();
                    (o.material as THREE.Material).dispose();
                }
            });
            pathTex?.dispose();
            blankPath.dispose();
            puffTexture.dispose();
            cloudMat.dispose();
            skyMat.dispose();
            skyTexture.dispose();
            renderer.dispose();
        },
    };
}

// The first screen and the way off it, separate from the scene so it works without WebGL. My Blogs fades and
// lifts away as you scroll (--hero-p, 0..1, on the page; app/blogs/timeline.css), and data-in-flow marks the page
// once it's down at the posts (admins' Post button shows then).
//
// Between the two views the page is a camera move, not a scroll, so it's driven from here at a capped speed and a hard
// swipe looks the same as a gentle one. Down goes all the way to the posts. Up follows the swipe at half strength:
// a little way stays where it's left, further drifts on up. Scrolling the other way mid-move turns it around, and
// what's left of a swipe's momentum is dropped on arrival so it doesn't run on into the posts.
function heroScroll(hero: HTMLElement) {
    const CROSS = 1.1; // seconds to cross the first screen at full speed, plus easing in and out; higher is slower
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let queued = false, touching = false, touchY = 0, lastY = scrollY, dir = 1, rest = 0;
    let frame = 0, goal = 0, aim = 0, at = 0, speed = 0; // the move: aim heads for goal at a steady pace, and the page (at) trails it on a spring
    let lastWheel = 0, floor = 0, spentUntil = 0;
    const off = new AbortController(), quiet = { passive: true, signal: off.signal }, taking = { passive: false, signal: off.signal };

    function stop() {
        cancelAnimationFrame(frame);
        frame = 0;
    }
    function glideTo(to: number) {
        goal = to;
        dir = Math.sign(to - scrollY) || dir;
        if (still.matches) return scrollTo({ top: to, behavior: "instant" });
        if (frame) return; // already moving: it turns towards the new goal, keeping its speed
        at = aim = scrollY;
        speed = 0;
        let then = performance.now();
        const step = (now: number) => {
            const dt = Math.min(0.05, Math.max(0, (now - then) / 1000)), most = (hero.offsetHeight / CROSS) * dt, SPRING = 7;
            then = now;
            aim += Math.max(-most, Math.min(most, goal - aim));
            const gap = at - aim, pull = (speed + SPRING * gap) * dt, fade = Math.exp(-SPRING * dt); // critically damped: no overshoot
            at = aim + (gap + pull) * fade;
            speed = (speed - SPRING * pull) * fade;
            const there = Math.abs(goal - at) < 1;
            frame = there ? 0 : requestAnimationFrame(step);
            scrollTo({ top: there ? goal : at, behavior: "instant" });
        };
        frame = requestAnimationFrame(step);
    }
    function settle() { // came to rest between the two views
        const h = hero.offsetHeight;
        if (frame || touching || scrollY <= 2 || scrollY >= h - 2) return;
        if (dir > 0) glideTo(h);
        else if (scrollY < h * 0.75) glideTo(0);
    }
    const later = () => { clearTimeout(rest); rest = window.setTimeout(settle, dir > 0 ? 160 : 320); }; // up: longer than the gap between a mouse wheel's clicks
    const takeOver = () => { stop(); later(); };

    const onWheel = (e: WheelEvent) => {
        if (e.ctrlKey || !e.deltaY || still.matches) return; // ctrl: pinch-zooming
        if (!e.cancelable) return takeOver(); // a swipe that began down in the posts: the browser has it until it ends
        const h = hero.offsetHeight, push = e.deltaMode ? e.deltaY * 32 : e.deltaY, down = push > 0, now = performance.now();
        // momentum only ever fades, so a pause or a push well past the softest one since is a new swipe
        const fresh = now - lastWheel > 150 || Math.abs(push) > floor * 2 + 4;
        lastWheel = now;
        floor = fresh ? Math.abs(push) : Math.min(floor, Math.abs(push));
        if (fresh && frame && down && goal >= h - 2 && Math.abs(goal - at) < 40) { // a new swipe in the glide's last stretch: land now and let it scroll on
            stop();
            scrollTo({ top: goal, behavior: "instant" });
        }
        if (fresh && !frame) spentUntil = 0;
        if (frame || (down ? scrollY < h - 2 : scrollY > 0 && scrollY <= h + 2)) {
            e.preventDefault();
            if (down) {
                glideTo(h);
                spentUntil = Infinity; // until it arrives (onScroll)
            } else glideTo(Math.max(0, (frame && goal < h ? goal : scrollY) + push / 2));
        } else if (down && now < spentUntil) e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
        const onControl = (e.target as HTMLElement).closest?.("input, textarea, select, button, [contenteditable]");
        if ([" ", "PageDown", "ArrowDown"].includes(e.key) && !e.shiftKey && !onControl && scrollY < hero.offsetHeight - 2) {
            e.preventDefault();
            glideTo(hero.offsetHeight);
        } else takeOver();
    };
    const onTouch = (e: TouchEvent) => {
        touching = e.touches.length > 0;
        touchY = e.touches[0]?.clientY ?? 0;
        if (e.type === "touchstart") takeOver(); else later();
    };
    const onTouchMove = (e: TouchEvent) => { // swiping down the page from the first screen
        const swiped = touchY - e.touches[0].clientY;
        if (e.touches.length > 1 || !e.cancelable || swiped <= 0 || scrollY >= hero.offsetHeight - 2) return;
        e.preventDefault(); // from the first pixel, or the browser starts its own scroll
        if (swiped > 8) glideTo(hero.offsetHeight);
    };
    const onScroll = () => {
        if (!frame) dir = Math.sign(scrollY - lastY) || dir;
        lastY = scrollY;
        if (!frame && spentUntil === Infinity) spentUntil = performance.now() + 1500; // a wheel that never pauses gets through after this
        later();
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            // on the page, not just the hero: the posts' lines and the Post button use them too
            const page = hero.parentElement ?? hero, p = clamp01(scrollY / Math.max(hero.offsetHeight, 1));
            page.style.setProperty("--hero-p", p.toFixed(4));
            page.toggleAttribute("data-in-flow", p > 0.98);
            // the nav's height (it wraps onto more rows on narrow screens), so My Blogs and Post clear it
            page.style.setProperty("--nav-h", `${document.querySelector("header")?.offsetHeight ?? 40}px`);
        });
    };
    for (const type of ["scroll", "resize"]) addEventListener(type, onScroll, quiet);
    for (const type of ["touchstart", "touchend", "touchcancel"] as const) addEventListener(type, onTouch, quiet);
    addEventListener("pointerdown", takeOver, quiet);
    addEventListener("keydown", onKey, { signal: off.signal });
    addEventListener("wheel", onWheel, taking);
    hero.addEventListener("touchmove", onTouchMove, taking); // only the first screen, so the posts scroll as smoothly as anywhere
    hero.querySelector('a[href="#river-flow"]')?.addEventListener("click", (e) => { e.preventDefault(); glideTo(hero.offsetHeight); }, { signal: off.signal });
    onScroll();
    return () => {
        off.abort();
        stop();
        clearTimeout(rest);
    };
}

// Expects #river-hero and #river-flow on the page (app/blogs/page.tsx).
export default function RiverBackground() {
    const host = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const scene = useRef<ReturnType<typeof start>>(null);
    const dark = useDarkMode();

    useEffect(() => {
        const hero = document.getElementById("river-hero")!, flow = document.getElementById("river-flow")!;
        const unhero = heroScroll(hero);
        // A post's "Back to blogs" link (#post-...): the posts arrive after the loading screen, too late for the browser
        // to find the one it was sent to. Next frame, once heroScroll has measured the nav it has to clear.
        const back = scrollY < 2 && location.hash.startsWith("#post-") ? document.getElementById(location.hash.slice(1)) : null;
        const landing = requestAnimationFrame(() => back?.scrollIntoView({ behavior: "instant" }));
        const s = start(canvas.current!, host.current!, hero, flow);
        scene.current = s;
        s?.start();
        return () => { cancelAnimationFrame(landing); unhero(); s?.stop(); scene.current = null; };
    }, []);
    useEffect(() => scene.current?.setDark(dark), [dark]);

    return (<>
        {/* a soft glow shows while the scene loads, or if WebGL isn't available */}
        <div ref={host} aria-hidden className="fixed inset-0 -z-10 pointer-events-none
            bg-[radial-gradient(120%_80%_at_50%_62%,#a9c7bf_0%,#d9e0da_75%)] dark:bg-[radial-gradient(120%_80%_at_50%_62%,#1a3a40_0%,#0a0a0a_75%)]">
            <canvas ref={canvas} className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-[1400ms]" />
        </div>
        <p className="px-4 pb-4 text-right text-[0.75rem] text-zinc-600 dark:text-zinc-400">
            &ldquo;IkanKoi3D_032&rdquo; <a href="https://sketchfab.com/3d-models/ikankoi3d-032-721a743e2a7d49eaa59e07a67a23a7e8" target="_blank">(koi)</a> by nurulaini is licensed under Creative Commons Attribution <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank">(CC BY 4.0)</a>
        </p>
    </>);
}
