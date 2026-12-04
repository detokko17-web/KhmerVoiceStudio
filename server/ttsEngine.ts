import { ThinkingLevel, Type } from '@google/genai';
import type { VoiceProfile, VoiceStylePreset } from '../src/types/studio';
import { ai, ensureGeminiConfigured, ttsAi } from './geminiClient';

export interface AnalyzedVoiceCharacteristics {
  baseVoiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  gender: 'Female' | 'Male' | 'Neutral';
  languages: string;
  transcript: string;
  description: string;
  voiceDesignPrompt: string;
  acousticTags: string[];
}

function normalizeAudioMimeType(rawMime: string): string {
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-wav' || base === 'audio/wave') return 'audio/wav';
  if (base === 'audio/mpeg') return 'audio/mp3';
  if (base === 'audio/x-m4a' || base === 'audio/mp4') return 'audio/mp4';
  if (base === 'audio/webm' || base === 'audio/ogg' || base === 'audio/wav' || base === 'audio/mp3') {
    return base;
  }
  return 'audio/wav';
}

export async function analyzeReferenceAudioForCloning(
  audioBase64: string,
  mimeType: string,
  voiceName: string
): Promise<AnalyzedVoiceCharacteristics> {
  ensureGeminiConfigured();

  const normalizedMime = normalizeAudioMimeType(mimeType);
  const audioPart = {
    inlineData: {
      mimeType: normalizedMime,
      data: audioBase64,
    },
  };

  const analyzeRes = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        audioPart,
        {
          text: `Listen carefully to this reference audio clip for a custom voice profile named "${voiceName}". First transcribe the spoken words accurately in their original language (Khmer and/or English). Then analyze the speaker's vocal timbre, pitch register, warmth, breathiness, speaking tempo, articulation, and accent so a Voice Design synthesizer can recreate their delivery character faithfully.`,
        },
      ],
    },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          transcript: {
            type: Type.STRING,
            description: 'Accurate verbatim transcription of the spoken audio in its original language (Khmer and/or English).',
          },
          baseVoiceName: {
            type: Type.STRING,
            description: 'Closest studio base voice from: Kore, Puck, Charon, Fenrir, Zephyr.',
          },
          gender: {
            type: Type.STRING,
            description: 'One of: Female, Male, Neutral.',
          },
          languages: {
            type: Type.STRING,
            description: 'Detected spoken languages, e.g., "Khmer · English" or "Khmer".',
          },
          description: {
            type: Type.STRING,
            description: 'Concise 1-sentence human-readable summary of this speaker voice.',
          },
          voiceDesignPrompt: {
            type: Type.STRING,
            description: 'Rich acoustic style directive describing exact pitch, timbre, cadence, warmth, and articulation for Voice Design synthesis.',
          },
          acousticTags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactly 3 short 1-2 word acoustic descriptors (e.g., Warm Baritone, Calm Cadence, Studio Crisp).',
          },
        },
        required: [
          'transcript',
          'baseVoiceName',
          'gender',
          'languages',
          'description',
          'voiceDesignPrompt',
          'acousticTags',
        ],
      },
    },
  });

  const rawJson = (analyzeRes.text ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const parsed = JSON.parse(rawJson || '{}') as Partial<AnalyzedVoiceCharacteristics>;

  const validVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
  const baseVoiceName = validVoices.includes(parsed.baseVoiceName as (typeof validVoices)[number])
    ? (parsed.baseVoiceName as (typeof validVoices)[number])
    : 'Kore';

  const gender =
    parsed.gender === 'Female' || parsed.gender === 'Male' || parsed.gender === 'Neutral'
      ? parsed.gender
      : 'Neutral';

  return {
    baseVoiceName,
    gender,
    languages: parsed.languages || 'Khmer · English',
    transcript: parsed.transcript?.trim() || 'Reference vocal sample captured.',
    description:
      parsed.description || 'Custom analyzed voice profile tuned for bilingual Khmer & English speech.',
    voiceDesignPrompt:
      parsed.voiceDesignPrompt ||
      'Natural, warm vocal timbre with steady measured phrasing and crisp consonant articulation.',
    acousticTags:
      Array.isArray(parsed.acousticTags) && parsed.acousticTags.length > 0
        ? parsed.acousticTags.slice(0, 3)
        : ['Custom Clone', 'Natural Timbre', 'Bilingual'],
  };
}

interface ParsedDialogueTurn {
  speaker: 'Sokha' | 'Dara';
  text: string;
}

function parseDualSpeakerTurns(script: string): ParsedDialogueTurn[] | null {
  const lines = script
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const turns: ParsedDialogueTurn[] = [];
  for (const line of lines) {
    const match = line.match(/^(Sokha|Dara|Host\s*A|Host\s*B|Speaker\s*1|Speaker\s*2)\s*:\s*(.+)$/i);
    if (match) {
      const label = match[1].toLowerCase();
      const speaker: 'Sokha' | 'Dara' =
        label === 'dara' || label.includes('b') || label.includes('2') ? 'Dara' : 'Sokha';
      turns.push({ speaker, text: `${speaker}: ${match[2].trim()}` });
    }
  }

  const hasSokha = turns.some((t) => t.speaker === 'Sokha');
  const hasDara = turns.some((t) => t.speaker === 'Dara');
  if (turns.length >= 2 && hasSokha && hasDara) {
    return turns;
  }
  return null;
}

export async function synthesizeSpeechWithGemini(params: {
  script: string;
  voice: VoiceProfile;
  style: VoiceStylePreset;
  customStyleOverride?: string;
}): Promise<Buffer> {
  ensureGeminiConfigured();

  const { script, voice, style, customStyleOverride } = params;
  const effectiveStyle = (customStyleOverride || style.ttsStyle).trim();

  // Check if dual-speaker podcast mode applies
  const dualTurns = style.isMultiSpeaker ? parseDualSpeakerTurns(script) : null;

  if (dualTurns) {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-tts',
      contents: [
        {
          role: 'user',
          parts: dualTurns.map((turn) => ({
            text: turn.text,
            speechMetadata: {
              speaker: turn.speaker,
              style:
                turn.speaker === 'Sokha'
                  ? `${effectiveStyle}. Curious, bright host voice.`
                  : `${effectiveStyle}. Grounded, warm co-host voice.`,
            },
          })),
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: [
              {
                speaker: 'Sokha',
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: voice.baseVoiceName || 'Kore' },
                },
              },
              {
                speaker: 'Dara',
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: voice.baseVoiceName === 'Charon' ? 'Puck' : 'Charon',
                  },
                },
              },
            ],
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('Gemini TTS did not return audio data for multi-speaker dialogue.');
    }
    return Buffer.from(base64Audio, 'base64');
  }

  // Single-speaker synthesis (supports both Standard TTS and Custom Cloned Voice Design)
  const useExpressive = style.useExpressiveModel || voice.type === 'cloned';
  const model = useExpressive ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';

  // Strip expressive cue tags when sending to flash-lite-tts so they are never read literally
  const preparedScript = useExpressive
    ? script
    : script.replace(/<(breath|laugh|gasp)>/gi, '...').replace(/\|(mhm|yeah)\|/gi, '$1');

  const combinedStyle =
    voice.type === 'cloned' && voice.voiceDesignPrompt
      ? `${voice.voiceDesignPrompt} Delivery style: ${effectiveStyle}`
      : effectiveStyle;

  const response = await ttsAi.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: preparedScript,
            speechMetadata: {
              style: combinedStyle,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voice.baseVoiceName || 'Kore',
          },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Gemini TTS did not return audio data.');
  }

  return Buffer.from(base64Audio, 'base64');
}
