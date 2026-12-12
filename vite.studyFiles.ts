import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { STUDY_FILE_MAX_CHARS } from './src/config.ts';
import {
  ADD_STUDY_EVENT,
  isStudyFileName,
  STUDY_ADDED_EVENT,
  studySlug,
} from './src/core/pgn/studyFileNames.ts';

/**
 * Writes one new study file. Returns why it could not, or undefined on success. It never
 * replaces a file: the files in the folder are the owner's content.
 */
export async function saveStudyFile(
  folder: string,
  fileName: unknown,
  pgn: unknown,
): Promise<string | undefined> {
  if (typeof fileName !== 'string' || !isStudyFileName(fileName)) return 'Bad file name.';
  if (typeof pgn !== 'string' || pgn.length > STUDY_FILE_MAX_CHARS) return 'Bad file content.';

  const taken = `A study file named "${studySlug(fileName)}" already exists. Rename yours.`;
  try {
    const existing = await readdir(folder);
    const slug = studySlug(fileName);
    if (existing.some((name) => studySlug(name).toLowerCase() === slug)) return taken;
    await writeFile(join(folder, fileName), pgn, { flag: 'wx' });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST') return taken;
    return 'The file could not be written.';
  }
  return undefined;
}

/**
 * Lets the page add a study. It uses the dev server's own websocket, which only accepts the
 * page this server served, so another website open in the browser cannot write files.
 */
export function studyFiles(folder: string): Plugin {
  return {
    name: 'study-files',
    apply: 'serve',
    configureServer(server) {
      server.ws.on(ADD_STUDY_EVENT, async (data: unknown, client) => {
        const { fileName, pgn } = (data ?? {}) as { fileName?: unknown; pgn?: unknown };
        const error = await saveStudyFile(folder, fileName, pgn);
        client.send(STUDY_ADDED_EVENT, { fileName, error });
      });
    },
  };
}
