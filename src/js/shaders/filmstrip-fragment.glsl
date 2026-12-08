precision highp float;

uniform sampler2D tMap;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPosition;
varying float vEdgeFactor;

void main() {
  vec4 texColor = texture2D(tMap, vUv);

  vec3 normal = normalize(vNormal);
  if (!gl_FrontFacing) {
    normal = -normal;
  }

  vec3 viewDir = normalize(vViewPosition);
  float facing = clamp(dot(normal, viewDir), 0.0, 1.0);

  // Keep the flat center stage at true editorial color while sculpting
  // the twisted wings and backside with soft studio shading.
  vec3 keyLightDir = normalize(vec3(0.18, 0.32, 0.93));
  float diffuse = clamp(dot(normal, keyLightDir), 0.0, 1.0);

  float frontShade = mix(0.46, 1.0, pow(max(facing, 0.0001), 0.55) * 0.72 + diffuse * 0.28);
  float backAttenuation = gl_FrontFacing ? 1.0 : 0.78;
  float wingShade = mix(1.0, frontShade * backAttenuation, vEdgeFactor);

  vec3 finalColor = texColor.rgb * wingShade;
  gl_FragColor = vec4(finalColor, 1.0);
}
