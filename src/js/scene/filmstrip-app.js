import { Camera, Plane, Renderer, Transform } from "ogl";
import {
  CAMERA_CONFIG,
  FILMSTRIP_IMAGES,
  GEOMETRY_CONFIG,
  RIBBON_CONFIG,
} from "@/js/config/filmstrip-config";
import { FilmstripTile } from "@/js/scene/filmstrip-tile";
import { ScrollController } from "@/js/scene/scroll-controller";

const MAX_FRAME_DELTA_SECONDS = 0.05;

export class FilmstripApp {
  constructor({ container, onError }) {
    this.container = container;
    this.onError = onError;
    this.tiles = [];
    this.tileSize = 1;
    this.animationFrameId = null;
    this.lastTimestamp = 0;
    this.isContextLost = false;

    this.handleResize = this.handleResize.bind(this);
    this.handleContextLost = this.handleContextLost.bind(this);
    this.handleContextRestored = this.handleContextRestored.bind(this);
    this.renderFrame = this.renderFrame.bind(this);

    this.initRenderer();
    this.initScene();
    this.scrollController = new ScrollController(this.container);
    this.bindEvents();
    this.handleResize();
  }

  initRenderer() {
    this.renderer = new Renderer({
      dpr: Math.min(window.devicePixelRatio || 1, 2),
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });

    if (!this.renderer.gl) {
      throw new Error("WebGL is unavailable in this browser or device.");
    }

    this.gl = this.renderer.gl;
    this.gl.clearColor(1, 1, 1, 1);

    const canvas = this.gl.canvas;
    canvas.classList.add("filmstrip__canvas");
    canvas.setAttribute("aria-hidden", "true");
    this.container.appendChild(canvas);
  }

  initScene() {
    this.camera = new Camera(this.gl, {
      fov: CAMERA_CONFIG.fov,
      near: CAMERA_CONFIG.near,
      far: CAMERA_CONFIG.far,
    });
    this.camera.position.z = CAMERA_CONFIG.positionZ;

    this.scene = new Transform();
    this.sharedGeometry = new Plane(this.gl, {
      width: 1,
      height: 1,
      widthSegments: GEOMETRY_CONFIG.widthSegments,
      heightSegments: GEOMETRY_CONFIG.heightSegments,
    });

    this.tiles = FILMSTRIP_IMAGES.map(
      (imageSrc, index) =>
        new FilmstripTile({
          gl: this.gl,
          geometry: this.sharedGeometry,
          scene: this.scene,
          imageSrc,
          index,
          totalCount: FILMSTRIP_IMAGES.length,
        })
    );
  }

  bindEvents() {
    window.addEventListener("resize", this.handleResize);
    this.gl.canvas.addEventListener("webglcontextlost", this.handleContextLost);
    this.gl.canvas.addEventListener("webglcontextrestored", this.handleContextRestored);
  }

  handleContextLost(event) {
    event.preventDefault();
    this.isContextLost = true;
    this.stop();
    if (this.onError) {
      this.onError("WebGL context was lost. Reload the page to restore the filmstrip.");
    }
  }

  handleContextRestored() {
    this.isContextLost = false;
    this.start();
  }

  handleResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.renderer.setSize(width, height);
    this.camera.perspective({ aspect: width / Math.max(height, 1) });

    const fovRadians = (this.camera.fov * Math.PI) / 180;
    const viewportHeight = 2 * Math.tan(fovRadians / 2) * this.camera.position.z;
    const viewportWidth = viewportHeight * this.camera.aspect;

    this.tileSize = Math.min(
      viewportHeight * RIBBON_CONFIG.heightRatio,
      viewportWidth * RIBBON_CONFIG.maxWidthRatio
    );
    const halfViewport = [viewportWidth * 0.5, viewportHeight * 0.5];

    for (const tile of this.tiles) {
      tile.setLayout({ tileSize: this.tileSize, halfViewport });
    }
  }

  async loadAssets() {
    const results = await Promise.allSettled(
      this.tiles.map((tile) => tile.loadImage())
    );
    const failed = results.filter((entry) => entry.status === "rejected");

    if (failed.length === this.tiles.length) {
      throw new Error("Unable to load filmstrip images. Please check network or asset paths.");
    }

    return {
      loadedCount: this.tiles.length - failed.length,
      failedCount: failed.length,
    };
  }

  get canvas() {
    return this.gl.canvas;
  }

  start() {
    if (this.animationFrameId !== null || this.isContextLost) {
      return;
    }

    this.lastTimestamp = performance.now();
    this.animationFrameId = window.requestAnimationFrame(this.renderFrame);
  }

  stop() {
    if (this.animationFrameId !== null) {
      window.cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  renderFrame(timestamp) {
    if (this.isContextLost) {
      return;
    }

    const deltaSeconds = Math.min(
      (timestamp - this.lastTimestamp) / 1000,
      MAX_FRAME_DELTA_SECONDS
    );
    this.lastTimestamp = timestamp;

    const { position, velocity } = this.scrollController.update(deltaSeconds);

    for (const tile of this.tiles) {
      tile.update({
        scrollPosition: position,
        velocity,
        tileSize: this.tileSize,
      });
    }

    this.renderer.render({ scene: this.scene, camera: this.camera });
    this.animationFrameId = window.requestAnimationFrame(this.renderFrame);
  }

  destroy() {
    this.stop();
    window.removeEventListener("resize", this.handleResize);
    this.gl.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    this.gl.canvas.removeEventListener("webglcontextrestored", this.handleContextRestored);
    this.scrollController.destroy();
    this.gl.canvas.remove();
  }
}
