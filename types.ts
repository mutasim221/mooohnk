
export type Screen = 'HOME' | 'SETUP' | 'SELECTION' | 'MODE' | 'WHEEL' | 'READY_TO_START' | 'GAME' | 'GAME_OVER' | 'TURN_RESULT';

export interface Lifelines {
  removeOptions: number;
  addTime: number;
  changeQuestion: number;
}

export interface Player {
  id: number;
  name: string;
  score: number;
  color: string;
  selectedGames: string[];
  streak: number;
  lifelines: Lifelines;
}

export type ChallengeMode = 'CHOICE' | 'NO_CHOICE' | 'RANDOM';

export interface Challenge {
  type: string;
  id: string; // معرف فريد للسؤال
  question?: string;
  options?: string[];
  answer: string;
  imageUrl?: string;
  subType?: 'OPTIONS' | 'TEXT';
}

export interface GameState {
  players: Player[];
  currentPlayerIndex: number;
  currentChallenge: Challenge | null;
  usedChallengeIds: string[]; // قائمة بالأسئلة التي ظهرت بالفعل
  winner: Player | null;
  turnStatus: 'WAITING' | 'THINKING' | 'REVEALED' | 'RESULT';
  wheelRotation: number;
  globalMode: ChallengeMode;
  selectionPlayerIndex: number;
  wheelSpun: boolean;
  isFirstTurnSet: boolean;
  activeLifelines: {
    removedIndices: number[];
    showOptionsForImage: boolean;
  };
  lastTurnResult?: {
    correct: boolean;
    message: string;
    nextPlayerName: string;
  };
}
