
import { GoogleGenAI, Type } from "@google/genai";
import { Challenge, ChallengeMode } from "../types";
import { IMAGE_CHALLENGES, MULTIPLE_CHOICE_QUESTIONS } from "../data/questions";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateChallenge = async (
  gameId: string, 
  mode: ChallengeMode,
  usedIds: string[]
): Promise<Challenge> => {
  const model = 'gemini-3-flash-preview';
  
  // 1. تحدي الصور (من هو اللاعب)
  if (gameId === 'who_is') {
    const available = IMAGE_CHALLENGES.filter(img => !usedIds.includes(img.id));
    const randomImg = available.length > 0 
      ? available[Math.floor(Math.random() * available.length)]
      : IMAGE_CHALLENGES[Math.floor(Math.random() * IMAGE_CHALLENGES.length)]; // Reset if all used

    return {
      type: 'who_is',
      question: "من اللاعب الموجود بالصورة؟",
      answer: randomImg.answer,
      imageUrl: randomImg.imageUrl,
      options: randomImg.options,
      subType: 'TEXT',
      id: randomImg.id
    };
  }

  // 2. تحديات الخيارات المتعددة (ثقافي)
  const shouldHaveOptions = mode === 'CHOICE' || (mode === 'RANDOM' && Math.random() > 0.4);
  
  if (shouldHaveOptions && MULTIPLE_CHOICE_QUESTIONS.length > 0) {
    const available = MULTIPLE_CHOICE_QUESTIONS.filter(q => !usedIds.includes(q.id));
    const randomMC = available.length > 0
      ? available[Math.floor(Math.random() * available.length)]
      : MULTIPLE_CHOICE_QUESTIONS[Math.floor(Math.random() * MULTIPLE_CHOICE_QUESTIONS.length)];

    return {
      type: gameId,
      question: randomMC.q,
      answer: randomMC.a,
      options: randomMC.opts,
      subType: 'OPTIONS',
      id: randomMC.id
    };
  }

  // 3. خيار احتياطي للذكاء الاصطناعي (لأقسام مثل مسيرة لاعب أو تشكيلات)
  try {
    const gamePrompts: Record<string, string> = {
      'talents': "Football wonderkids trivia",
      'lineups': "Guess team from XI lineup",
      'career': "Player career clubs path",
      'epl': "English Premier League trivia",
    };

    const response = await ai.models.generateContent({
      model,
      contents: `Rapid task: Generate 1 unique Arabic football trivia for category: "${gamePrompts[gameId] || gameId}". 
                 Avoid these topics/players: ${usedIds.slice(-10).join(', ')}.
                 ${shouldHaveOptions ? "Must have 4 options (array)." : "No options."}
                 JSON fields: question, answer${shouldHaveOptions ? ", options" : ""}. Keep it brief.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            answer: { type: Type.STRING }
          },
          required: ["question", "answer"]
        }
      }
    });

    const result = JSON.parse(response.text);
    return { 
      ...result, 
      type: gameId, 
      subType: shouldHaveOptions ? 'OPTIONS' : 'TEXT',
      id: `ai_${Date.now()}`
    };
  } catch (e) {
    return {
      type: gameId,
      question: "من هو الهداف التاريخي للدوري الإنجليزي؟",
      options: ["ألان شيرر", "واين روني", "هاري كين", "تيري هنري"],
      answer: "ألان شيرر",
      subType: 'OPTIONS',
      id: 'fallback'
    };
  }
};
