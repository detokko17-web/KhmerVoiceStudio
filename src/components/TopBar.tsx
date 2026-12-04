export type StudioTab = 'studio' | 'voices' | 'styles' | 'exports';

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  onOpenCloneModal: () => void;
}

const NAV_ITEMS: Array<{ id: StudioTab; label: string }> = [
  { id: 'studio', label: 'Studio' },
  { id: 'voices', label: 'Voice Library' },
  { id: 'styles', label: 'Style Presets' },
  { id: 'exports', label: 'Exports' },
];

export function TopBar({ activeTab, onSelectTab, onOpenCloneModal }: TopBarProps) {
  return (
    <header className="h-14 shrink-0 border-b border-white/[0.08] bg-[#0F1216] px-6 flex items-center justify-between gap-8">
      <button
        type="button"
        onClick={() => onSelectTab('studio')}
        className="text-base font-semibold tracking-tight text-[#F3F4F6] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B] rounded"
      >
        KhmerVoiceStudio
      </button>

      <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:text-[#F3F4F6] ${
                isActive
                  ? 'text-[#F3F4F6]'
                  : 'text-[#8B93A1] hover:text-[#D1D5DB]'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E5A93B]" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenCloneModal}
          className="px-4 py-2 text-xs font-semibold bg-[#E5A93B] text-[#0B0D10] rounded-md hover:bg-[#EEB955] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B]/60"
        >
          Clone Voice
        </button>
      </div>
    </header>
  );
}
