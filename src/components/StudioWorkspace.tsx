import { Check, Loader2, Mic2, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  DirectorResponse,
  ExportRecord,
  VoiceProfile,
  VoiceStylePreset,
} from '../types/studio';
import { cleanKhmerText } from '../utils/textCleaner';

interface StudioWorkspaceProps {
  voices: VoiceProfile[];
  styles: VoiceStylePreset[];
  selectedVoiceId: string;
  selectedStyleId: string;
  onSelectVoice: (id: string) => void;
  onSelectStyle: (id: string) => void;
  onOpenCloneModal: () => void;
  onDeleteVoice: (id: string) => Promise<void>;
  onGeneratedExport: (record: ExportRecord) => void;
}

export function StudioWorkspace({
  voices,
  styles,
  selectedVoiceId,
  selectedStyleId,
  onSelectVoice,
  onSelectStyle,
  onOpenCloneModal,
  onDeleteVoice,
  onGeneratedExport,
}: StudioWorkspaceProps) {
  const activeStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || styles[0],
    [styles, selectedStyleId]
  );

  const activeVoice = useMemo(
    () => voices.find((v) => v.id === selectedVoiceId) || voices[0],
    [voices, selectedVoiceId]
  );

  const [rawScript, setRawScript] = useState<string>(
    styles[0]?.sampleScript ||
      'សួស្តី! ថ្ងៃនេះយើងនឹងនិយាយអំពីរបៀបប្រើប្រាស់សំឡេង AI សម្រាប់ការនិទានរឿង និងវីដេអូពន្យល់ជាភាសាខ្មែរ និងអង់គ្លេស។'
  );
  const [directedScript, setDirectedScript] = useState<string>('');
  const [directorMeta, setDirectorMeta] = useState<DirectorResponse | null>(null);
  const [customStyleOverride, setCustomStyleOverride] = useState<string>('');
  const [exportTitle, setExportTitle] = useState<string>('');

  const [targetLanguage, setTargetLanguage] = useState<'preserve' | 'khmer' | 'english' | 'bilingual'>('preserve');
  const [pace, setPace] = useState<'slow' | 'natural' | 'brisk'>('natural');
  const [normalizeAudio, setNormalizeAudio] = useState(true);
  const [trimSilence, setTrimSilence] = useState(true);

  const [isDirecting, setIsDirecting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [unicodeNotice, setUnicodeNotice] = useState<string | null>(null);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const cleanerPreview = useMemo(() => cleanKhmerText(rawScript), [rawScript]);

  const handleStyleSwitch = (styleId: string) => {
    onSelectStyle(styleId);
    const next = styles.find((s) => s.id === styleId);
    if (next) {
      setCustomStyleOverride(next.ttsStyle);
    }
  };

  const handleLoadStyleSample = () => {
    if (!activeStyle) return;
    setRawScript(activeStyle.sampleScript);
    setDirectedScript('');
    setDirectorMeta(null);
    setUnicodeNotice(null);
    setStatusError(null);
  };

  const handleNormalizeUnicode = () => {
    const result = cleanKhmerText(rawScript);
    setRawScript(result.cleaned);
    if (result.totalFixes > 0) {
      setUnicodeNotice(
        `Applied ${result.totalFixes} Unicode fix${result.totalFixes === 1 ? '' : 'es'}: ${result.changes
          .map((c) => `${c.label} (${c.count})`)
          .join(', ')}`
      );
    } else {
      setUnicodeNotice('Khmer Unicode sequence is already clean.');
    }
  };

  const handleDirectProsody = async () => {
    if (!rawScript.trim() || !activeStyle) return;
    setStatusError(null);
    setIsDirecting(true);
    try {
      const res = await fetch('/api/director/adapt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: rawScript,
          styleId: activeStyle.id,
          targetLanguage,
          pace,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Voice Director failed to adapt script.');
      }
      const typed = data as DirectorResponse;
      setDirectedScript(typed.directedScript);
      setDirectorMeta(typed);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to direct script.');
    } finally {
      setIsDirecting(false);
    }
  };

  const handleGenerateAudio = async () => {
    const scriptToSpeak = (directedScript.trim() || cleanerPreview.cleaned).trim();
    if (!scriptToSpeak || !activeVoice || !activeStyle) {
      setStatusError('Please enter or direct a script before generating audio.');
      return;
    }

    setStatusError(null);
    setIsGenerating(true);
    try {
      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: scriptToSpeak,
          voiceId: activeVoice.id,
          styleId: activeStyle.id,
          customStyleOverride: customStyleOverride.trim() || activeStyle.ttsStyle,
          normalize: normalizeAudio,
          trimSilence,
          title: exportTitle.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Speech synthesis failed.');
      }
      onGeneratedExport(data.exportRecord as ExportRecord);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to generate voiceover.');
    } finally {
      setIsGenerating(false);
    }
  };

  const insertCue = (cue: string) => {
    setDirectedScript((prev) => {
      const base = prev.trim() ? prev : cleanerPreview.cleaned;
      return `${base}${base.endsWith(' ') ? '' : ' '}${cue} `;
    });
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
      {/* Left Studio Sidebar */}
      <aside className="w-full lg:w-[276px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#101318] overflow-y-auto p-4 space-y-6">
        {/* Voice Talent Picker */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-semibold text-[#D1D5DB]">Voice Talent</h2>
            <button
              type="button"
              onClick={onOpenCloneModal}
              className="text-xs font-medium text-[#E5A93B] hover:text-[#F2C36B] transition-colors"
            >
              + New Clone
            </button>
          </div>

          <div className="space-y-1.5">
            {voices.map((voice) => {
              const selected = voice.id === activeVoice?.id;
              const showFallback = !voice.avatarUrl || imgErrors[voice.id];
              return (
                <div
                  key={voice.id}
                  className={`group flex items-center gap-2.5 p-2 rounded-md border transition-colors ${
                    selected
                      ? 'bg-[#1A1F27] border-[#E5A93B]/60'
                      : 'bg-transparent border-transparent hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectVoice(voice.id)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
                  >
                    {showFallback ? (
                      <div className="w-9 h-9 rounded-md bg-[#1F242D] border border-white/[0.08] flex items-center justify-center shrink-0 text-[#E5A93B]">
                        <Mic2 className="w-4 h-4" />
                      </div>
                    ) : (
                      <img
                        src={voice.avatarUrl}
                        alt={voice.name}
                        referrerPolicy="no-referrer"
                        onError={() => setImgErrors((prev) => ({ ...prev, [voice.id]: true }))}
                        className="w-9 h-9 rounded-md object-cover shrink-0 border border-white/[0.08]"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-[#F3F4F6] truncate">
                          {voice.name}
                        </span>
                        {voice.khmerName && (
                          <span className="text-xs font-khmer text-[#9CA3AF] truncate">
                            {voice.khmerName}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8B93A1] truncate">
                        {voice.type === 'cloned' ? 'Cloned' : voice.gender} · {voice.acousticTags?.[0] || voice.languages}
                      </p>
                    </div>
                  </button>

                  {voice.type === 'cloned' && (
                    <button
                      type="button"
                      onClick={() => onDeleteVoice(voice.id)}
                      aria-label={`Delete ${voice.name}`}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[#8B93A1] hover:text-[#EF4444] transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="h-px bg-white/[0.07]" />

        {/* Voice Style Selector */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-semibold text-[#D1D5DB]">Narration Style</h2>
            <span className="text-[11px] text-[#8B93A1]">{styles.length} presets</span>
          </div>

          <div className="space-y-1.5">
            {styles.map((style) => {
              const selected = style.id === activeStyle?.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => handleStyleSwitch(style.id)}
                  className={`w-full text-left p-2.5 rounded-md border transition-colors ${
                    selected
                      ? 'bg-[#1A1F27] border-[#E5A93B]/60'
                      : 'bg-transparent border-white/[0.06] hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#F3F4F6] truncate">
                      {style.name}
                    </span>
                    <span className="text-xs font-khmer text-[#E5A93B] shrink-0">
                      {style.khmerName}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8B93A1] mt-1 line-clamp-2 leading-relaxed">
                    {style.summary}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <div className="h-px bg-white/[0.07]" />

        {/* Audio Mastering Controls */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold text-[#D1D5DB]">Audio Mastering</h2>
          <label className="flex items-center justify-between text-xs text-[#C4C9D4] cursor-pointer py-1">
            <span>Normalize Peak (-1.5 dBFS)</span>
            <input
              type="checkbox"
              checked={normalizeAudio}
              onChange={(e) => setNormalizeAudio(e.target.checked)}
              className="accent-[#E5A93B] w-4 h-4 rounded"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-[#C4C9D4] cursor-pointer py-1">
            <span>Trim Leading/Trailing Silence</span>
            <input
              type="checkbox"
              checked={trimSilence}
              onChange={(e) => setTrimSilence(e.target.checked)}
              className="accent-[#E5A93B] w-4 h-4 rounded"
            />
          </label>
        </section>
      </aside>

      {/* Main Script Direction & Synthesis Canvas */}
      <main className="flex-1 min-w-0 overflow-y-auto p-6 space-y-5 bg-[#0B0D10]">
        {statusError && (
          <div className="px-4 py-3 rounded-md bg-[#DC2626]/10 border border-[#DC2626]/30 text-xs text-[#FCA5A5] flex items-center justify-between gap-4">
            <span>{statusError}</span>
            <button
              type="button"
              onClick={() => setStatusError(null)}
              className="text-[#FCA5A5] hover:text-white shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
          {/* Column 1: Raw Script + Khmer Unicode Cleaner */}
          <section className="flex flex-col bg-[#13161B] border border-white/[0.08] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-4">
              <div>
                <h1 className="text-sm font-semibold text-[#F3F4F6]">
                  01. Source Script &amp; Unicode Hygiene
                </h1>
                <p className="text-xs text-[#8B93A1] mt-0.5">
                  Enter Khmer, English, or mixed copy
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleLoadStyleSample}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#D1D5DB] bg-white/[0.04] border border-white/[0.08] rounded hover:bg-white/[0.08] transition-colors whitespace-nowrap"
                >
                  Load Sample
                </button>
                <button
                  type="button"
                  onClick={handleNormalizeUnicode}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#E5A93B] bg-[#E5A93B]/10 border border-[#E5A93B]/25 rounded hover:bg-[#E5A93B]/20 transition-colors whitespace-nowrap"
                >
                  Normalize Unicode
                </button>
              </div>
            </div>

            <div className="p-5 flex-1 flex flex-col gap-3">
              <textarea
                value={rawScript}
                onChange={(e) => {
                  setRawScript(e.target.value);
                  setUnicodeNotice(null);
                }}
                rows={10}
                placeholder="Paste Khmer or English script here... ឧ. សួស្តី! តើអ្នកដឹងទេថា..."
                className="w-full flex-1 min-h-[240px] p-4 rounded-md bg-[#0B0D10] border border-white/[0.08] text-[15px] font-khmer text-[#F3F4F6] placeholder:text-[#5B6370] focus:outline-none focus:border-[#E5A93B]/70 resize-y"
              />

              {unicodeNotice && (
                <div className="flex items-center gap-2 text-xs text-[#86EFAC] bg-[#16A34A]/10 border border-[#16A34A]/25 rounded px-3 py-2">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{unicodeNotice}</span>
                </div>
              )}

              {/* Script Metrics & Direction Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#8B93A1] pt-1">
                <div className="font-mono-tabular flex items-center gap-2.5">
                  <span>{cleanerPreview.stats.khmerChars} KH chars</span>
                  <span aria-hidden="true">·</span>
                  <span>{cleanerPreview.stats.words} words</span>
                  <span aria-hidden="true">·</span>
                  <span>~{cleanerPreview.stats.estimatedSeconds}s</span>
                  {cleanerPreview.totalFixes > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#FBBF24]">
                        {cleanerPreview.totalFixes} Unicode issue{cleanerPreview.totalFixes === 1 ? '' : 's'} detected
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Target language adaptation"
                    value={targetLanguage}
                    onChange={(e) =>
                      setTargetLanguage(e.target.value as 'preserve' | 'khmer' | 'english' | 'bilingual')
                    }
                    className="px-2.5 py-1.5 text-xs bg-[#0B0D10] border border-white/[0.1] rounded text-[#E6E8EC] focus:outline-none focus:border-[#E5A93B]"
                  >
                    <option value="preserve">Keep Language</option>
                    <option value="khmer">Adapt to Khmer</option>
                    <option value="english">Adapt to English</option>
                    <option value="bilingual">Bilingual Mix</option>
                  </select>

                  <select
                    aria-label="Speaking pace"
                    value={pace}
                    onChange={(e) => setPace(e.target.value as 'slow' | 'natural' | 'brisk')}
                    className="px-2.5 py-1.5 text-xs bg-[#0B0D10] border border-white/[0.1] rounded text-[#E6E8EC] focus:outline-none focus:border-[#E5A93B]"
                  >
                    <option value="slow">Unhurried Pace</option>
                    <option value="natural">Natural Pace</option>
                    <option value="brisk">Brisk Pace</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleDirectProsody}
                  disabled={isDirecting || !rawScript.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white/[0.08] text-[#F3F4F6] border border-white/[0.12] rounded-md hover:bg-white/[0.14] disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  {isDirecting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5 text-[#E5A93B]" />
                  )}
                  {isDirecting ? 'Directing Prosody...' : 'Direct Prosody'}
                </button>
              </div>
            </div>
          </section>

          {/* Column 2: Directed Prosody Script & Synthesis */}
          <section className="flex flex-col bg-[#13161B] border border-white/[0.08] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#F3F4F6]">
                  02. Directed Prosody &amp; Synthesis
                </h2>
                <p className="text-xs text-[#8B93A1] mt-0.5">
                  {activeStyle?.name} ({activeStyle?.khmerName}) · Voice: {activeVoice?.name}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => insertCue('...')}
                  className="px-2 py-1 text-[11px] font-mono-tabular text-[#D1D5DB] bg-white/[0.04] border border-white/[0.08] rounded hover:bg-white/[0.1]"
                  title="Insert pause ellipsis"
                >
                  + ...
                </button>
                <button
                  type="button"
                  onClick={() => insertCue('<breath>')}
                  className="px-2 py-1 text-[11px] font-mono-tabular text-[#D1D5DB] bg-white/[0.04] border border-white/[0.08] rounded hover:bg-white/[0.1]"
                  title="Insert breath cue"
                >
                  + breath
                </button>
                <button
                  type="button"
                  onClick={() => insertCue('។')}
                  className="px-2 py-1 text-[11px] font-khmer text-[#D1D5DB] bg-white/[0.04] border border-white/[0.08] rounded hover:bg-white/[0.1]"
                  title="Insert Khmer Khan"
                >
                  + ។
                </button>
              </div>
            </div>

            <div className="p-5 flex-1 flex flex-col gap-3">
              <textarea
                value={directedScript}
                onChange={(e) => setDirectedScript(e.target.value)}
                rows={10}
                placeholder="Click 'Direct Prosody' to adapt your source script with natural pauses and Khmer phrasing—or edit directly here before generating audio."
                className="w-full flex-1 min-h-[240px] p-4 rounded-md bg-[#0B0D10] border border-white/[0.08] text-[15px] font-khmer text-[#F3F4F6] placeholder:text-[#5B6370] focus:outline-none focus:border-[#E5A93B]/70 resize-y"
              />

              {directorMeta && (
                <div className="px-3.5 py-2.5 rounded-md bg-[#0B0D10] border border-white/[0.07] space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9CA3AF]">
                    <span className="font-medium text-[#E5A93B]">Director Notes</span>
                    <span aria-hidden="true">·</span>
                    <span>{directorMeta.detectedLanguage}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">~{directorMeta.estimatedDurationSec}s est.</span>
                    {directorMeta.appliedCues.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{directorMeta.appliedCues.join(' / ')}</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed">
                    {directorMeta.directorNotes}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-medium text-[#8B93A1] mb-1">
                    Acoustic Style Prompt
                  </label>
                  <input
                    type="text"
                    value={customStyleOverride || activeStyle?.ttsStyle || ''}
                    onChange={(e) => setCustomStyleOverride(e.target.value)}
                    placeholder="Tone, pacing, and emotion cue..."
                    className="w-full px-3 py-1.5 text-xs bg-[#0B0D10] border border-white/[0.08] rounded text-[#E6E8EC] focus:outline-none focus:border-[#E5A93B]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#8B93A1] mb-1">
                    Export Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={exportTitle}
                    onChange={(e) => setExportTitle(e.target.value)}
                    placeholder="e.g. Episode 04 Intro"
                    className="w-full px-3 py-1.5 text-xs bg-[#0B0D10] border border-white/[0.08] rounded text-[#E6E8EC] focus:outline-none focus:border-[#E5A93B]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-4">
                <span className="text-xs text-[#8B93A1] truncate">
                  {directedScript.trim()
                    ? 'Synthesizing from directed prosody script'
                    : 'Will synthesize from normalized source script'}
                </span>

                <button
                  type="button"
                  onClick={handleGenerateAudio}
                  disabled={isGenerating || (!directedScript.trim() && !rawScript.trim())}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold bg-[#E5A93B] text-[#0B0D10] rounded-md hover:bg-[#EEB955] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  {isGenerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {isGenerating ? 'Synthesizing WAV...' : 'Generate Voiceover'}
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
