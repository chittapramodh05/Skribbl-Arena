import { ALL_WORDS, WORD_BANK } from '../data/words';
import { WordCategory, WordMode } from '../types';

export type GuessMatchResult = 'exact' | 'close' | 'miss';

export class WordService {
  /**
   * Picks `count` unique words from the chosen category (+ optional custom words),
   * avoiding recently used words where possible.
   */
  public pickOptions(
    category: WordCategory,
    count: number,
    customWords: string[] = [],
    exclude: Set<string> = new Set()
  ): string[] {
    const basePool = category === 'mixed' ? ALL_WORDS : WORD_BANK[category] || ALL_WORDS;
    const combined = Array.from(new Set([...customWords, ...basePool]));

    let available = combined.filter((w) => !exclude.has(w));
    if (available.length < count) {
      available = [...combined];
    }

    // Fisher-Yates shuffle
    const shuffled = [...available];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, Math.max(1, Math.min(5, count)));
  }

  /**
   * Normalizes text for fair matching: trims whitespace, collapses internal spaces, lowercases.
   */
  public normalize(text: string): string {
    return text.trim().replace(/\s+/g, ' ').toLowerCase();
  }

  /**
   * Evaluates a guess against the target word using normalization and Levenshtein distance.
   */
  public checkGuess(guess: string, target: string): GuessMatchResult {
    const g = this.normalize(guess);
    const t = this.normalize(target);

    if (!g || !t) return 'miss';
    if (g === t) return 'exact';

    // Close guess detection: allow 1 edit for short words, 2 edits for longer words
    const distance = this.levenshtein(g, t);
    const threshold = t.length <= 5 ? 1 : 2;
    if (distance <= threshold && Math.abs(g.length - t.length) <= 2) {
      return 'close';
    }

    return 'miss';
  }

  /**
   * Builds the hint string shown to guessers based on revealed character indices and word mode.
   */
  public buildHint(word: string, revealedIndices: Set<number>, mode: WordMode): string {
    if (!word) return '';
    if (mode === 'hidden') {
      return revealedIndices.size > 0
        ? `(${revealedIndices.size} hint${revealedIndices.size > 1 ? 's' : ''} hidden)`
        : '???';
    }

    return word
      .split('')
      .map((char, idx) => {
        if (char === ' ') return '  ';
        if (char === '-') return '-';
        if (revealedIndices.has(idx)) return char;
        return '_';
      })
      .join(' ');
  }

  /**
   * Returns a random unrevealed letter index (keeps at least 2 letters hidden when possible).
   */
  public pickNextRevealIndex(word: string, revealed: Set<number>): number | null {
    const letterIndices: number[] = [];
    for (let i = 0; i < word.length; i++) {
      if (word[i] !== ' ' && word[i] !== '-') {
        letterIndices.push(i);
      }
    }

    // Never reveal the entire word via hints
    const maxReveal = Math.max(0, letterIndices.length - 2);
    if (revealed.size >= maxReveal) return null;

    const candidates = letterIndices.filter((i) => !revealed.has(i));
    if (candidates.length === 0) return null;

    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  /**
   * Standard Levenshtein edit distance (dynamic programming).
   */
  private levenshtein(a: string, b: string): number {
    const m = a.length;
    const n = b.length;
    const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

    for (let i = 1; i <= m; i++) {
      let prev = dp[0];
      dp[0] = i;
      for (let j = 1; j <= n; j++) {
        const temp = dp[j];
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
        prev = temp;
      }
    }

    return dp[n];
  }
}
