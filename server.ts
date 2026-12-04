import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { processStudioAudio } from './server/audioProcessor';
import { directScriptWithGemini } from './server/geminiDirector';
import {
  deleteClonedVoice,
  deleteExportRecord,
  ensureStorageDirectories,
  getAllVoices,
  getClonedSampleFilePath,
  getExportAudioPath,
  loadExports,
  loadVoiceStyles,
  saveClonedVoice,
  saveExportRecord,
  updateVoiceStyle,
} from './server/profileManager';
import { analyzeReferenceAudioForCloning, synthesizeSpeechWithGemini } from './server/ttsEngine';
import { cleanKhmerText } from './src/utils/textCleaner';

const PORT = 3000;

function formatApiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  if (message.includes('GEMINI_API_KEY')) {
    return { status: 400, message };
  }
  if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key rejected or missing. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API quota exceeded. Please wait briefly or check your billing quota in Settings > Secrets.',
    };
  }
  return { status: 500, message };
}

async function startServer() {
  ensureStorageDirectories();

  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Styles API
  app.get('/api/styles', (_req, res) => {
    try {
      res.json({ styles: loadVoiceStyles() });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.put('/api/styles/:id', (req, res) => {
    try {
      const updated = updateVoiceStyle(req.params.id, req.body ?? {});
      if (!updated) {
        res.status(404).json({ error: 'Style preset not found.' });
        return;
      }
      res.json({ style: updated });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Voices API
  app.get('/api/voices', (_req, res) => {
    try {
      res.json({ voices: getAllVoices() });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/voices/clone', async (req, res) => {
    try {
      const { name, khmerName, audioBase64, mimeType, fileName } = req.body as {
        name?: string;
        khmerName?: string;
        audioBase64?: string;
        mimeType?: string;
        fileName?: string;
      };

      if (!name?.trim() || !audioBase64 || !mimeType) {
        res.status(400).json({ error: 'Voice name and audio sample are required.' });
        return;
      }

      const analyzed = await analyzeReferenceAudioForCloning(audioBase64, mimeType, name.trim());
      const id = `clone-${Date.now()}`;
      const extFromName = fileName?.split('.').pop();
      const extFromMime = mimeType.split('/').pop()?.split(';')[0];
      const extension = extFromName || extFromMime || 'wav';

      const audioBuffer = Buffer.from(audioBase64, 'base64');
      const saved = saveClonedVoice(
        {
          id,
          name: name.trim(),
          khmerName: khmerName?.trim() || undefined,
          type: 'cloned',
          gender: analyzed.gender,
          languages: analyzed.languages,
          description: analyzed.description,
          baseVoiceName: analyzed.baseVoiceName,
          voiceDesignPrompt: analyzed.voiceDesignPrompt,
          transcript: analyzed.transcript,
          acousticTags: analyzed.acousticTags,
          createdAt: new Date().toISOString(),
        },
        audioBuffer,
        extension
      );

      res.json({ voice: saved });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/voices/:id/sample', (req, res) => {
    const filePath = getClonedSampleFilePath(req.params.id);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Reference sample not found.' });
      return;
    }
    res.sendFile(filePath);
  });

  app.delete('/api/voices/:id', (req, res) => {
    const deleted = deleteClonedVoice(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Custom voice profile not found.' });
      return;
    }
    res.json({ success: true });
  });

  // Gemini Voice Director API
  app.post('/api/director/adapt', async (req, res) => {
    try {
      const { rawText, styleId, targetLanguage, pace } = req.body as {
        rawText?: string;
        styleId?: string;
        targetLanguage?: 'preserve' | 'khmer' | 'english' | 'bilingual';
        pace?: 'slow' | 'natural' | 'brisk';
      };

      if (!rawText?.trim()) {
        res.status(400).json({ error: 'Please enter a script before directing.' });
        return;
      }

      const styles = loadVoiceStyles();
      const style = styles.find((s) => s.id === styleId) || styles[0];
      const cleanedInput = cleanKhmerText(rawText).cleaned;

      const result = await directScriptWithGemini({
        rawText: cleanedInput,
        style,
        targetLanguage: targetLanguage || 'preserve',
        pace: pace || 'natural',
      });

      res.json(result);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Gemini TTS Generation & Audio Mastering API
  app.post('/api/tts/generate', async (req, res) => {
    try {
      const {
        script,
        voiceId,
        styleId,
        customStyleOverride,
        normalize = true,
        trimSilence = true,
        title,
      } = req.body as {
        script?: string;
        voiceId?: string;
        styleId?: string;
        customStyleOverride?: string;
        normalize?: boolean;
        trimSilence?: boolean;
        title?: string;
      };

      if (!script?.trim()) {
        res.status(400).json({ error: 'Script text is required to synthesize audio.' });
        return;
      }

      const voices = getAllVoices();
      const voice = voices.find((v) => v.id === voiceId) || voices[0];
      const styles = loadVoiceStyles();
      const style = styles.find((s) => s.id === styleId) || styles[0];

      const cleanedScript = cleanKhmerText(script).cleaned;
      const rawWavBuffer = await synthesizeSpeechWithGemini({
        script: cleanedScript,
        voice,
        style,
        customStyleOverride,
      });

      const processed = processStudioAudio(rawWavBuffer, {
        normalize,
        trimSilence,
      });

      const exportId = `exp-${Date.now()}`;
      const exportRecord = saveExportRecord(
        {
          id: exportId,
          title:
            title?.trim() ||
            `${voice.name} · ${style.name} (${new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })})`,
          voiceId: voice.id,
          voiceName: voice.khmerName ? `${voice.name} (${voice.khmerName})` : voice.name,
          styleId: style.id,
          styleName: style.name,
          scriptPreview: cleanedScript.slice(0, 140),
          durationSec: processed.durationSec,
          sizeBytes: processed.sizeBytes,
          normalized: normalize,
          silenceTrimmed: trimSilence,
          waveformPeaks: processed.waveformPeaks,
          audioUrl: `/api/exports/${exportId}/audio`,
          createdAt: new Date().toISOString(),
        },
        processed.wavBuffer
      );

      res.json({
        exportRecord,
        audioBase64: processed.wavBuffer.toString('base64'),
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Exports API
  app.get('/api/exports', (_req, res) => {
    try {
      res.json({ exports: loadExports() });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/exports/:id/audio', (req, res) => {
    const wavPath = getExportAudioPath(req.params.id);
    if (!wavPath) {
      res.status(404).json({ error: 'Export audio file not found.' });
      return;
    }
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Disposition', `inline; filename="${req.params.id}.wav"`);
    res.sendFile(wavPath);
  });

  app.delete('/api/exports/:id', (req, res) => {
    const deleted = deleteExportRecord(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Export not found.' });
      return;
    }
    res.json({ success: true });
  });

  // Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KhmerVoiceStudio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KhmerVoiceStudio server:', err);
  process.exit(1);
});
