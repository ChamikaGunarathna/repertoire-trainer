import { describe, expect, it } from 'vitest';
import type { SavedData } from '../src/core/types';
import { createStore, type Backend } from '../src/storage/store';

const KEY = 'chess-trainer:v1';

function memory(): Backend & { readonly items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
}

const open = (backend: Backend) => createStore(['caro', 'slav'], () => backend);

function changed(data: SavedData): SavedData {
  return {
    ...data,
    settings: {
      mode: 'drill',
      poolStudyIds: ['slav'],
      side: 'black',
      opponentVaries: true,
      sound: false,
    },
    stats: { 'slav:1': { runs: 2, cleanRuns: 1, lastRunAt: 5, recent: ['mistakes', 'clean'] } },
  };
}

describe('store', () => {
  it('starts with defaults', () => {
    const data = open(memory()).load();
    expect(data.settings).toEqual({
      mode: 'learn',
      poolStudyIds: ['caro', 'slav'],
      side: 'both',
      opponentVaries: false,
      sound: true,
    });
    expect(data.stats).toEqual({});
  });

  it('keeps data between visits', () => {
    const backend = memory();
    const first = open(backend);
    const data = changed(first.load());
    expect(first.save(data)).toBe(true);
    expect(open(backend).load()).toEqual(data);
  });

  it.each(['not json', '{"version": 2}', '[]'])('keeps unreadable data aside: %s', (raw) => {
    const backend = memory();
    backend.items.set(KEY, raw);
    expect(open(backend).load().stats).toEqual({});
    expect(backend.items.get(`${KEY}:unreadable`)).toBe(raw);
  });

  it('holds data in memory when the browser refuses to save', () => {
    const store = createStore(['caro'], () => {
      throw new Error('blocked');
    });
    const data = changed(store.load());
    expect(store.save(data)).toBe(false);
    expect(store.load()).toEqual(data);
  });

  it('prefers what it holds over older stored data after a failed save', () => {
    const backend = memory();
    let full = false;
    const store = open({
      getItem: backend.getItem,
      setItem: (key, value) => {
        if (full) throw new Error('quota');
        backend.setItem(key, value);
      },
    });
    store.save(store.load());
    full = true;
    const data = changed(store.load());
    expect(store.save(data)).toBe(false);
    expect(store.load()).toEqual(data);
  });

  it('writes backups without the token and reads them back', () => {
    const store = open(memory());
    const data = changed(store.load());
    const backup = store.toBackup({ ...data, lichess: { studies: [], token: 'secret' } });
    expect(backup).not.toContain('secret');
    expect(store.parseBackup(backup)).toEqual(data);
  });

  it('rejects files that are not backups and drops broken entries', () => {
    const store = open(memory());
    expect(store.parseBackup('{"hello": 1}')).toBeUndefined();
    const read = store.parseBackup(
      JSON.stringify({ version: 1, settings: { mode: 'x' }, stats: { bad: { runs: 'no' } } }),
    );
    expect(read?.settings.mode).toBe('learn');
    expect(read?.stats).toEqual({});
  });
});
