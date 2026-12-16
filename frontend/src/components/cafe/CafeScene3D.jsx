import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SKY_MOODS, getDecorationMeta } from '../../utils/cafe3d/sceneCatalog';
import { buildEnvironmentBackdrop, buildCafeStructure } from '../../utils/cafe3d/cafeStructures';
import { buildDecorationProp, updateAnimatedProps } from '../../utils/cafe3d/decorations';

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.45, 2.25, 6.9);
const DEFAULT_TARGET = new THREE.Vector3(0, 1.45, 0.2);

function detectSoftwareRenderer() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: false };
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(rendererName);
    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) loseExt.loseContext();
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

function disposeObjectTree(group) {
  if (!group) return;
  const disposedGeometries = new Set();
  const disposedMaterials = new Set();
  const disposedTextures = new Set();

  group.traverse((obj) => {
    if (obj.geometry && !disposedGeometries.has(obj.geometry)) {
      disposedGeometries.add(obj.geometry);
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat || disposedMaterials.has(mat)) return;
        disposedMaterials.add(mat);
        ['map', 'emissiveMap', 'alphaMap', 'roughnessMap', 'normalMap'].forEach((prop) => {
          if (mat[prop] && !disposedTextures.has(mat[prop])) {
            disposedTextures.add(mat[prop]);
            mat[prop].dispose();
          }
        });
        mat.dispose();
      });
    }
  });
}

function clampCoord(val, min, max) {
  return Math.round(Math.min(max, Math.max(min, val)) * 100) / 100;
}

function CafeScene3D({
  cafeName = 'HomeCafe',
  awningColor = '#C84B31',
  sceneConfig = null,
  height = 420,
  interactive = false,
  selectedId = null,
  onSelectDecoration,
  onMoveDecoration,
  onMenuClick,
  showOverlayControls = true,
  className = '',
}) {
  const mountRef = useRef(null);

  const [webglReady, setWebglReady] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [autoRotate, setAutoRotate] = useState(!interactive);
  const [controlsHidden, setControlsHidden] = useState(false);
  const [hoveringMenu, setHoveringMenu] = useState(false);

  // Refs so Three.js loop & click handlers always read latest props without recreating WebGLRenderer
  const engineRef = useRef(null);
  const autoRotateRef = useRef(autoRotate);
  const interactiveRef = useRef(interactive);
  const selectedIdRef = useRef(selectedId);
  const sceneConfigRef = useRef(sceneConfig);
  const onSelectRef = useRef(onSelectDecoration);
  const onMoveRef = useRef(onMoveDecoration);
  const onMenuClickRef = useRef(onMenuClick);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (engineRef.current?.controls) {
      engineRef.current.controls.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    sceneConfigRef.current = sceneConfig;
  }, [sceneConfig]);

  useEffect(() => {
    onSelectRef.current = onSelectDecoration;
  }, [onSelectDecoration]);

  useEffect(() => {
    onMoveRef.current = onMoveDecoration;
  }, [onMoveDecoration]);

  useEffect(() => {
    onMenuClickRef.current = onMenuClick;
  }, [onMenuClick]);

  const handleResetView = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.camera.position.copy(DEFAULT_CAMERA_POS);
    engine.controls.target.copy(DEFAULT_TARGET);
    engine.controls.update();
  }, []);

  // 1. Mount Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const probe = detectSoftwareRenderer();
    if (!probe.supported) {
      setWebglReady(false);
      return undefined;
    }

    const { isSoftwareGl } = probe;
    let disposed = false;
    let animFrameId = null;
    let animTimeoutId = null;

    const width = container.clientWidth || 800;
    const targetHeight = container.clientHeight || height;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return undefined;
    }

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, targetHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.35;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / targetHeight, 0.1, 100);
    camera.position.copy(DEFAULT_CAMERA_POS);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 12.5;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minAzimuthAngle = -Math.PI * 0.36;
    controls.maxAzimuthAngle = Math.PI * 0.36;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.45;
    controls.update();

    // Lighting rig
    const hemiLight = new THREE.HemisphereLight(0xfff4e0, 0x5c6b58, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff2d6, 1.85);
    keyLight.position.set(5.5, 8.2, 6.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd9e8ff, 0.55);
    fillLight.position.set(-5.5, 4.0, 3.2);
    scene.add(fillLight);

    // Scene layer groups
    const envGroup = new THREE.Group();
    const structureGroup = new THREE.Group();
    const decorationsGroup = new THREE.Group();
    scene.add(envGroup, structureGroup, decorationsGroup);

    const engine = {
      renderer,
      scene,
      camera,
      controls,
      hemiLight,
      keyLight,
      fillLight,
      envGroup,
      structureGroup,
      decorationsGroup,
      envAnimated: [],
      structureAnimated: [],
      propAnimated: [],
      maxAnisotropy: Math.min(renderer.capabilities.getMaxAnisotropy() || 4, 8),
    };
    engineRef.current = engine;

    // WebGL context loss & restoration listeners
    const canvas = renderer.domElement;
    const handleContextLost = (e) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    // Raycasting for clicking/moving decorations
    const raycaster = new THREE.Raycaster();
    const pointerDown = { x: 0, y: 0 };

    const onPointerDown = (e) => {
      pointerDown.x = e.clientX;
      pointerDown.y = e.clientY;
    };

    const onPointerMove = (e) => {
      if (interactiveRef.current || !onMenuClickRef.current) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const propHits = raycaster.intersectObjects(decorationsGroup.children, true);
      const isMenuHit =
        propHits.length > 0 && propHits[0].object.userData?.decorationType === 'CHALKBOARD_MENU';
      canvas.style.cursor = isMenuHit ? 'pointer' : 'grab';
      setHoveringMenu((prev) => (prev === isMenuHit ? prev : isMenuHit));
    };

    const onPointerUp = (e) => {
      const dist = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
      if (dist > 5) return; // Ignore OrbitControls drags

      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);

      // Storefront view: clicking the 3D chalkboard menu opens the café menu
      if (!interactiveRef.current) {
        if (!onMenuClickRef.current) return;
        const propHits = raycaster.intersectObjects(decorationsGroup.children, true);
        if (propHits.length > 0 && propHits[0].object.userData?.decorationType === 'CHALKBOARD_MENU') {
          onMenuClickRef.current();
        }
        return;
      }

      // First check if user clicked an existing decoration
      const propHits = raycaster.intersectObjects(decorationsGroup.children, true);
      if (propHits.length > 0) {
        const hitId = propHits[0].object.userData?.decorationId;
        if (hitId) {
          onSelectRef.current?.(hitId);
          return;
        }
      }

      // Otherwise, if a decoration is selected, reposition it onto clicked cafe surface
      const activeId = selectedIdRef.current;
      const activeDecorations = sceneConfigRef.current?.decorations || [];
      const activeItem = activeDecorations.find((d) => d.id === activeId);
      if (!activeItem) return;

      const surfaceHits = raycaster.intersectObjects(
        [...envGroup.children, ...structureGroup.children],
        true
      );
      const validHit = surfaceHits.find((h) => Boolean(h.object.userData?.placeableSurface));
      if (!validHit) return;

      const meta = getDecorationMeta(activeItem.type);
      const pt = validHit.point;

      let nextPos;
      if (meta.placement === 'ground') {
        nextPos = {
          x: clampCoord(pt.x, -4.1, 4.1),
          y: 0,
          z: clampCoord(pt.z, 0.85, 3.6),
        };
      } else if (meta.placement === 'hang') {
        nextPos = {
          x: clampCoord(pt.x, -2.7, 2.7),
          y: clampCoord(pt.y, 1.75, 2.45),
          z: clampCoord(Math.max(pt.z, 0.85), 0.85, 1.78),
        };
      } else if (meta.placement === 'eave') {
        nextPos = {
          x: clampCoord(pt.x, -1.5, 1.5),
          y: clampCoord(pt.y, 2.0, 2.75),
          z: clampCoord(Math.max(pt.z, 0.72), 0.72, 1.75),
        };
      } else {
        // wall stickers
        nextPos = {
          x: clampCoord(pt.x, -2.4, 2.4),
          y: clampCoord(pt.y, 0.85, 2.55),
          z: 0.66,
        };
      }

      onMoveRef.current?.(activeId, nextPos);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp viewport sizing
    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || height;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Frame pacing loop (respecting software GL fence + reduced motion)
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const glCtx = isSoftwareGl ? renderer.getContext() : null;
    const startMs = performance.now();

    function scheduleNext(fn) {
      if (disposed) return;
      if (isSoftwareGl && glCtx?.fenceSync) {
        const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        glCtx.flush();
        const pollFence = () => {
          if (disposed) {
            glCtx.deleteSync(sync);
            return;
          }
          const status = glCtx.clientWaitSync(sync, 0, 0);
          if (status === glCtx.TIMEOUT_EXPIRED) {
            animTimeoutId = setTimeout(pollFence, 16);
          } else {
            glCtx.deleteSync(sync);
            animTimeoutId = setTimeout(fn, 80);
          }
        };
        animTimeoutId = setTimeout(pollFence, 16);
      } else if (isSoftwareGl) {
        animTimeoutId = setTimeout(fn, 80);
      } else {
        animFrameId = requestAnimationFrame(fn);
      }
    }

    function animate() {
      if (disposed) return;
      const elapsed = reduceMotion ? 0 : (performance.now() - startMs) * 0.001;

      controls.update();

      const allAnims = [
        ...engine.envAnimated,
        ...engine.structureAnimated,
        ...engine.propAnimated,
      ];
      if (!reduceMotion && allAnims.length > 0) {
        updateAnimatedProps(allAnims, elapsed);
      }

      renderer.render(scene, camera);
      scheduleNext(animate);
    }

    animate();

    return () => {
      disposed = true;
      engineRef.current = null;
      if (animFrameId) cancelAnimationFrame(animFrameId);
      if (animTimeoutId) clearTimeout(animTimeoutId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      disposeObjectTree(envGroup);
      disposeObjectTree(structureGroup);
      disposeObjectTree(decorationsGroup);
      envTarget.dispose();
      controls.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [height]);

  // 2. Update sky mood & environment backdrop
  const skyMood = sceneConfig?.skyMood || 'SUNLIT_MORNING';
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const skyMeta = SKY_MOODS.find((s) => s.id === skyMood) || SKY_MOODS[0];
    engine.scene.background = new THREE.Color(skyMeta.skyHex);
    engine.scene.fog = new THREE.FogExp2(skyMeta.fogHex, 0.036);

    if (skyMood === 'NIGHT_MARKET') {
      engine.hemiLight.color.setHex(0x8899cc);
      engine.hemiLight.groundColor.setHex(0x1f2822);
      engine.hemiLight.intensity = 0.72;
      engine.keyLight.color.setHex(0xffe1b0);
      engine.keyLight.intensity = 0.9;
      engine.fillLight.color.setHex(0x6c87d6);
      engine.fillLight.intensity = 0.65;
    } else if (skyMood === 'GOLDEN_HOUR') {
      engine.hemiLight.color.setHex(0xffd6a5);
      engine.hemiLight.groundColor.setHex(0x524034);
      engine.hemiLight.intensity = 0.62;
      engine.keyLight.color.setHex(0xffb86b);
      engine.keyLight.intensity = 1.25;
      engine.fillLight.color.setHex(0xc4b5fd);
      engine.fillLight.intensity = 0.42;
    } else {
      engine.hemiLight.color.setHex(0xfff1db);
      engine.hemiLight.groundColor.setHex(0x4f6149);
      engine.hemiLight.intensity = 0.68;
      engine.keyLight.color.setHex(0xffe9c2);
      engine.keyLight.intensity = 1.25;
      engine.fillLight.color.setHex(0xbad7ff);
      engine.fillLight.intensity = 0.4;
    }

    disposeObjectTree(engine.envGroup);
    engine.envGroup.clear();
    const built = buildEnvironmentBackdrop({ skyMood, maxAnisotropy: engine.maxAnisotropy });
    engine.envGroup.add(built.group);
    engine.envAnimated = built.animatedRefs;
  }, [skyMood]);

  // 3. Update café architecture when theme / name / subtitle / awningColor change
  const theme = sceneConfig?.theme || 'PARISIAN_AWNING';
  const signSubtitle = sceneConfig?.signSubtitle || '';
  const effectiveAwning = sceneConfig?.awningAccent || awningColor || '#C84B31';

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    disposeObjectTree(engine.structureGroup);
    engine.structureGroup.clear();
    const built = buildCafeStructure({
      theme,
      awningColor: effectiveAwning,
      cafeName,
      signSubtitle,
      maxAnisotropy: engine.maxAnisotropy,
    });
    engine.structureGroup.add(built.group);
    engine.structureAnimated = built.animatedRefs;
  }, [theme, effectiveAwning, cafeName, signSubtitle]);

  // 4. Update owner-placed animated decorations & stickers
  const decorations = sceneConfig?.decorations || [];
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    disposeObjectTree(engine.decorationsGroup);
    engine.decorationsGroup.clear();

    const anims = [];
    decorations.forEach((item, index) => {
      const built = buildDecorationProp(item, index, {
        isSelected: interactive && item.id === selectedId,
        maxAnisotropy: engine.maxAnisotropy,
      });
      engine.decorationsGroup.add(built.group);
      if (built.animated) anims.push(built.animated);
    });
    engine.propAnimated = anims;
  }, [decorations, interactive, selectedId]);

  const skyMeta = SKY_MOODS.find((s) => s.id === skyMood) || SKY_MOODS[0];
  const hasChalkboard = Boolean(
    (sceneConfig?.decorations || []).some((d) => d.type === 'CHALKBOARD_MENU')
  );

  return (
    <div
      className={`cafe-3d-stage ${className}`}
      style={{ '--stage-height': `${height}px`, backgroundColor: skyMeta.skyHex }}
    >
      {/* Dedicated WebGL Mount Container — zero React children inside */}
      <div
        ref={mountRef}
        className="cafe-3d-canvas"
        role="img"
        aria-label={`Interactive 3D storefront for ${cafeName}`}
      />

      {hoveringMenu && !interactive && onMenuClick && (
        <div className="cafe-3d-menu-tooltip" role="status">
          📋 Click chalkboard to view menu
        </div>
      )}

      {/* Fallback if WebGL unavailable or context lost */}
      {(!webglReady || contextLost) && (
        <div
          className="cafe-3d-fallback"
          style={{ backgroundColor: effectiveAwning }}
        >
          <p className="cafe-3d-fallback__eyebrow">3D Storefront Preview</p>
          <h2>{cafeName}</h2>
          <p>{signSubtitle || 'Drag-and-orbit 3D view requires WebGL in your browser.'}</p>
        </div>
      )}

      {/* Compact bottom-right camera & orbit HUD dock (no backdrop-filter over WebGL) */}
      {showOverlayControls && webglReady && !contextLost && (
        <div className="cafe-3d-dock">
          {!controlsHidden && (
            <>
              <span className="cafe-3d-dock__hint">
                {interactive
                  ? 'Drag to orbit · Click prop to select · Click café to place'
                  : onMenuClick && hasChalkboard
                    ? 'Drag to orbit · Click the chalkboard to open menu'
                    : 'Drag to orbit · Scroll to zoom'}
              </span>
              <button
                type="button"
                className="cafe-3d-dock__btn"
                onClick={() => setAutoRotate((v) => !v)}
              >
                {autoRotate ? 'Pause orbit' : 'Auto-orbit'}
              </button>
              <button type="button" className="cafe-3d-dock__btn" onClick={handleResetView}>
                Reset view
              </button>
            </>
          )}
          <button
            type="button"
            className="cafe-3d-dock__btn"
            onClick={() => setControlsHidden((v) => !v)}
          >
            {controlsHidden ? 'Show 3D controls' : 'Hide'}
          </button>
        </div>
      )}
    </div>
  );
}

export default CafeScene3D;
