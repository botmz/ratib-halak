import assert from 'node:assert/strict';
import test from 'node:test';
import { filterEntries, SECTIONS } from '../src/domain.ts';

test('all requested personal organizer sections are represented', () => {
  const sectionIds = new Set(SECTIONS.map((section) => section.id));
  for (const section of ['photos', 'documents', 'links', 'notes', 'subscriptions', 'banks', 'donations', 'aiTools', 'passwords', 'tasks', 'calendar', 'notifications', 'categories', 'profile', 'activity']) {
    assert.ok(sectionIds.has(section as never), `missing section: ${section}`);
  }
});

test('search matches titles, notes, categories and URLs without case sensitivity', () => {
  const entries = [
    { title: 'Library', detail: '', category: 'Reading', url: 'https://example.org' },
    { title: 'Utility bill', detail: 'Electricity', category: 'Home', url: '' },
  ];
  assert.equal(filterEntries(entries as never, 'EXAMPLE').length, 1);
  assert.equal(filterEntries(entries as never, 'electric').length, 1);
  assert.equal(filterEntries(entries as never, 'missing').length, 0);
});
