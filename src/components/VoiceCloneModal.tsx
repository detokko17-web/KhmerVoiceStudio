import { Mic, Square, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { VoiceProfile } from '../types/studio';

interface VoiceCloneModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVoiceCreated: (voice: VoiceProfile) => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Failed to read audio file.'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio data.'));
    reader.readAsDataURL(blob);
  });
}

export function VoiceCloneModal({ isOpen, onClose, onVoiceCreated }: VoiceCloneModalProps) {
  const [name, setName] = useState('');
  const [khmerName, setKhmerName] = useState('');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioFileName, setAudioFileName] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const resetAudio = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setAudioBlob(null);
    setAudioFileName('');
    setPreviewUrl(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > 18 * 1024 * 1024) {
      setError('Audio sample must be under 18 MB (15–60 seconds recommended).');
      return;
    }
    resetAudio();
    setAudioBlob(file);
    setAudioFileName(file.name);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        resetAudio();
        setAudioBlob(blob);
        setAudioFileName(`recording.${mimeType.includes('webm') ? 'webm' : 'm4a'}`);
        setPreviewUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Microphone permission is required to record a live sample, or upload a .wav/.mp3 file.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please enter a name for this voice profile.');
      return;
    }
    if (!audioBlob) {
      setError('Please upload an audio clip or record your voice sample first.');
      return;
    }

    setIsSubmitting(true);
    try {
      const audioBase64 = await blobToBase64(audioBlob);
      const res = await fetch('/api/voices/clone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          khmerName: khmerName.trim() || undefined,
          audioBase64,
          mimeType: audioBlob.type || 'audio/wav',
          fileName: audioFileName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze and create cloned voice profile.');
      }

      onVoiceCreated(data.voice as VoiceProfile);
      setName('');
      setKhmerName('');
      resetAudio();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clone voice profile.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="clone-modal-title"
        className="w-full max-w-lg bg-[#13161B] border border-white/[0.1] rounded-lg shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 id="clone-modal-title" className="text-base font-semibold text-[#F3F4F6]">
              Clone &amp; Profile Custom Voice
            </h2>
            <p className="text-xs text-[#8B93A1] mt-0.5">
              Upload a clean 15–60s .wav/.mp3 clip or record directly to build a Voice Design profile.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#8B93A1] hover:text-[#F3F4F6] rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Voice Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chantha Narrator"
                className="w-full px-3 py-2 text-sm bg-[#0B0D10] border border-white/[0.1] rounded-md text-[#F3F4F6] placeholder:text-[#5B6370] focus:outline-none focus:border-[#E5A93B]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Khmer Display Name (Optional)
              </label>
              <input
                type="text"
                value={khmerName}
                onChange={(e) => setKhmerName(e.target.value)}
                placeholder="ឧ. ចន្ថា"
                className="w-full px-3 py-2 text-sm font-khmer bg-[#0B0D10] border border-white/[0.1] rounded-md text-[#F3F4F6] placeholder:text-[#5B6370] focus:outline-none focus:border-[#E5A93B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col items-center justify-center gap-2 p-4 border border-dashed border-white/[0.14] rounded-md bg-[#0B0D10]/70 hover:border-[#E5A93B]/60 cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-[#E5A93B]" />
              <span className="text-xs font-medium text-[#E6E8EC]">Upload .wav / .mp3</span>
              <span className="text-[11px] text-[#8B93A1]">Clean mono speech, 15–60s</span>
              <input
                type="file"
                accept="audio/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              className={`flex flex-col items-center justify-center gap-2 p-4 border rounded-md transition-colors ${
                isRecording
                  ? 'border-[#DC2626] bg-[#DC2626]/10 text-[#FCA5A5]'
                  : 'border-white/[0.12] bg-[#0B0D10]/70 hover:border-[#E5A93B]/60 text-[#E6E8EC]'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="w-4 h-4 fill-current text-[#EF4444]" />
                  <span className="text-xs font-medium">Stop Recording</span>
                  <span className="font-mono-tabular text-[11px]">
                    00:{String(recordSeconds).padStart(2, '0')}
                  </span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-[#E5A93B]" />
                  <span className="text-xs font-medium">Record Reference Mic</span>
                  <span className="text-[11px] text-[#8B93A1]">Read 2–3 Khmer/English lines</span>
                </>
              )}
            </button>
          </div>

          {previewUrl && (
            <div className="p-3 bg-[#0B0D10] border border-white/[0.08] rounded-md space-y-2">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span className="truncate font-medium text-[#E6E8EC]">{audioFileName}</span>
                <button
                  type="button"
                  onClick={resetAudio}
                  className="text-xs text-[#8B93A1] hover:text-[#F3F4F6]"
                >
                  Clear
                </button>
              </div>
              <audio src={previewUrl} controls className="w-full h-8" />
            </div>
          )}

          {error && (
            <p className="text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/30 rounded px-3 py-2">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#F3F4F6] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isRecording}
              className="px-4 py-2 text-xs font-semibold bg-[#E5A93B] text-[#0B0D10] rounded-md hover:bg-[#EEB955] disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? 'Analyzing & Saving Profile...' : 'Analyze & Save Voice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
