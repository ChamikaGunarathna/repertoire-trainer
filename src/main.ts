import { loadStudy } from './core/pgn/loadStudy';
import { bundledStudies } from './data/studies';
import './styles/main.css';
import { startApp } from './ui/app';

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  const loaded = bundledStudies.map(({ id, title, pgn }) => loadStudy(id, title, pgn));
  startApp(
    root,
    loaded.map((result) => result.study),
    loaded.flatMap((result) => result.errors),
  );
}
