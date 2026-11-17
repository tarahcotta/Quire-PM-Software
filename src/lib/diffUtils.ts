/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DiffChunk {
  type: 'unchanged' | 'added' | 'removed';
  text: string;
}

export interface DiffStats {
  addedChars: number;
  removedChars: number;
  unchangedChars: number;
  netDelta: number;
}

export interface DiffResult {
  chunks: DiffChunk[];
  stats: DiffStats;
}

/**
 * Computes character-by-character differences between a historical text (oldText)
 * and the current document state (newText).
 *
 * Algorithm optimization:
 * 1. O(min(N,M)) common prefix and suffix pruning.
 * 2. Bounded Dynamic Programming LCS on the residual delta.
 * 3. Contiguous run-length aggregation into semantic chunks.
 */
export function computeCharDiff(oldText: string, newText: string): DiffResult {
  if (oldText === newText) {
    return {
      chunks: [{ type: 'unchanged', text: oldText }],
      stats: {
        addedChars: 0,
        removedChars: 0,
        unchangedChars: oldText.length,
        netDelta: 0,
      },
    };
  }

  if (!oldText) {
    return {
      chunks: [{ type: 'added', text: newText }],
      stats: {
        addedChars: newText.length,
        removedChars: 0,
        unchangedChars: 0,
        netDelta: newText.length,
      },
    };
  }

  if (!newText) {
    return {
      chunks: [{ type: 'removed', text: oldText }],
      stats: {
        addedChars: 0,
        removedChars: oldText.length,
        unchangedChars: 0,
        netDelta: -oldText.length,
      },
    };
  }

  // 1. Common prefix pruning
  let start = 0;
  while (start < oldText.length && start < newText.length && oldText[start] === newText[start]) {
    start++;
  }

  // 2. Common suffix pruning
  let oldEnd = oldText.length - 1;
  let newEnd = newText.length - 1;
  while (oldEnd >= start && newEnd >= start && oldText[oldEnd] === newText[newEnd]) {
    oldEnd--;
    newEnd--;
  }

  const prefix = oldText.slice(0, start);
  const suffix = oldText.slice(oldEnd + 1);

  const middleOld = oldText.slice(start, oldEnd + 1);
  const middleNew = newText.slice(start, newEnd + 1);

  const chunks: DiffChunk[] = [];
  if (prefix) {
    chunks.push({ type: 'unchanged', text: prefix });
  }

  const m = middleOld.length;
  const n = middleNew.length;

  // If residual middle is large (> 2.5M matrix cells), fallback to word/block replacement
  if (m * n > 2500000) {
    if (middleOld) chunks.push({ type: 'removed', text: middleOld });
    if (middleNew) chunks.push({ type: 'added', text: middleNew });
  } else if (m === 0) {
    if (middleNew) chunks.push({ type: 'added', text: middleNew });
  } else if (n === 0) {
    if (middleOld) chunks.push({ type: 'removed', text: middleOld });
  } else {
    // Dynamic programming matrix using typed array for low memory footprint
    const stride = n + 1;
    const dp = new Uint16Array((m + 1) * (n + 1));

    for (let i = 0; i < m; i++) {
      const rowOffset = (i + 1) * stride;
      const prevRowOffset = i * stride;
      for (let j = 0; j < n; j++) {
        if (middleOld[i] === middleNew[j]) {
          dp[rowOffset + j + 1] = dp[prevRowOffset + j] + 1;
        } else {
          const valUp = dp[prevRowOffset + j + 1];
          const valLeft = dp[rowOffset + j];
          dp[rowOffset + j + 1] = valUp >= valLeft ? valUp : valLeft;
        }
      }
    }

    // Backtrack to reconstruct shortest edit script (SES)
    let i = m;
    let j = n;
    const diffTokens: { type: 'unchanged' | 'added' | 'removed'; char: string }[] = [];

    while (i > 0 || j > 0) {
      const curRow = i * stride;
      const prevRow = (i - 1) * stride;
      if (i > 0 && j > 0 && middleOld[i - 1] === middleNew[j - 1]) {
        diffTokens.push({ type: 'unchanged', char: middleOld[i - 1] });
        i--;
        j--;
      } else if (j > 0 && (i === 0 || dp[curRow + j - 1] >= dp[prevRow + j])) {
        diffTokens.push({ type: 'added', char: middleNew[j - 1] });
        j--;
      } else if (i > 0 && (j === 0 || dp[curRow + j - 1] < dp[prevRow + j])) {
        diffTokens.push({ type: 'removed', char: middleOld[i - 1] });
        i--;
      }
    }

    diffTokens.reverse();

    // Group contiguous tokens into semantic chunks
    for (const token of diffTokens) {
      const last = chunks[chunks.length - 1];
      if (last && last.type === token.type) {
        last.text += token.char;
      } else {
        chunks.push({ type: token.type, text: token.char });
      }
    }
  }

  if (suffix) {
    const last = chunks[chunks.length - 1];
    if (last && last.type === 'unchanged') {
      last.text += suffix;
    } else {
      chunks.push({ type: 'unchanged', text: suffix });
    }
  }

  // Calculate statistics
  let addedChars = 0;
  let removedChars = 0;
  let unchangedChars = 0;

  for (const chunk of chunks) {
    if (chunk.type === 'added') addedChars += chunk.text.length;
    else if (chunk.type === 'removed') removedChars += chunk.text.length;
    else unchangedChars += chunk.text.length;
  }

  return {
    chunks,
    stats: {
      addedChars,
      removedChars,
      unchangedChars,
      netDelta: newText.length - oldText.length,
    },
  };
}
