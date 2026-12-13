import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RECORDINGS } from '../src/ui/sounds';

describe('recorded sounds', () => {
  it('are all in the public folder, with their licence', () => {
    const files = [...RECORDINGS.light, ...RECORDINGS.medium, '/sounds/License.txt'];
    for (const url of files) expect(existsSync(`public${url}`), url).toBe(true);
  });
});
