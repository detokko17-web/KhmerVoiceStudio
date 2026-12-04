import fs from 'fs';
import path from 'path';
import type { ExportRecord, VoiceProfile, VoiceStylePreset } from '../src/types/studio';

const ROOT_DIR = process.cwd();
const CONFIG_STYLES_PATH = path.join(ROOT_DIR, 'config', 'voice_styles.json');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const CLONED_DIR = path.join(DATA_DIR, 'cloned_voices');
const EXPORTS_DIR = path.join(DATA_DIR, 'exports');
const PROFILES_JSON = path.join(CLONED_DIR, 'voice_profiles.json');
const EXPORTS_JSON = path.join(EXPORTS_DIR, 'exports_index.json');

export function ensureStorageDirectories() {
  fs.mkdirSync(CLONED_DIR, { recursive: true });
  fs.mkdirSync(EXPORTS_DIR, { recursive: true });
  if (!fs.existsSync(PROFILES_JSON)) {
    fs.writeFileSync(PROFILES_JSON, '[]', 'utf-8');
  }
  if (!fs.existsSync(EXPORTS_JSON)) {
    fs.writeFileSync(EXPORTS_JSON, '[]', 'utf-8');
  }
}

export const BUILTIN_VOICES: VoiceProfile[] = [
  {
    id: 'builtin-sophea',
    name: 'Sophea',
    khmerName: 'សុភា',
    type: 'builtin',
    gender: 'Female',
    languages: 'Khmer · English',
    description: 'Warm, articulate studio narrator ideal for explainers, documentaries, and clear Khmer educational content.',
    baseVoiceName: 'Kore',
    avatarUrl: '/src/assets/images/voice_sophea_portrait_1796354671974.jpg',
    acousticTags: ['Warm Alto', 'Crisp Diction', 'Explainer'],
  },
  {
    id: 'builtin-dara',
    name: 'Dara',
    khmerName: 'តារា',
    type: 'builtin',
    gender: 'Male',
    languages: 'Khmer · English',
    description: 'Grounded, resonant baritone suited for deep storytelling, cultural documentaries, and calm narration.',
    baseVoiceName: 'Charon',
    avatarUrl: '/src/assets/images/voice_dara_portrait_1796354672399.jpg',
    acousticTags: ['Deep Baritone', 'Calm Cadence', 'Documentary'],
  },
  {
    id: 'builtin-vanna',
    name: 'Vanna',
    khmerName: 'វណ្ណា',
    type: 'builtin',
    gender: 'Female',
    languages: 'Khmer · English',
    description: 'Bright, expressive storyteller with natural warmth for audiobooks, Folktales (និទានរឿង), and promos.',
    baseVoiceName: 'Zephyr',
    avatarUrl: '/src/assets/images/voice_vanna_portrait_1796354672204.jpg',
    acousticTags: ['Bright Mezzo', 'Expressive', 'Storytelling'],
  },
  {
    id: 'builtin-rith',
    name: 'Rith',
    khmerName: 'ឫទ្ធិ',
    type: 'builtin',
    gender: 'Male',
    languages: 'Khmer · English',
    description: 'Authoritative broadcast voice crafted for evening news bulletins, corporate announcements, and commercial hooks.',
    baseVoiceName: 'Fenrir',
    avatarUrl: '/src/assets/images/voice_rith_portrait_1796354674089.jpg',
    acousticTags: ['Broadcast Tenor', 'Authoritative', 'News'],
  },
  {
    id: 'builtin-sokha',
    name: 'Sokha',
    khmerName: 'សុខា',
    type: 'builtin',
    gender: 'Neutral',
    languages: 'Khmer · English',
    description: 'Lively conversational tone tuned for social media explainers, product demos, and dual-speaker podcasts.',
    baseVoiceName: 'Puck',
    acousticTags: ['Conversational', 'Upbeat', 'Podcast'],
  },
];

export function loadVoiceStyles(): VoiceStylePreset[] {
  const raw = fs.readFileSync(CONFIG_STYLES_PATH, 'utf-8');
  return JSON.parse(raw) as VoiceStylePreset[];
}

export function updateVoiceStyle(id: string, patch: Partial<VoiceStylePreset>): VoiceStylePreset | null {
  const styles = loadVoiceStyles();
  const idx = styles.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  styles[idx] = { ...styles[idx], ...patch, id };
  fs.writeFileSync(CONFIG_STYLES_PATH, JSON.stringify(styles, null, 2), 'utf-8');
  return styles[idx];
}

export function loadClonedVoices(): VoiceProfile[] {
  ensureStorageDirectories();
  try {
    const raw = fs.readFileSync(PROFILES_JSON, 'utf-8');
    return JSON.parse(raw) as VoiceProfile[];
  } catch {
    return [];
  }
}

export function saveClonedVoice(profile: VoiceProfile, audioBuffer: Buffer, extension: string): VoiceProfile {
  ensureStorageDirectories();
  const safeExt = extension.replace(/[^a-z0-9]/gi, '') || 'wav';
  const audioFileName = `${profile.id}.${safeExt}`;
  const audioPath = path.join(CLONED_DIR, audioFileName);
  fs.writeFileSync(audioPath, audioBuffer);

  const savedProfile: VoiceProfile = {
    ...profile,
    sampleAudioUrl: `/api/voices/${profile.id}/sample`,
  };

  const existing = loadClonedVoices();
  const updated = [savedProfile, ...existing.filter((v) => v.id !== profile.id)];
  fs.writeFileSync(PROFILES_JSON, JSON.stringify(updated, null, 2), 'utf-8');
  return savedProfile;
}

export function deleteClonedVoice(id: string): boolean {
  ensureStorageDirectories();
  const existing = loadClonedVoices();
  const next = existing.filter((v) => v.id !== id);
  if (next.length === existing.length) return false;
  fs.writeFileSync(PROFILES_JSON, JSON.stringify(next, null, 2), 'utf-8');

  const files = fs.readdirSync(CLONED_DIR);
  for (const file of files) {
    if (file.startsWith(`${id}.`)) {
      fs.unlinkSync(path.join(CLONED_DIR, file));
    }
  }
  return true;
}

export function getClonedSampleFilePath(id: string): string | null {
  ensureStorageDirectories();
  const files = fs.readdirSync(CLONED_DIR);
  const match = files.find((f) => f.startsWith(`${id}.`) && !f.endsWith('.json'));
  return match ? path.join(CLONED_DIR, match) : null;
}

export function getAllVoices(): VoiceProfile[] {
  return [...loadClonedVoices(), ...BUILTIN_VOICES];
}

export function loadExports(): ExportRecord[] {
  ensureStorageDirectories();
  try {
    const raw = fs.readFileSync(EXPORTS_JSON, 'utf-8');
    return JSON.parse(raw) as ExportRecord[];
  } catch {
    return [];
  }
}

export function saveExportRecord(record: ExportRecord, wavBuffer: Buffer): ExportRecord {
  ensureStorageDirectories();
  const wavPath = path.join(EXPORTS_DIR, `${record.id}.wav`);
  fs.writeFileSync(wavPath, wavBuffer);

  const existing = loadExports();
  const updated = [record, ...existing].slice(0, 50);
  fs.writeFileSync(EXPORTS_JSON, JSON.stringify(updated, null, 2), 'utf-8');
  return record;
}

export function getExportAudioPath(id: string): string | null {
  ensureStorageDirectories();
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  const wavPath = path.join(EXPORTS_DIR, `${safeId}.wav`);
  return fs.existsSync(wavPath) ? wavPath : null;
}

export function deleteExportRecord(id: string): boolean {
  ensureStorageDirectories();
  const existing = loadExports();
  const next = existing.filter((e) => e.id !== id);
  if (next.length === existing.length) return false;
  fs.writeFileSync(EXPORTS_JSON, JSON.stringify(next, null, 2), 'utf-8');

  const wavPath = getExportAudioPath(id);
  if (wavPath && fs.existsSync(wavPath)) {
    fs.unlinkSync(wavPath);
  }
  return true;
}
