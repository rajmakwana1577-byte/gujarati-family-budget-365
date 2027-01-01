import React from 'react';
import { CalendarDays, Home, Settings, Wallet, TrendingDown } from 'lucide-react';
import type { NavTab } from '../types/budget';

interface BottomNavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
}

const ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }[] = [
  { id: 'home', label: 'હોમ', icon: Home },
  { id: 'income', label: 'આવક', icon: Wallet },
  { id: 'expenses', label: 'ખર્ચ', icon: TrendingDown },
  { id: 'calendar', label: '12 માસ', icon: CalendarDays },
  { id: 'settings', label: 'સેટિંગ્સ', icon: Settings },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelect }) => {
  return (
    <nav className="bottom-nav no-print" aria-label="મુખ્ય નેવિગેશન">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            id={`nav-${item.id}`}
            type="button"
            className={`nav-item${active ? ' active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => onSelect(item.id)}
          >
            <span className="nav-icon-wrap">
              <Icon size={20} strokeWidth={active ? 2.3 : 1.9} />
            </span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
