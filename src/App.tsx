import { useCallback, useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { AvatarViewport, AvatarViewportHandle } from './components/AvatarViewport';
import { StudioDock } from './components/StudioDock';
import {
  ACCENT_SWATCHES,
  AvatarConfig,
  AvatarPerformanceMetrics,
  AvatarPresetEntry,
  BackStyle,
  CameraPreset,
  DEFAULT_AVATAR_CONFIG,
  EarStyle,
  ExpressionPreset,
  HairStyle,
  HeadwearStyle,
  LightingPreset,
  OutfitStyle,
  PosePreset,
  ShaderMode,
  SKIN_SWATCHES,
  VisemeType,
} from './types/avatar';

const STORAGE_KEY = 'chromarig_saved_avatars_v1';

const RANDOM_OUTFITS: OutfitStyle[] = ['street-hoodie', 'tactical-suit', 'cyber-kimono'];
const RANDOM_HAIRS: HairStyle[] = ['cyber-bob', 'twin-tails', 'spiky-rebel', 'sleek-halo'];
const RANDOM_EARS: EarStyle[] = ['none', 'fox-ears', 'cat-ears', 'mecha-fins'];
const RANDOM_HEADWEAR: HeadwearStyle[] = ['none', 'tech-visor', 'round-glasses', 'oni-horns'];
const RANDOM_BACK: BackStyle[] = ['none', 'fox-tail', 'holo-wings', 'thruster-pack'];
const RANDOM_SHADERS: ShaderMode[] = ['pbr-studio', 'cel-toon', 'iridescent'];
const HAIR_ROOT_PALETTE = ['#e2e8f0', '#1e293b', '#312e81', '#4c1d95', '#0f172a', '#fde68a'];
const HAIR_TIP_PALETTE = ['#38bdf8', '#fb7185', '#f59e0b', '#10b981', '#c084fc', '#f43f5e'];
const OUTFIT_DARK_PALETTE = ['#151923', '#1e2433', '#23182b', '#111827', '#1c252c'];
const OUTFIT_SEC_PALETTE = ['#334155', '#475569', '#cbd5e1', '#272b38', '#4b5563'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export default function App() {
  const viewportRef = useRef<AvatarViewportHandle | null>(null);

  const [config, setConfig] = useState<AvatarConfig>(DEFAULT_AVATAR_CONFIG);
  const [pose, setPose] = useState<PosePreset>('idle');
  const [expression, setExpression] = useState<ExpressionPreset>('neutral');
  const [viseme, setViseme] = useState<VisemeType>('sil');
  const [voiceTestActive, setVoiceTestActive] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('full');
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('studio');
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [turntableSpin, setTurntableSpin] = useState(false);
  const [autoBlink, setAutoBlink] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [metrics, setMetrics] = useState<AvatarPerformanceMetrics>({
    triangles: 0,
    vertices: 0,
    bones: 0,
    meshes: 0,
    materials: 0,
    heightMeters: 1.66,
    pcRank: 'Excellent',
    questRank: 'Good',
  });

  const [savedPresets, setSavedPresets] = useState<AvatarPresetEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Persist saved builds in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedPresets));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedPresets]);

  // Keyboard shortcut 'H' to toggle Zen / Hide Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Optional Lip-Sync Speech Test Cadence
  useEffect(() => {
    if (!voiceTestActive) return;
    const sequence: VisemeType[] = ['aa', 'oh', 'ee', 'ch', 'aa', 'sil', 'ee', 'oh'];
    let idx = 0;
    const timer = window.setInterval(() => {
      idx = (idx + 1) % sequence.length;
      setViseme(sequence[idx]);
    }, 190);
    return () => {
      window.clearInterval(timer);
      setViseme('sil');
    };
  }, [voiceTestActive]);

  const showToast = useCallback((msg: string) => {
    setExportNotice(msg);
    window.setTimeout(() => {
      setExportNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const handleMetricsUpdate = useCallback((next: AvatarPerformanceMetrics) => {
    setMetrics(next);
  }, []);

  const handleLoadPreset = useCallback((presetConfig: AvatarConfig) => {
    setConfig({ ...presetConfig });
  }, []);

  const handleSavePreset = useCallback(
    (name: string) => {
      const entryId = `custom-${Date.now()}`;
      const newEntry: AvatarPresetEntry = {
        id: entryId,
        name,
        subtitle: `${config.outfit} · ${config.hair}`,
        config: { ...config, id: entryId, name },
        updatedAt: Date.now(),
      };
      setSavedPresets((prev) => [newEntry, ...prev].slice(0, 8));
      showToast(`Saved "${name}"`);
    },
    [config, showToast]
  );

  const handleDeletePreset = useCallback((id: string) => {
    setSavedPresets((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleRandomize = useCallback(() => {
    const accent = pick(ACCENT_SWATCHES).value;
    setConfig((prev) => ({
      ...prev,
      id: `custom-${Date.now()}`,
      name: 'Custom Rig',
      outfit: pick(RANDOM_OUTFITS),
      hair: pick(RANDOM_HAIRS),
      ears: pick(RANDOM_EARS),
      headwear: pick(RANDOM_HEADWEAR),
      backAccessory: pick(RANDOM_BACK),
      shaderMode: pick(RANDOM_SHADERS),
      skinColor: pick(SKIN_SWATCHES).value,
      hairColor: pick(HAIR_ROOT_PALETTE),
      hairTipColor: pick(HAIR_TIP_PALETTE),
      eyeColor: accent,
      outfitPrimary: pick(OUTFIT_DARK_PALETTE),
      outfitSecondary: pick(OUTFIT_SEC_PALETTE),
      accentColor: accent,
    }));
  }, []);

  const handleExportGLB = useCallback(async () => {
    if (!viewportRef.current || isExporting) return;
    setIsExporting(true);
    try {
      await viewportRef.current.exportGLB();
      showToast('Exported VRChat-ready .GLB');
    } catch {
      showToast('Failed to export .GLB');
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, showToast]);

  const handleExportJSON = useCallback(() => {
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-config.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded config JSON');
  }, [config, showToast]);

  const handleCaptureThumbnail = useCallback(() => {
    viewportRef.current?.captureThumbnail();
    showToast('Saved studio PNG snapshot');
  }, [showToast]);

  const handleResetOrbit = useCallback(() => {
    setCameraPreset('full');
    viewportRef.current?.resetCamera();
  }, []);

  const rankTextColor = (rank: string) => {
    if (rank === 'Excellent') return 'text-emerald-400';
    if (rank === 'Good') return 'text-sky-400';
    if (rank === 'Medium') return 'text-amber-300';
    return 'text-rose-400';
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0e14] text-slate-100">
      {/* Full-Viewport 3D WebGL Stage */}
      <AvatarViewport
        ref={viewportRef}
        config={config}
        pose={pose}
        expression={expression}
        viseme={viseme}
        cameraPreset={cameraPreset}
        lightingPreset={lightingPreset}
        showSkeleton={showSkeleton}
        turntableSpin={turntableSpin}
        autoBlink={autoBlink}
        onMetricsUpdate={handleMetricsUpdate}
      />

      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-8 px-6 py-3.5 bg-[#0d1018]/90 border-b border-white/8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <span className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
          ChromaRig
        </span>

        {/* Zone 2: Single-line Camera & View Links */}
        <nav
          aria-label="Camera views"
          className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-400"
        >
          {(
            [
              ['full', 'Full Body'],
              ['bust', 'Bust Shot'],
              ['face', 'Face Close'],
              ['back', 'Back View'],
            ] as [CameraPreset, string][]
          ).map(([preset, label]) => (
            <button
              key={preset}
              type="button"
              onClick={() => setCameraPreset(preset)}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 border-b ${
                cameraPreset === preset
                  ? 'text-white border-sky-400'
                  : 'border-transparent hover:text-slate-100 hover:border-white/30'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleResetOrbit}
            className="whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 border-b border-transparent hover:text-slate-100 hover:border-white/30"
          >
            Reset Orbit
          </button>
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleExportGLB}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-300"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isExporting ? 'Exporting...' : 'Export GLB'}</span>
          </button>
        </div>
      </header>

      {/* Quiet Unboxed Spec Metadata Strip (Top-Left below header, Zero Pills) */}
      <div className="fixed top-16 left-6 z-10 pointer-events-none">
        <div className="text-xs font-medium text-slate-200">{config.name}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400 font-mono-tabular">
          <span>{metrics.triangles.toLocaleString()} tris</span>
          <span aria-hidden="true">·</span>
          <span>{metrics.bones} bones</span>
          <span aria-hidden="true">·</span>
          <span>{metrics.materials} mats</span>
          <span aria-hidden="true">·</span>
          <span>{metrics.heightMeters.toFixed(2)} m</span>
          <span aria-hidden="true">·</span>
          <span>
            PC <strong className={`font-semibold ${rankTextColor(metrics.pcRank)}`}>{metrics.pcRank}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Quest <strong className={`font-semibold ${rankTextColor(metrics.questRank)}`}>{metrics.questRank}</strong>
          </span>
        </div>
      </div>

      {/* Transient Export / Save Notice */}
      {exportNotice && (
        <div className="fixed top-16 right-6 z-20 px-3.5 py-2 rounded-lg bg-[#141925] border border-white/12 text-xs font-medium text-slate-100 shadow-lg">
          {exportNotice}
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <StudioDock
        config={config}
        onChangeConfig={setConfig}
        onLoadPreset={handleLoadPreset}
        savedPresets={savedPresets}
        onSavePreset={handleSavePreset}
        onDeletePreset={handleDeletePreset}
        onRandomize={handleRandomize}
        pose={pose}
        onChangePose={setPose}
        expression={expression}
        onChangeExpression={setExpression}
        viseme={viseme}
        onChangeViseme={(v) => {
          setVoiceTestActive(false);
          setViseme(v);
        }}
        voiceTestActive={voiceTestActive}
        onToggleVoiceTest={() => setVoiceTestActive((v) => !v)}
        lightingPreset={lightingPreset}
        onChangeLighting={setLightingPreset}
        showSkeleton={showSkeleton}
        onToggleSkeleton={() => setShowSkeleton((s) => !s)}
        turntableSpin={turntableSpin}
        onToggleTurntable={() => setTurntableSpin((s) => !s)}
        autoBlink={autoBlink}
        onToggleAutoBlink={() => setAutoBlink((b) => !b)}
        onCaptureThumbnail={handleCaptureThumbnail}
        onExportJSON={handleExportJSON}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
      />
    </div>
  );
}
