export interface ScrollKeyframePose {
  /** Scroll normalized progress [0..1] */
  t: number;
  /** Book world position (desktop coordinate frame) */
  bookX: number;
  bookY: number;
  bookZ: number;
  /** Book orientation in radians */
  yaw: number;
  pitch: number;
  roll: number;
  /** Book scale multiplier */
  scale: number;
  /** Front hardcover board opening angle (0 = closed, -2.05 = wide open) */
  coverAngle: number;
  /** Staggered fanning progress for the 6 interior parchment leaves [0..1] */
  pageFan: number;
  /** Camera position */
  camX: number;
  camY: number;
  camZ: number;
  /** Camera lookAt target */
  lookX: number;
  lookY: number;
  lookZ: number;
  /** Warm interior glow intensity pouring from open pages */
  interiorGlow: number;
  /** Armillary ring group elevation / tilt / spread */
  armillaryScale: number;
  armillaryTiltX: number;
  armillaryTiltZ: number;
  armillaryY: number;
  armillaryOpacity: number;
  /** Dust mote radial spread factor */
  moteSpread: number;
  /** Rim light tint RGB [0..1] */
  rimR: number;
  rimG: number;
  rimB: number;
  /** Active chapter spotlight index (-1 = none, 0..9 = chapter node glow) */
  activeAct: number;
}

export interface SampledPose {
  bookX: number;
  bookY: number;
  bookZ: number;
  yaw: number;
  pitch: number;
  roll: number;
  scale: number;
  coverAngle: number;
  pageFan: number;
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  interiorGlow: number;
  armillaryScale: number;
  armillaryTiltX: number;
  armillaryTiltZ: number;
  armillaryY: number;
  armillaryOpacity: number;
  moteSpread: number;
  rimR: number;
  rimG: number;
  rimB: number;
  /** Continuous highlight cursor across the 10 orbital chapter jewels [0..9] */
  chapterCursor: number;
}

/**
 * Six-Act editorial choreography carefully framed so the complete 3D hardcover volume
 * and brass armillary sphere stay unobstructed beside every editorial card on desktop
 * and gracefully centered above/behind cards on mobile:
 *
 *  Act 0 (0.00–0.15): Hero Frontispiece — Full leather cover on LEFT, hero card on RIGHT
 *  Act 1 (0.15–0.32): Cosmos & Earth — Spine ribs, brass title plate & armillary rings RIGHT, card LEFT
 *  Act 2 (0.32–0.51): The Living World — Gilt fore-edge cracking open LEFT with golden light, card RIGHT
 *  Act 3 (0.51–0.71): Body, Mind & Ethics — Wide open fanned curved pages RIGHT, card LEFT
 *  Act 4 (0.71–0.86): Ten Chapters Atlas — Poised volume softly receding behind 5x2 plate gallery
 *  Act 5 (0.86–1.00): Closing Invitation — Closed jewel cover hovering cleanly ABOVE the final CTA
 */
export const SCROLL_KEYFRAMES: readonly ScrollKeyframePose[] = [
  // Act 0 — Hero Frontispiece
  {
    t: 0.0,
    bookX: -1.78,
    bookY: 0.02,
    bookZ: 0.0,
    yaw: 0.36,
    pitch: 0.09,
    roll: -0.02,
    scale: 0.88,
    coverAngle: 0.0,
    pageFan: 0.0,
    camX: 0.0,
    camY: 0.14,
    camZ: 6.95,
    lookX: 0.0,
    lookY: -0.06,
    lookZ: 0.0,
    interiorGlow: 0.0,
    armillaryScale: 0.92,
    armillaryTiltX: 0.0,
    armillaryTiltZ: 0.0,
    armillaryY: -1.62,
    armillaryOpacity: 0.42,
    moteSpread: 1.05,
    rimR: 0.85,
    rimG: 0.7,
    rimB: 0.37,
    activeAct: 0,
  },
  // Transition midpoint into Act 1
  {
    t: 0.19,
    bookX: 1.92,
    bookY: 0.04,
    bookZ: 0.05,
    yaw: 1.15,
    pitch: 0.11,
    roll: 0.02,
    scale: 0.86,
    coverAngle: 0.0,
    pageFan: 0.0,
    camX: 0.0,
    camY: 0.22,
    camZ: 6.85,
    lookX: 0.0,
    lookY: 0.0,
    lookZ: 0.0,
    interiorGlow: 0.05,
    armillaryScale: 1.18,
    armillaryTiltX: 0.56,
    armillaryTiltZ: 0.2,
    armillaryY: -0.1,
    armillaryOpacity: 0.68,
    moteSpread: 1.45,
    rimR: 0.56,
    rimG: 0.76,
    rimB: 0.88,
    activeAct: 1,
  },
  // Act 2 — The Living World (book LEFT, gilt edge & glowing crack)
  {
    t: 0.38,
    bookX: -1.88,
    bookY: 0.02,
    bookZ: 0.05,
    yaw: -0.64,
    pitch: 0.14,
    roll: -0.02,
    scale: 0.84,
    coverAngle: -0.82,
    pageFan: 0.28,
    camX: 0.0,
    camY: 0.42,
    camZ: 6.9,
    lookX: 0.0,
    lookY: -0.02,
    lookZ: 0.0,
    interiorGlow: 1.85,
    armillaryScale: 1.24,
    armillaryTiltX: 0.96,
    armillaryTiltZ: -0.28,
    armillaryY: 0.04,
    armillaryOpacity: 0.64,
    moteSpread: 1.65,
    rimR: 0.46,
    rimG: 0.8,
    rimB: 0.72,
    activeAct: 2,
  },
  // Act 3 — Within & Among Us (book RIGHT, wide open fanning leaves)
  {
    t: 0.59,
    bookX: 1.98,
    bookY: -0.02,
    bookZ: 0.0,
    yaw: 0.14,
    pitch: 0.2,
    roll: 0.01,
    scale: 0.8,
    coverAngle: -1.96,
    pageFan: 0.94,
    camX: 0.0,
    camY: 0.56,
    camZ: 7.05,
    lookX: 0.0,
    lookY: 0.0,
    lookZ: 0.0,
    interiorGlow: 2.8,
    armillaryScale: 1.18,
    armillaryTiltX: 1.18,
    armillaryTiltZ: 0.16,
    armillaryY: 0.0,
    armillaryOpacity: 0.56,
    moteSpread: 1.78,
    rimR: 0.92,
    rimG: 0.74,
    rimB: 0.44,
    activeAct: 3,
  },
  // Act 4 — Ten Chapters Atlas backdrop (centered, pushed far back, calm frame)
  {
    t: 0.8,
    bookX: 0.0,
    bookY: 0.24,
    bookZ: -2.2,
    yaw: 0.22,
    pitch: 0.08,
    roll: 0.0,
    scale: 0.74,
    coverAngle: -0.45,
    pageFan: 0.12,
    camX: 0.0,
    camY: 0.24,
    camZ: 7.2,
    lookX: 0.0,
    lookY: 0.04,
    lookZ: 0.0,
    interiorGlow: 0.75,
    armillaryScale: 1.48,
    armillaryTiltX: 0.76,
    armillaryTiltZ: -0.18,
    armillaryY: 0.16,
    armillaryOpacity: 0.4,
    moteSpread: 2.0,
    rimR: 0.85,
    rimG: 0.7,
    rimB: 0.37,
    activeAct: 4,
  },
  // Act 5 — Closing Invitation (closed jewel cover hovering gracefully ABOVE final CTA card)
  {
    t: 1.0,
    bookX: 0.0,
    bookY: 1.02,
    bookZ: 0.0,
    yaw: 0.22,
    pitch: 0.06,
    roll: 0.0,
    scale: 0.62,
    coverAngle: 0.0,
    pageFan: 0.0,
    camX: 0.0,
    camY: 0.2,
    camZ: 6.95,
    lookX: 0.0,
    lookY: 0.12,
    lookZ: 0.0,
    interiorGlow: 0.0,
    armillaryScale: 0.92,
    armillaryTiltX: 0.22,
    armillaryTiltZ: 0.06,
    armillaryY: -0.12,
    armillaryOpacity: 0.48,
    moteSpread: 1.15,
    rimR: 0.85,
    rimG: 0.7,
    rimB: 0.37,
    activeAct: 5,
  },
];

function smoothstep01(x: number): number {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Samples the 6-Act scroll timeline directly into a pre-allocated output object
 * (zero allocations per animation frame). Adapts horizontal offset automatically
 * for narrow mobile/portrait screens so the 3D volume stays majestically centered.
 */
export function sampleScrollChoreography(
  rawProgress: number,
  isNarrowViewport: boolean,
  out: SampledPose
): void {
  const p = rawProgress < 0 ? 0 : rawProgress > 1 ? 1 : rawProgress;
  const frames = SCROLL_KEYFRAMES;

  let i = 0;
  while (i < frames.length - 2 && p > frames[i + 1].t) {
    i++;
  }
  const a = frames[i];
  const b = frames[i + 1];
  const span = Math.max(0.0001, b.t - a.t);
  const u = smoothstep01((p - a.t) / span);

  const xFactor = isNarrowViewport ? 0.0 : 1.0;
  const narrowYOffset = isNarrowViewport ? 0.88 : 0.0;
  const narrowScaleFactor = isNarrowViewport ? 0.78 : 1.0;
  const narrowCamZBoost = isNarrowViewport ? 0.55 : 0.0;

  out.bookX = lerp(a.bookX, b.bookX, u) * xFactor;
  out.bookY =
    p > 0.85 && isNarrowViewport
      ? lerp(a.bookY, 1.08, u)
      : lerp(a.bookY, b.bookY, u) + narrowYOffset;
  out.bookZ = lerp(a.bookZ, b.bookZ, u);
  out.yaw = lerp(a.yaw, b.yaw, u);
  out.pitch = lerp(a.pitch, b.pitch, u);
  out.roll = lerp(a.roll, b.roll, u);
  out.scale = lerp(a.scale, b.scale, u) * narrowScaleFactor;
  out.coverAngle = lerp(a.coverAngle, b.coverAngle, u);
  out.pageFan = lerp(a.pageFan, b.pageFan, u);
  out.camX = lerp(a.camX, b.camX, u) * xFactor;
  out.camY = lerp(a.camY, b.camY, u);
  out.camZ = lerp(a.camZ, b.camZ, u) + narrowCamZBoost;
  out.lookX = lerp(a.lookX, b.lookX, u) * xFactor;
  out.lookY = lerp(a.lookY, b.lookY, u);
  out.lookZ = lerp(a.lookZ, b.lookZ, u);
  out.interiorGlow = lerp(a.interiorGlow, b.interiorGlow, u);
  out.armillaryScale =
    lerp(a.armillaryScale, b.armillaryScale, u) * (isNarrowViewport ? 0.78 : 1.0);
  out.armillaryTiltX = lerp(a.armillaryTiltX, b.armillaryTiltX, u);
  out.armillaryTiltZ = lerp(a.armillaryTiltZ, b.armillaryTiltZ, u);
  out.armillaryY = lerp(a.armillaryY, b.armillaryY, u) + (isNarrowViewport ? 0.55 : 0.0);
  out.armillaryOpacity = lerp(a.armillaryOpacity, b.armillaryOpacity, u);
  out.moteSpread = lerp(a.moteSpread, b.moteSpread, u);
  out.rimR = lerp(a.rimR, b.rimR, u);
  out.rimG = lerp(a.rimG, b.rimG, u);
  out.rimB = lerp(a.rimB, b.rimB, u);
  out.chapterCursor = p * 9.0;
}

export function createEmptySampledPose(): SampledPose {
  return {
    bookX: -1.78,
    bookY: 0.02,
    bookZ: 0,
    yaw: 0.36,
    pitch: 0.09,
    roll: -0.02,
    scale: 0.88,
    coverAngle: 0,
    pageFan: 0,
    camX: 0,
    camY: 0.14,
    camZ: 6.95,
    lookX: 0,
    lookY: -0.06,
    lookZ: 0,
    interiorGlow: 0,
    armillaryScale: 0.92,
    armillaryTiltX: 0,
    armillaryTiltZ: 0,
    armillaryY: -1.62,
    armillaryOpacity: 0.42,
    moteSpread: 1.05,
    rimR: 0.85,
    rimG: 0.7,
    rimB: 0.37,
    chapterCursor: 0,
  };
}
