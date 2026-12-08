import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeExport, demoData, modeData, unavailable } from '../src/data.js';

const fixture = {
  Activity: {
    'Watch History': { VideoList: [
      { Date: '2026-08-03 23:10:00', Link: 'https://tiktok.com/@munachi/video/1' },
      { Date: '2026-08-03 23:21:00', Link: 'https://tiktok.com/@munachi/video/2' },
      { Date: '2026-08-05 01:20:00', Link: 'https://tiktok.com/@another/video/3' },
    ] },
    'Search History': { SearchList: [
      { Date: '2026-08-03 22:00:00', SearchTerm: 'easy recipe' },
      { Date: '2026-08-04 22:00:00', SearchTerm: 'easy recipe' },
    ] },
    'Like List': { LikeList: [{ Date: '2026-08-03 23:15:00', Link: 'https://tiktok.com/@munachi/video/1' }] },
    'Comment List': [{ Date: '2026-08-03 23:19:00', Link: 'https://tiktok.com/@munachi/video/2' }],
    Following: [{}], Followers: [{}],
  },
};

test('parses JSON activity and computes only supported statistics', () => {
  const result = analyzeExport(JSON.stringify(fixture), 'export.json');
  assert.equal(result.totalWatched, 3);
  assert.deepEqual(result.creatorTop, ['munachi', 2]);
  assert.deepEqual(result.interactedCreatorTop, ['munachi', 2]);
  assert.deepEqual(result.topSearch, ['easy recipe', 2]);
  assert.equal(result.longestSession.videos, 2);
  assert.equal(result.liked, 1);
  assert.equal(result.comments, 1);
  assert.equal(result.followed, 1);
  assert.equal(result.followers, 1);
  assert.equal(result.totalTime, null);
  assert.equal(result.averageDaily, null);
});

test('calculates screen time only when explicit durations and dated records exist', () => {
  const result = analyzeExport(JSON.stringify({ 'Screen Time': { ActivityList: [
    { Date: '2026-01-01', Duration: '1h 30m' },
    { Date: '2026-01-02', Duration: '30 minutes' },
  ] } }));
  assert.deepEqual(result.totalTime, { seconds: 7200 });
  assert.deepEqual(result.averageDaily, { seconds: 3600, days: 2 });
});

test('parses labelled TXT activity', () => {
  const result = analyzeExport('Video Browsing History:\n2026-08-01 10:00:00 https://tiktok.com/@txtuser/video/1\nSearch History:\n2026-08-02 12:00:00 easy recipe', 'export.txt');
  assert.equal(result.format, 'TXT');
  assert.equal(result.totalWatched, 1);
  assert.equal(result.searched, 1);
});

test('leaves unsupported categories empty and reports unavailable values', () => {
  const result = analyzeExport(JSON.stringify({ unrelated: [] }));
  assert.equal(result.hasActivity, false);
  assert.equal(result.totalWatched, null);
  assert.equal(unavailable, 'Not available in your TikTok data');
  assert.throws(() => analyzeExport('not a readable TikTok TXT export'));
});

test('demo and username fallbacks are explicitly separate', () => {
  assert.equal(demoData.source, 'demo');
  assert.equal(modeData('@munachi').source, 'username');
  assert.equal(modeData('@munachi').username, 'munachi');
  assert.equal(modeData('@munachi').totalWatched, null);
});
