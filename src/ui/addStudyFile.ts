import { STUDY_FILE_MAX_CHARS } from '../config';
import { studyFileName } from '../core/pgn/studyFileNames';
import { loadStudyFile } from '../core/pgn/studyFiles';
import type { Color, StudyFileSaver } from '../core/types';
import type { Session } from './session';

/** Checks a chosen PGN file, saves it and puts it in the drill pool. Returns what to tell. */
export async function addStudyFile(
  file: File,
  side: Color,
  session: Session,
  saver: StudyFileSaver,
): Promise<string> {
  if (file.size > STUDY_FILE_MAX_CHARS) return 'That file is too large.';
  const pgn = await file.text();
  const fileName = studyFileName(file.name, side);
  const { study, errors } = loadStudyFile({ fileName, pgn });

  if (!study.chapters.some((chapter) => chapter.mainlineLength > 0)) {
    return 'No chapter with moves was found in that file.';
  }
  const [first] = errors;
  if (
    first &&
    !window.confirm(
      `${errors.length} problem(s) in this file. First: ${first.chapter}: ${first.message}. ` +
        'Add it anyway, without the moves that could not be read?',
    )
  ) {
    return 'The file was not added.';
  }

  try {
    await saver.save(fileName, pgn);
  } catch (error) {
    return error instanceof Error ? error.message : 'The file could not be saved.';
  }
  session.update((data) => {
    const { poolStudyIds } = data.settings;
    if (poolStudyIds.includes(study.id)) return data;
    return {
      ...data,
      settings: { ...data.settings, poolStudyIds: [...poolStudyIds, study.id] },
    };
  });
  return `Added ${study.title}, saved as src/data/studies/${fileName}.`;
}
