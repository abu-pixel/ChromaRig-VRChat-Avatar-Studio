import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  RotateCcw,
  Save,
  Shuffle,
  Trash2,
} from 'lucide-react';
import {
  ACCENT_SWATCHES,
  AvatarConfig,
  AvatarPresetEntry,
  BackStyle,
  BUILTIN_AVATAR_PRESETS,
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
} from '../types/avatar';

type DockTab = 'presets' | 'build' | 'materials' | 'pose' | 'scale';

interface StudioDockProps {
  config: AvatarConfig;
  onChangeConfig: (updater: (prev: AvatarConfig) => AvatarConfig) => void;
  onLoadPreset: (config: AvatarConfig) => void;
  savedPresets: AvatarPresetEntry[];
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onRandomize: () => void;
  pose: PosePreset;
  onChangePose: (pose: PosePreset) => void;
  expression: ExpressionPreset;
  onChangeExpression: (expr: ExpressionPreset) => void;
  viseme: VisemeType;
  onChangeViseme: (viseme: VisemeType) => void;
  voiceTestActive: boolean;
  onToggleVoiceTest: () => void;
  lightingPreset: LightingPreset;
  onChangeLighting: (lighting: LightingPreset) => void;
  showSkeleton: boolean;
  onToggleSkeleton: () => void;
  turntableSpin: boolean;
  onToggleTurntable: () => void;
  autoBlink: boolean;
  onToggleAutoBlink: () => void;
  onCaptureThumbnail: () => void;
  onExportJSON: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const TABS: { id: DockTab; label: string }[] = [
  { id: 'presets', label: 'Presets' },
  { id: 'build', label: 'Parts & Gear' },
  { id: 'materials', label: 'Shaders & Colors' },
  { id: 'pose', label: 'Pose & Visemes' },
  { id: 'scale', label: 'Proportions & Stage' },
];

export const StudioDock: React.FC<StudioDockProps> = ({
  config,
  onChangeConfig,
  onLoadPreset,
  savedPresets,
  onSavePreset,
  onDeletePreset,
  onRandomize,
  pose,
  onChangePose,
  expression,
  onChangeExpression,
  viseme,
  onChangeViseme,
  voiceTestActive,
  onToggleVoiceTest,
  lightingPreset,
  onChangeLighting,
  showSkeleton,
  onToggleSkeleton,
  turntableSpin,
  onToggleTurntable,
  autoBlink,
  onToggleAutoBlink,
  onCaptureThumbnail,
  onExportJSON,
  collapsed,
  onToggleCollapse,
}) => {
  const [activeTab, setActiveTab] = useState<DockTab>('build');
  const [newPresetName, setNewPresetName] = useState('');

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPresetName.trim() || config.name || 'Custom Avatar';
    onSavePreset(trimmed);
    setNewPresetName('');
  };

  const segmentedBtn = (active: boolean) =>
    `px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 ${
      active
        ? 'bg-sky-500 text-slate-950 font-semibold'
        : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1] hover:text-white'
    }`;

  return (
    <div
      className="fixed bottom-4 left-1/2 z-20 w-[min(960px,95vw)] pointer-events-none transition-transform duration-200 ease-out"
      style={{
        transform: collapsed
          ? 'translate(-50%, calc(100% - 36px))'
          : 'translate(-50%, 0)',
      }}
    >
      {/* Top Collapse Handle */}
      <div className="flex justify-center mb-1.5">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-lg bg-[#131722] border border-b-0 border-white/12 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Main Dock Container (solid surface over WebGL, zero backdrop-blur) */}
      <div className="pointer-events-auto rounded-xl bg-[#121620] border border-white/12 shadow-2xl overflow-hidden">
        {/* Dock Tab Bar + Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-white/8 bg-[#0f131c]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  activeTab === tab.id
                    ? 'bg-white/12 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSkeleton}
              className={segmentedBtn(showSkeleton)}
              title="Toggle humanoid bone rig overlay"
            >
              Skeleton
            </button>
            <button
              type="button"
              onClick={onToggleTurntable}
              className={segmentedBtn(turntableSpin)}
              title="Toggle turntable rotation"
            >
              Spin
            </button>
            <button
              type="button"
              onClick={onRandomize}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
              title="Randomize avatar parts and palette"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Randomize</span>
            </button>
          </div>
        </div>

        {/* Active Tab Content */}
        <div className="p-4 max-h-[210px] overflow-y-auto studio-scroll">
          {activeTab === 'presets' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {BUILTIN_AVATAR_PRESETS.map((preset) => {
                  const isActive = config.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onLoadPreset(preset.config)}
                      className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 ${
                        isActive
                          ? 'bg-sky-500/12 border-sky-400/60 text-white'
                          : 'bg-white/[0.03] border-white/8 text-slate-300 hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">
                          {preset.name}
                        </span>
                        <span
                          className="w-3 h-3 rounded-sm shrink-0 border border-white/20"
                          style={{ backgroundColor: preset.config.accentColor }}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400 truncate">
                        {preset.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/8">
                <form onSubmit={handleSaveSubmit} className="flex items-center gap-2 flex-1 min-w-[240px]">
                  <input
                    type="text"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    placeholder="Name current avatar build..."
                    aria-label="Avatar preset name"
                    className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-md bg-black/35 border border-white/12 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save Build</span>
                  </button>
                </form>

                {savedPresets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {savedPresets.map((item) => (
                      <div
                        key={item.id}
                        className="inline-flex items-center gap-1 rounded-md bg-white/[0.05] border border-white/10 pl-2.5 pr-1 py-1"
                      >
                        <button
                          type="button"
                          onClick={() => onLoadPreset(item.config)}
                          className="text-xs text-slate-200 hover:text-white whitespace-nowrap cursor-pointer"
                        >
                          {item.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePreset(item.id)}
                          aria-label={`Delete ${item.name}`}
                          className="p-1 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'build' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-3">
              {/* Outfit */}
              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Outfit Silhouette
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['street-hoodie', 'Street Hoodie'],
                      ['tactical-suit', 'Tactical Suit'],
                      ['cyber-kimono', 'Cyber Kimono'],
                    ] as [OutfitStyle, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, outfit: val }))
                      }
                      className={segmentedBtn(config.outfit === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hair */}
              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Hairstyle
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['cyber-bob', 'Cyber Bob'],
                      ['twin-tails', 'Twin Tails'],
                      ['spiky-rebel', 'Spiky Rebel'],
                      ['sleek-halo', 'Halo Cut'],
                    ] as [HairStyle, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, hair: val }))
                      }
                      className={segmentedBtn(config.hair === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Kemono / Cyber Ears */}
              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Ears & Antennas
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['none', 'None'],
                      ['fox-ears', 'Fox Ears'],
                      ['cat-ears', 'Cat Ears'],
                      ['mecha-fins', 'Mecha Fins'],
                    ] as [EarStyle, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, ears: val }))
                      }
                      className={segmentedBtn(config.ears === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Headwear */}
              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Headwear
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['none', 'None'],
                      ['tech-visor', 'Tech Visor'],
                      ['round-glasses', 'Glasses'],
                      ['oni-horns', 'Oni Horns'],
                    ] as [HeadwearStyle, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, headwear: val }))
                      }
                      className={segmentedBtn(config.headwear === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Back Accessory */}
              <div className="md:col-span-2">
                <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Back & PhysBone Gear
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['none', 'None'],
                      ['fox-tail', 'Articulated Fox Tail'],
                      ['holo-wings', 'Holo Wings'],
                      ['thruster-pack', 'Thruster Pack'],
                    ] as [BackStyle, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, backAccessory: val }))
                      }
                      className={segmentedBtn(config.backAccessory === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'materials' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Shader Pipeline */}
              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-2">
                  Shader Pipeline
                </div>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {(
                    [
                      ['pbr-studio', 'PBR Studio'],
                      ['cel-toon', 'Cel Toon'],
                      ['iridescent', 'Iridescent'],
                    ] as [ShaderMode, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, shaderMode: val }))
                      }
                      className={segmentedBtn(config.shaderMode === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Skin Tone
                </div>
                <div className="flex items-center gap-2">
                  {SKIN_SWATCHES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      title={s.label}
                      aria-label={`Skin tone ${s.label}`}
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, skinColor: s.value }))
                      }
                      className={`w-6 h-6 rounded-md border transition-transform cursor-pointer ${
                        config.skinColor.toLowerCase() === s.value.toLowerCase()
                          ? 'border-sky-400 scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: s.value }}
                    />
                  ))}
                </div>
              </div>

              {/* Hair & Eye Colors */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-medium text-slate-400">
                  Hair & Eye Iris
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                    <span>Hair Root</span>
                    <input
                      type="color"
                      value={config.hairColor}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({ ...prev, hairColor: e.target.value }))
                      }
                      className="w-full h-8 rounded cursor-pointer bg-transparent border border-white/15"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                    <span>Hair Tips</span>
                    <input
                      type="color"
                      value={config.hairTipColor}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({ ...prev, hairTipColor: e.target.value }))
                      }
                      className="w-full h-8 rounded cursor-pointer bg-transparent border border-white/15"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                    <span>Iris</span>
                    <input
                      type="color"
                      value={config.eyeColor}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({ ...prev, eyeColor: e.target.value }))
                      }
                      className="w-full h-8 rounded cursor-pointer bg-transparent border border-white/15"
                    />
                  </label>
                </div>
              </div>

              {/* Outfit & Emissive Accent */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-medium text-slate-400">
                  Outfit Palette & Emissive Glow
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                    <span>Primary Fabric</span>
                    <input
                      type="color"
                      value={config.outfitPrimary}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          outfitPrimary: e.target.value,
                        }))
                      }
                      className="w-full h-8 rounded cursor-pointer bg-transparent border border-white/15"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                    <span>Secondary Trim</span>
                    <input
                      type="color"
                      value={config.outfitSecondary}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          outfitSecondary: e.target.value,
                        }))
                      }
                      className="w-full h-8 rounded cursor-pointer bg-transparent border border-white/15"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  {ACCENT_SWATCHES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      title={s.label}
                      aria-label={`Glow accent ${s.label}`}
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, accentColor: s.value }))
                      }
                      className={`w-6 h-6 rounded-md border transition-transform cursor-pointer ${
                        config.accentColor.toLowerCase() === s.value.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: s.value }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'pose' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Locomotion & Rig Poses */}
              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Body Pose & Calibration
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['idle', 'Idle'],
                      ['wave', 'Wave'],
                      ['tpose', 'T-Pose'],
                      ['apose', 'A-Pose'],
                      ['dance', 'Dance'],
                      ['sit', 'Sit'],
                    ] as [PosePreset, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangePose(val)}
                      className={segmentedBtn(pose === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Facial Expressions */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium text-slate-400">
                    Facial Expression
                  </span>
                  <button
                    type="button"
                    onClick={onToggleAutoBlink}
                    className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded cursor-pointer ${
                      autoBlink
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'bg-white/5 text-slate-400'
                    }`}
                  >
                    <Eye className="w-3 h-3" aria-hidden="true" />
                    <span>Auto-Blink</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['neutral', 'Neutral'],
                      ['happy', 'Happy'],
                      ['wink', 'Wink'],
                      ['surprised', 'Surprised'],
                      ['smug', 'Smug'],
                      ['focused', 'Focused'],
                    ] as [ExpressionPreset, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeExpression(val)}
                      className={segmentedBtn(expression === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* VRChat Lip-Sync Visemes */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium text-slate-400">
                    Lip-Sync Visemes
                  </span>
                  <button
                    type="button"
                    onClick={onToggleVoiceTest}
                    className={`text-[11px] px-2 py-0.5 rounded cursor-pointer ${
                      voiceTestActive
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'bg-white/8 text-slate-300 hover:bg-white/14'
                    }`}
                  >
                    {voiceTestActive ? 'Stop Speech Test' : 'Test Speech Loop'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['sil', 'sil'],
                      ['aa', 'aa'],
                      ['oh', 'oh'],
                      ['ee', 'ee'],
                      ['ch', 'ch'],
                    ] as [VisemeType, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeViseme(val)}
                      className={`${segmentedBtn(viseme === val)} font-mono-tabular`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'scale' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Body Proportions */}
              <div className="md:col-span-2 grid grid-cols-2 gap-x-5 gap-y-3">
                <label className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Avatar Height</span>
                    <span className="font-mono-tabular text-sky-300">
                      {(1.66 * config.heightScale).toFixed(2)} m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.82}
                    max={1.18}
                    step={0.01}
                    value={config.heightScale}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        heightScale: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Head Scale</span>
                    <span className="font-mono-tabular text-sky-300">
                      {Math.round(config.headScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.2}
                    step={0.01}
                    value={config.headScale}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        headScale: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Shoulder Width</span>
                    <span className="font-mono-tabular text-sky-300">
                      {Math.round(config.shoulderWidth * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.2}
                    step={0.01}
                    value={config.shoulderWidth}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        shoulderWidth: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Limb Thickness</span>
                    <span className="font-mono-tabular text-sky-300">
                      {Math.round(config.limbThickness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.2}
                    step={0.01}
                    value={config.limbThickness}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        limbThickness: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full studio-slider"
                  />
                </label>
              </div>

              {/* Lighting Stage & Export Utilities */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-medium text-slate-400">
                  World Lighting Test
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['studio', 'Studio'],
                      ['sunset', 'Sunset'],
                      ['club', 'Club'],
                      ['daylight', 'Daylight'],
                    ] as [LightingPreset, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onChangeLighting(val)}
                      className={segmentedBtn(lightingPreset === val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onCaptureThumbnail}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Snapshot PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportJSON}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Config JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        heightScale: 1,
                        headScale: 1,
                        shoulderWidth: 1,
                        limbThickness: 1,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] transition-colors whitespace-nowrap cursor-pointer"
                    title="Reset body proportions"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
