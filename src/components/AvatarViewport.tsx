import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  AvatarConfig,
  AvatarPerformanceMetrics,
  CameraPreset,
  ExpressionPreset,
  LightingPreset,
  PosePreset,
  VisemeType,
} from '../types/avatar';
import { AvatarMaterialSet, createAvatarMaterialSet } from '../three/avatarMaterials';
import {
  AvatarRigHandles,
  buildVRChatAvatar,
  updateAvatarRigAnimation,
} from '../three/avatarBuilder';

export interface AvatarViewportHandle {
  exportGLB: () => Promise<void>;
  captureThumbnail: () => void;
  resetCamera: () => void;
}

interface AvatarViewportProps {
  config: AvatarConfig;
  pose: PosePreset;
  expression: ExpressionPreset;
  viseme: VisemeType;
  cameraPreset: CameraPreset;
  lightingPreset: LightingPreset;
  showSkeleton: boolean;
  turntableSpin: boolean;
  autoBlink: boolean;
  onMetricsUpdate: (metrics: AvatarPerformanceMetrics) => void;
}

const CAMERA_TARGETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  full: { pos: [0.32, 1.08, 2.7], target: [0, 0.88, 0] },
  bust: { pos: [0.36, 1.42, 1.32], target: [0, 1.28, 0] },
  face: { pos: [0.16, 1.56, 0.72], target: [0, 1.49, 0] },
  back: { pos: [-0.35, 1.12, -2.55], target: [0, 0.9, 0] },
};

const LIGHTING_PROFILES: Record<
  LightingPreset,
  {
    bg: number;
    keyColor: number;
    keyIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rimColor: number;
    rimIntensity: number;
  }
> = {
  studio: {
    bg: 0x0b0e14,
    keyColor: 0xfff5e8,
    keyIntensity: 2.3,
    hemiSky: 0x94b8e8,
    hemiGround: 0x1e2430,
    hemiIntensity: 0.75,
    rimColor: 0x5bc0f8,
    rimIntensity: 1.65,
  },
  sunset: {
    bg: 0x130e17,
    keyColor: 0xffb074,
    keyIntensity: 2.5,
    hemiSky: 0xd97757,
    hemiGround: 0x1c1726,
    hemiIntensity: 0.7,
    rimColor: 0x8b5cf6,
    rimIntensity: 1.8,
  },
  club: {
    bg: 0x090b12,
    keyColor: 0x67e8f9,
    keyIntensity: 2.1,
    hemiSky: 0x38bdf8,
    hemiGround: 0x1e132b,
    hemiIntensity: 0.72,
    rimColor: 0xf43f5e,
    rimIntensity: 2.1,
  },
  daylight: {
    bg: 0x151c28,
    keyColor: 0xffffff,
    keyIntensity: 2.6,
    hemiSky: 0xbae6fd,
    hemiGround: 0x334155,
    hemiIntensity: 0.95,
    rimColor: 0xe0f2fe,
    rimIntensity: 1.2,
  },
};

function createStageFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Subtle concentric calibration rings for studio turntable
  const rings = [0.22, 0.42, 0.68, 0.92];
  rings.forEach((r, idx) => {
    ctx.strokeStyle = idx === 3 ? 'rgba(56, 189, 248, 0.34)' : 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = idx === 3 ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, cx * r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Cardinal tick marks
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 6 === 0 ? cx * 0.82 : cx * 0.88;
    const outer = cx * 0.92;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const AvatarViewport = forwardRef<AvatarViewportHandle, AvatarViewportProps>(
  function AvatarViewport(
    {
      config,
      pose,
      expression,
      viseme,
      cameraPreset,
      lightingPreset,
      showSkeleton,
      turntableSpin,
      autoBlink,
      onMetricsUpdate,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    // Refs for mutable live state inside the Three.js animation loop (never recreate renderer!)
    const stateRef = useRef({
      pose,
      expression,
      viseme,
      showSkeleton,
      turntableSpin,
      autoBlink,
      cameraTransitionActive: false,
      camGoalPos: new THREE.Vector3(...CAMERA_TARGETS.full.pos),
      camGoalTarget: new THREE.Vector3(...CAMERA_TARGETS.full.target),
    });

    stateRef.current.pose = pose;
    stateRef.current.expression = expression;
    stateRef.current.viseme = viseme;
    stateRef.current.showSkeleton = showSkeleton;
    stateRef.current.turntableSpin = turntableSpin;
    stateRef.current.autoBlink = autoBlink;

    const sceneRefs = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      keyLight: THREE.DirectionalLight;
      hemiLight: THREE.HemisphereLight;
      rimLight: THREE.DirectionalLight;
      rig: AvatarRigHandles | null;
      materials: AvatarMaterialSet | null;
      isSoftwareGl: boolean;
      maxAnisotropy: number;
      avatarConfigName: string;
    } | null>(null);

    // Update camera goal whenever cameraPreset changes
    useEffect(() => {
      const preset = CAMERA_TARGETS[cameraPreset];
      stateRef.current.camGoalPos.set(...preset.pos);
      stateRef.current.camGoalTarget.set(...preset.target);
      stateRef.current.cameraTransitionActive = true;
    }, [cameraPreset]);

    // Update lighting profile smoothly
    useEffect(() => {
      const refs = sceneRefs.current;
      if (!refs) return;
      const p = LIGHTING_PROFILES[lightingPreset];
      refs.scene.background = new THREE.Color(p.bg);
      if (refs.scene.fog instanceof THREE.FogExp2) {
        refs.scene.fog.color.setHex(p.bg);
      }
      refs.keyLight.color.setHex(p.keyColor);
      refs.keyLight.intensity = p.keyIntensity;
      refs.hemiLight.color.setHex(p.hemiSky);
      refs.hemiLight.groundColor.setHex(p.hemiGround);
      refs.hemiLight.intensity = p.hemiIntensity;
      refs.rimLight.color.setHex(p.rimColor);
      refs.rimLight.intensity = p.rimIntensity;
    }, [lightingPreset]);

    // Initialize WebGLRenderer & Scene ONCE
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';

      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      const initialProfile = LIGHTING_PROFILES[lightingPreset];
      scene.background = new THREE.Color(initialProfile.bg);
      scene.fog = new THREE.FogExp2(initialProfile.bg, 0.065);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
      camera.position.set(...CAMERA_TARGETS.full.pos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...CAMERA_TARGETS.full.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 0.45;
      controls.maxDistance = 6.0;
      controls.maxPolarAngle = Math.PI * 0.52;
      controls.minPolarAngle = 0.15;
      controls.update();

      controls.addEventListener('start', () => {
        stateRef.current.cameraTransitionActive = false;
      });

      // 3-Point Studio Lighting Rig
      const hemiLight = new THREE.HemisphereLight(
        initialProfile.hemiSky,
        initialProfile.hemiGround,
        initialProfile.hemiIntensity
      );
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(
        initialProfile.keyColor,
        initialProfile.keyIntensity
      );
      keyLight.position.set(2.4, 3.6, 2.8);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      const d = 2.2;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(
        initialProfile.rimColor,
        initialProfile.rimIntensity
      );
      rimLight.position.set(-2.2, 2.5, -2.8);
      scene.add(rimLight);

      if (!isSoftwareGl) {
        RectAreaLightUniformsLib.init();
        const softbox = new THREE.RectAreaLight(0xffffff, 2.2, 1.8, 2.2);
        softbox.position.set(-2.4, 1.8, 1.6);
        softbox.lookAt(0, 1.0, 0);
        scene.add(softbox);
      }

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

      // Studio Stage Floor & Turntable Plinth
      const floorGeo = new THREE.PlaneGeometry(36, 36);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0x0e121a,
        roughness: 0.72,
        metalness: 0.18,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.y = -0.045;
      floorMesh.receiveShadow = true;
      scene.add(floorMesh);

      const plinthGeo = new THREE.CylinderGeometry(0.92, 0.98, 0.045, 48);
      const plinthMat = new THREE.MeshStandardMaterial({
        color: 0x161b26,
        roughness: 0.38,
        metalness: 0.55,
      });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = -0.0225;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const ringTex = createStageFloorTexture(maxAnisotropy);
      const ringGeo = new THREE.CircleGeometry(0.91, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        map: ringTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 0.001;
      scene.add(ringMesh);

      // Contact shadow plane directly under avatar feet
      const shadowTex = createContactShadowTexture();
      const contactGeo = new THREE.PlaneGeometry(0.95, 0.95);
      contactGeo.rotateX(-Math.PI / 2);
      const contactMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      });
      const contactShadow = new THREE.Mesh(contactGeo, contactMat);
      contactShadow.position.y = 0.002;
      scene.add(contactShadow);

      sceneRefs.current = {
        renderer,
        scene,
        camera,
        controls,
        keyLight,
        hemiLight,
        rimLight,
        rig: null,
        materials: null,
        isSoftwareGl,
        maxAnisotropy,
        avatarConfigName: config.name,
      };

      // Build initial avatar
      const initialMats = createAvatarMaterialSet(config, maxAnisotropy, isSoftwareGl);
      const initialRig = buildVRChatAvatar(config, initialMats);
      initialRig.skeletonOverlay.visible = stateRef.current.showSkeleton;
      scene.add(initialRig.root);
      sceneRefs.current.materials = initialMats;
      sceneRefs.current.rig = initialRig;
      onMetricsUpdate(initialRig.metrics);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Animation Loop with Software-WebGL afterDraw pacing
      let frameId = 0;
      let disposed = false;
      const clock = new THREE.Clock();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function tick() {
        if (disposed) return;
        const rawDelta = clock.getDelta();
        const dt = Math.min(rawDelta, 0.1);
        const elapsed = clock.elapsedTime;

        const refs = sceneRefs.current;
        if (refs?.rig) {
          refs.rig.skeletonOverlay.visible = stateRef.current.showSkeleton;
          updateAvatarRigAnimation(
            refs.rig,
            elapsed,
            dt,
            stateRef.current.pose,
            stateRef.current.expression,
            stateRef.current.viseme,
            stateRef.current.autoBlink
          );

          if (stateRef.current.turntableSpin) {
            refs.rig.root.rotation.y += dt * 0.45;
          } else {
            // Smoothly return near 0 when spin is paused only if user isn't wanting static angle?
            // Actually keeping current angle when paused lets user inspect any angle cleanly!
          }
        }

        // Smooth camera preset transition
        if (stateRef.current.cameraTransitionActive) {
          const camDamp = 1 - Math.exp(-7 * dt);
          camera.position.lerp(stateRef.current.camGoalPos, camDamp);
          controls.target.lerp(stateRef.current.camGoalTarget, camDamp);
          if (
            camera.position.distanceTo(stateRef.current.camGoalPos) < 0.01 &&
            controls.target.distanceTo(stateRef.current.camGoalTarget) < 0.01
          ) {
            stateRef.current.cameraTransitionActive = false;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }

      tick();

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', handleResize);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

        controls.dispose();
        sceneRefs.current?.rig?.dispose();
        sceneRefs.current?.materials?.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        plinthGeo.dispose();
        plinthMat.dispose();
        ringGeo.dispose();
        ringMat.dispose();
        ringTex.dispose();
        contactGeo.dispose();
        contactMat.dispose();
        shadowTex.dispose();
        if (scene.environment) scene.environment.dispose();
        renderer.dispose();
        if (container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
        sceneRefs.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Rebuild avatar meshes & materials cleanly whenever config changes
    useEffect(() => {
      const refs = sceneRefs.current;
      if (!refs) return;

      const prevRotationY = refs.rig ? refs.rig.root.rotation.y : 0;
      if (refs.rig) {
        refs.scene.remove(refs.rig.root);
        refs.rig.dispose();
      }
      if (refs.materials) {
        refs.materials.dispose();
      }

      const nextMaterials = createAvatarMaterialSet(
        config,
        refs.maxAnisotropy,
        refs.isSoftwareGl
      );
      const nextRig = buildVRChatAvatar(config, nextMaterials);
      nextRig.root.rotation.y = prevRotationY;
      nextRig.skeletonOverlay.visible = stateRef.current.showSkeleton;
      refs.scene.add(nextRig.root);

      refs.materials = nextMaterials;
      refs.rig = nextRig;
      refs.avatarConfigName = config.name;
      onMetricsUpdate(nextRig.metrics);
    }, [config, onMetricsUpdate]);

    // Expose GLB Export, PNG Snapshot, and Camera Reset
    useImperativeHandle(ref, () => ({
      exportGLB: async () => {
        const refs = sceneRefs.current;
        if (!refs?.rig) return;
        const exporter = new GLTFExporter();
        const safeName = (refs.avatarConfigName || 'vrchat-avatar')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-');

        await new Promise<void>((resolve, reject) => {
          exporter.parse(
            refs.rig!.avatarGroup,
            (result) => {
              const blob =
                result instanceof ArrayBuffer
                  ? new Blob([result], { type: 'model/gltf-binary' })
                  : new Blob([JSON.stringify(result, null, 2)], {
                      type: 'application/json',
                    });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `${safeName}.glb`;
              link.click();
              URL.revokeObjectURL(url);
              resolve();
            },
            (err) => reject(err),
            { binary: true }
          );
        });
      },
      captureThumbnail: () => {
        const refs = sceneRefs.current;
        if (!refs) return;
        refs.renderer.render(refs.scene, refs.camera);
        const dataUrl = refs.renderer.domElement.toDataURL('image/png');
        const safeName = (refs.avatarConfigName || 'vrchat-avatar')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = `${safeName}-thumbnail.png`;
        link.click();
      },
      resetCamera: () => {
        if (sceneRefs.current?.rig) {
          sceneRefs.current.rig.root.rotation.y = 0;
        }
        stateRef.current.camGoalPos.set(...CAMERA_TARGETS.full.pos);
        stateRef.current.camGoalTarget.set(...CAMERA_TARGETS.full.target);
        stateRef.current.cameraTransitionActive = true;
      },
    }));

    return (
      <div className="relative w-full h-full bg-[#0b0e14] select-none">
        <div ref={mountRef} className="w-full h-full" />
        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0b0e14]/95 z-20">
            <div className="max-w-sm text-center px-6 py-5 rounded-xl border border-white/10 bg-[#141821]">
              <p className="text-sm font-semibold text-slate-100">
                3D Viewport Context Paused
              </p>
              <p className="mt-1.5 text-xs text-slate-400">
                Graphics context was temporarily suspended by the browser. Reload or switch tabs to restore rendering.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
