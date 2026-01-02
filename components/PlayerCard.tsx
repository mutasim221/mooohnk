
import React from 'react';
import { Player } from '../types';
import { WINNING_SCORE, TROPHY_ICON } from '../constants';

interface PlayerCardProps {
  player: Player;
  isActive?: boolean;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({ player, isActive }) => {
  const progress = Math.min((player.score / WINNING_SCORE) * 100, 100);

  return (
    <div className={`relative w-full p-3 rounded-[1.5rem] transition-all duration-500 border-2 
      ${isActive ? 'bg-orange-50 border-orange-400 scale-[1.03] shadow-lg z-10' : 'bg-white/60 border-slate-100 opacity-60 scale-95 shadow-sm'}
    `}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-base font-black text-white shadow-sm transition-all" 
               style={{ backgroundColor: player.color, transform: isActive ? 'scale(1.1)' : 'scale(1)' }}>
            {player.name.charAt(0)}
          </div>
          <div className="flex flex-col">
            <span className={`font-black text-slate-800 leading-tight transition-all ${isActive ? 'text-sm' : 'text-xs'}`}>{player.name}</span>
            <span className="text-[9px] font-bold text-slate-400">الوصول للكأس</span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <div className={`font-black text-orange-500 leading-none mb-1 transition-all ${isActive ? 'text-xl' : 'text-base'}`}>{player.score}</div>
          <div className="flex items-center gap-1 bg-white border border-orange-100 px-1.5 py-0.5 rounded-lg shadow-sm">
            <span className="text-orange-600 text-xs">🔥</span>
            <span className="text-orange-700 font-black text-[9px]">{player.streak}</span>
          </div>
        </div>
      </div>

      <div className="relative h-2.5 w-full bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
        <div className="h-full absolute right-0 top-0 rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${progress}%`, background: `linear-gradient(to left, ${player.color}, #6c5ce7)` }}
        />
        <div className="absolute left-1 top-1/2 -translate-y-1/2 w-4 h-4 z-20">
          <img src={TROPHY_ICON} alt="Trophy" className="w-full h-full object-contain filter drop-shadow-sm" />
        </div>
      </div>
      
      {isActive && (
        <div className="absolute -top-2 right-4 bg-orange-500 text-white text-[8px] font-black px-3 py-0.5 rounded-full shadow-md animate-bounce">
          الدور الحالي
        </div>
      )}
    </div>
  );
};
