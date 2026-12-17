/**
 * Most Synonym and Antonym questions in the Verbal bank store only the word
 * ("Abundant"), which keeps the word easy to match - for example against
 * Story Cloze answers. Wherever a question is shown, this turns that bare
 * word into a full question, the word in double quotes so QuotedText picks
 * it out in colour. A question already written out is left as it is.
 */

/** Short and without a question mark: a bare word or short phrase, not a written question. */
function isBareWord(quest: string): boolean {
  return !quest.includes("?") && quest.trim().split(/\s+/).length <= 3;
}

/** "Abundant" -> "abundant", but leaves "I" and acronyms like "UK" alone. */
function asWord(text: string): string {
  const t = text.trim();
  return /^[A-Z][a-z'-]+$/.test(t) ? t.toLowerCase() : t;
}

/** The text to show for a VR question: the stored text, or a full question for a bare synonym / antonym word. */
export function vrQuestText<T extends string | null | undefined>(quest: T, subTopic: string | null | undefined): T | string {
  if (!quest || !isBareWord(quest)) return quest;
  const kind = (subTopic ?? "").trim().toLowerCase();
  const word = asWord(quest);
  if (kind.startsWith("synonym")) return `Which word means the same as "${word}"?`;
  if (kind.startsWith("antonym")) return `Which word means the opposite of "${word}"?`;
  return quest;
}
