export interface VoiceStylePreset {
  id: string;
  name: string;
  khmerName: string;
  summary: string;
  directorPrompt: string;
  ttsStyle: string;
  useExpressiveModel: boolean;
  isMultiSpeaker?: boolean;
  sampleScript: string;
}

export interface VoiceProfile {
  id: string;
  name: string;
  khmerName?: string;
  type: 'builtin' | 'cloned';
  gender: 'Female' | 'Male' | 'Neutral';
  languages: string;
  description: string;
  baseVoiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  avatarUrl?: string;
  voiceDesignPrompt?: string;
  transcript?: string;
  sampleAudioUrl?: string;
  createdAt?: string;
  acousticTags?: string[];
}

export interface DirectorResponse {
  directedScript: string;
  directorNotes: string;
  detectedLanguage: 'Khmer' | 'English' | 'Bilingual';
  estimatedDurationSec: number;
  appliedCues: string[];
}

export interface ExportRecord {
  id: string;
  title: string;
  voiceId: string;
  voiceName: string;
  styleId: string;
  styleName: string;
  scriptPreview: string;
  durationSec: number;
  sizeBytes: number;
  normalized: boolean;
  silenceTrimmed: boolean;
  waveformPeaks: number[];
  audioUrl: string;
  createdAt: string;
}

export interface CleanTextResult {
  cleaned: string;
  totalFixes: number;
  changes: Array<{ label: string; count: number }>;
  stats: {
    khmerChars: number;
    latinChars: number;
    words: number;
    estimatedSeconds: number;
  };
}
