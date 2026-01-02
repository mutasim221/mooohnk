
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Screen, Player, GameState, Challenge, ChallengeMode, Lifelines } from './types';
import { 
  WINNING_SCORE, CORRECT_POINTS, STEAL_POINTS, APP_LOGO, PLAYER_COLORS, 
  TIMER_CHOICE, TIMER_IMAGE, FOOTBALL_GAMES, TROPHIES, CLUBS_LIST, OTHER_CATEGORIES, CLUBS_IMAGE 
} from './constants';
import { generateChallenge } from './services/geminiService';
import { playSound, SoundManager } from './components/SoundManager';
import { Timer } from './components/Timer';
import { PlayerCard } from './components/PlayerCard';

export default function App() {
  const [screen, setScreen] = useState<Screen>('HOME');
  const [players, setPlayers] = useState<Player[]>([]);
  const [numPlayers, setNumPlayers] = useState(2);
  const [names, setNames] = useState(['لاعب 1', 'لاعب 2', 'لاعب 3', 'لاعب 4']);
  const [isLoading, setIsLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [totalTime, setTotalTime] = useState(0);
  const [rechargeEffect, setRechargeEffect] = useState<boolean>(false);
  const [showClubsSubmenu, setShowClubsSubmenu] = useState(false);
  const timerRef = useRef<any>(null);

  const [gameState, setGameState] = useState<GameState>({
    players: [],
    currentPlayerIndex: 0,
    currentChallenge: null,
    usedChallengeIds: [],
    winner: null,
    turnStatus: 'WAITING',
    wheelRotation: 0,
    globalMode: 'RANDOM',
    selectionPlayerIndex: 0,
    wheelSpun: false,
    isFirstTurnSet: false,
    activeLifelines: { removedIndices: [], showOptionsForImage: false }
  });

  // Timer Logic
  useEffect(() => {
    if (gameState.turnStatus === 'THINKING' && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft(t => {
          if (t <= 5 && t > 1) playSound('TICK');
          if (t <= 1) {
            clearInterval(timerRef.current!);
            handleTimeOut();
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [gameState.turnStatus, timeLeft]);

  const wheelPlayersList = useMemo(() => {
    if (players.length === 0) return [];
    let list = [...players];
    const targetCount = 8;
    while (list.length < targetCount) list = [...list, ...players];
    return list.slice(0, targetCount);
  }, [players]);

  const startGameSetup = (selectedPlayers: string[]) => {
    const initializedPlayers = selectedPlayers.map((name, i) => ({
      id: i,
      name,
      score: 0,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
      selectedGames: [],
      streak: 0,
      lifelines: { removeOptions: 1, addTime: 1, changeQuestion: 1 }
    }));
    setPlayers(initializedPlayers);
    setGameState(prev => ({ ...prev, players: initializedPlayers }));
    setScreen('SELECTION');
  };

  const spinWheel = () => {
    if (gameState.wheelSpun) return;
    playSound('TRANSITION');
    const randomRotation = 1800 + Math.floor(Math.random() * 3600);
    setGameState(prev => ({ ...prev, wheelRotation: randomRotation, wheelSpun: true }));
    setTimeout(() => {
      const landedIndex = Math.floor(((360 - (randomRotation % 360) + (360 / wheelPlayersList.length) / 2) % 360) / (360 / wheelPlayersList.length)) % wheelPlayersList.length;
      const selectedPlayer = wheelPlayersList[landedIndex];
      const actualPlayerIndex = players.findIndex(p => p.id === selectedPlayer.id);
      setGameState(prev => ({ ...prev, currentPlayerIndex: actualPlayerIndex, isFirstTurnSet: true }));
      setScreen('READY_TO_START');
    }, 5500);
  };

  const prepareChallenge = async (pIndex: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsLoading(true);
    const currentPlayer = gameState.players[pIndex];
    const randomGameId = currentPlayer.selectedGames[Math.floor(Math.random() * currentPlayer.selectedGames.length)];
    
    // إرسال المعرفات المستخدمة لضمان عدم التكرار
    const challenge = await generateChallenge(randomGameId, gameState.globalMode, gameState.usedChallengeIds);
    
    const time = challenge.subType === 'OPTIONS' ? TIMER_CHOICE : TIMER_IMAGE;
    setTimeLeft(time);
    setTotalTime(time);
    
    setGameState(prev => ({
      ...prev,
      currentChallenge: challenge,
      usedChallengeIds: [...prev.usedChallengeIds, challenge.id],
      turnStatus: 'THINKING',
      activeLifelines: { removedIndices: [], showOptionsForImage: false }
    }));
    setScreen('GAME');
    setIsLoading(false);
  };

  const checkStreakBonus = (player: Player): string | null => {
    if (player.streak === 5) {
      const usedKeys = (['removeOptions', 'addTime', 'changeQuestion'] as (keyof Lifelines)[]).filter(k => player.lifelines[k] === 0);
      setRechargeEffect(true);
      setTimeout(() => setRechargeEffect(false), 2000);
      
      if (usedKeys.length === 3) {
        player.lifelines = { removeOptions: 1, addTime: 1, changeQuestion: 1 };
        return "تم تجديد كل المساعدات لأنك وصلت سلسلة 5 إجابات متتالية!";
      } else if (usedKeys.length > 0) {
        const randomKey = usedKeys[Math.floor(Math.random() * usedKeys.length)];
        player.lifelines[randomKey] = 1;
        const nameMap = { removeOptions: 'حذف إجابة', addTime: 'وقت إضافي', changeQuestion: 'تغيير سؤال' };
        return `تم تجديد مساعدة (${nameMap[randomKey]}) لأنك وصلت سلسلة 5 إجابات متتالية!`;
      } else {
        player.score += 50;
        return "سلسلة 5 إجابات! وبما أن مساعداتك ممتلئة، خذ 50 نقطة مكافأة!";
      }
    } else if (player.streak === 8) {
      player.score += 50;
      return "يا أسطورة! وصلت سلسلة 8 إجابات متتالية وحصلت على 50 نقطة إضافية!";
    }
    return null;
  };

  const handleChoiceAnswer = (opt: string) => {
    if (gameState.turnStatus !== 'THINKING') return;
    if (timerRef.current) clearInterval(timerRef.current);

    const updatedPlayers = [...gameState.players];
    const pIndex = gameState.currentPlayerIndex;
    const isCorrect = opt === gameState.currentChallenge?.answer;
    let streakMsg = null;
    
    if (isCorrect) {
      playSound('CORRECT');
      updatedPlayers[pIndex].score += CORRECT_POINTS;
      updatedPlayers[pIndex].streak += 1;
      streakMsg = checkStreakBonus(updatedPlayers[pIndex]);
    } else {
      playSound('WRONG');
      updatedPlayers[pIndex].streak = 0;
    }

    const nextIdx = (pIndex + 1) % updatedPlayers.length;
    const nextName = updatedPlayers[nextIdx].name;
    const msg = isCorrect 
      ? `كفوو يامُحنّك اجابة صحيحة! ${streakMsg || ''} سلم الهاتف لـ ${nextName}` 
      : `إجابة خاطئة! الدور الآن على ${nextName} سلم الهاتف له`;

    setGameState(prev => ({ 
      ...prev, 
      players: updatedPlayers, 
      lastTurnResult: { correct: isCorrect, message: msg, nextPlayerName: nextName } 
    }));
    setScreen('TURN_RESULT');
  };

  const handleTimeOut = () => {
    const updatedPlayers = [...gameState.players];
    const pIndex = gameState.currentPlayerIndex;
    const nextIdx = (pIndex + 1) % updatedPlayers.length;
    const nextName = updatedPlayers[nextIdx].name;
    updatedPlayers[pIndex].streak = 0;
    
    setGameState(prev => ({ 
      ...prev, 
      players: updatedPlayers,
      lastTurnResult: { correct: false, message: `انتهى وقتك! الدور الآن على ${nextName} سلم الهاتف له`, nextPlayerName: nextName } 
    }));
    setScreen('TURN_RESULT');
  };

  const handleVerification = (isCorrect: boolean, stealerIndex?: number) => {
    const updatedPlayers = [...gameState.players];
    const pIndex = gameState.currentPlayerIndex;
    let streakMsg = null;

    if (isCorrect) {
      updatedPlayers[pIndex].score += CORRECT_POINTS;
      updatedPlayers[pIndex].streak += 1;
      streakMsg = checkStreakBonus(updatedPlayers[pIndex]);
      playSound('CORRECT');
    } else {
      updatedPlayers[pIndex].streak = 0;
      if (stealerIndex !== undefined) {
        updatedPlayers[stealerIndex].score += STEAL_POINTS;
        playSound('STEAL');
      }
    }
    
    const nextIdx = (pIndex + 1) % updatedPlayers.length;
    const nextName = updatedPlayers[nextIdx].name;
    const msg = isCorrect 
      ? `كفوو يامُحنّك اجابة صحيحة! ${streakMsg || ''} سلم الهاتف لـ ${nextName}` 
      : `انتهت الجولة! الدور الآن على ${nextName} سلم الهاتف له.`;

    setGameState(prev => ({ 
      ...prev, 
      players: updatedPlayers,
      lastTurnResult: { correct: isCorrect, message: msg, nextPlayerName: nextName } 
    }));
    setScreen('TURN_RESULT');
  };

  const proceedToNextTurn = () => {
    const updatedPlayers = [...gameState.players];
    const winner = updatedPlayers.find(p => p.score >= WINNING_SCORE);
    if (winner) {
      setGameState(prev => ({ ...prev, players: updatedPlayers, winner }));
      setScreen('GAME_OVER');
      playSound('WIN');
      return;
    }

    const nextIdx = (gameState.currentPlayerIndex + 1) % gameState.players.length;
    setGameState(prev => ({ ...prev, currentPlayerIndex: nextIdx }));
    prepareChallenge(nextIdx);
  };

  const useLifeline = (type: keyof Lifelines) => {
    const player = gameState.players[gameState.currentPlayerIndex];
    if (player.lifelines[type] <= 0) return;

    const updatedPlayers = [...gameState.players];
    updatedPlayers[gameState.currentPlayerIndex].lifelines[type]--;

    if (type === 'addTime') {
      setTimeLeft(t => t + 10);
      setTotalTime(t => t + 10);
    } else if (type === 'removeOptions') {
      if (gameState.currentChallenge?.imageUrl) {
        setGameState(prev => ({ ...prev, activeLifelines: { ...prev.activeLifelines, showOptionsForImage: true } }));
      } else if (gameState.currentChallenge?.options) {
        const correct = gameState.currentChallenge.answer;
        const options = gameState.currentChallenge.options;
        const indicesToRemove: number[] = [];
        options.forEach((opt, idx) => {
          if (opt !== correct && indicesToRemove.length < 2) {
            indicesToRemove.push(idx);
          }
        });
        setGameState(prev => ({ ...prev, activeLifelines: { ...prev.activeLifelines, removedIndices: indicesToRemove } }));
      }
    } else if (type === 'changeQuestion') {
      prepareChallenge(gameState.currentPlayerIndex);
    }

    setGameState(prev => ({ ...prev, players: updatedPlayers }));
    playSound('TICK');
  };

  const renderGame = () => {
    const { currentChallenge, currentPlayerIndex, players, turnStatus, activeLifelines } = gameState;
    if (!currentChallenge) return null;
    const p = players[currentPlayerIndex];
    
    const isImageChallenge = !!currentChallenge.imageUrl;
    const showOptionsGrid = (currentChallenge.subType === 'OPTIONS') || (isImageChallenge && activeLifelines.showOptionsForImage);

    let displayOptions = currentChallenge.options || [];

    return (
      <div className="flex flex-col min-h-screen bg-[#f4f7fa] p-3 gap-3 overflow-y-auto max-w-lg mx-auto no-scrollbar relative">
        <div className="w-full space-y-1.5">
          {players.map((player, idx) => (
            <PlayerCard key={player.id} player={player} isActive={idx === currentPlayerIndex} />
          ))}
        </div>

        {turnStatus === 'THINKING' && (
          <div className={`flex justify-center gap-6 py-3 bg-white rounded-3xl shadow-sm border border-slate-100 mx-2 transition-all duration-500 ${rechargeEffect ? 'ring-4 ring-orange-400 scale-105 bg-orange-50' : ''}`}>
            {[
              { type: 'removeOptions' as const, icon: isImageChallenge && !activeLifelines.showOptionsForImage ? '👁️' : '✂️', label: isImageChallenge && !activeLifelines.showOptionsForImage ? 'إظهار خيارات' : 'حذف إجابتين', color: 'orange' },
              { type: 'addTime' as const, icon: '⏳', label: '+10 ثواني', color: 'sky' },
              { type: 'changeQuestion' as const, icon: '🔄', label: 'تغيير سؤال', color: 'emerald' }
            ].map(life => {
              const usedUp = p.lifelines[life.type] <= 0;
              return (
                <div key={life.type} className="flex flex-col items-center">
                  <button onClick={() => useLifeline(life.type)} disabled={usedUp} 
                    className={`w-11 h-11 rounded-full flex items-center justify-center mb-1 shadow-md active:scale-90 transition-all border-2
                      ${usedUp ? 'bg-slate-50 text-slate-300 border-slate-200 grayscale relative' : `bg-${life.color}-100 text-${life.color}-600 border-transparent`}
                      ${rechargeEffect && !usedUp ? 'animate-bounce' : ''}
                    `}
                  >
                    <span className="text-xl">{life.icon}</span>
                    {usedUp && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><div className="w-full h-[2px] bg-slate-300 rotate-45" /></div>}
                  </button>
                  <span className={`text-[9px] font-black ${usedUp ? 'text-slate-300 line-through' : 'text-slate-500'}`}>{life.label}</span>
                </div>
              );
            })}
          </div>
        )}

        <div className="bg-white rounded-[2rem] p-5 shadow-lg border border-slate-100 flex flex-col items-center mx-2 flex-grow mb-4">
          <div className="w-full mb-3">
             <Timer secondsRemaining={timeLeft} totalSeconds={totalTime} isActive={turnStatus === 'THINKING'} onTimeEnd={() => {}} />
          </div>

          <div className="w-full text-center mb-5 px-2">
            <h3 className="text-base font-black text-slate-800 leading-tight">
              {currentChallenge.imageUrl ? "من اللاعب الموجود بالصورة؟" : currentChallenge.question}
            </h3>
          </div>

          {currentChallenge.imageUrl && (
            <div className="w-full aspect-square max-w-[260px] bg-slate-50 rounded-2xl overflow-hidden border-2 border-slate-50 mb-5 shadow-inner relative">
              <img 
                src={currentChallenge.imageUrl} 
                className="w-full h-full object-cover transition-all duration-300" 
                alt="Challenge" 
              />
            </div>
          )}

          {showOptionsGrid && turnStatus === 'THINKING' && (
            <div className={`grid ${displayOptions.length === 3 ? 'grid-cols-1' : 'grid-cols-2'} gap-2 w-full mt-auto`}>
              {displayOptions.map((opt, i) => (
                <button key={i} disabled={activeLifelines.removedIndices.includes(i)} onClick={() => handleChoiceAnswer(opt)}
                  className={`py-3.5 px-2 rounded-xl font-black text-[11px] border-2 transition-all min-h-[54px] shadow-sm
                    ${activeLifelines.removedIndices.includes(i) ? 'opacity-0 pointer-events-none' : 'bg-slate-50 border-slate-100 active:bg-indigo-50 active:border-indigo-400 active:scale-95'}
                  `}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          {!showOptionsGrid && turnStatus === 'THINKING' && (
            <div className="w-full space-y-3 mt-auto">
               <button onClick={() => { if(timerRef.current) clearInterval(timerRef.current); setGameState(prev => ({ ...prev, turnStatus: 'REVEALED' })); }}
                 className="w-full bg-orange-500 text-white font-black py-4 rounded-xl shadow-md active:scale-95 transition-transform text-base"
               >
                 إظهار الإجابة 👀
               </button>
            </div>
          )}

          {turnStatus === 'REVEALED' && (
            <div className="w-full animate-pop flex flex-col items-center mt-auto">
              <div className="bg-emerald-50 text-emerald-600 p-4 rounded-2xl w-full text-center border-2 border-emerald-100 mb-4 shadow-sm">
                <span className="text-[10px] font-bold block mb-1">الإجابة هي:</span>
                <span className="text-xl font-black">{currentChallenge.answer}</span>
              </div>
              <div className="w-full space-y-2">
                <button onClick={() => handleVerification(true)} className="w-full bg-emerald-500 text-white py-3.5 rounded-xl font-black shadow-md text-base active:scale-95">جاوبتها صح! ✔️</button>
                <div className="grid grid-cols-2 gap-2">
                  {players.map((otherP, idx) => idx !== currentPlayerIndex && (
                    <button key={otherP.id} onClick={() => handleVerification(false, idx)} 
                      className="bg-white border-2 border-slate-100 py-3 rounded-xl font-black text-[10px] active:scale-95 shadow-sm" 
                      style={{ color: otherP.color }}
                    >
                      {otherP.name} خطفها! ⚡
                    </button>
                  ))}
                </div>
                <button onClick={() => handleVerification(false)} className="w-full text-slate-400 font-bold text-xs py-1">لا أحد عرفها ✖️</button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderTurnResult = () => {
    const { lastTurnResult } = gameState;
    if (!lastTurnResult) return null;
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center max-w-md mx-auto animate-in zoom-in">
        <div className={`bg-white p-10 rounded-[3rem] shadow-2xl w-full border-4 ${lastTurnResult.correct ? 'border-emerald-500' : 'border-red-500'}`}>
          <div className="text-6xl mb-6">{lastTurnResult.correct ? '🏆' : '😅'}</div>
          <p className="text-xl font-black text-slate-800 mb-8 leading-relaxed whitespace-pre-line">{lastTurnResult.message}</p>
          <button onClick={proceedToNextTurn} className="bg-indigo-600 text-white font-black text-xl py-5 rounded-2xl w-full shadow-[0_6px_0_0_#4338ca] active:translate-y-1 transition-all">استمرار ➡️</button>
        </div>
      </div>
    );
  };

  const renderHome = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center max-w-md mx-auto">
      <div className="p-10 rounded-[3rem] bg-white shadow-2xl animate-float w-full border-b-8 border-indigo-600">
        <img src={APP_LOGO} alt="Logo" className="w-32 mb-6 mx-auto drop-shadow-xl" />
        <h1 className="text-5xl font-black text-slate-800 mb-2 tracking-tighter">مُحنّك</h1>
        <p className="text-slate-400 mb-10 text-base font-bold italic">لعبة الملحمة الكروية</p>
        <button onClick={() => setScreen('SETUP')} className="bg-indigo-600 text-white font-black text-xl py-5 px-10 rounded-[1.5rem] shadow-[0_6px_0_0_#4338ca] active:translate-y-1 active:shadow-none transition-all w-full">ابدأ اللعب 🎮</button>
      </div>
    </div>
  );

  const renderSetup = () => (
    <div className="flex flex-col min-h-screen p-6 max-w-md mx-auto animate-in fade-in">
      <h2 className="text-3xl font-black text-slate-800 mb-8 text-center">كم محنك سيلعب؟</h2>
      <div className="flex justify-center gap-3 mb-10">
        {[2, 3, 4].map(n => (
          <button key={n} onClick={() => setNumPlayers(n)} className={`w-16 h-16 rounded-2xl font-black text-xl border-4 transition-all ${numPlayers === n ? 'bg-indigo-500 text-white border-indigo-200 shadow-md scale-105' : 'bg-white text-slate-400 border-slate-50 shadow-sm'}`}>{n}</button>
        ))}
      </div>
      <div className="space-y-3 mb-10">
        {names.slice(0, numPlayers).map((name, i) => (
          <div key={i} className="relative">
            <input type="text" value={name} onChange={(e) => {
              const newNames = [...names]; newNames[i] = e.target.value; setNames(newNames);
            }} className="w-full bg-white p-5 rounded-xl shadow-sm border border-slate-100 font-bold text-slate-700 outline-none focus:border-indigo-400 transition-all text-sm" placeholder={`اسم المحنك ${i+1}`} />
            <div className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full" style={{ backgroundColor: PLAYER_COLORS[i % PLAYER_COLORS.length] }}></div>
          </div>
        ))}
      </div>
      <button onClick={() => startGameSetup(names.slice(0, numPlayers))} className="bg-emerald-500 text-white font-black text-lg py-5 rounded-2xl shadow-[0_6px_0_0_#047857] active:translate-y-1 transition-all">موافق ✅</button>
    </div>
  );

  const renderSelection = () => {
    const pIndex = gameState.selectionPlayerIndex;
    const player = gameState.players[pIndex];
    if (!player) return null;

    const toggleGame = (gameId: string) => {
      const updatedPlayers = [...gameState.players];
      const games = updatedPlayers[pIndex].selectedGames;
      if (games.includes(gameId)) {
        updatedPlayers[pIndex].selectedGames = games.filter(id => id !== gameId);
      } else {
        updatedPlayers[pIndex].selectedGames = [...games, gameId];
      }
      setGameState(prev => ({ ...prev, players: updatedPlayers }));
    };

    const nextSelection = () => {
      if (player.selectedGames.length === 0) return;
      if (pIndex < players.length - 1) {
        setGameState(prev => ({ ...prev, selectionPlayerIndex: pIndex + 1 }));
      } else {
        setScreen('MODE');
      }
    };

    return (
      <div className="flex flex-col min-h-screen bg-slate-50 p-6 overflow-y-auto no-scrollbar pb-24">
        {/* Header */}
        <div className="mb-6">
          <h2 className="text-2xl font-black text-slate-800 text-center">اختيار التحديات</h2>
          <p className="text-slate-500 text-center font-bold text-sm">يا <span style={{ color: player.color }}>{player.name}</span>، وش تفضل؟</p>
        </div>

        {/* Trending Section */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xl">🔥</span>
            <h3 className="font-black text-lg text-slate-800">الرائج الآن</h3>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar py-2 -mx-2 px-2">
            {FOOTBALL_GAMES.slice(0, 3).map(game => (
              <button 
                key={game.id} 
                onClick={() => toggleGame(game.id)}
                className={`relative min-w-[120px] aspect-square rounded-3xl overflow-hidden shadow-md flex-shrink-0 transition-all active:scale-95 border-4 ${player.selectedGames.includes(game.id) ? 'border-indigo-500' : 'border-transparent'}`}
              >
                <img src={game.img} alt={game.name} className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <div className="absolute bottom-2 right-2 text-right">
                  <div className="text-white font-black text-[9px] leading-tight">{game.name}</div>
                </div>
                {player.selectedGames.includes(game.id) && (
                  <div className="absolute top-2 left-2 w-5 h-5 bg-indigo-500 rounded-full flex items-center justify-center text-white text-[10px]">✓</div>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Football Section */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xl">⚽</span>
            <h3 className="font-black text-lg text-slate-800">تحديات كرة القدم</h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {FOOTBALL_GAMES.map(game => (
              <button 
                key={game.id} 
                onClick={() => toggleGame(game.id)}
                className={`relative aspect-square rounded-2xl overflow-hidden border-4 transition-all active:scale-95 shadow-sm ${player.selectedGames.includes(game.id) ? 'border-indigo-500' : 'border-white'}`}
              >
                <img src={game.img} alt={game.name} className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/30" />
                <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center">
                  <span className="text-white font-black text-[10px] drop-shadow-md">{game.name}</span>
                </div>
                {player.selectedGames.includes(game.id) && (
                  <div className="absolute top-2 left-2 w-5 h-5 bg-indigo-500 rounded-full flex items-center justify-center text-white text-[10px]">✓</div>
                )}
              </button>
            ))}
            
            {/* Clubs Category */}
            <button 
              onClick={() => setShowClubsSubmenu(true)}
              className="relative aspect-square rounded-2xl overflow-hidden border-4 border-white shadow-sm transition-all active:scale-95"
            >
              <img src={CLUBS_IMAGE} alt="Clubs" className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-indigo-900/40" />
              <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center">
                <span className="text-white font-black text-[10px] drop-shadow-md">تحديات الأندية</span>
              </div>
              <span className="absolute top-2 right-2 bg-orange-500 text-white text-[7px] font-black px-1.5 py-0.5 rounded-full">قريباً</span>
            </button>
          </div>
        </div>

        {/* Coming Soon Sections */}
        <div className="space-y-4 mb-12">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xl">💎</span>
            <h3 className="font-black text-lg text-slate-800">قريباً...</h3>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {OTHER_CATEGORIES.map((cat, i) => (
              <div key={i} className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-200 opacity-60 grayscale relative overflow-hidden">
                <div className="flex items-center gap-4">
                  <span className="text-xl">{cat.icon}</span>
                  <span className="font-black text-slate-800 text-sm">{cat.name}</span>
                </div>
                <span className="bg-slate-100 text-slate-500 text-[9px] font-black px-3 py-1 rounded-full border border-slate-200">قريباً جداً</span>
                <div className="absolute top-0 right-0 h-full w-1 bg-slate-300" />
              </div>
            ))}
          </div>
        </div>

        {/* Action Button */}
        <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent">
          <button 
            disabled={player.selectedGames.length === 0}
            onClick={nextSelection} 
            className="w-full max-w-md mx-auto block bg-indigo-600 text-white font-black text-lg py-5 rounded-2xl shadow-xl disabled:opacity-50 active:scale-95 transition-transform"
          >
            {pIndex < players.length - 1 ? 'المحنّك التالي ➡️' : 'استمرار ✅'}
          </button>
        </div>

        {/* Clubs Submenu Modal */}
        {showClubsSubmenu && (
          <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm p-6 flex items-center justify-center">
            <div className="bg-white rounded-[3rem] w-full max-w-md p-8 animate-pop overflow-hidden relative">
              <button onClick={() => setShowClubsSubmenu(false)} className="absolute top-6 left-6 text-slate-400 text-2xl font-bold">✕</button>
              <h3 className="text-2xl font-black text-slate-800 text-center mb-2">تحديات الأندية</h3>
              <p className="text-slate-400 text-center font-bold text-xs mb-8">اختر ناديك المفضل وجاوب على تاريخه</p>
              
              <div className="grid grid-cols-2 gap-3 max-h-[400px] overflow-y-auto no-scrollbar pr-1">
                {CLUBS_LIST.map((club, i) => (
                  <div key={i} className="relative aspect-square bg-slate-50 rounded-2xl flex flex-col items-center justify-center border-2 border-slate-100 opacity-50 grayscale p-4 text-center">
                    <span className="font-black text-slate-800 text-sm mb-1">{club}</span>
                    <span className="text-[8px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">قريباً</span>
                    <div className="absolute inset-0 flex items-center justify-center">
                       <span className="text-2xl opacity-20">🔒</span>
                    </div>
                  </div>
                ))}
              </div>
              
              <button onClick={() => setShowClubsSubmenu(false)} className="w-full bg-slate-800 text-white font-black py-4 rounded-2xl mt-8">إغلاق 🔙</button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderMode = () => (
    <div className="flex flex-col min-h-screen p-6 max-w-md mx-auto animate-in fade-in justify-center">
      <h2 className="text-3xl font-black text-slate-800 mb-10 text-center">نوع التحدي</h2>
      <div className="space-y-4">
        {[
          { id: 'CHOICE', name: 'خيارات', icon: '🔘', desc: 'كل الأسئلة بخيارات' },
          { id: 'NO_CHOICE', name: 'بدون خيارات', icon: '📝', desc: 'تحدي للمحترفين فقط' },
          { id: 'RANDOM', name: 'عشوائي', icon: '🎲', desc: 'مزيج بين هذا وذاك' },
        ].map(m => (
          <button 
            key={m.id} 
            onClick={() => {
              setGameState(prev => ({ ...prev, globalMode: m.id as any }));
              setScreen('WHEEL');
            }}
            className="w-full bg-white p-5 rounded-2xl shadow-sm border-2 border-slate-50 flex items-center gap-4 active:scale-95 transition-transform"
          >
            <span className="text-3xl">{m.icon}</span>
            <div className="text-right">
              <div className="font-black text-lg text-slate-800">{m.name}</div>
              <div className="text-[10px] font-bold text-slate-400">{m.desc}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  const renderWheel = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center max-w-md mx-auto overflow-hidden no-scrollbar">
      <h2 className="text-3xl font-black text-slate-800 mb-12">من سيبدأ الملحمة؟</h2>
      <div className="relative w-64 h-64 mb-12 scale-110">
        <div className="absolute top-[-25px] left-1/2 -translate-x-1/2 z-20 text-4xl filter drop-shadow-sm">🔻</div>
        <div className="w-full h-full rounded-full border-[10px] border-white shadow-xl relative overflow-hidden wheel-spin"
          style={{ transform: `rotate(${gameState.wheelRotation}deg)`, background: `conic-gradient(${wheelPlayersList.map((p, i) => `${p.color} ${i * (360/wheelPlayersList.length)}deg ${(i + 1) * (360/wheelPlayersList.length)}deg`).join(', ')})` }}
        />
        <div className="absolute inset-0 m-auto w-16 h-16 bg-white rounded-full border-4 border-slate-50 shadow-lg z-30 flex items-center justify-center p-2">
          <img src={APP_LOGO} alt="Logo" className="w-full h-full object-contain" />
        </div>
        {wheelPlayersList.map((p, i) => (
          <div key={i} className="absolute inset-0 pointer-events-none" 
               style={{ transform: `rotate(${(i * (360/wheelPlayersList.length)) + (180/wheelPlayersList.length)}deg)` }}>
             <span className="absolute top-5 left-1/2 -translate-x-1/2 text-white font-black text-[9px] drop-shadow-sm whitespace-nowrap">
                {p.name}
             </span>
          </div>
        ))}
      </div>
      <button onClick={spinWheel} disabled={gameState.wheelSpun} className="w-full bg-indigo-600 text-white font-black text-xl py-5 rounded-2xl shadow-[0_6px_0_0_#4338ca] active:translate-y-1 transition-all mt-6">لّف الدولاب 🎡</button>
    </div>
  );

  return (
    <div className="min-h-screen relative bg-[#f4f6f9] no-scrollbar">
      <SoundManager />
      {screen === 'HOME' && renderHome()}
      {screen === 'SETUP' && renderSetup()}
      {screen === 'SELECTION' && renderSelection()}
      {screen === 'MODE' && renderMode()}
      {screen === 'WHEEL' && renderWheel()}
      {screen === 'READY_TO_START' && (
        <div className="flex flex-col items-center justify-center min-h-screen p-8 text-center max-w-md mx-auto animate-in zoom-in">
          <div className="bg-white p-10 rounded-[3rem] shadow-2xl w-full border-4" style={{ borderColor: players[gameState.currentPlayerIndex].color }}>
            <h2 className="text-lg font-bold text-slate-400 mb-2">الدور الحالي</h2>
            <h3 className="text-5xl font-black mb-10" style={{ color: players[gameState.currentPlayerIndex].color }}>{players[gameState.currentPlayerIndex].name}</h3>
            <button onClick={() => prepareChallenge(gameState.currentPlayerIndex)} className="bg-emerald-500 text-white font-black text-2xl py-6 rounded-2xl w-full shadow-[0_6px_0_0_#047857] active:translate-y-1 transition-all">بدء التحدي ⚡</button>
          </div>
        </div>
      )}
      {screen === 'GAME' && renderGame()}
      {screen === 'TURN_RESULT' && renderTurnResult()}
      {screen === 'GAME_OVER' && (
        <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center max-w-md mx-auto overflow-y-auto no-scrollbar">
          <div className="bg-white p-8 rounded-[3rem] shadow-2xl w-full border-b-[12px] border-indigo-600">
            <h2 className="text-4xl font-black text-slate-800 mb-2">الملحمة انتهت!</h2>
            <p className="text-slate-400 font-bold mb-6 italic">ترتيب المحنّكين النهائي</p>
            <div className="flex flex-col gap-4 mb-10">
              {[...gameState.players].sort((a, b) => b.score - a.score).map((p, i) => (
                <div key={p.id} className={`flex items-center justify-between p-4 rounded-2xl border transition-all shadow-sm ${i === 0 ? 'bg-orange-50 border-orange-200' : 'bg-slate-50 border-slate-100'}`}>
                   <div className="flex items-center gap-3">
                     <div className="w-12 h-12 relative">
                        <img src={TROPHIES[i] || TROPHIES[3]} alt="Trophy" className="w-full h-full object-contain" />
                     </div>
                     <div className="text-right">
                       <span className="font-black text-slate-700 text-sm block leading-none mb-1">{p.name}</span>
                       <span className="text-[10px] font-bold text-slate-400">المركز {i + 1}</span>
                     </div>
                   </div>
                   <div className="text-left">
                      <span className="font-black text-indigo-600 text-lg block">{p.score}</span>
                      <span className="text-[8px] font-bold text-slate-400">نقطة</span>
                   </div>
                </div>
              ))}
            </div>
            {/* الزر المطلوب توجيهه لـ go:home */}
            <a 
              href="go:home" 
              className="block w-full text-center bg-indigo-600 text-white font-black text-xl py-5 rounded-2xl shadow-[0_6px_0_0_#4338ca] active:translate-y-1 transition-all no-underline"
            >
              ابدأ من جديد 🏠
            </a>
          </div>
        </div>
      )}
      
      {isLoading && (
        <div className="fixed inset-0 bg-white/95 backdrop-blur-md z-[100] flex flex-col items-center justify-center p-10 text-center">
           <div className="relative w-32 h-32 mb-8">
              <div className="absolute inset-0 border-8 border-indigo-100 rounded-full" />
              <div className="absolute inset-0 border-8 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center p-4">
                <img src={APP_LOGO} alt="Loading" className="w-full h-full object-contain animate-pulse" />
              </div>
           </div>
           <p className="font-black text-indigo-700 text-2xl animate-pulse leading-tight">جاري استدعاء المحنّكين من كتب التاريخ... 📖</p>
           <p className="text-slate-400 mt-2 font-bold text-sm italic">المحنّك الحقيقي لا يستعجل أبداً!</p>
        </div>
      )}
    </div>
  );
}
