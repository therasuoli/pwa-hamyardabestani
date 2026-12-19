/**
 * «دانشیار هوشمند» — the unified tutor brain chain (v1.4.0).
 *
 * The user's proposed open-source architecture, wired together:
 *
 *   1) «مغز محلی» — WebLLM + Qwen3-0.6B running ON the device (WebGPU).
 *      Free, offline, unlimited, private. Primary whenever the parent has
 *      downloaded the model from تنظیمات (it NEVER auto-downloads).
 *   2) «ابری رایگان» — Pollinations (open-source platform, key-less,
 *      45s self-gated). The automatic fallback when the local brain is
 *      absent, offline-unavailable, or fails.
 *
 * Every turn is ALSO grounded in the child's official textbook
 * (tutor-rag.ts): the question is mapped to the matching chap.oerp.ir
 * book of the right grade and the tutor is instructed to answer like the
 * teacher of that book — «سوالات بر حسب کتاب درسی».
 *
 * askTutor() never throws and returns null only when BOTH brains fail.
 */

import { TUTOR_SYSTEM_PROMPT, chatWithTutor, type AiChatMessage } from './ai';
import { isWebGpuAvailable, localTutorReply } from './local-llm';
import { buildBookContextPrompt, retrieveBookContext, type RetrievedBook } from './tutor-rag';

export type TutorEngine = 'local' | 'cloud';

export interface TutorAnswer {
  reply: string;
  /** Which brain answered — shown as a small badge in the UI. */
  engine: TutorEngine;
  /** The official textbook this answer was grounded in (or null). */
  book: RetrievedBook | null;
}

/**
 * Pick the grounding context for a turn: the LAST user question is mapped
 * to (grade, subject) → official textbook. The profile grade is used when
 * the question itself names no grade.
 */
export function groundTutorTurn(
  history: readonly AiChatMessage[],
  studentGrade: number | null,
): RetrievedBook | null {
  const lastUser = [...history].reverse().find((message) => message.role === 'user')?.content ?? '';
  if (!lastUser) return null;
  return retrieveBookContext(lastUser, studentGrade);
}

/**
 * One full tutor turn through the engine chain. Returns null when both
 * brains fail (the UI shows the honest retry card). Never throws.
 */
export async function askTutor(
  history: readonly AiChatMessage[],
  studentGrade: number | null,
): Promise<TutorAnswer | null> {
  if (history.length === 0) return null;
  const book = groundTutorTurn(history, studentGrade);
  const systemPrompt = book
    ? `${TUTOR_SYSTEM_PROMPT} ${buildBookContextPrompt(book)}`
    : TUTOR_SYSTEM_PROMPT;

  // 1) The on-device brain — free, offline, unlimited, private.
  if (isWebGpuAvailable()) {
    const localReply = await localTutorReply(history, systemPrompt);
    if (localReply) return { reply: localReply, engine: 'local', book };
  }

  // 2) The free cloud brain (key-less Pollinations, 45s self-gated).
  const cloudReply = await chatWithTutor(history, {
    systemSuffix: book ? buildBookContextPrompt(book) : undefined,
  });
  if (cloudReply) return { reply: cloudReply, engine: 'cloud', book };

  return null;
}
