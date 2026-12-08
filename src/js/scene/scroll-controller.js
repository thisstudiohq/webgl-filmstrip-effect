import normalizeWheel from "normalize-wheel";
import { clamp, lerp } from "@/js/utils/math";
import { SCROLL_CONFIG } from "@/js/config/filmstrip-config";

export class ScrollController {
  constructor(element) {
    this.element = element;
    this.current = 0;
    this.target = 0;
    this.velocity = 0;
    this.isDragging = false;
    this.activePointerId = null;
    this.lastPointerX = 0;
    this.lastPointerY = 0;

    this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.isReducedMotion = this.motionQuery.matches;

    this.handleWheel = this.handleWheel.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleMotionPreferenceChange = this.handleMotionPreferenceChange.bind(this);

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener("wheel", this.handleWheel, { passive: false });
    this.element.addEventListener("pointerdown", this.handlePointerDown);
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerUp);
    window.addEventListener("keydown", this.handleKeyDown);
    this.motionQuery.addEventListener("change", this.handleMotionPreferenceChange);
  }

  handleMotionPreferenceChange(event) {
    this.isReducedMotion = event.matches;
  }

  handleWheel(event) {
    event.preventDefault();
    const { pixelX, pixelY } = normalizeWheel(event);
    const dominantDelta = Math.abs(pixelX) > Math.abs(pixelY) ? pixelX : pixelY;
    this.target += dominantDelta * SCROLL_CONFIG.wheelMultiplier;
  }

  handlePointerDown(event) {
    if (event.button !== 0 && event.pointerType === "mouse") {
      return;
    }

    this.isDragging = true;
    this.activePointerId = event.pointerId;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    this.element.classList.add("is-dragging");
  }

  handlePointerMove(event) {
    if (!this.isDragging || event.pointerId !== this.activePointerId) {
      return;
    }

    const deltaX = event.clientX - this.lastPointerX;
    const deltaY = event.clientY - this.lastPointerY;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;

    const combinedDelta = deltaX - deltaY * 0.35;
    this.target -= combinedDelta * SCROLL_CONFIG.dragMultiplier;
  }

  handlePointerUp(event) {
    if (!this.isDragging || event.pointerId !== this.activePointerId) {
      return;
    }

    this.isDragging = false;
    this.activePointerId = null;
    this.element.classList.remove("is-dragging");
  }

  handleKeyDown(event) {
    if (event.key === "ArrowRight") {
      this.target += SCROLL_CONFIG.keyboardStep;
    } else if (event.key === "ArrowLeft") {
      this.target -= SCROLL_CONFIG.keyboardStep;
    }
  }

  update(deltaSeconds) {
    if (!this.isDragging && !this.isReducedMotion) {
      this.target += SCROLL_CONFIG.autoSpeed * deltaSeconds;
    }

    // Frame-rate independent damping normalized to 60fps.
    const dampingFactor = 1 - Math.pow(1 - SCROLL_CONFIG.damping, deltaSeconds * 60);
    const previous = this.current;
    this.current = lerp(this.current, this.target, dampingFactor);

    const safeDelta = Math.max(deltaSeconds, 0.001);
    const rawVelocity = (this.current - previous) / safeDelta;
    this.velocity = clamp(
      -SCROLL_CONFIG.maxVelocityInfluence,
      SCROLL_CONFIG.maxVelocityInfluence,
      rawVelocity - (this.isReducedMotion ? 0 : SCROLL_CONFIG.autoSpeed)
    );

    return {
      position: this.current,
      velocity: this.velocity,
    };
  }

  destroy() {
    window.removeEventListener("wheel", this.handleWheel);
    this.element.removeEventListener("pointerdown", this.handlePointerDown);
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerUp);
    window.removeEventListener("keydown", this.handleKeyDown);
    this.motionQuery.removeEventListener("change", this.handleMotionPreferenceChange);
    this.element.classList.remove("is-dragging");
  }
}
