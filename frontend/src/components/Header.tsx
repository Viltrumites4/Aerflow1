import React from 'react';
import logoImg from '../assets/logo.png';
import { SnapshotResponse } from '../types';

interface HeaderProps {
  snapshot?: SnapshotResponse | null;
  activeTab: string;
  onSelectTab: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
}) => {
  const navItems = ['Explore', 'Impact', 'Learn', 'About'];

  return (
    <header className="relative w-full h-[74px] bg-[#f4f6fa] px-4 sm:px-6 lg:px-8 flex items-center justify-between shrink-0 select-none border-b border-[#eaedf5]/80">
      {/* Left: Brand Logo & Wordmark */}
      <div 
        onClick={() => onSelectTab('Explore')}
        className="flex items-center gap-3 cursor-pointer z-20 shrink-0 group"
      >
        <img 
          src={logoImg} 
          alt="AerFlow Logo" 
          className="w-10 h-10 rounded-xl object-cover shadow-[0_4px_14px_rgba(124,92,252,0.25)] transition-transform duration-200 group-hover:scale-105 shrink-0" 
        />
        <span className="text-lg font-bold tracking-tight text-[#0f172a] select-none hidden sm:inline">
          AerFlow
        </span>
      </div>

      {/* Center: Navigation Tabs (Dead center of the header) */}
      <nav className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center justify-center pointer-events-auto">
        <div className="flex items-center p-1 sm:p-1.5 bg-white/95 border border-[#e2e8f0] rounded-full shadow-[0_2px_12px_rgba(15,23,42,0.04)] backdrop-blur-md">
          {navItems.map((item) => {
            const isActive = activeTab === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => onSelectTab(item)}
                className={`px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0f172a] text-white shadow-xs'
                    : 'text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9]/80'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Right Spacer for optical centering and visual balance */}
      <div className="w-10 sm:w-28 shrink-0 z-10 pointer-events-none" aria-hidden="true" />
    </header>
  );
};
