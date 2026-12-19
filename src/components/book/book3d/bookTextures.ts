import * as THREE from 'three';

export interface BookTextureBundle {
  leatherAlbedo: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  leatherRoughness: THREE.CanvasTexture;
  coverOrnament: THREE.CanvasTexture;
  coverGoldMetalness: THREE.CanvasTexture;
  coverGoldRoughness: THREE.CanvasTexture;
  coverGoldBump: THREE.CanvasTexture;
  spinePlateAlbedo: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  pageEdgeAlbedo: THREE.CanvasTexture;
  pageEdgeBump: THREE.CanvasTexture;
  endpaperAlbedo: THREE.CanvasTexture;
  innerPageAlbedo: THREE.CanvasTexture;
  redrawCoverTypography: () => void;
  dispose: () => void;
}

// Deterministic seeded pseudo-random generator for consistent artisanal textures
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createBookTextures(maxAnisotropy: number): BookTextureBundle {
  const rng = mulberry32(42197);

  // 1. Moroccan Emerald Leather Albedo + Bump + Roughness (512x512 tileable pebble grain)
  const grainSize = 512;
  const leatherAlbedoCanvas = document.createElement('canvas');
  leatherAlbedoCanvas.width = grainSize;
  leatherAlbedoCanvas.height = grainSize;
  const lCtx = leatherAlbedoCanvas.getContext('2d')!;

  const leatherBumpCanvas = document.createElement('canvas');
  leatherBumpCanvas.width = grainSize;
  leatherBumpCanvas.height = grainSize;
  const bCtx = leatherBumpCanvas.getContext('2d')!;

  const leatherRoughCanvas = document.createElement('canvas');
  leatherRoughCanvas.width = grainSize;
  leatherRoughCanvas.height = grainSize;
  const rCtx = leatherRoughCanvas.getContext('2d')!;

  lCtx.fillStyle = '#09271e';
  lCtx.fillRect(0, 0, grainSize, grainSize);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, grainSize, grainSize);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, grainSize, grainSize);

  // Fine Moroccan pebble pores (tiled across seam boundaries)
  for (let i = 0; i < 6500; i++) {
    const x = rng() * grainSize;
    const y = rng() * grainSize;
    const r = 1.1 + rng() * 2.4;
    const shade = rng();

    const offsets = [
      [0, 0],
      [x < 8 ? grainSize : x > grainSize - 8 ? -grainSize : 0, 0],
      [0, y < 8 ? grainSize : y > grainSize - 8 ? -grainSize : 0],
    ];

    for (let oi = 0; oi < offsets.length; oi++) {
      const [ox, oy] = offsets[oi];
      if (oi > 0 && ox === 0 && oy === 0) continue;
      const px = x + ox;
      const py = y + oy;

      lCtx.fillStyle =
        shade > 0.55
          ? 'rgba(20, 74, 56, 0.34)'
          : shade > 0.25
          ? 'rgba(4, 22, 16, 0.38)'
          : 'rgba(13, 52, 39, 0.28)';
      lCtx.beginPath();
      lCtx.arc(px, py, r, 0, Math.PI * 2);
      lCtx.fill();

      const bVal = Math.round(95 + shade * 115);
      bCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.48)`;
      bCtx.beginPath();
      bCtx.arc(px, py, r * 0.92, 0, Math.PI * 2);
      bCtx.fill();

      const rVal = Math.round(150 + (1 - shade) * 75);
      rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.45)`;
      rCtx.beginPath();
      rCtx.arc(px, py, r * 0.95, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  // Faint diagonal geometric embossing
  lCtx.strokeStyle = 'rgba(212, 178, 102, 0.045)';
  lCtx.lineWidth = 1;
  for (let d = -grainSize; d < grainSize * 2; d += 32) {
    lCtx.beginPath();
    lCtx.moveTo(d, 0);
    lCtx.lineTo(d + grainSize, grainSize);
    lCtx.stroke();

    lCtx.beginPath();
    lCtx.moveTo(d + grainSize, 0);
    lCtx.lineTo(d, grainSize);
    lCtx.stroke();
  }

  // 2. Front Cover High-Res Gold-Tooled Leather Face + PBR Foil Mask Maps (1024x1440)
  const coverCanvas = document.createElement('canvas');
  coverCanvas.width = 1024;
  coverCanvas.height = 1440;
  const cCtx = coverCanvas.getContext('2d')!;

  const coverMetalCanvas = document.createElement('canvas');
  coverMetalCanvas.width = 1024;
  coverMetalCanvas.height = 1440;
  const cmCtx = coverMetalCanvas.getContext('2d')!;

  const coverRoughCanvas = document.createElement('canvas');
  coverRoughCanvas.width = 1024;
  coverRoughCanvas.height = 1440;
  const crCtx = coverRoughCanvas.getContext('2d')!;

  const coverBumpCanvas = document.createElement('canvas');
  coverBumpCanvas.width = 1024;
  coverBumpCanvas.height = 1440;
  const cbCtx = coverBumpCanvas.getContext('2d')!;

  const drawCoverFace = () => {
    // Rich emerald radial calfskin base
    const radGrad = cCtx.createRadialGradient(540, 420, 70, 512, 720, 860);
    radGrad.addColorStop(0, '#144938');
    radGrad.addColorStop(0.52, '#08261d');
    radGrad.addColorStop(1, '#02100b');
    cCtx.fillStyle = radGrad;
    cCtx.fillRect(0, 0, 1024, 1440);

    // Tile Moroccan grain onto cover face & bump base
    const grainPat = cCtx.createPattern(leatherAlbedoCanvas, 'repeat');
    if (grainPat) {
      cCtx.save();
      cCtx.globalAlpha = 0.48;
      cCtx.fillStyle = grainPat;
      cCtx.fillRect(0, 0, 1024, 1440);
      cCtx.restore();
    }

    const bumpPat = cbCtx.createPattern(leatherBumpCanvas, 'repeat');
    if (bumpPat) {
      cbCtx.fillStyle = bumpPat;
      cbCtx.fillRect(0, 0, 1024, 1440);
    } else {
      cbCtx.fillStyle = '#787878';
      cbCtx.fillRect(0, 0, 1024, 1440);
    }

    // Matte leather PBR base for metalness & roughness
    cmCtx.fillStyle = '#0c0c0c';
    cmCtx.fillRect(0, 0, 1024, 1440);
    const roughPat = crCtx.createPattern(leatherRoughCanvas, 'repeat');
    if (roughPat) {
      crCtx.fillStyle = roughPat;
      crCtx.fillRect(0, 0, 1024, 1440);
    } else {
      crCtx.fillStyle = '#c8c8c8';
      crCtx.fillRect(0, 0, 1024, 1440);
    }

    // Subtle spine hinge crease shadow & beveled perimeter vignette
    const hingeGrad = cCtx.createLinearGradient(0, 0, 104, 0);
    hingeGrad.addColorStop(0, 'rgba(2, 8, 6, 0.72)');
    hingeGrad.addColorStop(0.45, 'rgba(3, 14, 10, 0.28)');
    hingeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    cCtx.fillStyle = hingeGrad;
    cCtx.fillRect(0, 0, 104, 1440);

    const drawOrnamentStrokes = (
      ctx: CanvasRenderingContext2D,
      strokeOuter: string,
      strokeInner: string,
      strokeCorner: string
    ) => {
      ctx.strokeStyle = strokeOuter;
      ctx.lineWidth = 3;
      ctx.strokeRect(86, 76, 868, 1288);
      ctx.strokeStyle = strokeInner;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(102, 92, 836, 1256);

      ctx.strokeStyle = strokeCorner;
      ctx.lineWidth = 1.6;
      const drawCorner = (cx: number, cy: number, sx: number, sy: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sx, sy);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(74, 0);
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 74);
        ctx.arc(0, 0, 52, 0, Math.PI * 0.5);
        ctx.stroke();
        ctx.restore();
      };
      drawCorner(116, 106, 1, 1);
      drawCorner(924, 106, -1, 1);
      drawCorner(116, 1334, 1, -1);
      drawCorner(924, 1334, -1, -1);
    };

    const drawFoilTypography = (
      ctx: CanvasRenderingContext2D,
      topColor: string,
      titleColor: string,
      barColor: string,
      footColor: string
    ) => {
      ctx.textAlign = 'center';
      ctx.fillStyle = topColor;
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('ILLUSTRATED DIGITAL ENCYCLOPEDIA', 520, 178);

      ctx.fillStyle = titleColor;
      ctx.font = '600 66px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('SCIENCE', 520, 955);
      ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('OF', 520, 1010);
      ctx.font = '600 66px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('CREATION', 520, 1076);

      ctx.fillStyle = barColor;
      ctx.fillRect(450, 1114, 140, 2.5);

      ctx.fillStyle = footColor;
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('TEN CHAPTERS  ·  FIVE HUNDRED TOPICS', 520, 1280);
    };

    // Draw Albedo Gold Foil
    drawOrnamentStrokes(
      cCtx,
      'rgba(218, 180, 98, 0.68)',
      'rgba(208, 170, 90, 0.4)',
      'rgba(223, 201, 155, 0.34)'
    );
    drawFoilTypography(
      cCtx,
      'rgba(232, 212, 164, 0.9)',
      '#ECD9AA',
      'rgba(218, 180, 98, 0.8)',
      'rgba(226, 204, 158, 0.78)'
    );

    // Draw High-Metalness Foil Mask (metallic gold leaf catches specular light)
    drawOrnamentStrokes(cmCtx, '#e8e8e8', '#c0c0c0', '#b0b0b0');
    drawFoilTypography(cmCtx, '#e8e8e8', '#ffffff', '#eaeaea', '#d6d6d6');

    // Draw Low-Roughness Foil Mask (glossy gold vs matte pebbled leather)
    drawOrnamentStrokes(crCtx, '#3a3a3a', '#4c4c4c', '#555555');
    drawFoilTypography(crCtx, '#383838', '#2a2a2a', '#353535', '#424242');

    // Draw Embossed Gold Relief Bump Mask
    drawOrnamentStrokes(cbCtx, '#cfcfcf', '#bcbcbc', '#b5b5b5');
    drawFoilTypography(cbCtx, '#cccccc', '#e4e4e4', '#d5d5d5', '#c8c8c8');
  };
  drawCoverFace();

  // 2b. Engraved Spine Brass Title Plate (256x512)
  const spinePlateCanvas = document.createElement('canvas');
  spinePlateCanvas.width = 256;
  spinePlateCanvas.height = 512;
  const spCtx = spinePlateCanvas.getContext('2d')!;
  const drawSpinePlate = () => {
    const grad = spCtx.createLinearGradient(0, 0, 256, 512);
    grad.addColorStop(0, '#c89b44');
    grad.addColorStop(0.5, '#e8ca7e');
    grad.addColorStop(1, '#b58734');
    spCtx.fillStyle = grad;
    spCtx.fillRect(0, 0, 256, 512);

    spCtx.fillStyle = '#07221a';
    spCtx.fillRect(14, 18, 228, 476);
    spCtx.strokeStyle = '#dfc074';
    spCtx.lineWidth = 3;
    spCtx.strokeRect(22, 26, 212, 460);

    spCtx.save();
    spCtx.translate(128, 256);
    spCtx.fillStyle = '#eed9a4';
    spCtx.textAlign = 'center';
    spCtx.font = '600 28px "Cormorant Garamond", Georgia, serif';
    spCtx.fillText('SCIENCE', 0, -48);
    spCtx.font = '600 20px "Cormorant Garamond", Georgia, serif';
    spCtx.fillText('OF', 0, -10);
    spCtx.font = '600 28px "Cormorant Garamond", Georgia, serif';
    spCtx.fillText('CREATION', 0, 32);

    spCtx.fillStyle = '#c89e48';
    spCtx.fillRect(-46, 62, 92, 2);
    spCtx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    spCtx.fillText('VOL. I–X', 0, 96);
    spCtx.restore();
  };
  drawSpinePlate();

  // 2c. Soft Museum Pedestal Contact Shadow Texture (256x256)
  const contactCanvas = document.createElement('canvas');
  contactCanvas.width = 256;
  contactCanvas.height = 256;
  const csCtx = contactCanvas.getContext('2d')!;
  const csGrad = csCtx.createRadialGradient(128, 128, 12, 128, 128, 122);
  csGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  csGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0.34)');
  csGrad.addColorStop(0.78, 'rgba(0, 0, 0, 0.08)');
  csGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 256, 256);

  // 3. Stacked Gilt Paper Page Edge Albedo + Bump (512x512 striated parchment sheets)
  const edgeSize = 512;
  const pageEdgeAlbedoCanvas = document.createElement('canvas');
  pageEdgeAlbedoCanvas.width = edgeSize;
  pageEdgeAlbedoCanvas.height = edgeSize;
  const peCtx = pageEdgeAlbedoCanvas.getContext('2d')!;

  const pageEdgeBumpCanvas = document.createElement('canvas');
  pageEdgeBumpCanvas.width = edgeSize;
  pageEdgeBumpCanvas.height = edgeSize;
  const pebCtx = pageEdgeBumpCanvas.getContext('2d')!;

  peCtx.fillStyle = '#e5d5b3';
  peCtx.fillRect(0, 0, edgeSize, edgeSize);
  pebCtx.fillStyle = '#808080';
  pebCtx.fillRect(0, 0, edgeSize, edgeSize);

  for (let x = 0; x < edgeSize; x += 2) {
    const jitter = rng();
    const isDarkCrease = x % 6 === 0 || jitter < 0.24;
    peCtx.fillStyle = isDarkCrease
      ? `rgba(146, 116, 66, ${(0.3 + jitter * 0.22).toFixed(2)})`
      : `rgba(248, 238, 210, ${(0.45 + jitter * 0.35).toFixed(2)})`;
    peCtx.fillRect(x, 0, 1.4, edgeSize);

    const bv = isDarkCrease ? 60 : 202;
    pebCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    pebCtx.fillRect(x, 0, 1.5, edgeSize);
  }
  const giltGrad = peCtx.createLinearGradient(0, 0, edgeSize, 0);
  giltGrad.addColorStop(0, 'rgba(208, 168, 86, 0.24)');
  giltGrad.addColorStop(0.5, 'rgba(236, 206, 136, 0.16)');
  giltGrad.addColorStop(1, 'rgba(182, 142, 62, 0.28)');
  peCtx.fillStyle = giltGrad;
  peCtx.fillRect(0, 0, edgeSize, edgeSize);

  // 4. Inner Marbled Archival Endpaper Texture (512x512)
  const endCanvas = document.createElement('canvas');
  endCanvas.width = 512;
  endCanvas.height = 512;
  const eCtx = endCanvas.getContext('2d')!;
  eCtx.fillStyle = '#f2ead9';
  eCtx.fillRect(0, 0, 512, 512);
  eCtx.strokeStyle = 'rgba(13, 59, 46, 0.14)';
  eCtx.lineWidth = 1.4;
  for (let row = -40; row < 560; row += 22) {
    eCtx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y = row + Math.sin(x * 0.032 + row * 0.11) * 9;
      if (x === 0) eCtx.moveTo(x, y);
      else eCtx.lineTo(x, y);
    }
    eCtx.stroke();
  }
  eCtx.strokeStyle = 'rgba(176, 136, 55, 0.26)';
  eCtx.strokeRect(20, 20, 472, 472);

  // 5. Inner Parchment Page Leaf Texture (512x720) shown during cover-opening fan
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 512;
  leafCanvas.height = 720;
  const lfCtx = leafCanvas.getContext('2d')!;
  const leafGrad = lfCtx.createLinearGradient(0, 0, 512, 0);
  leafGrad.addColorStop(0, '#c0b090');
  leafGrad.addColorStop(0.09, '#e7dcc3');
  leafGrad.addColorStop(0.91, '#efe6d0');
  leafGrad.addColorStop(1, '#d8c9a9');
  lfCtx.fillStyle = leafGrad;
  lfCtx.fillRect(0, 0, 512, 720);

  lfCtx.strokeStyle = 'rgba(142, 106, 29, 0.58)';
  lfCtx.lineWidth = 2;
  lfCtx.strokeRect(32, 34, 448, 652);
  lfCtx.strokeStyle = 'rgba(142, 106, 29, 0.25)';
  lfCtx.lineWidth = 1;
  lfCtx.strokeRect(40, 42, 432, 636);

  lfCtx.fillStyle = 'rgba(28, 36, 32, 0.28)';
  lfCtx.fillRect(146, 90, 220, 7);
  lfCtx.fillStyle = 'rgba(142, 106, 29, 0.55)';
  lfCtx.fillRect(216, 114, 80, 2.5);
  for (let line = 0; line < 18; line++) {
    const w = line % 5 === 4 ? 250 : 330;
    lfCtx.fillStyle = 'rgba(32, 40, 36, 0.2)';
    lfCtx.fillRect(90, 160 + line * 24, w, 3.5);
  }

  const leatherAlbedo = configureTexture(
    leatherAlbedoCanvas,
    true,
    maxAnisotropy,
    2,
    2
  );
  const leatherBump = configureTexture(
    leatherBumpCanvas,
    false,
    maxAnisotropy,
    2,
    2
  );
  const leatherRoughness = configureTexture(
    leatherRoughCanvas,
    false,
    maxAnisotropy,
    2,
    2
  );
  const coverOrnament = configureTexture(coverCanvas, true, maxAnisotropy);
  const coverGoldMetalness = configureTexture(
    coverMetalCanvas,
    false,
    maxAnisotropy
  );
  const coverGoldRoughness = configureTexture(
    coverRoughCanvas,
    false,
    maxAnisotropy
  );
  const coverGoldBump = configureTexture(coverBumpCanvas, false, maxAnisotropy);
  const spinePlateAlbedo = configureTexture(
    spinePlateCanvas,
    true,
    maxAnisotropy
  );
  const contactShadowTex = configureTexture(contactCanvas, true, maxAnisotropy);
  const pageEdgeAlbedo = configureTexture(
    pageEdgeAlbedoCanvas,
    true,
    maxAnisotropy,
    2,
    1
  );
  const pageEdgeBump = configureTexture(
    pageEdgeBumpCanvas,
    false,
    maxAnisotropy,
    2,
    1
  );
  const endpaperAlbedo = configureTexture(endCanvas, true, maxAnisotropy);
  const innerPageAlbedo = configureTexture(leafCanvas, true, maxAnisotropy);

  return {
    leatherAlbedo,
    leatherBump,
    leatherRoughness,
    coverOrnament,
    coverGoldMetalness,
    coverGoldRoughness,
    coverGoldBump,
    spinePlateAlbedo,
    contactShadowTex,
    pageEdgeAlbedo,
    pageEdgeBump,
    endpaperAlbedo,
    innerPageAlbedo,
    redrawCoverTypography: () => {
      drawCoverFace();
      drawSpinePlate();
      coverOrnament.needsUpdate = true;
      coverGoldMetalness.needsUpdate = true;
      coverGoldRoughness.needsUpdate = true;
      coverGoldBump.needsUpdate = true;
      spinePlateAlbedo.needsUpdate = true;
    },
    dispose: () => {
      leatherAlbedo.dispose();
      leatherBump.dispose();
      leatherRoughness.dispose();
      coverOrnament.dispose();
      coverGoldMetalness.dispose();
      coverGoldRoughness.dispose();
      coverGoldBump.dispose();
      spinePlateAlbedo.dispose();
      contactShadowTex.dispose();
      pageEdgeAlbedo.dispose();
      pageEdgeBump.dispose();
      endpaperAlbedo.dispose();
      innerPageAlbedo.dispose();
    },
  };
}
