import * as THREE from 'three';

export function createAtmosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(14.5, 8.2, -1.4).normalize() },
      uCoolColor: { value: new THREE.Color('#6FA8E8') },
      uRimHighlight: { value: new THREE.Color('#EAF4FF') },
      uWarmHorizon: { value: new THREE.Color('#E8A660') },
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
        // BackSide atmospheric shell: dot(N, -V) increases inward from the geometric outer silhouette
        float ndv = clamp(dot(vNormalWorld, -viewDir), 0.0, 1.0);
        float shellSpan = 0.255 + uHorizonGlow * 0.095;
        float tNorm = clamp(ndv / shellSpan, 0.0, 1.0);
        // Wide smooth outer feather eliminates any hard neon outline on the outer sphere boundary
        float outerFeather = smoothstep(0.0, 0.40, tNorm);
        float outerGlow = pow(tNorm, 2.8 - uHorizonGlow * 0.75) * outerFeather;

        float sunFacing = dot(vNormalWorld, uSunDir);
        float litArc = smoothstep(-0.22 - uHorizonGlow * 0.14, 0.58, sunFacing);
        float brightRim = smoothstep(0.24, 0.88, sunFacing);

        vec3 ch1Rim = mix(uCoolColor * 0.22, uCoolColor * 1.02, litArc);
        ch1Rim = mix(ch1Rim, uRimHighlight, brightRim * 0.58);

        // Ch 02 deep cobalt-sapphire atmospheric scatter blending softly into warm solar horizon scatter
        float horizonWrap = smoothstep(-0.75, 0.35, vNormalWorld.y);
        vec3 deepSapphire = vec3(0.025, 0.14, 0.68);
        vec3 vividCerulean = vec3(0.11, 0.44, 0.92);
        vec3 softLimb = vec3(0.42, 0.72, 0.98);
        vec3 ch2Rim = mix(deepSapphire, vividCerulean, smoothstep(0.12, 0.68, outerGlow));
        ch2Rim = mix(ch2Rim, softLimb, pow(outerGlow, 2.2) * 0.44);
        // Forward-scattered golden-amber warmth on the horizon arc closest to the distant sun
        float solarWarmArc = pow(clamp(sunFacing * 0.5 + 0.5, 0.0, 1.0), 3.4) * brightRim;
        ch2Rim = mix(ch2Rim, uWarmHorizon, solarWarmArc * 0.38);

        vec3 color = mix(ch1Rim, ch2Rim, uHorizonGlow);
        float ch1Alpha = outerGlow * (0.07 + 0.93 * litArc) * 0.38;
        float ch2Alpha = pow(outerGlow, 1.15) * (0.32 + 0.68 * horizonWrap) * 0.88;
        float alpha = mix(ch1Alpha, ch2Alpha, uHorizonGlow) * uOpacity;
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
      uWarmHorizon: { value: new THREE.Color('#E8A660') },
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
        float ndv = clamp(dot(vNormalWorld, viewDir), 0.0, 1.0);
        // Wide inner feather blends limb scatter gently into the planet cloud deck with zero crisp edge line
        float edgeFeather = smoothstep(0.0, 0.42, ndv);
        float fresnelCh1 = pow(1.0 - ndv, 4.6) * edgeFeather;
        float fresnelCh2 = pow(1.0 - ndv, 2.8) * edgeFeather;
        float fresnel = mix(fresnelCh1, fresnelCh2, uHorizonGlow);

        float sunFacing = dot(vNormalWorld, uSunDir);
        float litArc = smoothstep(-0.22, 0.60, sunFacing);
        float brightRim = smoothstep(0.24, 0.88, sunFacing);

        vec3 ch1Scatter = mix(uCoolColor * 0.24, uCoolColor * 0.92, litArc);
        ch1Scatter = mix(ch1Scatter, uRimHighlight, brightRim * 0.55);

        float upperArc = smoothstep(-0.08, 0.62, vNormalWorld.y);
        vec3 deepCobalt = vec3(0.02, 0.14, 0.65);
        vec3 brightAzure = vec3(0.14, 0.50, 0.96);
        vec3 ch2Scatter = mix(deepCobalt, brightAzure, smoothstep(0.16, 0.80, fresnel));
        float solarWarmArc = pow(clamp(sunFacing * 0.5 + 0.5, 0.0, 1.0), 3.0) * brightRim;
        ch2Scatter = mix(ch2Scatter, uWarmHorizon, solarWarmArc * 0.34);

        vec3 color = mix(ch1Scatter, ch2Scatter, uHorizonGlow);
        float ch1Alpha = fresnel * (0.06 + 0.94 * litArc) * 0.26;
        float ch2Alpha = fresnel * (0.14 + 0.86 * upperArc) * 0.58;
        float alpha = mix(ch1Alpha, ch2Alpha, uHorizonGlow) * uOpacity;
        gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.82));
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
      uBaseColor: { value: new THREE.Color('#516F91') },
      uActiveColor: { value: new THREE.Color('#DF8D3A') },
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

        float ring1 = smoothstep(0.045, 0.0, abs(dist - fract(uTime * 0.30)));
        float ring2 = smoothstep(0.04, 0.0, abs(dist - fract(uTime * 0.30 + 0.5)));
        float staticRing = smoothstep(0.025, 0.0, abs(dist - 0.80));

        float fadeEdge = smoothstep(1.0, 0.52, dist) * smoothstep(0.18, 0.36, dist);
        float intensity = (staticRing * 0.24 + (ring1 + ring2) * (0.12 + uActivation * 0.95)) * fadeEdge;

        vec3 col = mix(uBaseColor, uActiveColor, uActivation);
        gl_FragColor = vec4(col * 1.15, intensity * uOpacity * (0.18 + 0.62 * uActivation));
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
      uColor: { value: new THREE.Color('#E09545') },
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
        float verticalFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float viewDot = abs(dot(normalize(-vViewPos), vNormalView));
        float softCore = pow(viewDot, 2.0);
        float shimmer = 0.84 + 0.16 * sin(vUv.y * 20.0 - uTime * 4.0);

        float alpha = verticalFade * softCore * shimmer * uActivation * uOpacity * 0.42;
        gl_FragColor = vec4(uColor * 1.25, alpha);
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
      uDeepBlue: { value: new THREE.Color('#132238') },
      uStarMist: { value: new THREE.Color('#274368') },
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
        float alpha = clamp((r1 * 0.24 * wave + r2 * 0.18) * mask * uOpacity, 0.0, 0.3);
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
      uCoreColor: { value: new THREE.Color('#FFF5E2') },
      uCoronaColor: { value: new THREE.Color('#D17B34') },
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
        float edgeFade = smoothstep(1.0, 0.22, d);
        // Crisp tiny solar core surrounded by exponential Mie atmospheric scattering haze
        float core = smoothstep(0.082, 0.015, d);
        float innerGlow = exp(-d * 5.6) * 0.86 * edgeFade;
        float midScatter = exp(-d * 2.55) * 0.44 * edgeFade;
        float outerAtmosphere = exp(-d * 1.25) * 0.24 * edgeFade;
        float anamorphicStreak =
          exp(-abs(delta.y) * 11.0) * exp(-abs(delta.x) * 1.35) * 0.30 * edgeFade * uHorizonStreak;

        vec3 col =
          uCoreColor * (core * 1.02 + innerGlow * 0.46) +
          uCoronaColor * (innerGlow * 0.58 + midScatter + outerAtmosphere + anamorphicStreak);
        float alpha = clamp((core + innerGlow + midScatter + outerAtmosphere + anamorphicStreak) * uIntensity, 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

/**
 * Unified Celestial & Atmospheric Sky Dome shader.
 * Renders:
 * - Ch 01-02: Deep obsidian-charcoal space with subtle midnight horizon depth (zero stretched wallpaper or nebula clutter).
 * - Ch 03-05: Deep nocturnal slate zenith fading into atmospheric horizon mist + subtle solar azimuth scatter.
 * - Ch 06: Sophisticated multi-band twilight-to-amber dawn horizon gradient synchronized with scene.fog.
 */
export function createDeepSpaceSkyboxMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uZenithColor: { value: new THREE.Color('#020306') },
      uMidSkyColor: { value: new THREE.Color('#050810') },
      uHorizonColor: { value: new THREE.Color('#080E18') },
      uSunDir: { value: new THREE.Vector3(0.3, 0.15, -0.9).normalize() },
      uSunGlowColor: { value: new THREE.Color('#C77A3A') },
      uSunGlowStrength: { value: 0.0 },
      uHorizonBandHeight: { value: 0.28 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vRayDir;
      void main() {
        vRayDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlowColor;
      uniform float uSunGlowStrength;
      uniform float uHorizonBandHeight;
      uniform float uOpacity;

      varying vec3 vRayDir;

      void main() {
        vec3 d = normalize(vRayDir);
        float elev = clamp(d.y, -0.35, 1.0);
        float horizonProx = clamp(1.0 - max(elev, 0.0) / max(0.08, uHorizonBandHeight), 0.0, 1.0);

        // Smooth 3-stop vertical sky gradient (zenith -> mid twilight -> horizon haze)
        vec3 baseSky = mix(uMidSkyColor, uZenithColor, smoothstep(0.10, 0.65, max(elev, 0.0)));
        vec3 skyGrad = mix(baseSky, uHorizonColor, pow(horizonProx, 1.85));

        // Localized Mie solar atmospheric scattering anchored tightly along the sun horizon azimuth
        float sunDot = clamp(dot(d, normalize(uSunDir)), 0.0, 1.0);
        float horizonMask = 0.14 + 0.86 * pow(horizonProx, 1.6);
        float wideScatter = pow(sunDot, 14.0) * horizonMask;
        float tightScatter = pow(sunDot, 46.0) * (0.35 + 0.65 * horizonProx);
        vec3 sunAtmo = uSunGlowColor * (wideScatter * 0.34 + tightScatter * 0.62) * uSunGlowStrength;

        vec3 finalColor = (skyGrad + sunAtmo) * uOpacity;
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
