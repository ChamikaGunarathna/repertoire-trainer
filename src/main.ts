import type { LoadResult } from './core/pgn/loadStudy';
import { loadStudyFile, studyFileId } from './core/pgn/studyFiles';
import type { StudyFile } from './core/types';
import { mulberry32 } from './core/util/rng';
import { bundledStudies } from './data/studies';
import { createStudyFileSaver } from './data/studies/saveStudyFile';
import { createStudySource } from './lichess/api';
import { createStore } from './storage/store';
import './styles/main.css';
import { startApp } from './ui/app';

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  // Parsed once per content, so an unchanged study keeps its chapter objects when another is added.
  const parsed = new Map<string, LoadResult>();
  const load = (files: readonly StudyFile[]): LoadResult[] =>
    files.map((file) => {
      const key = `${file.fileName}\n${file.pgn}`;
      const result = parsed.get(key) ?? loadStudyFile(file);
      parsed.set(key, result);
      return result;
    });

  const app = startApp(root, {
    bundled: load(bundledStudies),
    rng: mulberry32(Date.now()),
    store: createStore(bundledStudies.map(studyFileId)),
    source: createStudySource(),
    saver: createStudyFileSaver(),
  });

  // A file added to the studies folder shows up without reloading the page.
  import.meta.hot?.accept('./data/studies', (module) => {
    const studies = module?.['bundledStudies'] as readonly StudyFile[] | undefined;
    if (studies) app.setBundled(load(studies));
  });
}
