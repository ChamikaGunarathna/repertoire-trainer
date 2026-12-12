import { ADD_STUDY_EVENT, STUDY_ADDED_EVENT } from '../../core/pgn/studyFileNames';
import type { StudyFileSaver } from '../../core/types';

const ANSWER_TIMEOUT_MS = 10_000;

interface Reply {
  readonly fileName?: unknown;
  readonly error?: unknown;
}

/** Asks the dev server to write a study file next to the bundled ones. */
export function createStudyFileSaver(): StudyFileSaver {
  return {
    save(fileName, pgn) {
      const hot = import.meta.hot;
      if (!hot) return Promise.reject(new Error('Adding files needs the development server.'));

      return new Promise((resolve, reject) => {
        const finish = (error?: string): void => {
          window.clearTimeout(timer);
          hot.off(STUDY_ADDED_EVENT, answered);
          if (error) reject(new Error(error));
          else resolve();
        };
        const answered = (reply: Reply): void => {
          if (reply.fileName !== fileName) return;
          finish(typeof reply.error === 'string' ? reply.error : undefined);
        };
        const timer = window.setTimeout(
          () => finish('The server did not answer.'),
          ANSWER_TIMEOUT_MS,
        );
        hot.on(STUDY_ADDED_EVENT, answered);
        hot.send(ADD_STUDY_EVENT, { fileName, pgn });
      });
    },
  };
}
