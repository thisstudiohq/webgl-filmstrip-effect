precision highp float;

attribute vec3 position;
attribute vec2 uv;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;

uniform float uOffset;
uniform float uTileSize;
uniform vec2 uHalfViewport;
uniform float uCurveStart;
uniform float uCurvePower;
uniform float uYSweepRatio;
uniform float uZRecess;
uniform vec2 uXCompression;
uniform vec2 uTwistRange;
uniform float uTwistPower;
uniform float uMaxTwistAngle;
uniform float uVelocity;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPosition;
varying float vEdgeFactor;

float safePow(float base, float exponent) {
  return base <= 0.0 ? 0.0 : pow(base, exponent);
}

// Overflow-safe hyperbolic tangent for GLSL ES 1.00 compatibility.
float stableTanh(float x) {
  float expTerm = exp(-2.0 * abs(x));
  return sign(x) * (1.0 - expTerm) / (1.0 + expTerm);
}

vec3 evaluateRibbonPosition(float s, float crossOffset) {
  float halfW = max(uHalfViewport.x, 0.001);
  float halfH = uHalfViewport.y;

  float u = s / halfW;
  float absU = abs(u);
  float sgn = sign(s);

  float curveExcess = max(0.0, absU - uCurveStart) / max(1.0 - uCurveStart, 0.001);
  float yCenter = -sgn * halfH * uYSweepRatio * safePow(curveExcess, uCurvePower);

  float xLimit = uXCompression.x;
  float xSpan = uXCompression.y;
  float xScaled = absU <= xLimit
    ? absU
    : xLimit + xSpan * stableTanh((absU - xLimit) / xSpan);
  float xCenter = sgn * xScaled * halfW;

  float zCenter = -uZRecess * safePow(min(curveExcess, 2.2), 1.8);

  float twistT = smoothstep(uTwistRange.x, uTwistRange.y, absU);
  float velocityTwist = clamp(uVelocity * 0.06, -0.22, 0.22) * twistT;
  float phi = -sgn * uMaxTwistAngle * safePow(twistT, uTwistPower) + velocityTwist;

  return vec3(
    xCenter,
    yCenter + crossOffset * cos(phi),
    zCenter + crossOffset * sin(phi)
  );
}

void main() {
  float arcS = uOffset + position.x * uTileSize;
  float crossV = position.y * uTileSize;

  vec3 displaced = evaluateRibbonPosition(arcS, crossV);

  // Finite differences on the displaced surface yield the exact normal under both bend and twist.
  float eps = 0.015;
  vec3 dPdS = evaluateRibbonPosition(arcS + eps, crossV) - evaluateRibbonPosition(arcS - eps, crossV);
  vec3 dPdV = evaluateRibbonPosition(arcS, crossV + eps) - evaluateRibbonPosition(arcS, crossV - eps);
  vec3 surfaceNormal = normalize(cross(dPdS, dPdV));

  vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
  vUv = uv;
  vNormal = normalize(normalMatrix * surfaceNormal);
  vViewPosition = -mvPosition.xyz;
  vEdgeFactor = smoothstep(uCurveStart, uTwistRange.y, abs(arcS) / max(uHalfViewport.x, 0.001));

  gl_Position = projectionMatrix * mvPosition;
}
