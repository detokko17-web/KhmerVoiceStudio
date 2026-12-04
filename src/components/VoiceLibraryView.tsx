import { Mic2, Play, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { VoiceProfile } from '../types/studio';

interface VoiceLibraryViewProps {
  voices: VoiceProfile[];
  selectedVoiceId: string;
  onUseVoiceInStudio: (voiceId: string) => void;
  onOpenCloneModal: () => void;
  onDeleteVoice: (voiceId: string) => Promise<void>;
}

export function VoiceLibraryView({
  voices,
  selectedVoiceId,
  onUseVoiceInStudio,
  onOpenCloneModal,
  onDeleteVoice,
}: VoiceLibraryViewProps) {
  const [filter, setFilter] = useState<'all' | 'builtin' | 'cloned'>('all');
  const [search, setSearch] = useState('');
  const [playingSampleId, setPlayingSampleId] = useState<string | null>(null);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const filteredVoices = useMemo(() => {
    return voices.filter((v) => {
      if (filter !== 'all' && v.type !== filter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        v.name.toLowerCase().includes(q) ||
        (v.khmerName && v.khmerName.includes(search)) ||
        v.description.toLowerCase().includes(q) ||
        v.languages.toLowerCase().includes(q)
      );
    });
  }, [voices, filter, search]);

  const playReferenceSample = (voice: VoiceProfile) => {
    if (!voice.sampleAudioUrl) return;
    setPlayingSampleId(voice.id);
    const audio = new Audio(voice.sampleAudioUrl);
    audio.onended = () => setPlayingSampleId(null);
    audio.onerror = () => setPlayingSampleId(null);
    audio.play().catch(() => setPlayingSampleId(null));
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0D10] p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-[#F3F4F6]">Voice Library</h1>
            <p className="text-sm text-[#8B93A1] mt-1">
              Studio Khmer &amp; English narrators alongside your custom cloned vocal profiles.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCloneModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E5A93B] text-[#0B0D10] rounded-md hover:bg-[#EEB955] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Clone New Voice
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-2 border-b border-white/[0.08]">
          <div className="inline-flex items-center gap-1 p-1 bg-[#13161B] border border-white/[0.08] rounded-md self-start">
            {(
              [
                { id: 'all', label: 'All Voices' },
                { id: 'builtin', label: 'Studio Talents' },
                { id: 'cloned', label: 'Cloned Profiles' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[#1F242D] text-[#F3F4F6]'
                    : 'text-[#8B93A1] hover:text-[#D1D5DB]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#8B93A1] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter voices..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#13161B] border border-white/[0.08] rounded-md text-[#F3F4F6] placeholder:text-[#5B6370] focus:outline-none focus:border-[#E5A93B]"
            />
          </div>
        </div>

        {/* Voice Grid */}
        {filteredVoices.length === 0 ? (
          <div className="p-10 text-center bg-[#13161B] border border-white/[0.08] rounded-lg space-y-3">
            <p className="text-sm font-medium text-[#E6E8EC]">
              {filter === 'cloned'
                ? 'No custom cloned voices saved yet'
                : 'No voices match your search'}
            </p>
            <p className="text-xs text-[#8B93A1]">
              {filter === 'cloned'
                ? 'Upload a 15–60 second reference recording or record via microphone to build your custom voice.'
                : 'Try clearing your filter or search query.'}
            </p>
            {filter === 'cloned' && (
              <button
                type="button"
                onClick={onOpenCloneModal}
                className="px-4 py-2 text-xs font-semibold bg-[#E5A93B] text-[#0B0D10] rounded-md hover:bg-[#EEB955]"
              >
                Clone First Voice
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVoices.map((voice) => {
              const isSelected = voice.id === selectedVoiceId;
              const showFallback = !voice.avatarUrl || imgErrors[voice.id];
              return (
                <article
                  key={voice.id}
                  className={`flex flex-col justify-between p-5 bg-[#13161B] border rounded-lg transition-colors ${
                    isSelected ? 'border-[#E5A93B]/70' : 'border-white/[0.08]'
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start gap-3.5">
                      {showFallback ? (
                        <div className="w-12 h-12 rounded-md bg-[#1A1F27] border border-white/[0.08] flex items-center justify-center shrink-0 text-[#E5A93B]">
                          <Mic2 className="w-5 h-5" />
                        </div>
                      ) : (
                        <img
                          src={voice.avatarUrl}
                          alt={voice.name}
                          referrerPolicy="no-referrer"
                          onError={() => setImgErrors((prev) => ({ ...prev, [voice.id]: true }))}
                          className="w-12 h-12 rounded-md object-cover shrink-0 border border-white/[0.08]"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <h3 className="text-base font-semibold text-[#F3F4F6] truncate">
                            {voice.name}
                          </h3>
                          {voice.khmerName && (
                            <span className="text-sm font-khmer text-[#E5A93B] truncate">
                              {voice.khmerName}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#8B93A1] mt-0.5 truncate">
                          {voice.type === 'cloned' ? 'Cloned Profile' : 'Studio Talent'} · {voice.gender} · {voice.languages}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#C4C9D4] leading-relaxed">
                      {voice.description}
                    </p>

                    {voice.acousticTags && voice.acousticTags.length > 0 && (
                      <p className="text-[11px] text-[#8B93A1]">
                        {voice.acousticTags.join(' · ')}
                      </p>
                    )}

                    {voice.transcript && (
                      <div className="pt-2 border-t border-white/[0.06]">
                        <p className="text-[11px] text-[#8B93A1] mb-1">Reference Transcript</p>
                        <p className="text-xs font-khmer text-[#9CA3AF] line-clamp-2">
                          “{voice.transcript}”
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-white/[0.08] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {voice.sampleAudioUrl && (
                        <button
                          type="button"
                          onClick={() => playReferenceSample(voice)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#D1D5DB] bg-white/[0.04] border border-white/[0.08] rounded hover:bg-white/[0.08] whitespace-nowrap"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          {playingSampleId === voice.id ? 'Playing...' : 'Sample'}
                        </button>
                      )}

                      {voice.type === 'cloned' && (
                        <button
                          type="button"
                          onClick={() => onDeleteVoice(voice.id)}
                          aria-label={`Delete ${voice.name}`}
                          className="p-1.5 text-[#8B93A1] hover:text-[#EF4444] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onUseVoiceInStudio(voice.id)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#E5A93B]/15 text-[#E5A93B] border border-[#E5A93B]/40'
                          : 'bg-white/[0.08] text-[#F3F4F6] hover:bg-white/[0.14]'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Use in Studio'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
