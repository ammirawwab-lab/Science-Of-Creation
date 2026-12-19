import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { buildLuxuryBookAssembly } from './buildBookMesh';
import { createBookTextures } from './bookTextures';
import {
  createEmptySampledPose,
  sampleScrollChoreography,
} from './scrollChoreography';

export type BookViewPreset = 'hero' | 'front' | 'spine' | 'edge';

interface Book3DCanvasProps {
  appearance: 'dark' | 'light';
  isOpening: boolean;
  isClosing: boolean;
  viewPreset: BookViewPreset;
  resetTrigger: number;
  scrollProgressRef?: React.MutableRefObject<number>;
  onUserOrbitChange?: (hasCustomOrbit: boolean) => void;
  onWebGLUnavailable?: () => void;
}

// Pre-allocated color helper (zero GC inside render loop)
const _targetRimColor = new THREE.Color();

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const raw = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(raw);
  } catch {
    return false;
  }
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 244, 210, 1)');
  g.addColorStop(0.28, 'rgba(220, 182, 102, 0.78)');
  g.addColorStop(0.65, 'rgba(195, 148, 64, 0.22)');
  g.addColorStop(1, 'rgba(180, 136, 55, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHaloRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 185);
  g.addColorStop(0, 'rgba(208, 170, 90, 0.24)');
  g.addColorStop(0.45, 'rgba(18, 72, 54, 0.14)');
  g.addColorStop(0.8, 'rgba(208, 170, 90, 0.04)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getPresetOffset(preset: BookViewPreset): { yaw: number; pitch: number } {
  switch (preset) {
    case 'front':
      return { yaw: -0.32, pitch: -0.06 };
    case 'spine':
      return { yaw: 0.62, pitch: 0.02 };
    case 'edge':
      return { yaw: -1.24, pitch: 0.04 };
    case 'hero':
    default:
      return { yaw: 0, pitch: 0 };
  }
}

export const Book3DCanvas: React.FC<Book3DCanvasProps> = ({
  appearance,
  isOpening,
  isClosing,
  viewPreset,
  resetTrigger,
  scrollProgressRef,
  onUserOrbitChange,
  onWebGLUnavailable,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  // Live prop refs so the persistent WebGL loop reacts immediately without remounting context
  const stateRef = useRef({
    appearance,
    isOpening,
    isClosing,
    orbitOffsetYaw: 0,
    orbitOffsetPitch: 0,
    hasCustomOrbit: false,
    reducedMotion:
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  });

  const externalScrollRef = useRef<React.MutableRefObject<number> | undefined>(
    scrollProgressRef
  );

  const callbacksRef = useRef({
    onUserOrbitChange,
    onWebGLUnavailable,
  });

  useEffect(() => {
    externalScrollRef.current = scrollProgressRef;
  }, [scrollProgressRef]);

  useEffect(() => {
    callbacksRef.current = {
      onUserOrbitChange,
      onWebGLUnavailable,
    };
  }, [onUserOrbitChange, onWebGLUnavailable]);

  useEffect(() => {
    stateRef.current.appearance = appearance;
    stateRef.current.isOpening = isOpening;
    stateRef.current.isClosing = isClosing;
  }, [appearance, isOpening, isClosing]);

  useEffect(() => {
    const offset = getPresetOffset(viewPreset);
    stateRef.current.orbitOffsetYaw = offset.yaw;
    stateRef.current.orbitOffsetPitch = offset.pitch;
    if (stateRef.current.hasCustomOrbit) {
      stateRef.current.hasCustomOrbit = false;
      callbacksRef.current.onUserOrbitChange?.(false);
    }
  }, [viewPreset, resetTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      callbacksRef.current.onWebGLUnavailable?.();
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL(renderer);
    if (isSoftwareGl) {
      // Recreate cleanly without MSAA on software rasterizers for optimal responsiveness
      renderer.dispose();
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: false,
          preserveDrawingBuffer: true,
          powerPreference: 'default',
        });
      } catch {
        callbacksRef.current.onWebGLUnavailable?.();
        return;
      }
    }

    const gl = renderer.getContext();
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'pan-y';
    canvas.setAttribute('aria-label', 'Interactive 3D hardcover volume of Science of Creation');
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    camera.position.set(0.08, 0.22, 5.45);
    camera.lookAt(0, 0.04, 0);

    // PMREM IBL Environment so gold filigree & brass corners catch realistic highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Lighting Rig (Key warm spotlight, cool fill hemisphere, crisp gold rim, open interior page warm glow)
    const hemiLight = new THREE.HemisphereLight('#fff4df', '#0c2b20', 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2d6', 2.45);
    keyLight.position.set(3.4, 4.8, 4.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -3.2;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#d8b35e', 1.45);
    rimLight.position.set(-4.2, 2.2, -2.8);
    scene.add(rimLight);

    const interiorLight = new THREE.PointLight('#ffdf9e', 0, 5.2, 1.5);
    interiorLight.position.set(-0.2, 0.15, 0.85);
    scene.add(interiorLight);

    // Studio softbox highlights across brushed gold bezel & leather grain (GPU)
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const keySoftbox = new THREE.RectAreaLight('#fff4dc', 3.4, 3.2, 4.4);
      keySoftbox.position.set(2.8, 1.6, 4.2);
      keySoftbox.lookAt(0, 0.1, 0);
      scene.add(keySoftbox);

      const spineSoftbox = new THREE.RectAreaLight('#e2bd6d', 1.85, 2.0, 3.8);
      spineSoftbox.position.set(-3.4, 0.8, 2.2);
      spineSoftbox.lookAt(-0.8, 0, 0);
      scene.add(spineSoftbox);
    }

    // Build Procedural Textures & Composite 3D Hardcover Volume
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createBookTextures(maxAnisotropy);
    const book = buildLuxuryBookAssembly(textures);
    scene.add(book.root);
    scene.add(book.astrolabeRingGroup);

    let contextLost = false;
    let sceneReady = false;
    let fontReadyCancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!fontReadyCancelled) {
          textures.redrawCoverTypography();
          if (sceneReady && !contextLost) {
            renderer.render(scene, camera);
          }
        }
      });
    }

    // Grounded Museum Pedestal Shadow Plane + Radial Contact Shadow + Illuminated Desk Halo Disc
    const deskShadowMat = new THREE.ShadowMaterial({ opacity: 0.42 });
    const deskPlaneGeom = new THREE.PlaneGeometry(14, 14);
    const deskPlane = new THREE.Mesh(deskPlaneGeom, deskShadowMat);
    deskPlane.rotation.x = -Math.PI / 2;
    deskPlane.position.y = -1.73;
    deskPlane.receiveShadow = true;
    scene.add(deskPlane);

    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    });
    const contactShadowGeom = new THREE.PlaneGeometry(2.85, 1.95);
    const contactShadowDisc = new THREE.Mesh(
      contactShadowGeom,
      contactShadowMat
    );
    contactShadowDisc.rotation.x = -Math.PI / 2;
    contactShadowDisc.position.set(0.06, -1.718, 0.04);
    scene.add(contactShadowDisc);

    const haloTex = createHaloRingTexture();
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const haloGeom = new THREE.PlaneGeometry(3.35, 3.35);
    const haloDisc = new THREE.Mesh(haloGeom, haloMat);
    haloDisc.rotation.x = -Math.PI / 2;
    haloDisc.position.set(0, -1.72, 0.06);
    scene.add(haloDisc);

    // Floating Celestial Gold Dust Motes around the volume
    const moteCount = 80;
    const motePos = new Float32Array(moteCount * 3);
    const moteBaseY = new Float32Array(moteCount);
    const motePhases = new Float32Array(moteCount);
    const moteRadii = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const a = (i / moteCount) * Math.PI * 2;
      const r = 1.65 + ((i * 37) % 100) * 0.015;
      const baseY = -1.6 + ((i * 53) % 100) * 0.036;
      moteRadii[i] = r;
      motePhases[i] = a;
      moteBaseY[i] = baseY;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = baseY;
      motePos[i * 3 + 2] = Math.sin(a) * 1.15 - 0.15;
    }
    const moteGeom = new THREE.BufferGeometry();
    moteGeom.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const glowTex = createGlowSpriteTexture();
    const moteMat = new THREE.PointsMaterial({
      size: 0.088,
      map: glowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(moteGeom, moteMat);
    scene.add(motes);

    // Responsive canvas sizing
    let isNarrowViewport = window.innerWidth < 1024;
    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width <= 0 || height <= 0) return;
      isNarrowViewport = width < 960;
      camera.aspect = width / height;
      const aspectFactor = width / height;
      camera.fov = aspectFactor < 1.15 ? 42 : 38;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.setSize(width, height, false);
      if (sceneReady && !contextLost) {
        renderer.render(scene, camera);
      }
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    window.addEventListener('resize', resize);

    // Interactive Pointer Drag-to-Orbit (blended smoothly atop scroll choreography) + Hover Parallax
    let isDragging = false;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let prevX = 0;
    let prevY = 0;
    let dragDistance = 0;
    let hoverNormX = 0;
    let hoverNormY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (stateRef.current.isOpening) return;
      if (e.pointerType === 'touch') return; // preserve native smooth touch scrolling on mobile
      isDragging = true;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      prevX = e.clientX;
      prevY = e.clientY;
      dragDistance = 0;
      canvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        hoverNormX = (e.clientX - rect.left) / rect.width - 0.5;
        hoverNormY = (e.clientY - rect.top) / rect.height - 0.5;
      }

      if (!isDragging || stateRef.current.isOpening) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      dragDistance += Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;

      stateRef.current.orbitOffsetYaw = THREE.MathUtils.clamp(
        stateRef.current.orbitOffsetYaw + dx * 0.0085,
        -1.55,
        1.55
      );
      stateRef.current.orbitOffsetPitch = THREE.MathUtils.clamp(
        stateRef.current.orbitOffsetPitch + dy * 0.006,
        -0.5,
        0.55
      );
      if (!stateRef.current.hasCustomOrbit && dragDistance > 6) {
        stateRef.current.hasCustomOrbit = true;
        callbacksRef.current.onUserOrbitChange?.(true);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    };

    const onPointerLeave = () => {
      hoverNormX = 0;
      hoverNormY = 0;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      if (sceneReady) {
        renderer.render(scene, camera);
      }
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    // Pre-allocated animation values (zero GC per frame)
    const pose = createEmptySampledPose();
    const startsClosing = stateRef.current.isClosing;
    let smoothedScroll = externalScrollRef.current?.current ?? 0;
    sampleScrollChoreography(smoothedScroll, isNarrowViewport, pose);

    let curBookX = startsClosing ? 0 : pose.bookX;
    let curBookY = startsClosing ? 0.08 : pose.bookY;
    let curBookZ = startsClosing ? 0 : pose.bookZ;
    let curYaw = startsClosing ? 0.14 : pose.yaw;
    let curPitch = startsClosing ? 0.06 : pose.pitch;
    let curRoll = startsClosing ? 0 : pose.roll;
    let curCoverAngle = startsClosing ? -1.48 : pose.coverAngle;
    let curPageFan = startsClosing ? 0.5 : pose.pageFan;
    let curCamX = startsClosing ? -0.18 : pose.camX;
    let curCamY = startsClosing ? 0.16 : pose.camY;
    let curCamZ = startsClosing ? 4.95 : pose.camZ;
    let curLookX = pose.lookX;
    let curLookY = pose.lookY;
    let curLookZ = pose.lookZ;
    let curBookScale = startsClosing ? 1.04 : pose.scale;
    let curGlow = startsClosing ? 1.8 : pose.interiorGlow;
    let curArmScale = pose.armillaryScale;
    let curArmTiltX = pose.armillaryTiltX;
    let curArmTiltZ = pose.armillaryTiltZ;
    let curArmY = pose.armillaryY;
    let curArmOpacity = pose.armillaryOpacity;
    let curMoteSpread = pose.moteSpread;
    let openElapsed = 0;
    let elapsedTotal = 0;
    let prevScrollForDecay = smoothedScroll;

    const TARGET_FPS = 60;
    const FRAME_INTERVAL_MS = 1000 / TARGET_FPS;
    let lastTime = performance.now();
    let nextFrameAt = lastTime;
    let firstFrameRendered = false;
    let disposed = false;
    let rafId = 0;
    let fenceTimer = 0;

    // Software WebGL fence-sync pacing helper
    const afterDraw = (cb: () => void) => {
      const gl2 = gl as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl.flush();
          const poll = () => {
            if (disposed) {
              try {
                gl2.deleteSync(sync);
              } catch {
                // Ignore
              }
              return;
            }
            const status = gl2.clientWaitSync(sync, 0, 0);
            if (status === gl2.TIMEOUT_EXPIRED) {
              fenceTimer = window.setTimeout(poll, 4);
              return;
            }
            gl2.deleteSync(sync);
            fenceTimer = window.setTimeout(cb, 80);
          };
          fenceTimer = window.setTimeout(poll, 4);
          return;
        }
      }
      fenceTimer = window.setTimeout(cb, 80);
    };

    let isPageHidden = typeof document !== 'undefined' && document.hidden;

    const tick = () => {
      if (disposed || isPageHidden) return;

      const now = performance.now();
      if (!isSoftwareGl && firstFrameRendered && now < nextFrameAt) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      firstFrameRendered = true;
      nextFrameAt =
        now - nextFrameAt > FRAME_INTERVAL_MS * 3
          ? now + FRAME_INTERVAL_MS
          : nextFrameAt + FRAME_INTERVAL_MS;

      const dt = Math.min(Math.max((now - lastTime) * 0.001, 0), 0.25);
      lastTime = now;
      if (!stateRef.current.reducedMotion) {
        elapsedTotal += Math.min(dt, 0.08);
      }

      const {
        appearance: themeMode,
        isOpening: opening,
        isClosing: closing,
        reducedMotion,
      } = stateRef.current;

      // Read normalized scroll progress [0..1] directly from ref (zero React re-renders)
      const rawScroll = externalScrollRef.current?.current ?? 0;
      smoothedScroll = THREE.MathUtils.damp(smoothedScroll, rawScroll, reducedMotion ? 28 : 9.0, dt);

      // If user actively scrolls, gently decay manual orbit offset back to choreographed camera track
      if (!isDragging && Math.abs(rawScroll - prevScrollForDecay) > 0.002) {
        stateRef.current.orbitOffsetYaw = THREE.MathUtils.damp(
          stateRef.current.orbitOffsetYaw,
          0,
          4.5,
          dt
        );
        stateRef.current.orbitOffsetPitch = THREE.MathUtils.damp(
          stateRef.current.orbitOffsetPitch,
          0,
          4.5,
          dt
        );
        if (
          stateRef.current.hasCustomOrbit &&
          Math.abs(stateRef.current.orbitOffsetYaw) < 0.02 &&
          Math.abs(stateRef.current.orbitOffsetPitch) < 0.02
        ) {
          stateRef.current.hasCustomOrbit = false;
          callbacksRef.current.onUserOrbitChange?.(false);
        }
      }
      prevScrollForDecay = rawScroll;

      sampleScrollChoreography(smoothedScroll, isNarrowViewport, pose);

      // Adapt scene lighting subtly for dark emerald vs warm ivory light theme
      const isDark = themeMode === 'dark';
      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        isDark ? 0.88 : 1.28,
        5,
        dt
      );
      deskShadowMat.opacity = THREE.MathUtils.damp(
        deskShadowMat.opacity,
        isDark ? 0.46 : 0.22,
        5,
        dt
      );
      contactShadowMat.opacity = THREE.MathUtils.damp(
        contactShadowMat.opacity,
        (isDark ? 0.54 : 0.3) * (1 - smoothedScroll * 0.45),
        5,
        dt
      );
      haloMat.opacity = THREE.MathUtils.damp(
        haloMat.opacity,
        isDark ? 0.72 : 0.38,
        5,
        dt
      );
      moteMat.opacity = THREE.MathUtils.damp(
        moteMat.opacity,
        isDark ? 0.78 : 0.42,
        5,
        dt
      );

      // Shift rim light colour temperature smoothly across the 6 Acts (Gold → Cosmos Sapphire → Ocean Teal → Warm Gold)
      _targetRimColor.setRGB(pose.rimR, pose.rimG, pose.rimB);
      rimLight.color.lerp(_targetRimColor, 1 - Math.exp(-5.0 * dt));

      // Opening sequence overrides scroll smoothly when "Open the Book" is clicked
      if (opening) {
        openElapsed += dt;
      } else {
        openElapsed = 0;
      }

      const desiredBookX = opening ? 0 : pose.bookX;
      const desiredBookY = opening ? 0.06 : pose.bookY;
      const desiredBookZ = opening ? 0.2 : pose.bookZ;
      const desiredCoverAngle = opening ? -2.22 : pose.coverAngle;
      const desiredPageFan = opening ? 1.0 : pose.pageFan;
      const desiredYaw = opening
        ? 0.14
        : pose.yaw +
          stateRef.current.orbitOffsetYaw +
          (isDragging || reducedMotion ? 0 : hoverNormX * 0.2);
      const desiredPitch = opening
        ? 0.06
        : pose.pitch +
          stateRef.current.orbitOffsetPitch +
          (isDragging || reducedMotion ? 0 : hoverNormY * 0.14);
      const desiredRoll = opening ? 0 : pose.roll;
      const desiredCamX = opening ? -0.22 : pose.camX;
      const desiredCamY = opening ? 0.16 : pose.camY;
      const desiredCamZ = opening ? 4.82 : pose.camZ;
      const desiredLookX = opening ? 0 : pose.lookX;
      const desiredLookY = opening ? -0.02 : pose.lookY;
      const desiredLookZ = opening ? 0 : pose.lookZ;
      const desiredScale = opening ? 1.08 : pose.scale;
      const desiredGlow = opening ? 3.5 : pose.interiorGlow;

      const dampSpeed = opening ? 7.2 : closing ? 6.5 : 8.2;
      curBookX = THREE.MathUtils.damp(curBookX, desiredBookX, dampSpeed, dt);
      curBookY = THREE.MathUtils.damp(curBookY, desiredBookY, dampSpeed, dt);
      curBookZ = THREE.MathUtils.damp(curBookZ, desiredBookZ, dampSpeed, dt);
      curYaw = THREE.MathUtils.damp(curYaw, desiredYaw, dampSpeed, dt);
      curPitch = THREE.MathUtils.damp(curPitch, desiredPitch, dampSpeed, dt);
      curRoll = THREE.MathUtils.damp(curRoll, desiredRoll, dampSpeed, dt);
      curCoverAngle = THREE.MathUtils.damp(
        curCoverAngle,
        desiredCoverAngle,
        opening ? 7.6 : closing ? 7.2 : 7.8,
        dt
      );
      curPageFan = THREE.MathUtils.damp(
        curPageFan,
        desiredPageFan,
        opening ? 7.2 : 9.2,
        dt
      );
      curCamX = THREE.MathUtils.damp(curCamX, desiredCamX, 6.8, dt);
      curCamY = THREE.MathUtils.damp(curCamY, desiredCamY, 6.8, dt);
      curCamZ = THREE.MathUtils.damp(curCamZ, desiredCamZ, 6.8, dt);
      curLookX = THREE.MathUtils.damp(curLookX, desiredLookX, 6.8, dt);
      curLookY = THREE.MathUtils.damp(curLookY, desiredLookY, 6.8, dt);
      curLookZ = THREE.MathUtils.damp(curLookZ, desiredLookZ, 6.8, dt);
      curBookScale = THREE.MathUtils.damp(curBookScale, desiredScale, 6.8, dt);
      curGlow = THREE.MathUtils.damp(curGlow, desiredGlow, 7.0, dt);

      curArmScale = THREE.MathUtils.damp(curArmScale, pose.armillaryScale, 6.5, dt);
      curArmTiltX = THREE.MathUtils.damp(curArmTiltX, pose.armillaryTiltX, 6.5, dt);
      curArmTiltZ = THREE.MathUtils.damp(curArmTiltZ, pose.armillaryTiltZ, 6.5, dt);
      curArmY = THREE.MathUtils.damp(curArmY, pose.armillaryY, 6.5, dt);
      curArmOpacity = THREE.MathUtils.damp(
        curArmOpacity,
        opening ? 0.16 : pose.armillaryOpacity,
        6.0,
        dt
      );
      curMoteSpread = THREE.MathUtils.damp(curMoteSpread, pose.moteSpread, 6.0, dt);

      // Gentle levitation & breathing sway
      const floatY = reducedMotion
        ? 0
        : Math.sin(elapsedTotal * 1.4) * 0.05;
      const breatheZ = reducedMotion
        ? 0
        : Math.sin(elapsedTotal * 0.92) * 0.016;

      book.root.position.set(curBookX, curBookY + floatY, curBookZ);
      book.root.rotation.set(curPitch, curYaw, curRoll + breatheZ);
      book.root.scale.setScalar(curBookScale);
      book.frontHingePivot.rotation.y = curCoverAngle;

      // Grounded brass astrolabe + unfolding inclined armillary rings follow book horizontally
      book.astrolabeRingGroup.position.set(curBookX, curArmY, curBookZ + 0.04);
      book.astrolabeRingGroup.scale.setScalar(curArmScale);
      if (!reducedMotion) {
        book.astrolabeRingGroup.rotation.y = elapsedTotal * 0.07 + smoothedScroll * 1.9;
      }
      book.armillaryMeridianGroup.rotation.set(
        curArmTiltX,
        smoothedScroll * 1.4 + (reducedMotion ? 0 : elapsedTotal * 0.09),
        curArmTiltZ
      );
      for (let m = 0; m < book.armillaryMaterials.length; m++) {
        book.armillaryMaterials[m].opacity =
          (m === 0 ? curArmOpacity : curArmOpacity * 0.8) * (isDark ? 1 : 0.72);
      }

      // Highlight the 10 chapter orbital octahedrons as scroll progresses through the encyclopedia
      for (let ci = 0; ci < book.chapterNodeMats.length; ci++) {
        const dist = Math.abs(pose.chapterCursor - ci);
        const focus = Math.max(0, 1 - dist * 0.65);
        const nodeMat = book.chapterNodeMats[ci];
        nodeMat.emissiveIntensity = 0.2 + focus * 1.65;
        nodeMat.opacity = 0.42 + focus * 0.52;
        const nScale = 0.88 + focus * 0.58;
        book.chapterNodes[ci].scale.setScalar(nScale);
        if (!reducedMotion) {
          book.chapterNodes[ci].rotation.y = elapsedTotal * 0.8 + ci;
        }
      }

      // Fan interior curved parchment leaves staggered cleanly, STRICTLY bounded behind the front cover board
      const coverOpen = curCoverAngle < -0.14;
      for (let i = 0; i < book.pageLeaves.length; i++) {
        const leaf = book.pageLeaves[i];
        const delay = i * 0.065;
        const openPhase = opening
          ? THREE.MathUtils.clamp((openElapsed - delay) * 3.4, 0, 1)
          : 0;
        const scrollLeafPhase = THREE.MathUtils.clamp(
          (curPageFan - i * 0.08) * 1.45,
          0,
          1
        );
        const activePhase = opening ? openPhase : scrollLeafPhase;
        const desiredLeafRot = -activePhase * (1.7 - i * 0.22);
        const dampedLeafRot = THREE.MathUtils.damp(
          leaf.rotation.y,
          desiredLeafRot,
          opening ? 8.0 : 12.0,
          dt
        );
        // Never allow any leaf to rotate past the front cover board (+Y rule: more negative = closer to +Z)
        const minAllowedAngle = Math.min(0, curCoverAngle + 0.06 + i * 0.035);
        leaf.rotation.y = Math.min(0, Math.max(minAllowedAngle, dampedLeafRot));
        leaf.visible = coverOpen || opening;
      }

      // Gentle breeze sway on hanging silk bookmark ribbon
      book.ribbonPivot.rotation.z = reducedMotion
        ? 0.04
        : Math.sin(elapsedTotal * 1.9) * 0.055 + 0.03;
      book.ribbonPivot.rotation.x = reducedMotion
        ? 0.04
        : Math.cos(elapsedTotal * 1.35) * 0.04;

      // Scroll-expanding golden celestial dust motes
      if (!reducedMotion) {
        const pAttr = moteGeom.attributes.position as THREE.BufferAttribute;
        const scrollOrbit = smoothedScroll * 2.15;
        for (let i = 0; i < moteCount; i++) {
          const phase = motePhases[i] + elapsedTotal * 0.2 + scrollOrbit;
          const r = moteRadii[i] * curMoteSpread;
          pAttr.setX(i, Math.cos(phase) * r + curBookX * 0.45);
          pAttr.setY(
            i,
            ((moteBaseY[i] + elapsedTotal * 0.12 + smoothedScroll * 1.4 + 2.0) % 4.0) - 2.0
          );
          pAttr.setZ(i, Math.sin(phase) * 1.05 * curMoteSpread - 0.15 + curBookZ * 0.4);
        }
        pAttr.needsUpdate = true;
      }

      // Ground halo & contact shadow track book horizontally
      const haloScale = (1 + Math.sin(elapsedTotal * 1.4) * 0.04) * curArmScale;
      haloDisc.position.set(curBookX, -1.72, curBookZ + 0.06);
      haloDisc.scale.set(haloScale, haloScale, 1);
      const contactScale =
        (1 - Math.sin(elapsedTotal * 1.4) * 0.035) * curBookScale;
      contactShadowDisc.position.set(curBookX + 0.06, -1.718, curBookZ + 0.04);
      contactShadowDisc.scale.set(contactScale, contactScale, 1);

      interiorLight.position.set(curBookX - 0.15, curBookY + 0.12, curBookZ + 0.9);
      interiorLight.intensity = curGlow;
      camera.position.set(curCamX, curCamY, curCamZ);
      camera.lookAt(curLookX, curLookY, curLookZ);

      if (!contextLost) {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onVisibilityChange = () => {
      isPageHidden = document.hidden;
      if (isPageHidden) {
        cancelAnimationFrame(rafId);
        window.clearTimeout(fenceTimer);
      } else if (!disposed) {
        lastTime = performance.now();
        nextFrameAt = lastTime;
        if (isSoftwareGl) {
          tick();
        } else {
          rafId = requestAnimationFrame(tick);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    sceneReady = true;
    if (!isPageHidden) {
      if (isSoftwareGl) {
        tick();
      } else {
        rafId = requestAnimationFrame(tick);
      }
    }

    return () => {
      fontReadyCancelled = true;
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(fenceTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      book.dispose();
      textures.dispose();
      deskPlaneGeom.dispose();
      deskShadowMat.dispose();
      contactShadowGeom.dispose();
      contactShadowMat.dispose();
      haloGeom.dispose();
      haloMat.dispose();
      haloTex.dispose();
      moteGeom.dispose();
      moteMat.dispose();
      glowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="w-full h-full cursor-grab active:cursor-grabbing select-none"
    />
  );
};
