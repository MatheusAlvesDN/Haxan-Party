import type { NavSection } from './AppHeader';

interface BottomNavProps {
  activeTab: NavSection;
  onChange: (tab: NavSection) => void;
  hasNotification?: boolean;
}

export function BottomNav({ activeTab, onChange, hasNotification = false }: BottomNavProps) {
  const tabs: { id: NavSection; icon: string; label: string; dot?: boolean }[] = [
    { id: 'inicio', icon: 'home', label: 'Início' },
    { id: 'jogos', icon: 'sports_esports', label: 'Jogos' },
    { id: 'amigos', icon: 'group', label: 'Amigos' },
    { id: 'chat', icon: 'forum', label: 'Chat', dot: hasNotification },
    { id: 'perfil', icon: 'person', label: 'Perfil' },
  ];

  return (
    <div
      className="md:hidden fixed bottom-0 left-0 right-0 px-3 pt-2 pointer-events-none z-40 pb-safe"
      style={{ paddingBottom: 'max(1rem, calc(0.5rem + env(safe-area-inset-bottom, 0px)))' }}
    >
      <div className="max-w-md mx-auto bg-[#FEFEFF]/95 backdrop-blur-xl border-2 border-[#DDDAEB] shadow-soft rounded-full p-1.5 flex items-center justify-between pointer-events-auto">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              style={
                isActive
                  ? { backgroundColor: '#6B24E0', color: '#FFFFFF' }
                  : { color: '#221D35' }
              }
              className={`relative flex flex-col items-center justify-center flex-1 py-2 rounded-full transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-[#6B24E0] text-white shadow-[0_2px_0_#431393]'
                  : 'text-[#221D35] hover:bg-[#EEEBFF]'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">{tab.icon}</span>
              <span className="text-[11px] font-label font-bold mt-0.5 leading-none">
                {tab.label}
              </span>
              {tab.dot && (
                <span
                  className={`absolute top-1.5 right-3 w-2 h-2 rounded-full ${
                    isActive ? 'bg-white' : 'bg-[#BE423F]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
