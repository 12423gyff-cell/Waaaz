import React, { useEffect, useState } from 'react';
import { CheckSquare, Film, Globe, Mic, Radio, Search, X } from 'lucide-react';
import { GenieWorldPanel } from './command/GenieWorldPanel';
import { VoiceTtsPanel } from './command/VoiceTtsPanel';
import { MediaStudioPanel } from './command/MediaStudioPanel';
import { IntelMatchPanel } from './command/IntelMatchPanel';
import { GoogleTasksPanel } from './command/GoogleTasksPanel';

export type CommandTabId = 'genie' | 'voice' | 'media' | 'intel' | 'tasks';

interface CommandCenterModalProps {
  initialTab?: CommandTabId;
  onClose: () => void;
}

const TABS: Array<{ id: CommandTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'genie', label: 'Genie 4 World', icon: Globe },
  { id: 'voice', label: 'Live Voice & TTS', icon: Mic },
  { id: 'media', label: 'Media Studio', icon: Film },
  { id: 'intel', label: 'Docs · Search · Match', icon: Search },
  { id: 'tasks', label: 'Google Tasks', icon: CheckSquare },
];

export const CommandCenterModal: React.FC<CommandCenterModalProps> = ({
  initialTab = 'genie',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<CommandTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="fixed inset-0 z-40 bg-[#070a10]/92 flex items-center justify-center p-2.5 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] bg-[#101622] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-[#0b1019] border-b border-slate-700/80">
          <div className="flex items-center gap-2.5">
            <Radio className="w-5 h-5 text-sky-400" />
            <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-white">
              OVERWATCH Tactical Command Center
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Command Center"
            onClick={onClose}
            className="p-1.5 bg-slate-800 hover:bg-red-600 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex flex-wrap gap-1 px-4 py-2 bg-[#0d131f] border-b border-slate-800">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 text-xs font-black uppercase tracking-wide flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-[#141d2c] text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Panel Content */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {activeTab === 'genie' && <GenieWorldPanel />}
          {activeTab === 'voice' && <VoiceTtsPanel />}
          {activeTab === 'media' && <MediaStudioPanel />}
          {activeTab === 'intel' && <IntelMatchPanel />}
          {activeTab === 'tasks' && <GoogleTasksPanel />}
        </div>
      </div>
    </div>
  );
};
