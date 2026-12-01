import * as THREE from 'three';

export function createAtmosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      // Aligned with restored upper-right three-quarter directional starlight (14.5, 8.2, -1.4)
      uSunDir: { value: new THREE.Vector3(14.5, 8.2, -1.4).normalize() },
      uCoolColor: { value: new THREE.Color('#6FA8E8') },
      uRimHighlight: { value: new THREE.Color('#EAF4FF') },
      uWarmHorizon: { value: new THREE.Color('#F6BD7A') },
      uHorizonGlow: { value: 0.0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uCoolColor;
      uniform vec3 uRimHighlight;
      uniform vec3 uWarmHorizon;
      uniform float uHorizonGlow;
      uniform float uOpacity;

      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Tight BackSide shell (3.31 vs 3.20 planet radius): dot(N, -V) peaks ~0.256 at the limb
        float ndv = clamp(dot(vNormalWorld, -viewDir), 0.0, 1.0);
        float outerGlow = pow(clamp(ndv / (0.265 + uHorizonGlow * 0.06), 0.0, 1.0), 3.1 - uHorizonGlow * 0.55);

        float sunFacing = dot(vNormalWorld, uSunDir);
        float litArc = smoothstep(-0.22 - uHorizonGlow * 0.14, 0.58, sunFacing);
        float brightRim = smoothstep(0.24, 0.88, sunFacing);

        vec3 coolRim = mix(uCoolColor * 0.26, vec3(0.32, 0.64, 1.0) * (1.12 + uHorizonGlow * 0.42), litArc);
        // Add subtle continuous orbital blue veil across the upper limb even near terminator
        vec3 horizonScattering = vec3(0.30, 0.62, 1.0) * uHorizonGlow * 0.38;
        vec3 color = mix(coolRim, uRimHighlight, brightRim * 0.68) + horizonScattering;
        color = mix(color, uWarmHorizon, brightRim * uHorizonGlow * 0.46);

        float baseGain = 0.36 + uHorizonGlow * 0.56;
        float arcEnvelope = mix(0.07 + 0.93 * litArc, 0.34 + 0.66 * litArc, uHorizonGlow);
        float alpha = outerGlow * arcEnvelope * baseGain * uOpacity;
        gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.92));
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

export function createAtmosphereLimbMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(14.5, 8.2, -1.4).normalize() },
      uCoolColor: { value: new THREE.Color('#6FA8E8') },
      uRimHighlight: { value: new THREE.Color('#EAF4FF') },
      uWarmHorizon: { value: new THREE.Color('#F6BD7A') },
      uHorizonGlow: { value: 0.0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uCoolColor;
      uniform vec3 uRimHighlight;
      uniform vec3 uWarmHorizon;
      uniform float uHorizonGlow;
      uniform float uOpacity;

      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - clamp(dot(vNormalWorld, viewDir), 0.0, 1.0), 5.2 - uHorizonGlow * 1.85);

        float sunFacing = dot(vNormalWorld, uSunDir);
        float litArc = smoothstep(-0.22 - uHorizonGlow * 0.25, 0.58, sunFacing);
        float brightRim = smoothstep(0.24, 0.88, sunFacing);

        vec3 coolScatter = mix(uCoolColor * 0.28, vec3(0.32, 0.65, 1.0) * (1.0 + uHorizonGlow * 0.45), litArc);
        vec3 color = mix(coolScatter, uRimHighlight, brightRim * 0.62);
        color = mix(color, uWarmHorizon, brightRim * uHorizonGlow * 0.36);

        float baseGain = 0.22 + uHorizonGlow * 0.48;
        float arcEnvelope = mix(0.06 + 0.94 * litArc, 0.36 + 0.64 * litArc, uHorizonGlow);
        float alpha = fresnel * arcEnvelope * baseGain * uOpacity;
        gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.88));
      }
    `,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

export function createArtifactPulseMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uActivation: { value: 0 },
      uOpacity: { value: 1 },
      uBaseColor: { value: new THREE.Color('#6F96BE') },
      uActiveColor: { value: new THREE.Color('#E39645') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uActivation;
      uniform float uOpacity;
      uniform vec3 uBaseColor;
      uniform vec3 uActiveColor;

      varying vec2 vUv;

      void main() {
        vec2 centered = vUv - 0.5;
        float dist = length(centered) * 2.0;

        float ring1 = smoothstep(0.06, 0.0, abs(dist - fract(uTime * 0.35)));
        float ring2 = smoothstep(0.05, 0.0, abs(dist - fract(uTime * 0.35 + 0.5)));
        float staticRing = smoothstep(0.035, 0.0, abs(dist - 0.78));

        float fadeEdge = smoothstep(1.0, 0.5, dist) * smoothstep(0.12, 0.3, dist);
        float intensity = (staticRing * 0.35 + (ring1 + ring2) * (0.25 + uActivation * 1.1)) * fadeEdge;

        vec3 col = mix(uBaseColor, uActiveColor, uActivation);
        gl_FragColor = vec4(col * 1.4, intensity * uOpacity * (0.35 + 0.65 * uActivation));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createLightBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uActivation: { value: 0 },
      uOpacity: { value: 1 },
      uColor: { value: new THREE.Color('#E6A154') },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uActivation;
      uniform float uOpacity;
      uniform vec3 uColor;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        float verticalFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.1, vUv.y);
        float viewDot = abs(dot(normalize(-vViewPos), vNormalView));
        float softCore = pow(viewDot, 1.8);
        float shimmer = 0.8 + 0.2 * sin(vUv.y * 24.0 - uTime * 4.5);

        float alpha = verticalFade * softCore * shimmer * uActivation * uOpacity * 0.55;
        gl_FragColor = vec4(uColor * 1.35, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createPlanetaryRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 1.0 },
      uInnerColor: { value: new THREE.Color('#7394B8') },
      uOuterColor: { value: new THREE.Color('#B7C5D6') },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      varying vec3 vLocalPos;

      void main() {
        float r = length(vLocalPos.xy);
        float t = clamp((r - 4.15) / 1.15, 0.0, 1.0);
        float edgeFade = smoothstep(0.0, 0.22, t) * smoothstep(1.0, 0.78, t);
        // Delicate hairline orbital arc with subtle inner/outer division
        float hairline = smoothstep(0.06, 0.0, abs(t - 0.34)) * 0.7 +
                         smoothstep(0.04, 0.0, abs(t - 0.72)) * 0.45;
        float veil = edgeFade * 0.22;

        vec3 col = mix(uInnerColor, uOuterColor, t * 0.7);
        float alpha = (veil + hairline * edgeFade) * 0.11 * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
}

export function createCosmicNebulaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 1.0 },
      uDeepBlue: { value: new THREE.Color('#1B304D') },
      uStarMist: { value: new THREE.Color('#355A8A') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uDeepBlue;
      uniform vec3 uStarMist;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv - vec2(0.58, 0.56);
        float r1 = exp(-dot(p * vec2(1.1, 1.6), p * vec2(1.1, 1.6)) * 4.2);
        vec2 p2 = vUv - vec2(0.73, 0.69);
        float r2 = exp(-dot(p2, p2) * 16.0);

        float wave = 0.74 + 0.26 * sin(vUv.x * 7.5 + vUv.y * 5.2) * cos(vUv.y * 6.0 - vUv.x * 3.1);
        float mask = smoothstep(0.0, 0.45, vUv.x) * smoothstep(1.0, 0.55, vUv.x) *
                     smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.55, vUv.y);

        vec3 col = uDeepBlue * (r1 * wave * 0.95) + uStarMist * (r2 * 0.85);
        float alpha = clamp((r1 * 0.36 * wave + r2 * 0.28) * mask * uOpacity, 0.0, 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

export function createHorizonSunMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uIntensity: { value: 0 },
      uHorizonStreak: { value: 0 },
      uCoreColor: { value: new THREE.Color('#FFF4DE') },
      uCoronaColor: { value: new THREE.Color('#D98A3C') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uIntensity;
      uniform float uHorizonStreak;
      uniform vec3 uCoreColor;
      uniform vec3 uCoronaColor;
      varying vec2 vUv;

      void main() {
        vec2 delta = (vUv - 0.5) * 2.0;
        float d = length(delta);
        float edgeFade = smoothstep(1.0, 0.24, d);
        float core = smoothstep(0.24, 0.08, d);
        float innerGlow = exp(-d * 3.4) * 1.05 * edgeFade;
        float outerCorona = exp(-d * 1.45) * 0.68 * edgeFade;
        float anamorphicStreak =
          exp(-abs(delta.y) * 16.0) * exp(-abs(delta.x) * 2.2) * 0.72 * edgeFade * uHorizonStreak;

        vec3 col = uCoreColor * (core + anamorphicStreak * 0.45) + uCoronaColor * (innerGlow + outerCorona + anamorphicStreak);
        float alpha = clamp((core + innerGlow + outerCorona + anamorphicStreak) * uIntensity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

export function createDeepSpaceSkyboxMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uOpacity: { value: 0.0 },
      uExposure: { value: 1.04 },
      uSkyColor: { value: new THREE.Color(0.003, 0.0038, 0.0058) },
      uAtmoWash: { value: 0.0 },
      uUvSpan: { value: new THREE.Vector2(2.64, 1.76) },
      uUvOffset: { value: new THREE.Vector2(-0.015, -0.125) },
      uDriftAngle: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vRayDir;
      void main() {
        vRayDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform float uExposure;
      uniform vec3 uSkyColor;
      uniform float uAtmoWash;
      uniform vec2 uUvSpan;
      uniform vec2 uUvOffset;
      uniform float uDriftAngle;

      varying vec3 vRayDir;

      void main() {
        vec3 d = normalize(vRayDir);
        float yaw = atan(d.x, -d.z) + uDriftAngle;
        float pitch = asin(clamp(d.y, -1.0, 1.0));

        // Conformal aspect-matched angular mapping (3:2 ratio) with hardware MirroredRepeatWrapping
        vec2 uv = vec2(0.5, 0.5) + vec2(yaw, pitch) / uUvSpan + uUvOffset;
        vec3 texLinear = texture2D(uMap, uv).rgb;

        // Suppress dark JPEG shadow floor while preserving galactic dust & crisp star pinpoints
        vec3 starSignal = max(texLinear - vec3(0.0014), vec3(0.0)) * uExposure;
        // Soften skybox energy beneath Ch 02 cool atmospheric haze while keeping Ch 01 & Ch 03 crisp over sky floor
        vec3 composite = uSkyColor + starSignal * (1.0 - uAtmoWash * 0.68);
        vec3 finalColor = mix(uSkyColor, composite, uOpacity);

        gl_FragColor = vec4(finalColor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
}
