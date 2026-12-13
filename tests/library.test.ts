import { describe, expect, it } from 'vitest';
import { loadLichessStudy, withoutStudy, withStudy } from '../src/core/pgn/library';
import { studyTitle } from '../src/core/pgn/loadStudy';
import { poolChapters } from '../src/core/scheduler/pickChapter';
import type { LichessStudy, SavedData } from '../src/core/types';

const empty: SavedData = {
  version: 1,
  settings: {
    mode: 'drill',
    poolStudyIds: ['caro'],
    side: 'both',
    opponentVaries: false,
    sound: true,
  },
  stats: {},
  lichess: { studies: [] },
};

const study: LichessStudy = {
  id: 'abcd1234',
  title: 'My lines',
  pgn: '[Orientation "black"]\n\n1. e4 c6 *\n\n{ Only text. } *',
  fetchedAt: 1,
};

describe('studyTitle', () => {
  it('prefers the study name, then the start of the event', () => {
    expect(studyTitle('[StudyName "Mine"]\n[Event "Other: One"]\n\n*')).toBe('Mine');
    expect(studyTitle('[Event "Mine: Chapter one"]\n\n1. e4 *')).toBe('Mine');
    expect(studyTitle('1. e4 *')).toBeUndefined();
    expect(studyTitle('')).toBeUndefined();
  });

  it('writes a name in block capitals like the other titles', () => {
    const title = (name: string) => studyTitle(`[Event "${name}: One"]\n\n*`);
    expect(title('LONDON')).toBe('London');
    expect(title('CARO-KANN')).toBe('Caro-Kann');
    expect(title("QUEEN'S GAMBIT (WHITE)")).toBe("Queen's Gambit (White)");
    expect(title('My KID lines')).toBe('My KID lines');
  });
});

describe('Lichess studies', () => {
  it('load under their own id, and leave text-only chapters out of the pool', () => {
    const loaded = loadLichessStudy(study).study;
    expect(loaded).toMatchObject({ id: 'lichess:abcd1234', title: 'My lines (Lichess)' });
    expect(loaded.chapters.map((c) => c.mainlineLength)).toEqual([2, 0]);
    expect(
      poolChapters([loaded], { ...empty.settings, poolStudyIds: ['lichess:abcd1234'] }),
    ).toHaveLength(1);
  });

  it('join the drill pool when added', () => {
    const data = withStudy(empty, study);
    expect(data.lichess.studies).toEqual([study]);
    expect(data.settings.poolStudyIds).toEqual(['caro', 'lichess:abcd1234']);
  });

  it('are replaced on refresh without changing the pool choice', () => {
    const added = withStudy(empty, study);
    const unchecked = { ...added, settings: { ...added.settings, poolStudyIds: ['caro'] } };
    const newer = { ...study, fetchedAt: 2 };
    const refreshed = withStudy(unchecked, newer);
    expect(refreshed.lichess.studies).toEqual([newer]);
    expect(refreshed.settings.poolStudyIds).toEqual(['caro']);
  });

  it('leave the pool when removed', () => {
    expect(withoutStudy(withStudy(empty, study), 'abcd1234')).toEqual(empty);
  });
});
