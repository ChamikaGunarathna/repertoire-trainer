import { loadStudy } from './core/pgn/loadStudy';
import { mulberry32 } from './core/util/rng';
import { bundledStudies } from './data/studies';
import { createStore } from './storage/store';
import './styles/main.css';
import { startApp } from './ui/app';

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  const loaded = bundledStudies.map(({ id, title, pgn }) => loadStudy(id, title, pgn));
  startApp(root, {
    studies: loaded.map((result) => result.study),
    errors: loaded.flatMap((result) => result.errors),
    rng: mulberry32(Date.now()),
    store: createStore(bundledStudies.map((study) => study.id)),
  });
}
