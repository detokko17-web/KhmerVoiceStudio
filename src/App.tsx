import { useEffect, useState } from 'react';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { ExportsView } from './components/ExportsView';
import { StudioWorkspace } from './components/StudioWorkspace';
import { StylePresetsView } from './components/StylePresetsView';
import { TopBar, type StudioTab } from './components/TopBar';
import { VoiceCloneModal } from './components/VoiceCloneModal';
import { VoiceLibraryView } from './components/VoiceLibraryView';
import type { ExportRecord, VoiceProfile, VoiceStylePreset } from './types/studio';

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [voices, setVoices] = useState<VoiceProfile[]>([]);
  const [styles, setStyles] = useState<VoiceStylePreset[]>([]);
  const [exportsList, setExportsList] = useState<ExportRecord[]>([]);

  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('builtin-sophea');
  const [selectedStyleId, setSelectedStyleId] = useState<string>('explainer');

  const [currentTrack, setCurrentTrack] = useState<ExportRecord | null>(null);
  const [autoPlaySignal, setAutoPlaySignal] = useState<number>(0);
  const [cloneModalOpen, setCloneModalOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const [voicesRes, stylesRes, exportsRes] = await Promise.all([
          fetch('/api/voices'),
          fetch('/api/styles'),
          fetch('/api/exports'),
        ]);

        if (!voicesRes.ok || !stylesRes.ok || !exportsRes.ok) {
          throw new Error('Failed to load studio configuration from server.');
        }

        const [voicesData, stylesData, exportsData] = await Promise.all([
          voicesRes.json(),
          stylesRes.json(),
          exportsRes.json(),
        ]);

        if (!active) return;
        const loadedVoices = (voicesData.voices || []) as VoiceProfile[];
        const loadedStyles = (stylesData.styles || []) as VoiceStylePreset[];
        const loadedExports = (exportsData.exports || []) as ExportRecord[];

        setVoices(loadedVoices);
        setStyles(loadedStyles);
        setExportsList(loadedExports);

        if (loadedVoices.length > 0) setSelectedVoiceId(loadedVoices[0].id);
        if (loadedStyles.length > 0) setSelectedStyleId(loadedStyles[0].id);
        if (loadedExports.length > 0) setCurrentTrack(loadedExports[0]);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to connect to studio backend.');
      } finally {
        if (active) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const handleVoiceCreated = (newVoice: VoiceProfile) => {
    setVoices((prev) => [newVoice, ...prev]);
    setSelectedVoiceId(newVoice.id);
    setActiveTab('studio');
  };

  const handleDeleteVoice = async (id: string) => {
    const res = await fetch(`/api/voices/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setVoices((prev) => {
        const next = prev.filter((v) => v.id !== id);
        if (selectedVoiceId === id && next.length > 0) {
          setSelectedVoiceId(next[0].id);
        }
        return next;
      });
    }
  };

  const handleStyleUpdated = (updated: VoiceStylePreset) => {
    setStyles((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const handleGeneratedExport = (record: ExportRecord) => {
    setExportsList((prev) => [record, ...prev]);
    setCurrentTrack(record);
    setAutoPlaySignal((n) => n + 1);
  };

  const handlePlayExport = (record: ExportRecord) => {
    setCurrentTrack(record);
    setAutoPlaySignal((n) => n + 1);
  };

  const handleDeleteExport = async (id: string) => {
    const res = await fetch(`/api/exports/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setExportsList((prev) => prev.filter((e) => e.id !== id));
      if (currentTrack?.id === id) {
        setCurrentTrack(null);
      }
    }
  };

  if (loading) {
    return (
      <div className="h-screen bg-[#0B0D10] flex flex-col">
        <TopBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenCloneModal={() => setCloneModalOpen(true)}
        />
        <div className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-3 rounded-lg bg-[#13161B] border border-white/[0.06] animate-pulse" />
          <div className="lg:col-span-9 rounded-lg bg-[#13161B] border border-white/[0.06] animate-pulse" />
        </div>
        <AudioPlayerBar currentTrack={null} autoPlaySignal={0} />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="h-screen bg-[#0B0D10] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-base font-semibold text-[#F3F4F6]">KhmerVoiceStudio Unavailable</p>
        <p className="text-sm text-[#FCA5A5] max-w-md">{loadError}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 text-xs font-semibold bg-[#E5A93B] text-[#0B0D10] rounded-md"
        >
          Reload Studio
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#0B0D10] text-[#E6E8EC] overflow-hidden">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenCloneModal={() => setCloneModalOpen(true)}
      />

      {/* Mobile Tab Switcher */}
      <div className="flex md:hidden border-b border-white/[0.08] bg-[#101318] px-4 gap-4 overflow-x-auto shrink-0">
        {(
          [
            { id: 'studio', label: 'Studio' },
            { id: 'voices', label: 'Voice Library' },
            { id: 'styles', label: 'Style Presets' },
            { id: 'exports', label: 'Exports' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-[#E5A93B] text-[#F3F4F6]'
                : 'border-transparent text-[#8B93A1]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'studio' && (
        <StudioWorkspace
          voices={voices}
          styles={styles}
          selectedVoiceId={selectedVoiceId}
          selectedStyleId={selectedStyleId}
          onSelectVoice={setSelectedVoiceId}
          onSelectStyle={setSelectedStyleId}
          onOpenCloneModal={() => setCloneModalOpen(true)}
          onDeleteVoice={handleDeleteVoice}
          onGeneratedExport={handleGeneratedExport}
        />
      )}

      {activeTab === 'voices' && (
        <VoiceLibraryView
          voices={voices}
          selectedVoiceId={selectedVoiceId}
          onUseVoiceInStudio={(id) => {
            setSelectedVoiceId(id);
            setActiveTab('studio');
          }}
          onOpenCloneModal={() => setCloneModalOpen(true)}
          onDeleteVoice={handleDeleteVoice}
        />
      )}

      {activeTab === 'styles' && (
        <StylePresetsView
          styles={styles}
          onStyleUpdated={handleStyleUpdated}
          onUseStyleInStudio={(id) => {
            setSelectedStyleId(id);
            setActiveTab('studio');
          }}
        />
      )}

      {activeTab === 'exports' && (
        <ExportsView
          exportsList={exportsList}
          currentTrackId={currentTrack?.id || null}
          onPlayExport={handlePlayExport}
          onDeleteExport={handleDeleteExport}
          onGoToStudio={() => setActiveTab('studio')}
        />
      )}

      <AudioPlayerBar currentTrack={currentTrack} autoPlaySignal={autoPlaySignal} />

      <VoiceCloneModal
        isOpen={cloneModalOpen}
        onClose={() => setCloneModalOpen(false)}
        onVoiceCreated={handleVoiceCreated}
      />
    </div>
  );
}
