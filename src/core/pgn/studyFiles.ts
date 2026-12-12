import type { StudyFile } from '../types';
import { loadStudy, studyTitle, titleCase, type LoadResult } from './loadStudy';
import { studySlug } from './studyFileNames';

const BLACK_SUFFIX = /\.black\.pgn$/i;

export function studyFileId(file: StudyFile): string {
  return file.id ?? `file:${studySlug(file.fileName)}`;
}

export function loadStudyFile(file: StudyFile): LoadResult {
  const fromName = (): string => titleCase(studySlug(file.fileName).replace(/[-_]+/g, ' '));
  const title = file.title ?? studyTitle(file.pgn) ?? fromName();
  const side = BLACK_SUFFIX.test(file.fileName) ? 'black' : 'white';
  return loadStudy(studyFileId(file), title, file.pgn, side);
}
