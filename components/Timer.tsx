
import React, { useEffect, useState } from 'react';
import { playSound } from './SoundManager';

interface TimerProps {
  secondsRemaining: number;
  totalSeconds: number;
  onTimeEnd: () => void;
  isActive: boolean;
}

export const Timer: React.FC<TimerProps> = ({ secondsRemaining, totalSeconds, onTimeEnd, isActive }) => {
  const percentage = (secondsRemaining / totalSeconds) * 100;
  const isUrgent = secondsRemaining <= 5;

  return (
    <div className="w-full flex flex-col items-center gap-1 mb-4">
      <div className={`text-xl font-black ${isUrgent ? 'text-red-500 animate-pulse' : 'text-slate-600'}`}>
        {secondsRemaining}ث
      </div>
      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
        <div 
          className={`h-full rounded-full transition-all duration-1000 ease-linear ${isUrgent ? 'bg-red-500' : 'bg-indigo-500'}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};
