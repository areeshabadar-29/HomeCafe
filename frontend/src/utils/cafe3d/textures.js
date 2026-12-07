import * as THREE from 'three';

function applyTextureQuality(texture, maxAnisotropy = 4) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;
  return texture;
}

export function createStripedAwningTexture(accentHex = '#C84B31', maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FFF7EA';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const stripes = 12;
  const stripeW = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? accentHex : '#FFF5E1';
    ctx.fillRect(i * stripeW, 0, stripeW, canvas.height);
  }

  // Subtle fabric weave shading toward bottom scallop
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, 'rgba(0,0,0,0.12)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  grad.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return applyTextureQuality(tex, maxAnisotropy);
}

export function createBrickWallTexture(baseHex = '#D99B7E', mortarHex = '#F3E8DC', maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 512, 512);

  const rows = 12;
  const cols = 6;
  const rowH = 512 / rows;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const shade = ((r * 7 + c * 13) % 5) * 4 - 8;
      ctx.fillStyle = baseHex;
      ctx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, rowH - 6);
      if (shade !== 0) {
        ctx.fillStyle = shade > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, rowH - 6);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  return applyTextureQuality(tex, maxAnisotropy);
}

export function createCobblePlazaTexture(maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#CFC4B4';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 10;
  const cols = 10;
  const w = 512 / cols;
  const h = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 0 ? 0 : w * 0.5;
    for (let c = -1; c <= cols; c++) {
      const tone = ['#DFD5C6', '#D5C9B7', '#EAE1D4', '#CBBFA9'][(r * 3 + c + 10) % 4];
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.roundRect(c * w + shift + 3, r * h + 3, w - 6, h - 6, 8);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return applyTextureQuality(tex, maxAnisotropy);
}

export function createWoodPlankTexture(baseHex = '#8C5230', maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 512, 30);
    ctx.fillStyle = 'rgba(40,20,10,0.32)';
    ctx.fillRect(0, y + 30, 512, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return applyTextureQuality(tex, maxAnisotropy);
}

export function createCafeSignTexture(cafeName = 'HomeCafe', subtitle = '', accentHex = '#C84B31', maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');

  // Warm cream / timber nameplate
  ctx.fillStyle = '#FFF9EE';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  ctx.strokeStyle = '#143A30';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  const safeTitle = (cafeName || 'HomeCafe').slice(0, 26);
  ctx.fillStyle = '#143A30';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = safeTitle.length > 16 ? '700 50px "Plus Jakarta Sans", sans-serif' : '800 62px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(safeTitle, canvas.width / 2, subtitle ? 92 : canvas.height / 2);

  if (subtitle) {
    ctx.fillStyle = accentHex;
    ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle.slice(0, 34), canvas.width / 2, 156);
  }

  return applyTextureQuality(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createChalkboardTexture(label = "TODAY'S SPECIAL", maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1F2F2A';
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = 'rgba(255, 251, 245, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 292);

  ctx.fillStyle = '#FDE68A';
  ctx.textAlign = 'center';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('FRESH MENU', 128, 62);

  ctx.fillStyle = '#FFFBF5';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  const words = (label || "TODAY'S SPECIAL").slice(0, 18).split(' ');
  words.slice(0, 3).forEach((w, idx) => {
    ctx.fillText(w, 128, 122 + idx * 34);
  });

  // Hand-drawn chalk cup icon
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(96, 232, 64, 44, [4, 4, 18, 18]);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(114, 218);
  ctx.quadraticCurveTo(108, 206, 118, 196);
  ctx.moveTo(138, 218);
  ctx.quadraticCurveTo(132, 206, 142, 196);
  ctx.stroke();

  return applyTextureQuality(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createNeonSignTexture(label = 'OPEN', accentHex = '#F59E0B', maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#131629';
  ctx.fillRect(0, 0, 384, 192);

  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(18, 18, 348, 156, 28);
  ctx.stroke();

  ctx.fillStyle = '#FFF7E0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 46px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((label || 'OPEN').slice(0, 14).toUpperCase(), 192, 98);

  return applyTextureQuality(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, 'rgba(18, 25, 22, 0.55)');
  grad.addColorStop(0.6, 'rgba(18, 25, 22, 0.22)');
  grad.addColorStop(1, 'rgba(18, 25, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
