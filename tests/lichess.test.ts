import { describe, expect, it } from 'vitest';
import { RATE_LIMIT_WAIT_MS } from '../src/config';
import { createStudySource, studyIdFrom } from '../src/lichess/api';

interface Call {
  readonly url: string;
  readonly headers: unknown;
}

function fake(status: number, body = '') {
  const calls: Call[] = [];
  const request = ((url: string, init?: RequestInit) => {
    calls.push({ url, headers: init?.headers });
    return Promise.resolve(new Response(body, { status }));
  }) as typeof fetch;
  return { calls, request };
}

describe('studyIdFrom', () => {
  it.each([
    'abcd1234',
    ' https://lichess.org/study/abcd1234 ',
    'lichess.org/study/abcd1234/efgh5678',
    'https://lichess.org/study/abcd1234.pgn',
    'https://www.lichess.org/study/abcd1234#3',
  ])('reads %s', (link) => expect(studyIdFrom(link)).toBe('abcd1234'));

  it.each([
    '',
    'abc',
    'abcd12345',
    'https://lichess.org/study/by/someone',
    'https://example.com/study/abcd1234',
    '../account',
  ])('rejects %s', (link) => expect(studyIdFrom(link)).toBeUndefined());
});

describe('study source', () => {
  it('asks for comments, side lines and orientation', async () => {
    const { calls, request } = fake(200, '1. e4 *');
    await expect(createStudySource(request).fetchStudy('abcd1234')).resolves.toEqual({
      id: 'abcd1234',
      pgn: '1. e4 *',
    });
    expect(calls).toEqual([
      {
        url: 'https://lichess.org/api/study/abcd1234.pgn?comments=true&variations=true&clocks=false&orientation=true',
        headers: {},
      },
    ]);
  });

  it('sends the token only when there is one', async () => {
    const { calls, request } = fake(200);
    await createStudySource(request).fetchStudy('abcd1234', 'secret');
    expect(calls[0]?.headers).toEqual({ Authorization: 'Bearer secret' });
  });

  it('does not call Lichess for a bad link', async () => {
    const { calls, request } = fake(200);
    await expect(createStudySource(request).fetchStudy('nope')).rejects.toThrow('not a Lichess');
    expect(calls).toEqual([]);
  });

  it.each([
    [404, undefined, 'needs a token'],
    [403, 'secret', 'token belongs to an account'],
    [401, 'secret', 'did not accept the token'],
    [500, undefined, 'error (500)'],
  ])('explains status %i', async (status, token, message) => {
    const source = createStudySource(fake(status).request);
    await expect(source.fetchStudy('abcd1234', token)).rejects.toThrow(message);
  });

  it('explains being offline', async () => {
    const source = createStudySource(() => Promise.reject(new TypeError('failed to fetch')));
    await expect(source.fetchStudy('abcd1234')).rejects.toThrow('Could not reach Lichess');
  });

  it('waits a minute after HTTP 429', async () => {
    const { calls, request } = fake(429);
    let time = 0;
    const source = createStudySource(request, () => time);
    await expect(source.fetchStudy('abcd1234')).rejects.toThrow('wait');
    time = RATE_LIMIT_WAIT_MS - 1;
    await expect(source.fetchStudy('abcd1234')).rejects.toThrow('wait');
    expect(calls).toHaveLength(1);
    time = RATE_LIMIT_WAIT_MS;
    await expect(source.fetchStudy('abcd1234')).rejects.toThrow('wait');
    expect(calls).toHaveLength(2);
  });

  it('runs one request at a time', async () => {
    let finish: (response: Response) => void = () => {};
    const source = createStudySource(() => new Promise((resolve) => (finish = resolve)));
    const first = source.fetchStudy('abcd1234');
    await expect(source.fetchStudy('efgh5678')).rejects.toThrow('still loading');
    finish(new Response('1. e4 *'));
    await expect(first).resolves.toMatchObject({ id: 'abcd1234' });
  });
});
