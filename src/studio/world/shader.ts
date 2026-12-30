/**
 * The world stage is one full-screen fragment shader that ray-traces the
 * scene analytically: a textured planet, a ring system in its equatorial
 * plane, single-scattering atmosphere, the Sun and a star field.
 *
 * Because everything is traced per pixel from the real camera position, the
 * same code draws the planet from orbit and the sky from the ground: the
 * rings seen from the surface have the right arc for the latitude, carry the
 * planet's shadow at night, and throw their own shadow on the winter
 * hemisphere. Nothing is composited from separate "space" and "sky" looks.
 */
export const VERTEX_SHADER = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform vec2 uResolution;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform float uTanHalfFov;
uniform float uShift;

uniform vec3 uSun;
uniform float uSpin;
uniform float uCloudSpin;

uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uWater;
uniform sampler2D uClouds;
uniform sampler2D uRing;

uniform float uRingInner;
uniform float uRingOuter;
uniform float uRingOpacity;
uniform float uExposure;
uniform float uNightLights;
uniform float uCloudAmount;
uniform float uStars;
uniform float uScaleHeight;
uniform float uAir;
uniform float uSkin;
uniform vec3 uMoonPos;
uniform float uMoonRadius;
uniform vec3 uTint;
uniform float uContrast;
uniform float uSaturation;
uniform float uAurora;
uniform float uAuroraSpread;
uniform vec3 uMagPole;
uniform float uTime;

const float PI = 3.14159265359;
const float SUN_INTENSITY = 22.0;
const float EARTH_RADIUS_M = 6.371e6;
const float REAL_SCALE_HEIGHT = 8000.0 / 6.371e6;

vec3 rotY(vec3 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
}

vec2 sphere(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - r * r;
  float h = b * b - c;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x),
        mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x),
        mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float a = 0.5;
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    sum += a * vnoise(p);
    p = p * 2.03 + 7.1;
    a *= 0.5;
  }
  return sum;
}

// A banded gas giant in the manner of Saturn: pale gold belts sheared by
// zonal winds, a cooler haze towards the poles. Entirely procedural.
vec3 gasGiant(vec3 n) {
  float lat = asin(clamp(n.y, -1.0, 1.0));
  float swirl = fbm(vec3(n.x * 3.0, n.y * 22.0, n.z * 3.0)) - 0.5;
  float fine = fbm(vec3(n.x * 9.0, n.y * 70.0, n.z * 9.0)) - 0.5;
  float b = lat * 13.0 + swirl * 1.6;
  float belts = 0.5 + 0.5 * sin(b) * (0.65 + 0.35 * sin(b * 2.7 + 1.3));
  vec3 zone = vec3(0.93, 0.84, 0.62);
  vec3 belt = vec3(0.74, 0.6, 0.38);
  vec3 col = mix(belt, zone, clamp(belts + fine * 0.5, 0.0, 1.0));
  col = mix(col, vec3(0.62, 0.66, 0.6), smoothstep(0.9, 1.45, abs(lat)));
  return col * col;
}

// Equirectangular lookup without the mip seam at the date line.
vec2 equirect(vec3 n) {
  float u = atan(-n.z, n.x) / (2.0 * PI) + 0.5;
  float v = 0.5 - asin(clamp(n.y, -1.0, 1.0)) / PI;
  return vec2(u, v);
}

vec4 sampleGlobe(sampler2D tex, vec2 uv) {
  vec2 alt = vec2(fract(uv.x + 0.5) - 0.5, uv.y);
  vec2 dx = fwidth(uv.x) < fwidth(alt.x) ? dFdx(uv) : dFdx(alt);
  vec2 dy = fwidth(uv.x) < fwidth(alt.x) ? dFdy(uv) : dFdy(alt);
  return textureGrad(tex, uv, dx, dy);
}

vec3 starField(vec3 d) {
  vec3 col = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float density = layer == 0 ? 150.0 : 330.0;
    vec3 p = d * density;
    vec3 cell = floor(p);
    vec3 f = fract(p) - 0.5;
    float h = hash13(cell + float(layer) * 17.0);
    float cut = layer == 0 ? 0.972 : 0.94;
    if (h > cut) {
      vec3 offset = vec3(hash13(cell + 1.7), hash13(cell + 5.3), hash13(cell + 9.1)) - 0.5;
      float dist = length(f - offset * 0.6);
      float mag = (h - cut) / (1.0 - cut);
      float size = layer == 0 ? 0.2 : 0.26;
      float glow = smoothstep(size, 0.0, dist);
      float temp = hash13(cell + 3.3);
      vec3 tint = mix(vec3(1.0, 0.82, 0.66), vec3(0.72, 0.84, 1.0), temp);
      col += tint * glow * glow * (0.12 + mag * mag * (layer == 0 ? 2.6 : 0.5));
    }
  }
  return col;
}

vec4 ringProfile(float r) {
  float u = (r - uRingInner) / (uRingOuter - uRingInner);
  if (u <= 0.0 || u >= 1.0) return vec4(0.0);
  return texture(uRing, vec2(u, 0.5));
}

// Light reaching a surface point after passing through the ring plane.
float ringShadow(vec3 p) {
  if (uRingOpacity <= 0.0 || abs(uSun.y) < 1e-4) return 1.0;
  float s = -p.y / uSun.y;
  if (s <= 0.0) return 1.0;
  vec3 q = p + uSun * s;
  float tau = ringProfile(length(q.xz)).a * 2.4 * uRingOpacity;
  return exp(-tau / max(abs(uSun.y), 0.05));
}

// Single scattering along the view ray. Returns in-scattered light and the
// transmittance of whatever lies behind.
vec3 atmosphere(vec3 ro, vec3 rd, float tMax, out vec3 transmittance) {
  transmittance = vec3(1.0);
  float hr = uScaleHeight;
  float hm = hr * 0.15;
  float top = 1.0 + hr * 9.0;
  vec2 hit = sphere(ro, rd, top);
  if (hit.y <= 0.0) return vec3(0.0);
  float t0 = max(hit.x, 0.0);
  float t1 = min(hit.y, tMax);
  if (t1 <= t0) return vec3(0.0);

  // Keep the vertical optical depth physical when the shell is thickened.
  float k = REAL_SCALE_HEIGHT / hr;
  vec3 betaR = vec3(5.8e-6, 13.5e-6, 33.1e-6) * EARTH_RADIUS_M * k;
  float betaM = 21e-6 * EARTH_RADIUS_M * k;

  const int STEPS = 16;
  const int LIGHT_STEPS = 4;
  float ds = (t1 - t0) / float(STEPS);
  float odR = 0.0;
  float odM = 0.0;
  vec3 sumR = vec3(0.0);
  vec3 sumM = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = ro + rd * (t0 + (float(i) + 0.5) * ds);
    float h = max(length(p) - 1.0, 0.0);
    float dR = exp(-h / hr) * ds;
    float dM = exp(-h / hm) * ds;
    odR += dR;
    odM += dM;

    vec2 ground = sphere(p, uSun, 0.9995);
    if (ground.x > 0.0) continue;
    vec2 exit = sphere(p, uSun, top);
    float dl = exit.y / float(LIGHT_STEPS);
    float lR = 0.0;
    float lM = 0.0;
    for (int j = 0; j < LIGHT_STEPS; j++) {
      vec3 q = p + uSun * ((float(j) + 0.5) * dl);
      float hq = max(length(q) - 1.0, 0.0);
      lR += exp(-hq / hr) * dl;
      lM += exp(-hq / hm) * dl;
    }
    vec3 tau = betaR * (odR + lR) + betaM * 1.1 * (odM + lM);
    vec3 attenuation = exp(-tau) * ringShadow(p);
    sumR += attenuation * dR;
    sumM += attenuation * dM;
  }
  float mu = dot(rd, uSun);
  float phaseR = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
  float g = 0.76;
  float phaseM = 3.0 / (8.0 * PI) * ((1.0 - g * g) * (1.0 + mu * mu)) /
    ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  transmittance = exp(-(betaR * odR + betaM * 1.1 * odM));
  return SUN_INTENSITY * (sumR * betaR * phaseR + sumM * betaM * phaseM);
}

// Aurora: light emitted between about 100 and 350 km. With an ordered field
// the particles are funnelled into ovals around the magnetic poles; without
// one (uAuroraSpread = 1) there is nothing to funnel them, and what remains
// is a faint, patchy glow at any latitude. Marched through the thin shell.
vec3 aurora(vec3 ro, vec3 rd, float tMax) {
  const float R0 = 1.016;
  const float R1 = 1.056;
  vec2 outer = sphere(ro, rd, R1);
  if (outer.y <= 0.0) return vec3(0.0);
  float t0 = max(outer.x, 0.0);
  float t1 = min(outer.y, tMax);
  if (t1 <= t0) return vec3(0.0);
  vec3 e1 = normalize(cross(uMagPole, vec3(0.31, 0.2, 0.93)));
  vec3 e2 = cross(uMagPole, e1);
  const int STEPS = 18;
  float ds = (t1 - t0) / float(STEPS);
  float jitter = hash13(vec3(gl_FragCoord.xy, 7.0));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = ro + rd * (t0 + (float(i) + jitter) * ds);
    float r = length(p);
    if (r < R0 || r > R1) continue;
    vec3 n = p / r;
    float h = (r - R0) / (R1 - R0);
    float mlat = degrees(asin(clamp(dot(n, uMagPole), -1.0, 1.0)));
    float mlon = atan(dot(n, e2), dot(n, e1));
    // Ovals: a band near 67 degrees of magnetic latitude, wavering.
    float wave = 1.5 * sin(mlon * 3.0 + uTime * 0.13) + 0.8 * sin(mlon * 7.0 - uTime * 0.21);
    float band = exp(-pow((abs(mlat) - 67.0 - wave) / 2.3, 2.0));
    float rays = fbm(vec3(mlon * 46.0 + uTime * 0.35, abs(mlat) * 0.9, uTime * 0.12));
    float oval = band * (0.35 + 1.5 * rays * rays);
    // Diffuse: broad, slow patches everywhere.
    float patches = fbm(n * 3.2 + vec3(0.0, uTime * 0.035, uTime * 0.02));
    float fine = fbm(n * 11.0 - vec3(uTime * 0.05, 0.0, 0.0));
    float diffuse = smoothstep(0.46, 0.8, patches) * (0.45 + 0.9 * fine) * 0.16;
    float amount = mix(oval, diffuse, uAuroraSpread);
    // Green oxygen line low down, red above; the diffuse glow is redder.
    vec3 low = mix(vec3(0.16, 1.0, 0.42), vec3(0.5, 0.95, 0.5), uAuroraSpread * 0.4);
    vec3 high = vec3(0.95, 0.16, 0.36);
    vec3 tone = mix(low, high, smoothstep(0.3, 1.0, h) * (0.75 + 0.25 * uAuroraSpread));
    float profile = smoothstep(0.0, 0.1, h) * exp(-h * 2.6);
    // Only seen against the dark: daylight drowns it.
    float dark = smoothstep(0.12, -0.12, dot(n, uSun));
    sum += tone * amount * profile * dark * ds;
  }
  return sum * uAurora * 150.0;
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec3 rd = normalize(
    uCamFwd + uCamRight * vUv.x * aspect * uTanHalfFov + uCamUp * (vUv.y - uShift) * uTanHalfFov
  );
  vec3 ro = uCamPos;

  vec2 planet = sphere(ro, rd, 1.0);
  bool hitPlanet = planet.x > 0.0;
  float tPlanet = hitPlanet ? planet.x : 1e9;

  // --- Background: stars and the Sun --------------------------------------
  vec3 col = vec3(0.0);
  if (!hitPlanet) {
    col = starField(rd) * uStars;
    float sunDot = dot(rd, uSun);
    col += SUN_INTENSITY * 60.0 * smoothstep(0.99994, 0.99998, sunDot);
    col += SUN_INTENSITY * 0.9 * pow(max(sunDot, 0.0), 2200.0);
    col += SUN_INTENSITY * 0.05 * pow(max(sunDot, 0.0), 90.0);
  }

  // --- Rings ----------------------------------------------------------------
  vec3 ringColor = vec3(0.0);
  float ringAlpha = 0.0;
  float tRing = -1.0;
  if (uRingOpacity > 0.0 && abs(rd.y) > 1e-5) {
    float t = -ro.y / rd.y;
    if (t > 0.0 && t < tPlanet) {
      vec3 q = ro + rd * t;
      vec4 profile = ringProfile(length(q.xz));
      float tau = profile.a * 2.4 * uRingOpacity;
      if (tau > 0.0005) {
        tRing = t;
        float muV = max(abs(rd.y), 0.03);
        float muS = max(abs(uSun.y), 0.03);
        ringAlpha = 1.0 - exp(-tau / muV);
        // The planet's shadow falls across the rings.
        float along = dot(q, uSun);
        float miss = length(q - uSun * along);
        float lit = along < 0.0 ? smoothstep(0.985, 1.03, miss) : 1.0;
        // Lit face: light scattered back. Unlit face: light filtering through,
        // so the dense rings go dark and the thin ones glow.
        float reflected = (1.0 - exp(-tau * (1.0 / muS + 1.0 / muV))) * muS / (muS + muV);
        float through = abs(exp(-tau / muS) - exp(-tau / muV)) * muS / max(abs(muS - muV), 0.02);
        // Which face the camera sees changes as the Sun crosses the ring
        // plane. Blend across a few degrees: a hard switch pops in one frame.
        float sunSide = (ro.y >= 0.0 ? 1.0 : -1.0) * uSun.y;
        float brightness = mix(min(through, 1.0) * 0.8, reflected, smoothstep(-0.07, 0.07, sunSide));
        float forward = pow(max(dot(rd, uSun), 0.0), 8.0);
        ringColor = profile.rgb * SUN_INTENSITY * (0.2 * brightness * (1.0 + 1.2 * forward)) * lit
          + profile.rgb * 0.012;
      }
    }
  }

  // --- Planet surface -------------------------------------------------------
  if (hitPlanet) {
    vec3 n = normalize(ro + rd * tPlanet);
    vec3 ne = rotY(n, -uSpin);
    vec2 uv = equirect(ne);
    vec3 albedo = pow(sampleGlobe(uDay, uv).rgb, vec3(2.2));
    float earthness = 1.0 - uSkin;
    float water = sampleGlobe(uWater, uv).r * earthness;
    vec2 cloudUv = vec2(uv.x + uCloudSpin, uv.y);
    float cloud = sampleGlobe(uClouds, cloudUv).r * uCloudAmount * earthness;
    if (uSkin > 0.0) {
      albedo = mix(albedo, gasGiant(ne), uSkin);
    }

    float ndl = dot(n, uSun);
    float day = smoothstep(-0.08, 0.22, ndl);
    vec3 sunTint = mix(vec3(1.0, 0.42, 0.18), vec3(1.0), smoothstep(0.0, 0.4, ndl));
    sunTint = mix(vec3(1.0), sunTint, earthness * uAir);
    float shadow = ringShadow(n);

    albedo = mix(albedo, vec3(0.86), cloud);
    // Limb darkening for the thick gas-giant atmosphere.
    float limb = mix(1.0, pow(max(dot(n, -rd), 0.0), 0.45), uSkin);
    vec3 lit = albedo * max(ndl, 0.0) * sunTint * shadow * limb * SUN_INTENSITY * 0.145;
    // Sun glint on open water.
    vec3 halfway = normalize(uSun - rd);
    float glint = pow(max(dot(n, halfway), 0.0), 90.0) * water * (1.0 - cloud);
    lit += vec3(1.0, 0.93, 0.8) * glint * shadow * SUN_INTENSITY * 0.2 * step(0.0, ndl);

    // City lights, and the glow of sunlit rings in the night sky.
    vec3 nightTex = pow(sampleGlobe(uNight, uv).rgb, vec3(2.2));
    float lights = max(max(nightTex.r, nightTex.g) - 0.035, 0.0);
    vec3 night = vec3(1.0, 0.72, 0.38) * lights * 7.0 * uNightLights * (1.0 - cloud * 0.7) * earthness;
    float ringGlow = uRingOpacity * (1.0 - smoothstep(0.55, 0.95, abs(n.y))) * 0.02;
    night += albedo * vec3(0.62, 0.74, 1.0) * ringGlow;

    col = lit + night * (1.0 - day);
  }

  // --- Atmosphere, with the rings on the correct side of it -------------------
  vec2 shell = sphere(ro, rd, 1.0 + uScaleHeight * 9.0);
  bool ringBehindAir = tRing > 0.0 && !hitPlanet && shell.y > 0.0 && tRing > max(shell.x, 0.0);
  if (ringBehindAir) {
    col = mix(col, ringColor, ringAlpha);
  }
  vec3 transmittance = vec3(1.0);
  vec3 scattered = vec3(0.0);
  if (uAir > 0.0) {
    scattered = atmosphere(ro, rd, tPlanet, transmittance) * uAir;
    transmittance = mix(vec3(1.0), transmittance, uAir);
  }
  col = col * transmittance + scattered;
  if (uAurora > 0.0) {
    col += aurora(ro, rd, tPlanet);
  }
  if (tRing > 0.0 && !ringBehindAir) {
    col = mix(col, ringColor, ringAlpha);
  }

  // --- A moon ---------------------------------------------------------------
  if (uMoonRadius > 0.0) {
    vec2 moon = sphere(ro - uMoonPos, rd, uMoonRadius);
    if (moon.x > 0.0 && moon.x < tPlanet) {
      vec3 p = ro + rd * moon.x;
      vec3 mn = normalize(p - uMoonPos);
      float rock = 0.55 + 0.9 * fbm(mn * 5.0 + 3.0) * fbm(mn * 13.0);
      float crater = smoothstep(0.52, 0.6, vnoise(mn * 9.0)) * 0.25;
      vec2 eclipse = sphere(p, uSun, 1.0);
      float sunlit = eclipse.x > 0.0 ? 0.0 : 1.0;
      vec3 moonCol = vec3(0.62, 0.6, 0.57) * (rock - crater) * max(dot(mn, uSun), 0.0)
        * sunlit * SUN_INTENSITY * 0.05;
      // Earthshine keeps the dark side from vanishing.
      moonCol += vec3(0.05, 0.07, 0.1) * rock * max(dot(mn, -normalize(uMoonPos)), 0.0) * 0.25;
      // Soft edge instead of a stair-stepped limb.
      float edge = smoothstep(0.0, 0.08, dot(mn, -rd));
      vec3 behind = col;
      col = mix(behind, moonCol, edge);
      if (tRing > 0.0 && tRing < moon.x) {
        col = mix(col, ringColor, ringAlpha);
      }
    }
  }

  col = aces(col * uExposure);
  col = aces(col * uExposure);
  col = pow(col, vec3(1.0 / 2.2));
  // Grade: white balance, contrast about mid grey, saturation.
  col *= uTint;
  col = (col - 0.5) * uContrast + 0.5;
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, uSaturation);
  // Break up banding in the dark gradients before the encoder sees them.
  col += (hash13(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0;
  outColor = vec4(col, 1.0);
}`;
