import { ThinkingLevel, Type } from '@google/genai';
import type { DirectorResponse, VoiceStylePreset } from '../src/types/studio';
import { ai, ensureGeminiConfigured } from './geminiClient';

export interface DirectScriptInput {
  rawText: string;
  style: VoiceStylePreset;
  targetLanguage: 'preserve' | 'khmer' | 'english' | 'bilingual';
  pace: 'slow' | 'natural' | 'brisk';
}

export async function directScriptWithGemini(input: DirectScriptInput): Promise<DirectorResponse> {
  ensureGeminiConfigured();

  const languageDirective =
    input.targetLanguage === 'khmer'
      ? 'Translate/adapt the full script into natural, idiomatic spoken Khmer (km-KH) Unicode.'
      : input.targetLanguage === 'english'
      ? 'Translate/adapt the full script into natural spoken English.'
      : input.targetLanguage === 'bilingual'
      ? 'Adapt the script cleanly in natural bilingual Khmer and English, keeping technical terms crisp while flowing naturally in Khmer.'
      : 'Preserve the original language(s) of the script (Khmer, English, or mixed), polishing phrasing and punctuation for natural speech.';

  const paceDirective =
    input.pace === 'slow'
      ? 'Use unhurried pacing with generous pauses (commas and ellipses) for contemplative listening.'
      : input.pace === 'brisk'
      ? 'Use tight, punchy clauses with brisk conversational flow.'
      : 'Use balanced, natural spoken pacing.';

  const expressiveCueRule = input.style.useExpressiveModel
    ? 'You may insert subtle <breath> cues between major beats (and |mhm| or |yeah| if dual-speaker podcast).'
    : 'Do NOT insert XML-like tags such as <breath> or <laugh>; rely strictly on punctuation (commas, ellipses ..., and Khmer ។) for pacing.';

  const systemInstruction = [
    'You are a master Khmer & English Voice Director for KhmerVoiceStudio.',
    'Your job is to prepare raw text so Text-to-Speech sounds deeply human, rhythmic, and emotionally grounded—never robotic.',
    `Selected Style: ${input.style.name} (${input.style.khmerName}).`,
    `Style Direction: ${input.style.directorPrompt}`,
    languageDirective,
    paceDirective,
    expressiveCueRule,
    'Ensure all Khmer Unicode uses proper consonant-coeng-vowel ordering with zero stray zero-width spaces inside words.',
    'Respond strictly as JSON matching the schema.',
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Direct the following voiceover script:\n\n${input.rawText}`,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          directedScript: {
            type: Type.STRING,
            description: 'The adapted voiceover script with natural Khmer/English phrasing and prosody punctuation.',
          },
          directorNotes: {
            type: Type.STRING,
            description: 'Concise 1-2 sentence explanation of the pacing, vocabulary, and prosody adjustments made.',
          },
          detectedLanguage: {
            type: Type.STRING,
            description: 'One of: Khmer, English, or Bilingual.',
          },
          estimatedDurationSec: {
            type: Type.INTEGER,
            description: 'Estimated spoken duration in whole seconds.',
          },
          appliedCues: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Up to 4 short labels describing cues applied (e.g., Micro-pauses, Khmer particles, Suspense ellipses).',
          },
        },
        required: ['directedScript', 'directorNotes', 'detectedLanguage', 'estimatedDurationSec', 'appliedCues'],
      },
    },
  });

  const jsonText = (response.text ?? '').trim();
  if (!jsonText) {
    throw new Error('Gemini Voice Director returned an empty response.');
  }

  const parsed = JSON.parse(jsonText) as DirectorResponse;
  return {
    directedScript: parsed.directedScript || input.rawText,
    directorNotes: parsed.directorNotes || 'Script adapted for natural spoken prosody.',
    detectedLanguage:
      parsed.detectedLanguage === 'Khmer' ||
      parsed.detectedLanguage === 'English' ||
      parsed.detectedLanguage === 'Bilingual'
        ? parsed.detectedLanguage
        : 'Bilingual',
    estimatedDurationSec: Math.max(2, Number(parsed.estimatedDurationSec) || 10),
    appliedCues: Array.isArray(parsed.appliedCues) ? parsed.appliedCues.slice(0, 4) : [],
  };
}
