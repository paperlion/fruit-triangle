const PRIORITY = {
  drink: 80,
  trophy: 70,
  largeClear: 60,
  item: 50,
  fail: 40,
  lowMoves: 30,
  clear: 20,
  idle: 0,
};

export function emotionForEvent(event) {
  if (event === 'drink-notice') return { mood: 'happy', drinkPhase: 'notice', rank: PRIORITY.drink };
  if (event === 'drink-lean') return { mood: 'happy', drinkPhase: 'lean', rank: PRIORITY.drink };
  if (event === 'drink-grip') return { mood: 'happy', drinkPhase: 'grip', rank: PRIORITY.drink };
  if (event === 'drink-pickup') return { mood: 'happy', drinkPhase: 'pickup', rank: PRIORITY.drink };
  if (event === 'drink-sip') return { mood: 'happy', drinkPhase: 'drink', rank: PRIORITY.drink };
  if (event === 'drink-satisfied') return { mood: 'smile', drinkPhase: 'satisfied', rank: PRIORITY.drink };
  if (event === 'drink-return') return { mood: 'smile', drinkPhase: 'return', rank: PRIORITY.drink };
  if (event === 'trophy') return { mood: 'clap', drinkPhase: 'idle', rank: PRIORITY.trophy };
  if (event === 'large-clear') return { mood: 'surprise', drinkPhase: 'idle', rank: PRIORITY.largeClear };
  if (event === 'item') return { mood: 'excited', drinkPhase: 'idle', rank: PRIORITY.item };
  if (event === 'fail') return { mood: 'comfort', drinkPhase: 'idle', rank: PRIORITY.fail };
  if (event === 'low-moves') return { mood: 'encourage', drinkPhase: 'idle', rank: PRIORITY.lowMoves };
  if (event === 'clear') return { mood: 'smile', drinkPhase: 'idle', rank: PRIORITY.clear };
  return { mood: 'idle', drinkPhase: 'idle', rank: PRIORITY.idle };
}

export function nextEmotion(current, event) {
  const incoming = emotionForEvent(event);
  const active = current && typeof current.rank === 'number' ? current : emotionForEvent('idle');
  if (incoming.rank >= active.rank) return incoming;
  return active;
}

export function idleEmotion() {
  return emotionForEvent('idle');
}
