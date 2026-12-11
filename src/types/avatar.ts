export type OutfitStyle = 'street-hoodie' | 'tactical-suit' | 'cyber-kimono';
export type HairStyle = 'cyber-bob' | 'twin-tails' | 'spiky-rebel' | 'sleek-halo';
export type EarStyle = 'none' | 'fox-ears' | 'cat-ears' | 'mecha-fins';
export type HeadwearStyle = 'none' | 'tech-visor' | 'round-glasses' | 'oni-horns';
export type BackStyle = 'none' | 'fox-tail' | 'holo-wings' | 'thruster-pack';
export type ShaderMode = 'pbr-studio' | 'cel-toon' | 'iridescent';

export type ExpressionPreset =
  | 'neutral'
  | 'happy'
  | 'wink'
  | 'surprised'
  | 'smug'
  | 'focused';

export type VisemeType = 'sil' | 'aa' | 'oh' | 'ee' | 'ch';

export type PosePreset = 'idle' | 'wave' | 'tpose' | 'apose' | 'dance' | 'sit';
export type CameraPreset = 'full' | 'bust' | 'face' | 'back';
export type LightingPreset = 'studio' | 'sunset' | 'club' | 'daylight';

export interface AvatarConfig {
  id: string;
  name: string;
  outfit: OutfitStyle;
  hair: HairStyle;
  ears: EarStyle;
  headwear: HeadwearStyle;
  backAccessory: BackStyle;
  shaderMode: ShaderMode;
  skinColor: string;
  hairColor: string;
  hairTipColor: string;
  eyeColor: string;
  outfitPrimary: string;
  outfitSecondary: string;
  accentColor: string;
  heightScale: number; // 0.82 to 1.18 (maps ~1.40m to 2.00m)
  headScale: number; // 0.85 to 1.2
  shoulderWidth: number; // 0.85 to 1.2
  limbThickness: number; // 0.85 to 1.2
}

export type VRChatRank = 'Excellent' | 'Good' | 'Medium' | 'Poor' | 'Very Poor';

export interface AvatarPerformanceMetrics {
  triangles: number;
  vertices: number;
  bones: number;
  meshes: number;
  materials: number;
  heightMeters: number;
  pcRank: VRChatRank;
  questRank: VRChatRank;
}

export interface AvatarPresetEntry {
  id: string;
  name: string;
  subtitle: string;
  config: AvatarConfig;
  updatedAt?: number;
}

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  id: 'kitsune-street',
  name: 'Kitsune Street',
  outfit: 'street-hoodie',
  hair: 'twin-tails',
  ears: 'fox-ears',
  headwear: 'tech-visor',
  backAccessory: 'fox-tail',
  shaderMode: 'pbr-studio',
  skinColor: '#f6d8c8',
  hairColor: '#e2e8f0',
  hairTipColor: '#38bdf8',
  eyeColor: '#0ea5e9',
  outfitPrimary: '#1e2433',
  outfitSecondary: '#334155',
  accentColor: '#38bdf8',
  heightScale: 1.0,
  headScale: 1.0,
  shoulderWidth: 1.0,
  limbThickness: 1.0,
};

export const BUILTIN_AVATAR_PRESETS: AvatarPresetEntry[] = [
  {
    id: 'kitsune-street',
    name: 'Kitsune Street',
    subtitle: 'Street Hoodie · Twin Tails · Fox Rig',
    config: DEFAULT_AVATAR_CONFIG,
  },
  {
    id: 'aegis-mecha',
    name: 'Aegis Unit-04',
    subtitle: 'Tactical Suit · Mecha Fins · Thruster',
    config: {
      id: 'aegis-mecha',
      name: 'Aegis Unit-04',
      outfit: 'tactical-suit',
      hair: 'spiky-rebel',
      ears: 'mecha-fins',
      headwear: 'tech-visor',
      backAccessory: 'thruster-pack',
      shaderMode: 'iridescent',
      skinColor: '#e5cfc4',
      hairColor: '#1e293b',
      hairTipColor: '#f59e0b',
      eyeColor: '#f59e0b',
      outfitPrimary: '#181c24',
      outfitSecondary: '#475569',
      accentColor: '#f59e0b',
      heightScale: 1.08,
      headScale: 0.96,
      shoulderWidth: 1.1,
      limbThickness: 1.05,
    },
  },
  {
    id: 'shrine-sakura',
    name: 'Shrine Mirage',
    subtitle: 'Cyber Kimono · Halo Cut · Holo Wings',
    config: {
      id: 'shrine-sakura',
      name: 'Shrine Mirage',
      outfit: 'cyber-kimono',
      hair: 'sleek-halo',
      ears: 'cat-ears',
      headwear: 'oni-horns',
      backAccessory: 'holo-wings',
      shaderMode: 'cel-toon',
      skinColor: '#fae2d5',
      hairColor: '#2e1a36',
      hairTipColor: '#fb7185',
      eyeColor: '#f43f5e',
      outfitPrimary: '#24182c',
      outfitSecondary: '#e2e8f0',
      accentColor: '#fb7185',
      heightScale: 0.96,
      headScale: 1.02,
      shoulderWidth: 0.95,
      limbThickness: 0.94,
    },
  },
  {
    id: 'monochrome-noir',
    name: 'Vespera Noir',
    subtitle: 'Street Hoodie · Cyber Bob · Glasses',
    config: {
      id: 'monochrome-noir',
      name: 'Vespera Noir',
      outfit: 'street-hoodie',
      hair: 'cyber-bob',
      ears: 'cat-ears',
      headwear: 'round-glasses',
      backAccessory: 'none',
      shaderMode: 'pbr-studio',
      skinColor: '#cfa38c',
      hairColor: '#171923',
      hairTipColor: '#94a3b8',
      eyeColor: '#10b981',
      outfitPrimary: '#111319',
      outfitSecondary: '#272b38',
      accentColor: '#10b981',
      heightScale: 1.02,
      headScale: 0.98,
      shoulderWidth: 1.0,
      limbThickness: 0.98,
    },
  },
];

export const SKIN_SWATCHES = [
  { label: 'Porcelain', value: '#fae2d5' },
  { label: 'Warm Ivory', value: '#f6d8c8' },
  { label: 'Peach Tan', value: '#e2b79e' },
  { label: 'Caramel', value: '#c68b6b' },
  { label: 'Deep Umber', value: '#7c4d38' },
  { label: 'Synth Pale', value: '#d8e2ec' },
];

export const ACCENT_SWATCHES = [
  { label: 'Sky', value: '#38bdf8' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Rose', value: '#fb7185' },
  { label: 'Emerald', value: '#10b981' },
  { label: 'Violet', value: '#a78bfa' },
  { label: 'Crimson', value: '#ef4444' },
];
