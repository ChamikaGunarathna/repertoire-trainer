import { RATE_LIMIT_WAIT_MS } from '../config';
import type { StudySource } from '../core/types';

const BASE = 'https://lichess.org/api/study/';
// Without orientation=true every chapter would load with White as the student.
const OPTIONS = 'comments=true&variations=true&clocks=false&orientation=true';
const STUDY_LINK =
  /^(?:(?:https?:\/\/)?(?:www\.)?lichess\.org\/study\/)?([A-Za-z0-9]{8})(?:[/.?#].*)?$/;

const RATE_LIMITED = 'Lichess asks us to wait. Try again in a minute.';

export function studyIdFrom(link: string): string | undefined {
  return STUDY_LINK.exec(link.trim())?.[1];
}

/** The only code that talks to the network. One request runs at a time. */
export function createStudySource(
  request: typeof fetch = (...args) => fetch(...args),
  now: () => number = Date.now,
): StudySource {
  let busy = false;
  let waitUntil = 0;

  return {
    async fetchStudy(link, token) {
      const id = studyIdFrom(link);
      if (!id) throw new Error('That is not a Lichess study link or 8-character ID.');
      if (busy) throw new Error('Another study is still loading.');
      if (now() < waitUntil) throw new Error(RATE_LIMITED);

      busy = true;
      try {
        const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
        const response = await request(`${BASE}${id}.pgn?${OPTIONS}`, { headers }).catch(() => {
          throw new Error('Could not reach Lichess. Check your connection.');
        });
        if (response.status === 429) {
          waitUntil = now() + RATE_LIMIT_WAIT_MS;
          throw new Error(RATE_LIMITED);
        }
        if (!response.ok) throw new Error(failure(response.status, Boolean(token)));
        return { id, pgn: await response.text() };
      } finally {
        busy = false;
      }
    },
  };
}

function failure(status: number, hasToken: boolean): string {
  if (status === 401) return 'Lichess did not accept the token.';
  if (status === 403 || status === 404) {
    return hasToken
      ? 'No study found. Check the link, and that the token belongs to an account that can see it.'
      : 'No study found. Check the link. An unlisted or private study needs a token.';
  }
  return `Lichess answered with an error (${status}).`;
}
