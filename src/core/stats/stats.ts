import { fnv1a } from '../util/hash';

// Built from content, not position, so stats survive reordering and reset when the line changes.
export function chapterKey(studyId: string, name: string, mainlineUcis: readonly string[]): string {
  return `${studyId}:${fnv1a(`${name}|${mainlineUcis.join(' ')}`)}`;
}
