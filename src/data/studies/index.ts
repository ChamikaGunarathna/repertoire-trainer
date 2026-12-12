import type { StudyFile } from '../../core/types';

// Every .pgn file in this folder is a study, including those added from Settings.
const files = import.meta.glob<string>('./*.pgn', {
  query: '?raw',
  import: 'default',
  eager: true,
});

// The original studies keep short ids, which saved progress is filed under.
const ORIGINALS: Readonly<Record<string, { readonly id: string; readonly title: string }>> = {
  'caro-kann-repertoire.pgn': { id: 'caro', title: 'Caro-Kann' },
  'slav-repertoire.pgn': { id: 'slav', title: 'Slav' },
  'opening-traps-guided.pgn': { id: 'traps', title: 'Opening Traps' },
};

const order = Object.keys(ORIGINALS);
const rank = (fileName: string): number => {
  const index = order.indexOf(fileName);
  return index < 0 ? order.length : index;
};

/** The originals first, then added files by name. */
export const bundledStudies: readonly StudyFile[] = Object.entries(files)
  .map(([path, pgn]) => {
    const fileName = path.replace(/^\.\//, '');
    return { fileName, ...ORIGINALS[fileName], pgn };
  })
  .sort((a, b) => rank(a.fileName) - rank(b.fileName) || a.fileName.localeCompare(b.fileName));
