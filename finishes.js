import * as THREE from "three";

// Wedge finishes. Holo and sparkle patch three's PBR shader so the effect comes from the angle between the
// surface, the key light and the camera: nothing animates on a timer; it changes only when the wedge moves.
// Patterns live in wedge-local units (the wheel's radius is 2.2), so they turn and scale with the wedge.

const VERT_DECL = `
varying vec2 vLocal;   // wedge-local position
varying vec3 vTanX;    // wedge-local x and y axes in view space
varying vec3 vTanY;`;
const VERT_MAIN = `
vLocal = position.xy;
vTanX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
vTanY = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));`;
const FRAG_DECL = `${VERT_DECL}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash32(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }`;

// Holographic foil: a diffraction grating split into small diamond tiles whose grooves differ by a few degrees.
// A grating splits light by wavelength along its groove direction, so the colour depends on the light+view
// half-vector projected onto it; a slow drift across the surface turns that into rainbow bands, and the tile
// jitter gives the foil its texture. Rotate the wedge and the bands sweep across it.
const HOLO = `
#if NUM_DIR_LIGHTS > 0
{
  vec3 V = normalize(vViewPosition), L = normalize(directionalLights[0].direction);
  vec3 H = L + V;
  vec2 ht = vec2(dot(H, vTanX), dot(H, vTanY));          // half-vector in the wedge's plane
  vec2 d = mat2(0.7071, -0.7071, 0.7071, 0.7071) * vLocal / 0.09;  // 45° grid = diamond tiles
  vec2 cell = floor(d), f = fract(d) - 0.5;
  vec3 r = hash32(cell);
  float a = 0.9 + (r.x - 0.5) * 0.6;                      // groove direction, jittered ±17° per tile
  vec2 g = vec2(cos(a), sin(a));
  float k = dot(ht, g) * 1.8 + dot(vLocal, vec2(0.6, 0.8)) * 0.45 + r.y * 0.06;
  vec3 spectrum = 0.5 + 0.5 * cos(6.28318 * (k + vec3(0.0, 0.33, 0.67)));
  float seam = mix(0.75, 1.0, smoothstep(0.5, 0.45, max(abs(f.x), abs(f.y))));
  float grooves = 0.9 + 0.1 * sin(dot(vLocal, g) * 260.0);
  float facing = 0.6 + 0.4 * pow(max(dot(normal, normalize(H)), 0.0), 4.0);
  outgoingLight += spectrum * (0.8 + 0.2 * r.z) * seam * grooves * facing * directionalLights[0].color * 0.22;
}
#endif
`;

// Glitter: a dense field of flat flakes, each tilted at random like a tiny mirror. A flake flashes only when
// its tilt reflects a light into the camera, so turning the wedge makes different flakes catch.
const SPARKLE = `
#if NUM_DIR_LIGHTS > 0
{
  vec3 V = normalize(vViewPosition);
  vec2 q = vLocal / 0.028;
  vec2 cell = floor(q), f = fract(q) - 0.5;
  vec3 r = hash32(cell);
  float flake = smoothstep(0.42, 0.25, length(f - (r.xy - 0.5) * 0.35));
  float th = r.z * 6.28318, tilt = 0.2 + 0.55 * hash12(cell + 17.0);
  vec3 n = normalize(vTanX * cos(th) * tilt + vTanY * sin(th) * tilt + normal);
  // the key light plus two fixed studio lights (view space) so more flakes get a chance to catch
  vec3 L1 = normalize(directionalLights[0].direction);
  vec3 L2 = normalize(vec3(0.6, -0.35, 1.0)), L3 = normalize(vec3(-0.5, -0.6, 1.0));
  vec3 H1 = normalize(L1 + V);
  float glint = pow(max(dot(n, H1), 0.0), 900.0)
              + pow(max(dot(n, normalize(L2 + V)), 0.0), 900.0) * 0.5
              + pow(max(dot(n, normalize(L3 + V)), 0.0), 900.0) * 0.4;
  float shimmer = pow(max(dot(n, H1), 0.0), 40.0);  // broad, colour-tinted: the metallic grain between glints
  outgoingLight *= 1.0 + (hash12(cell + 3.0) - 0.5) * 0.25 * flake;
  outgoingLight += flake * directionalLights[0].color * (glint * vec3(1.0, 0.96, 0.88) * 6.0 + shimmer * diffuseColor.rgb * 0.5);
}
#endif
`;

function patch(material, effect, key) {
  material.customProgramCacheKey = () => key; // both patches share onBeforeCompile's source, which is three's default key
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>${VERT_DECL}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>${FRAG_DECL}`)
      .replace("#include <opaque_fragment>", `${effect}#include <opaque_fragment>`);
  };
  return material;
}

export const makeFinishes = (map) => ({
  solid: new THREE.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.05 }),
  holo: patch(new THREE.MeshPhysicalMaterial({ map, roughness: 0.25, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }), HOLO, "holo"),
  sparkle: patch(new THREE.MeshPhysicalMaterial({ map, roughness: 0.55, metalness: 0.2, clearcoat: 0.25, clearcoatRoughness: 0.45 }), SPARKLE, "sparkle"),
});
