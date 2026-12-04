import { Download, Play, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ExportRecord } from '../types/studio';

interface ExportsViewProps {
  exportsList: ExportRecord[];
  currentTrackId: string | null;
  onPlayExport: (record: ExportRecord) => void;
  onDeleteExport: (id: string) => Promise<void>;
  onGoToStudio: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function ExportsView({
  exportsList,
  currentTrackId,
  onPlayExport,
  onDeleteExport,
  onGoToStudio,
}: ExportsViewProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search.trim()) return exportsList;
    const q = search.toLowerCase();
    return exportsList.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.voiceName.toLowerCase().includes(q) ||
        item.styleName.toLowerCase().includes(q) ||
        item.scriptPreview.toLowerCase().includes(q)
    );
  }, [exportsList, search]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0D10] p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-[#F3F4F6]">Exported Voiceovers</h1>
            <p className="text-sm text-[#8B93A1] mt-1">
              Mastered 24kHz WAV recordings stored locally in your studio library.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#8B93A1] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search exports..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#13161B] border border-white/[0.08] rounded-md text-[#F3F4F6] placeholder:text-[#5B6370] focus:outline-none focus:border-[#E5A93B]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center bg-[#13161B] border border-white/[0.08] rounded-lg space-y-3">
            <p className="text-sm font-medium text-[#E6E8EC]">
              {exportsList.length === 0
                ? 'No exported audio files yet'
                : 'No exports match your search'}
            </p>
            <p className="text-xs text-[#8B93A1]">
              {exportsList.length === 0
                ? 'Generate your first Khmer or English voiceover in the Studio to see it listed here.'
                : 'Try adjusting your search query.'}
            </p>
            {exportsList.length === 0 && (
              <button
                type="button"
                onClick={onGoToStudio}
                className="px-4 py-2 text-xs font-semibold bg-[#E5A93B] text-[#0B0D10] rounded-md hover:bg-[#EEB955]"
              >
                Go to Studio
              </button>
            )}
          </div>
        ) : (
          <div className="bg-[#13161B] border border-white/[0.08] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] font-medium text-[#8B93A1]">
                    <th className="py-2.5 px-4">Title &amp; Script Excerpt</th>
                    <th className="py-2.5 px-4">Voice · Style</th>
                    <th className="py-2.5 px-4 text-right">Duration</th>
                    <th className="py-2.5 px-4 text-right">Size</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {filtered.map((item) => {
                    const isCurrent = item.id === currentTrackId;
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isCurrent ? 'bg-[#1A1F27]' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="py-3 px-4 max-w-md">
                          <p className="font-medium text-[#F3F4F6] truncate">{item.title}</p>
                          <p className="font-khmer text-[11px] text-[#8B93A1] truncate mt-0.5">
                            {item.scriptPreview}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-[#C4C9D4] whitespace-nowrap">
                          {item.voiceName} · {item.styleName}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-[#D1D5DB] whitespace-nowrap">
                          {item.durationSec.toFixed(1)}s
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-[#8B93A1] whitespace-nowrap">
                          {formatBytes(item.sizeBytes)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onPlayExport(item)}
                              aria-label={`Play ${item.title}`}
                              className="p-1.5 rounded bg-white/[0.05] text-[#E5A93B] hover:bg-white/[0.12] transition-colors"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                            <a
                              href={item.audioUrl}
                              download={`${item.id}.wav`}
                              aria-label={`Download ${item.title}`}
                              className="p-1.5 rounded bg-white/[0.05] text-[#D1D5DB] hover:bg-white/[0.12] transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => onDeleteExport(item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="p-1.5 rounded text-[#8B93A1] hover:text-[#EF4444] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
