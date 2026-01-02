
import React from 'react';

// Using standard web audio for dynamic feedback
export const playSound = (type: 'CORRECT' | 'WRONG' | 'STEAL' | 'WIN' | 'TICK' | 'TRANSITION') => {
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  
  const playFrequency = (freq: number, type: OscillatorType, duration: number, volume: number) => {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioContext.currentTime);
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioContext.destination);
    osc.start();
    osc.stop(audioContext.currentTime + duration);
  };

  switch (type) {
    case 'CORRECT':
      playFrequency(523.25, 'sine', 0.5, 0.2); // C5
      setTimeout(() => playFrequency(659.25, 'sine', 0.5, 0.2), 100); // E5
      break;
    case 'WRONG':
      playFrequency(220, 'triangle', 0.5, 0.2); // A3
      setTimeout(() => playFrequency(180, 'triangle', 0.5, 0.2), 150);
      break;
    case 'STEAL':
      playFrequency(880, 'square', 0.2, 0.1); // A5
      setTimeout(() => playFrequency(440, 'square', 0.2, 0.1), 100);
      break;
    case 'WIN':
      [523.25, 659.25, 783.99, 1046.50].forEach((f, i) => {
        setTimeout(() => playFrequency(f, 'sine', 1, 0.2), i * 150);
      });
      break;
    case 'TICK':
      playFrequency(1000, 'square', 0.05, 0.05);
      break;
    case 'TRANSITION':
      playFrequency(400, 'sine', 0.3, 0.1);
      break;
  }
};

export const SoundManager: React.FC = () => null;
