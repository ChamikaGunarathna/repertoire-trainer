import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isStudyFileName, studyFileName } from '../src/core/pgn/studyFileNames';
import { loadStudyFile } from '../src/core/pgn/studyFiles';
import { saveStudyFile } from '../vite.studyFiles';

describe('study file names', () => {
  it('are made safe, with the chosen side', () => {
    expect(studyFileName('My London System (v2).PGN', 'white')).toBe('my-london-system-v2.pgn');
    expect(studyFileName('dutch.pgn', 'black')).toBe('dutch.black.pgn');
    expect(studyFileName('dutch.black.pgn', 'black')).toBe('dutch.black.pgn');
    expect(studyFileName('../../etc/passwd', 'white')).toBe('etc-passwd.pgn');
    expect(studyFileName('???.pgn', 'white')).toBe('study.pgn');
  });

  it('are refused when they could leave the folder', () => {
    for (const name of ['../a.pgn', 'a/b.pgn', '.a.pgn', 'a.ts', 'A.pgn', 'a.pgn\n', '']) {
      expect(isStudyFileName(name), name).toBe(false);
    }
  });
});

describe('loadStudyFile', () => {
  const pgn = '[StudyName "Dutch"]\n\n1. d4 f5 *\n\n[Orientation "white"]\n\n1. c4 *';

  it('takes its id from the file name and its title from the PGN', () => {
    const { study } = loadStudyFile({ fileName: 'my-dutch.black.pgn', pgn });
    expect(study).toMatchObject({ id: 'file:my-dutch', title: 'Dutch' });
    expect(loadStudyFile({ fileName: 'my-dutch.pgn', pgn: '1. e4 *' }).study.title).toBe(
      'My Dutch',
    );
  });

  it('uses the side in the file name only for chapters that do not say', () => {
    const sides = (fileName: string) =>
      loadStudyFile({ fileName, pgn }).study.chapters.map((chapter) => chapter.orientation);
    expect(sides('a.black.pgn')).toEqual(['black', 'white']);
    expect(sides('a.pgn')).toEqual(['white', 'white']);
  });
});

describe('saveStudyFile', () => {
  let folder = '';
  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'studies-'));
  });
  afterEach(() => rm(folder, { recursive: true, force: true }));

  it('writes the content unchanged', async () => {
    const pgn = '1. e4 { Note - é. } *\r\n';
    await expect(saveStudyFile(folder, 'new.pgn', pgn)).resolves.toBeUndefined();
    await expect(readFile(join(folder, 'new.pgn'), 'utf8')).resolves.toBe(pgn);
  });

  it.each(['mine.pgn', 'mine.black.pgn'])('never replaces a study, as %s', async (name) => {
    await writeFile(join(folder, 'mine.pgn'), 'original');
    await expect(saveStudyFile(folder, name, '1. d4 *')).resolves.toContain('already exists');
    await expect(readFile(join(folder, 'mine.pgn'), 'utf8')).resolves.toBe('original');
    await expect(readdir(folder)).resolves.toEqual(['mine.pgn']);
  });

  it('refuses bad names and content', async () => {
    await expect(saveStudyFile(folder, '../out.pgn', 'x')).resolves.toBe('Bad file name.');
    await expect(saveStudyFile(folder, 'a.pgn', 42)).resolves.toBe('Bad file content.');
    await expect(saveStudyFile(folder, 'a.pgn', 'x'.repeat(2_000_001))).resolves.toBe(
      'Bad file content.',
    );
    await expect(readdir(folder)).resolves.toEqual([]);
  });
});
