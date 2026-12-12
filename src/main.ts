import { loadStudy } from './core/pgn/loadStudy';
import { mulberry32 } from './core/util/rng';
import { bundledStudies } from './data/studies';
import { createStudySource } from './lichess/api';
import { createStore } from './storage/store';
import './styles/main.css';
import { startApp } from './ui/app';

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  startApp(root, {
    bundled: bundledStudies.map(({ id, title, pgn }) => loadStudy(id, title, pgn)),
    rng: mulberry32(Date.now()),
    store: createStore(bundledStudies.map((study) => study.id)),
    source: createStudySource(),
  });
}
