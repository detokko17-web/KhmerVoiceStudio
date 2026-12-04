import { Check, Save } from 'lucide-react';
import { useState } from 'react';
import type { VoiceStylePreset } from '../types/studio';

interface StylePresetsViewProps {
  styles: VoiceStylePreset[];
  onStyleUpdated: (updated: VoiceStylePreset) => void;
  onUseStyleInStudio: (styleId: string) => void;
}

export function StylePresetsView({
  styles,
  onStyleUpdated,
  onUseStyleInStudio,
}: StylePresetsViewProps) {
  const [selectedId, setSelectedId] = useState<string>(styles[0]?.id || 'explainer');
  const activeStyle = styles.find((s) => s.id === selectedId) || styles[0];

  const [directorPrompt, setDirectorPrompt] = useState(activeStyle?.directorPrompt || '');
  const [ttsStyle, setTtsStyle] = useState(activeStyle?.ttsStyle || '');
  const [sampleScript, setSampleScript] = useState(activeStyle?.sampleScript || '');
  const [useExpressiveModel, setUseExpressiveModel] = useState(
    Boolean(activeStyle?.useExpressiveModel)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelect = (preset: VoiceStylePreset) => {
    setSelectedId(preset.id);
    setDirectorPrompt(preset.directorPrompt);
    setTtsStyle(preset.ttsStyle);
    setSampleScript(preset.sampleScript);
    setUseExpressiveModel(preset.useExpressiveModel);
    setSavedNotice(false);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStyle) return;
    setSaving(true);
    setSavedNotice(false);
    setError(null);
    try {
      const res = await fetch(`/api/styles/${activeStyle.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directorPrompt,
          ttsStyle,
          sampleScript,
          useExpressiveModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save preset.');
      onStyleUpdated(data.style as VoiceStylePreset);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save style preset.');
    } finally {
      setSaving(false);
    }
  };

  if (!activeStyle) return null;

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0D10] p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-[#F3F4F6]">Style &amp; Prosody Presets</h1>
            <p className="text-sm text-[#8B93A1] mt-1">
              Customize how Gemini Voice Director adapts scripts and shapes vocal delivery.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUseStyleInStudio(activeStyle.id)}
            className="px-4 py-2 text-xs font-semibold bg-[#E5A93B] text-[#0B0D10] rounded-md hover:bg-[#EEB955] whitespace-nowrap shrink-0"
          >
            Open in Studio
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-4 space-y-2">
            {styles.map((preset) => {
              const active = preset.id === activeStyle.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelect(preset)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#1A1F27] border-[#E5A93B]/60'
                      : 'bg-[#13161B] border-white/[0.08] hover:border-white/[0.16]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F3F4F6]">{preset.name}</span>
                    <span className="text-xs font-khmer text-[#E5A93B]">{preset.khmerName}</span>
                  </div>
                  <p className="text-xs text-[#8B93A1] mt-1 leading-relaxed">{preset.summary}</p>
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleSave}
            className="md:col-span-8 bg-[#13161B] border border-white/[0.08] rounded-lg p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <h2 className="text-base font-semibold text-[#F3F4F6]">
                  {activeStyle.name} · <span className="font-khmer">{activeStyle.khmerName}</span>
                </h2>
                <p className="text-xs text-[#8B93A1] mt-0.5">{activeStyle.summary}</p>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={useExpressiveModel}
                  onChange={(e) => setUseExpressiveModel(e.target.checked)}
                  className="accent-[#E5A93B] w-4 h-4 rounded"
                />
                <span>Expressive Breath &amp; Prosody Engine</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Voice Director Instructions
              </label>
              <textarea
                rows={4}
                value={directorPrompt}
                onChange={(e) => setDirectorPrompt(e.target.value)}
                className="w-full p-3 rounded-md bg-[#0B0D10] border border-white/[0.08] text-xs leading-relaxed text-[#F3F4F6] focus:outline-none focus:border-[#E5A93B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                TTS Acoustic Style Directive
              </label>
              <input
                type="text"
                value={ttsStyle}
                onChange={(e) => setTtsStyle(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-[#0B0D10] border border-white/[0.08] text-xs text-[#F3F4F6] focus:outline-none focus:border-[#E5A93B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Default Sample Script
              </label>
              <textarea
                rows={3}
                value={sampleScript}
                onChange={(e) => setSampleScript(e.target.value)}
                className="w-full p-3 rounded-md bg-[#0B0D10] border border-white/[0.08] text-sm font-khmer text-[#F3F4F6] focus:outline-none focus:border-[#E5A93B]"
              />
            </div>

            {error && (
              <p className="text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/30 rounded px-3 py-2">
                {error}
              </p>
            )}

            <div className="pt-2 flex items-center justify-between">
              <span className="text-xs text-[#86EFAC] flex items-center gap-1.5">
                {savedNotice && (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Preset saved to configuration
                  </>
                )}
              </span>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white/[0.08] text-[#F3F4F6] border border-white/[0.12] rounded-md hover:bg-white/[0.14] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Preset'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
