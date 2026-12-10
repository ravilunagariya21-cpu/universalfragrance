import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Box, Pause, Play, RotateCcw, Sparkles, Sun } from 'lucide-react';

const STUDIO_MOODS = {
  warm: {
    key: 'warm',
    label: 'Warm Studio',
    bgTop: '#FBF9F4',
    bgBottom: '#EAE4D7',
    sceneBg: '#F4EFE4',
    rimColor: '#FFD6A5',
    pedestalColor: '#EAE4D8',
    textColor: '#1E261B'
  },
  sage: {
    key: 'sage',
    label: 'Sage Salon',
    bgTop: '#EFF4E9',
    bgBottom: '#DCE6D1',
    sceneBg: '#E7EDE0',
    rimColor: '#9CAF88',
    pedestalColor: '#DCE5D3',
    textColor: '#1E261B'
  },
  noir: {
    key: 'noir',
    label: 'Evening Noir',
    bgTop: '#212A1E',
    bgBottom: '#131811',
    sceneBg: '#192017',
    rimColor: '#E8412C',
    pedestalColor: '#252E22',
    textColor: '#F7F5EF'
  }
};

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function createFrontLabelTexture(product, variantLabel, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');

  // Cream cotton paper texture base
  ctx.fillStyle = '#FCFBF7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper fibers
  ctx.fillStyle = 'rgba(30, 38, 27, 0.02)';
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 197) % canvas.width;
    const y = (i * 313) % canvas.height;
    ctx.fillRect(x, y, 3, 2);
  }

  // Outer fine sage-gold frame
  ctx.strokeStyle = '#9CAF88';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 28, 28, canvas.width - 56, canvas.height - 56, 18);
  ctx.stroke();

  // Inner hair-line frame
  ctx.strokeStyle = accentHex || '#E8412C';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, 44, 44, canvas.width - 88, canvas.height - 88, 12);
  ctx.stroke();

  // Brand crest diamond
  ctx.save();
  ctx.translate(canvas.width / 2, 118);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = '#1E261B';
  ctx.lineWidth = 5;
  ctx.strokeRect(-18, -18, 36, 36);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1E261B';
  ctx.font = '700 32px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('UNIVERSAL', canvas.width / 2, 198);

  ctx.fillStyle = '#53604E';
  ctx.font = '600 18px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('F R A G R A N C E', canvas.width / 2, 228);

  // Horizontal accent bar
  ctx.fillStyle = accentHex || '#E8412C';
  ctx.fillRect(canvas.width / 2 - 48, 266, 96, 4);

  // Product name (auto-fit font size)
  const rawName = String(product?.name || 'SIGNATURE').toUpperCase();
  const fontSize = rawName.length > 14 ? 54 : rawName.length > 10 ? 64 : 74;
  ctx.fillStyle = '#1E261B';
  ctx.font = `800 ${fontSize}px "Georgia", "Times New Roman", serif`;
  const words = rawName.split(' ');
  if (words.length >= 2 && rawName.length > 11) {
    const mid = Math.ceil(words.length / 2);
    ctx.fillText(words.slice(0, mid).join(' '), canvas.width / 2, 390);
    ctx.fillText(words.slice(mid).join(' '), canvas.width / 2, 462);
  } else {
    ctx.fillText(rawName, canvas.width / 2, 425);
  }

  // Sub-category label
  const catText =
    product?.category === 'attar'
      ? '100% ALCOHOL-FREE ATTAR'
      : product?.category === 'solid_perfume'
      ? 'ARTISAN SOLID BALM'
      : product?.category === 'car_freshener'
      ? 'HANGING CAR DIFFUSER'
      : 'EAU DE PARFUM';
  ctx.fillStyle = '#53604E';
  ctx.font = '700 22px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(catText, canvas.width / 2, 548);

  // Notes line
  const notes = String(product?.short_notes || product?.top_notes || 'Crafted Fine Fragrance')
    .replace(/·/g, ' • ')
    .slice(0, 44);
  ctx.fillStyle = '#6A7863';
  ctx.font = '500 21px "Georgia", serif';
  ctx.fillText(notes, canvas.width / 2, 608);

  // Variant volume pill at bottom
  const badgeLabel = String(variantLabel || '50 ml').toUpperCase();
  ctx.fillStyle = '#1E261B';
  drawRoundedRect(ctx, canvas.width / 2 - 110, 740, 220, 62, 31);
  ctx.fill();

  ctx.fillStyle = '#FCFBF7';
  ctx.font = '700 26px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(badgeLabel, canvas.width / 2, 780);

  // Studio origin micro footer
  ctx.fillStyle = '#73826D';
  ctx.font = '600 17px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('SMALL BATCH • INDIA', canvas.width / 2, 870);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createCircularLidTexture(product, variantLabel, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FCFBF7';
  ctx.fillRect(0, 0, 768, 768);

  const cx = 384;
  const cy = 384;

  // Outer sage ring
  ctx.strokeStyle = '#9CAF88';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 336, 0, Math.PI * 2);
  ctx.stroke();

  // Inner accent ring
  ctx.strokeStyle = accentHex || '#E8412C';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 310, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#53604E';
  ctx.font = '700 22px "Inter", Arial, sans-serif';
  ctx.fillText('UNIVERSAL FRAGRANCE', cx, 210);

  const rawName = String(product?.name || 'SOLID BALM').toUpperCase();
  const fs = rawName.length > 13 ? 48 : 58;
  ctx.fillStyle = '#1E261B';
  ctx.font = `800 ${fs}px "Georgia", serif`;
  ctx.fillText(rawName, cx, 368);

  ctx.fillStyle = accentHex || '#E8412C';
  ctx.fillRect(cx - 45, 405, 90, 4);

  ctx.fillStyle = '#53604E';
  ctx.font = '700 22px "Inter", Arial, sans-serif';
  ctx.fillText(`SOLID PERFUME • ${String(variantLabel || '12 gm').toUpperCase()}`, cx, 465);

  ctx.fillStyle = '#73826D';
  ctx.font = '500 20px "Georgia", serif';
  ctx.fillText(String(product?.short_notes || 'Beeswax & Botanical Oils').slice(0, 34), cx, 530);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#B8895A';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    const shade = 140 + Math.sin(y * 0.08) * 18 + ((y * 37) % 14);
    ctx.fillStyle = `rgba(${Math.round(shade)}, ${Math.round(shade * 0.68)}, ${Math.round(
      shade * 0.42
    )}, 0.35)`;
    ctx.fillRect(0, y, 512, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  grad.addColorStop(0, 'rgba(22, 28, 20, 0.38)');
  grad.addColorStop(0.55, 'rgba(22, 28, 20, 0.14)');
  grad.addColorStop(1, 'rgba(22, 28, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function parseBottleScale(variantLabel, category) {
  if (category !== 'perfume') return { sx: 1, sy: 1, sz: 1 };
  const s = String(variantLabel || '').toLowerCase();
  if (s.includes('15')) return { sx: 0.78, sy: 0.86, sz: 0.78 };
  if (s.includes('100')) return { sx: 1.14, sy: 1.12, sz: 1.1 };
  return { sx: 1, sy: 1, sz: 1 };
}

function createExtrudedRoundedBox(width, height, depth, radius = 0.14) {
  const w = width / 2;
  const d = depth / 2;
  const r = Math.min(radius, w * 0.45, d * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 16
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function Product3DPreview({ product, activeVariant, theme }) {
  const mountRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const autoRotateRef = useRef(true);
  const isUncappedRef = useRef(false);

  const [autoRotate, setAutoRotate] = useState(true);
  const [isUncapped, setIsUncapped] = useState(false);
  const [moodKey, setMoodKey] = useState('warm');
  const [webglError, setWebglError] = useState(false);

  const mood = STUDIO_MOODS[moodKey] || STUDIO_MOODS.warm;
  const accentColor = theme?.accent || '#E8412C';
  const liquidTint = useMemo(() => {
    const cat = product?.category;
    if (cat === 'attar') return '#D49A3A';
    if (cat === 'car_freshener') return '#8BA675';
    return theme?.accent || '#D8A35D';
  }, [product?.category, theme?.accent]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    isUncappedRef.current = isUncapped;
  }, [isUncapped]);

  useEffect(() => {
    setIsUncapped(false);
    isUncappedRef.current = false;
  }, [product?.id]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch {
      setWebglError(true);
      return undefined;
    }

    setWebglError(false);
    const width = container.clientWidth || 420;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(mood.sceneBg);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(2.45, 1.45, 4.75);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 6.8;
    controls.minPolarAngle = Math.PI * 0.14;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.target.set(0, 0.32, 0);
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.8;
    controlsRef.current = controls;

    // Studio Lighting
    const ambient = new THREE.AmbientLight('#FFFFFF', 0.75);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#FFF6EA', 2.2);
    keyLight.position.set(3.5, 5.5, 4.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#E7EDE0', 1.1);
    fillLight.position.set(-4.2, 2.8, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(mood.rimColor, 4.5, 14);
    rimLight.position.set(-1.5, 2.6, -3.5);
    scene.add(rimLight);

    // Pedestal & Floor Shadow
    const disposables = [];
    const shadowTex = createFloorShadowTexture();
    disposables.push(shadowTex);

    const plinthGeo = new THREE.CylinderGeometry(1.48, 1.55, 0.14, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: mood.pedestalColor,
      roughness: 0.65,
      metalness: 0.05
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -1.07;
    scene.add(plinth);
    disposables.push(plinthGeo, plinthMat);

    const shadowGeo = new THREE.PlaneGeometry(2.4, 2.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -0.99;
    scene.add(shadowMesh);
    disposables.push(shadowGeo, shadowMat);

    // Product Assembly Root
    const productRoot = new THREE.Group();
    scene.add(productRoot);

    const capGroup = new THREE.Group();
    let capRestPos = new THREE.Vector3(0, 0, 0);
    let capOpenPos = new THREE.Vector3(0, 0.9, 0);
    let capOpenRotZ = 0.14;

    const category = product?.category || 'perfume';
    const variantLabel = activeVariant?.label || product?.variants?.[0]?.label || '50 ml';
    const bottleScale = parseBottleScale(variantLabel, category);

    // Common shared materials — crisp studio glass over rich luminous oil/perfume core
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#F7F9F5',
      transparent: true,
      opacity: 0.32,
      roughness: 0.05,
      metalness: 0.05,
      ior: 1.52,
      reflectivity: 1,
      envMapIntensity: 1.9,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      depthWrite: false
    });
    const liquidMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(liquidTint),
      transparent: true,
      opacity: 0.86,
      roughness: 0.1,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#D5B064',
      metalness: 0.88,
      roughness: 0.22
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#1E261B',
      metalness: 0.62,
      roughness: 0.34
    });
    disposables.push(glassMat, liquidMat, goldMat, darkMetalMat);

    const labelTex = createFrontLabelTexture(product, variantLabel, accentColor);
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.55,
      metalness: 0.04
    });
    disposables.push(labelTex, labelMat);

    if (category === 'attar') {
      // 6 ml Fluted Roll-On Vial
      const vialGeo = new THREE.CylinderGeometry(0.42, 0.4, 1.85, 16);
      const vialMesh = new THREE.Mesh(vialGeo, glassMat);
      vialMesh.position.y = -0.05;
      productRoot.add(vialMesh);
      disposables.push(vialGeo);

      const oilGeo = new THREE.CylinderGeometry(0.35, 0.33, 1.52, 24);
      const oilMesh = new THREE.Mesh(oilGeo, liquidMat);
      oilMesh.position.y = -0.14;
      productRoot.add(oilMesh);
      disposables.push(oilGeo);

      // Wrap label arc around front 160 deg
      const wrapGeo = new THREE.CylinderGeometry(
        0.426,
        0.415,
        1.15,
        40,
        1,
        true,
        -Math.PI * 0.44,
        Math.PI * 0.88
      );
      const wrapMesh = new THREE.Mesh(wrapGeo, labelMat);
      wrapMesh.position.y = -0.05;
      productRoot.add(wrapMesh);
      disposables.push(wrapGeo);

      // Threaded neck + stainless steel roll-on sphere
      const neckGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.24, 32);
      const neckMesh = new THREE.Mesh(neckGeo, goldMat);
      neckMesh.position.y = 0.98;
      productRoot.add(neckMesh);
      disposables.push(neckGeo);

      const chromeMat = new THREE.MeshStandardMaterial({
        color: '#E6EAEF',
        metalness: 0.96,
        roughness: 0.08
      });
      const pearlGeo = new THREE.SphereGeometry(0.14, 28, 28);
      const pearlMesh = new THREE.Mesh(pearlGeo, chromeMat);
      pearlMesh.position.y = 1.13;
      productRoot.add(pearlMesh);
      disposables.push(chromeMat, pearlGeo);

      // Ribbed gold cap
      const capGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.68, 24);
      const capBody = new THREE.Mesh(capGeo, goldMat);
      const capTopGeo = new THREE.CylinderGeometry(0.3, 0.34, 0.06, 24);
      const capTop = new THREE.Mesh(capTopGeo, goldMat);
      capTop.position.y = 0.37;
      capGroup.add(capBody, capTop);
      capRestPos = new THREE.Vector3(0, 1.18, 0);
      capOpenPos = new THREE.Vector3(0.56, 1.52, 0.14);
      capOpenRotZ = -0.3;
      capGroup.position.copy(capRestPos);
      productRoot.add(capGroup);
      disposables.push(capGeo, capTopGeo);
    } else if (category === 'solid_perfume') {
      // 12 gm Artisan Apothecary Jar
      const jarMat = new THREE.MeshStandardMaterial({
        color: '#9CAF88',
        roughness: 0.42,
        metalness: 0.08
      });
      const jarGeo = new THREE.CylinderGeometry(1.06, 1.0, 0.72, 64);
      const jarMesh = new THREE.Mesh(jarGeo, jarMat);
      jarMesh.position.y = -0.62;
      productRoot.add(jarMesh);

      // Inner metallic shoulder rim
      const rimGeo = new THREE.CylinderGeometry(0.98, 0.98, 0.12, 64);
      const rimMesh = new THREE.Mesh(rimGeo, goldMat);
      rimMesh.position.y = -0.22;
      productRoot.add(rimMesh);

      // Golden Solid Balm fill surface visible when uncapped
      const balmMat = new THREE.MeshPhysicalMaterial({
        color: '#E9C679',
        roughness: 0.25,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18
      });
      const balmGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.14, 48);
      const balmMesh = new THREE.Mesh(balmGeo, balmMat);
      balmMesh.position.y = -0.2;
      productRoot.add(balmMesh);

      // Front side mini badge wrap on jar
      const sideBadgeGeo = new THREE.CylinderGeometry(
        1.055,
        1.025,
        0.44,
        40,
        1,
        true,
        -Math.PI * 0.28,
        Math.PI * 0.56
      );
      const sideBadge = new THREE.Mesh(sideBadgeGeo, labelMat);
      sideBadge.position.y = -0.62;
      productRoot.add(sideBadge);

      // Circular Screw Lid with Top Artwork
      const lidBaseGeo = new THREE.CylinderGeometry(1.08, 1.08, 0.24, 64);
      const lidBase = new THREE.Mesh(lidBaseGeo, darkMetalMat);
      const lidBandGeo = new THREE.CylinderGeometry(1.085, 1.085, 0.06, 64);
      const lidBand = new THREE.Mesh(lidBandGeo, goldMat);
      lidBand.position.y = -0.09;

      const lidTex = createCircularLidTexture(product, variantLabel, accentColor);
      const lidArtMat = new THREE.MeshStandardMaterial({
        map: lidTex,
        roughness: 0.48
      });
      const lidArtGeo = new THREE.CircleGeometry(0.98, 64);
      const lidArt = new THREE.Mesh(lidArtGeo, lidArtMat);
      lidArt.rotation.x = -Math.PI / 2;
      lidArt.position.y = 0.122;

      capGroup.add(lidBase, lidBand, lidArt);
      capRestPos = new THREE.Vector3(0, -0.14, 0);
      capOpenPos = new THREE.Vector3(0.88, 0.62, 0.12);
      capOpenRotZ = -0.42;
      capGroup.position.copy(capRestPos);
      productRoot.add(capGroup);

      disposables.push(
        jarMat,
        jarGeo,
        rimGeo,
        balmMat,
        balmGeo,
        sideBadgeGeo,
        lidBaseGeo,
        lidBandGeo,
        lidTex,
        lidArtMat,
        lidArtGeo
      );
    } else if (category === 'car_freshener') {
      // 10 ml Faceted Hexagonal Hanging Car Diffuser (rotated 30deg so flat face sits in front)
      const hexGlassGeo = new THREE.CylinderGeometry(0.76, 0.68, 1.15, 6);
      const hexGlass = new THREE.Mesh(hexGlassGeo, glassMat);
      hexGlass.rotation.y = Math.PI / 6;
      hexGlass.position.y = -0.35;
      productRoot.add(hexGlass);

      const hexOilGeo = new THREE.CylinderGeometry(0.62, 0.56, 0.85, 6);
      const hexOil = new THREE.Mesh(hexOilGeo, liquidMat);
      hexOil.rotation.y = Math.PI / 6;
      hexOil.position.y = -0.44;
      productRoot.add(hexOil);

      // Front flat crystal label plate flush against the front hex facet
      const plateGeo = new THREE.PlaneGeometry(0.58, 0.78);
      const plate = new THREE.Mesh(plateGeo, labelMat);
      plate.position.set(0, -0.36, 0.635);
      productRoot.add(plate);

      // Inner plastic diffuser stopper visible when uncapped
      const plugGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.24, 24);
      const plug = new THREE.Mesh(plugGeo, darkMetalMat);
      plug.position.y = 0.32;
      productRoot.add(plug);

      // Beechwood cap + braided hanging cord arch + wood bead
      const woodTex = createWoodTexture();
      const woodMat = new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.72,
        metalness: 0.04
      });
      const woodCapGeo = new THREE.CylinderGeometry(0.36, 0.44, 0.48, 32);
      const woodCap = new THREE.Mesh(woodCapGeo, woodMat);

      const cordCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.14, 0.22, 0),
        new THREE.Vector3(-0.22, 0.85, 0),
        new THREE.Vector3(0, 1.25, 0),
        new THREE.Vector3(0.22, 0.85, 0),
        new THREE.Vector3(0.14, 0.22, 0)
      ]);
      const cordGeo = new THREE.TubeGeometry(cordCurve, 32, 0.032, 12, false);
      const cordMat = new THREE.MeshStandardMaterial({
        color: '#F2EDE2',
        roughness: 0.88
      });
      const cordMesh = new THREE.Mesh(cordGeo, cordMat);

      const beadGeo = new THREE.SphereGeometry(0.09, 20, 20);
      const beadMesh = new THREE.Mesh(beadGeo, woodMat);
      beadMesh.position.set(0, 0.54, 0);

      capGroup.add(woodCap, cordMesh, beadMesh);
      capRestPos = new THREE.Vector3(0, 0.46, 0);
      capOpenPos = new THREE.Vector3(0, 0.86, 0);
      capOpenRotZ = 0.06;
      capGroup.position.copy(capRestPos);
      productRoot.add(capGroup);

      disposables.push(
        hexGlassGeo,
        hexOilGeo,
        plateGeo,
        plugGeo,
        woodTex,
        woodMat,
        woodCapGeo,
        cordGeo,
        cordMat,
        beadGeo
      );
    } else {
      // Eau de Parfum Architectural Glass Flacon
      const bottleBodyGeo = createExtrudedRoundedBox(1.36, 1.62, 0.86, 0.16);
      const bottleBody = new THREE.Mesh(bottleBodyGeo, glassMat);
      bottleBody.position.y = -0.92;
      productRoot.add(bottleBody);

      // Thick solid glass base cushion
      const baseGlassGeo = createExtrudedRoundedBox(1.16, 0.22, 0.68, 0.12);
      const baseGlass = new THREE.Mesh(baseGlassGeo, glassMat);
      baseGlass.position.y = -0.88;
      productRoot.add(baseGlass);

      // Scented Perfume Liquid inside
      const innerLiqGeo = createExtrudedRoundedBox(1.12, 1.26, 0.64, 0.11);
      const innerLiq = new THREE.Mesh(innerLiqGeo, liquidMat);
      innerLiq.position.y = -0.7;
      productRoot.add(innerLiq);

      // Dip Tube
      const tubeGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.45, 12);
      const tubeMat = new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        transmission: 0.6,
        transparent: true,
        opacity: 0.45
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.position.y = 0.05;
      productRoot.add(tubeMesh);

      // Front Studio Label Plate
      const frontPlateGeo = new THREE.PlaneGeometry(0.94, 1.18);
      const frontPlate = new THREE.Mesh(frontPlateGeo, labelMat);
      frontPlate.position.set(0, -0.1, 0.486);
      productRoot.add(frontPlate);

      // Back Glass Metallic Crest Plate
      const backPlateGeo = new THREE.PlaneGeometry(0.86, 1.1);
      const backPlateMat = new THREE.MeshStandardMaterial({
        color: '#FCFBF7',
        roughness: 0.45,
        transparent: true,
        opacity: 0.72
      });
      const backPlate = new THREE.Mesh(backPlateGeo, backPlateMat);
      backPlate.rotation.y = Math.PI;
      backPlate.position.set(0, -0.1, -0.484);
      productRoot.add(backPlate);

      // Atomizer Collar + Mist Nozzle (revealed on Uncap!)
      const collarGeo = new THREE.CylinderGeometry(0.24, 0.27, 0.16, 36);
      const collar = new THREE.Mesh(collarGeo, goldMat);
      collar.position.y = 0.82;
      productRoot.add(collar);

      const nozzleBodyGeo = new THREE.CylinderGeometry(0.18, 0.19, 0.22, 32);
      const nozzleBody = new THREE.Mesh(nozzleBodyGeo, goldMat);
      nozzleBody.position.y = 0.99;
      productRoot.add(nozzleBody);

      const sprayHoleGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.04, 16);
      const sprayHole = new THREE.Mesh(sprayHoleGeo, darkMetalMat);
      sprayHole.rotation.x = Math.PI / 2;
      sprayHole.position.set(0, 1.0, 0.18);
      productRoot.add(sprayHole);

      // Stepped Magnetic Luxury Cap
      const capLowerGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.56, 36);
      const capLower = new THREE.Mesh(capLowerGeo, darkMetalMat);
      const capRingGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.06, 36);
      const capRing = new THREE.Mesh(capRingGeo, goldMat);
      capRing.position.y = -0.25;
      const capCrownGeo = new THREE.CylinderGeometry(0.35, 0.38, 0.06, 36);
      const capCrown = new THREE.Mesh(capCrownGeo, goldMat);
      capCrown.position.y = 0.3;

      capGroup.add(capLower, capRing, capCrown);
      capRestPos = new THREE.Vector3(0, 1.15, 0);
      capOpenPos = new THREE.Vector3(0.66, 1.54, 0.14);
      capOpenRotZ = -0.32;
      capGroup.position.copy(capRestPos);
      productRoot.add(capGroup);

      productRoot.scale.set(bottleScale.sx, bottleScale.sy, bottleScale.sz);

      disposables.push(
        bottleBodyGeo,
        baseGlassGeo,
        innerLiqGeo,
        tubeGeo,
        tubeMat,
        frontPlateGeo,
        backPlateGeo,
        backPlateMat,
        collarGeo,
        nozzleBodyGeo,
        sprayHoleGeo,
        capLowerGeo,
        capRingGeo,
        capCrownGeo
      );
    }

    // Smooth Resize Handling
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    ro.observe(container);

    // Animation loop
    let animId = 0;
    let uncappedBlend = 0;
    const targetPos = new THREE.Vector3();
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);

      const goal = isUncappedRef.current ? 1 : 0;
      uncappedBlend += (goal - uncappedBlend) * Math.min(1, dt * 8);

      targetPos.lerpVectors(capRestPos, capOpenPos, uncappedBlend);
      capGroup.position.copy(targetPos);
      capGroup.rotation.z = capOpenRotZ * uncappedBlend;

      // Subtle luxury levitation when uncapped
      productRoot.position.y = Math.sin(clock.elapsedTime * 1.4) * 0.018 * uncappedBlend;

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      controls.dispose();
      envTexture.dispose();
      pmremGenerator.dispose();
      for (const item of disposables) {
        if (item && typeof item.dispose === 'function') item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [product, activeVariant?.id, activeVariant?.label, accentColor, liquidTint, mood.sceneBg, mood.pedestalColor, mood.rimColor]);

  const handleResetView = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(2.45, 1.45, 4.75);
      controlsRef.current.target.set(0, 0.32, 0);
      controlsRef.current.update();
    }
  };

  const uncapLabel =
    product?.category === 'solid_perfume'
      ? isUncapped
        ? 'Close Jar'
        : 'Open Jar'
      : isUncapped
      ? 'Cap Bottle'
      : 'Uncap Bottle';

  if (webglError) {
    return (
      <div
        className="rounded-3xl border p-8 text-center space-y-4"
        style={{ backgroundColor: theme?.surfaceBg || '#F7F5EF', borderColor: theme?.border || '#D5DEC9' }}
      >
        <img
          src={activeVariant?.image_url || product?.image_url}
          alt={product?.name}
          className="w-48 h-56 mx-auto rounded-2xl object-cover shadow-md"
        />
        <p className="text-sm font-semibold" style={{ color: theme?.ink || '#1E261B' }}>
          3D hardware preview is unavailable on this browser. Showing studio photo instead.
        </p>
      </div>
    );
  }

  return (
    <div
      className="relative rounded-3xl border overflow-hidden shadow-lg select-none transition-colors duration-500"
      style={{
        background: `linear-gradient(180deg, ${mood.bgTop} 0%, ${mood.bgBottom} 100%)`,
        borderColor: theme?.border || '#D5DEC9'
      }}
    >
      {/* Top Overlay Header */}
      <div className="absolute top-3.5 inset-x-3.5 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-xs border text-[11px] font-bold shadow-2xs"
          style={{ borderColor: theme?.border || '#D5DEC9', color: '#1E261B' }}
        >
          <Box className="w-3.5 h-3.5" style={{ color: accentColor }} />
          <span>3D Studio</span>
          <span className="text-[#53604E] font-medium">
            · {activeVariant?.label || '50 ml'}
          </span>
        </div>

        {/* Lighting Mood Selector */}
        <div className="pointer-events-auto inline-flex items-center gap-1 p-1 rounded-full bg-white/90 backdrop-blur-xs border border-[#D5DEC9] shadow-2xs">
          {Object.values(STUDIO_MOODS).map((m) => {
            const active = moodKey === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setMoodKey(m.key)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1E261B] text-white'
                    : 'text-[#53604E] hover:text-[#1E261B]'
                }`}
              >
                {m.key === 'warm' ? 'Warm' : m.key === 'sage' ? 'Sage' : 'Noir'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Three.js Canvas Mount */}
      <div
        ref={mountRef}
        className="w-full h-[360px] sm:h-[430px] cursor-grab active:cursor-grabbing touch-none"
        aria-label={`Interactive 3D bottle preview of ${product?.name}`}
      />

      {/* Bottom Interactive Controls Bar */}
      <div className="px-4 py-3 bg-white/92 backdrop-blur-md border-t border-[#D5DEC9]/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsUncapped((v) => !v)}
            style={{
              backgroundColor: isUncapped ? accentColor : '#1E261B',
              color: '#FFFFFF'
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer shadow-2xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {uncapLabel}
          </button>

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] hover:border-[#1E261B] text-xs font-semibold text-[#1E261B] cursor-pointer"
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoRotate ? 'Pause' : 'Spin'}
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#D5DEC9] bg-white hover:border-[#1E261B] text-xs font-semibold text-[#53604E] hover:text-[#1E261B] cursor-pointer"
            title="Reset 3D camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        <span className="text-[11px] font-medium text-[#53604E] inline-flex items-center gap-1">
          <Sun className="w-3 h-3 text-[#9CAF88]" />
          Drag 360° · Pinch/scroll zoom
        </span>
      </div>
    </div>
  );
}
