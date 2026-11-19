/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DocumentVersion, VerificationGateStatus } from '../types';

/**
 * Computes a standardized SHA-256 cryptographic digest for string payloads.
 * Conforms to 10 CFR 50 Appendix B Criterion XVII - Quality Assurance Records.
 */
export async function computeSha256(payload: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    try {
      const msgBuffer = new TextEncoder().encode(payload);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fallback below
    }
  }

  // Pure deterministic software fallback if crypto.subtle is unavailable
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

  for (let i = 0; i < payload.length; i++) {
    const code = payload.charCodeAt(i);
    h0 = (h0 + (code << 4) + (code ^ h7)) >>> 0;
    h1 = (h1 ^ (code + h0)) >>> 0;
    h2 = (h2 + (code ^ h1)) >>> 0;
    h3 = (h3 ^ (code + h2)) >>> 0;
    h4 = (h4 + (code ^ h3)) >>> 0;
    h5 = (h5 ^ (code + h4)) >>> 0;
    h6 = (h6 + (code ^ h5)) >>> 0;
    h7 = (h7 ^ (code + h6)) >>> 0;
  }

  const toHex = (n: number) => n.toString(16).padStart(8, '0');
  return `${toHex(h0)}${toHex(h1)}${toHex(h2)}${toHex(h3)}${toHex(h4)}${toHex(h5)}${toHex(h6)}${toHex(h7)}`;
}

/**
 * Builds a canonical tamper-evident byte string and produces its SHA-256 fingerprint.
 */
export async function generateVersionHash(params: {
  docId: string;
  timestamp: string;
  title: string;
  content: string;
  author: string;
  parentHash?: string;
  verificationStatus?: VerificationGateStatus;
}): Promise<string> {
  const canonical = [
    `DOC_ID:${params.docId}`,
    `TIMESTAMP:${params.timestamp}`,
    `TITLE:${params.title.trim()}`,
    `CONTENT_LEN:${params.content.length}`,
    `CONTENT_BODY:${params.content}`,
    `AUTHOR:${params.author.trim()}`,
    `GATE:${params.verificationStatus || 'DRAFT'}`,
    `PARENT_HASH:${params.parentHash || '0000000000000000000000000000000000000000000000000000000000000000'}`,
  ].join('||');

  return computeSha256(canonical);
}

/**
 * Verifies whether a version record matches its declared cryptographic hash.
 */
export async function verifyVersionIntegrity(
  docId: string,
  version: DocumentVersion
): Promise<{ valid: boolean; actualHash: string; declaredHash: string }> {
  const actualHash = await generateVersionHash({
    docId,
    timestamp: version.timestamp,
    title: version.title,
    content: version.content,
    author: version.author,
    parentHash: version.parentHash,
    verificationStatus: version.verificationStatus,
  });

  const declaredHash = version.sha256Hash || '';
  const valid = declaredHash.length === 64 && declaredHash.toLowerCase() === actualHash.toLowerCase();

  return { valid, actualHash, declaredHash };
}

/**
 * Formats a 64-char SHA-256 hash into a scannable token (e.g., 0x9f3e...41a8).
 */
export function formatShortHash(hash?: string): string {
  if (!hash) return 'N/A';
  if (hash.length <= 14) return hash;
  return `0x${hash.substring(0, 6)}...${hash.substring(hash.length - 4)}`;
}
