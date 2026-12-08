import { Mesh, Program, Texture } from "ogl";
import vertexShader from "@/js/shaders/filmstrip-vertex.glsl";
import fragmentShader from "@/js/shaders/filmstrip-fragment.glsl";
import { RIBBON_CONFIG } from "@/js/config/filmstrip-config";

export class FilmstripTile {
  constructor({ gl, geometry, scene, imageSrc, index, totalCount }) {
    this.gl = gl;
    this.imageSrc = imageSrc;
    this.index = index;
    this.totalCount = totalCount;

    this.texture = this.createTexture();
    this.program = this.createProgram();
    this.mesh = new Mesh(gl, {
      geometry,
      program: this.program,
      frustumCulled: false,
    });
    this.mesh.setParent(scene);
  }

  createTexture() {
    return new Texture(this.gl, {
      generateMipmaps: true,
      minFilter: this.gl.LINEAR_MIPMAP_LINEAR,
      magFilter: this.gl.LINEAR,
      wrapS: this.gl.CLAMP_TO_EDGE,
      wrapT: this.gl.CLAMP_TO_EDGE,
      anisotropy: 4,
    });
  }

  createProgram() {
    return new Program(this.gl, {
      vertex: vertexShader,
      fragment: fragmentShader,
      cullFace: false,
      transparent: false,
      uniforms: {
        tMap: { value: this.texture },
        uOffset: { value: 0 },
        uTileSize: { value: 1 },
        uHalfViewport: { value: [3.3, 2.07] },
        uCurveStart: { value: RIBBON_CONFIG.curveStart },
        uCurvePower: { value: RIBBON_CONFIG.curvePower },
        uYSweepRatio: { value: RIBBON_CONFIG.ySweepRatio },
        uZRecess: { value: RIBBON_CONFIG.zRecess },
        uXCompression: {
          value: [RIBBON_CONFIG.xLinearLimit, RIBBON_CONFIG.xAsymptoteSpan],
        },
        uTwistRange: {
          value: [RIBBON_CONFIG.twistStart, RIBBON_CONFIG.twistEnd],
        },
        uTwistPower: { value: RIBBON_CONFIG.twistPower },
        uMaxTwistAngle: { value: RIBBON_CONFIG.maxTwistAngle },
        uVelocity: { value: 0 },
      },
    });
  }

  loadImage() {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        this.texture.image = image;
        resolve(this);
      };
      image.onerror = () => {
        reject(new Error(`Failed to load filmstrip image at ${this.imageSrc}`));
      };
      image.src = this.imageSrc;
    });
  }

  setLayout({ tileSize, halfViewport }) {
    this.program.uniforms.uTileSize.value = tileSize;
    this.program.uniforms.uHalfViewport.value = halfViewport;
  }

  update({ scrollPosition, velocity, tileSize }) {
    const halfCount = this.totalCount / 2;
    const rawOffset = this.index - scrollPosition;
    const wrappedTiles =
      ((((rawOffset + halfCount) % this.totalCount) + this.totalCount) %
        this.totalCount) -
      halfCount;

    this.program.uniforms.uOffset.value = wrappedTiles * tileSize;
    this.program.uniforms.uVelocity.value = velocity;
  }
}
