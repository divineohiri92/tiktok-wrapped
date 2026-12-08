const categoryRules = [
  ['watch', /watch.?history|video.?brows|view.?history|watched.?video/i],
  ['search', /search.?history|search.?list/i],
  ['like', /like.?list|like.?history|liked.?videos?|favorite.?videos?/i],
  ['comment', /comment.?list|comment.?history|comments?/i],
  ['share', /share.?history|shared.?videos?|share.?list/i],
  ['follow', /following(?:.?list)?|follow.?list|followed.?accounts?|new.?follow/i],
  ['follower', /followers?(?:.?list)?/i],
  ['screen', /screen.?time|time.?spent|usage.?time|daily.?usage/i],
];
const classify = (path) => categoryRules.find(([, re]) => re.test(path))?.[0];
const keyOf = (obj, choices) => {
  const entries = Object.entries(obj || {});
  for (const [key, value] of entries) if (choices.test(key) && value != null) return value;
  return null;
};
function parseDate(item) {
  const value = typeof item === 'string' ? item : keyOf(item, /date|time|create.?time|timestamp/i);
  if (value == null) return null;
  if (typeof value === 'number') {
    const d = new Date(value > 1e12 ? value : value > 1e9 ? value * 1000 : value);
    return Number.isNaN(+d) ? null : d;
  }
  const d = new Date(String(value).replace(/^(\d{4})-(\d{2})-(\d{2})\s+/, '$1-$2-$3T'));
  return Number.isNaN(+d) ? null : d;
}
function parseDuration(item) {
  const value = typeof item === 'string' ? item : keyOf(item, /duration|screen.?time|time.?spent|usage.?time/i);
  if (value == null) return null;
  const text = String(value).trim();
  const colon = text.match(/^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})$/);
  if (colon) return (Number(colon[1] || 0) * 3600) + (Number(colon[2]) * 60) + Number(colon[3]);
  const units = text.match(/(?:(\d+)\s*(?:h|hr|hours?))?\s*(?:(\d+)\s*(?:m|min|minutes?))?\s*(?:(\d+)\s*(?:s|sec|seconds?))?/i);
  if (!units || !units[0].trim()) return null;
  return (Number(units[1] || 0) * 3600) + (Number(units[2] || 0) * 60) + Number(units[3] || 0) || null;
}
function creatorFrom(item) {
  const raw = typeof item === 'string' ? item : String(keyOf(item, /link|url|author|creator|username|user.?name/i) || '');
  return raw.match(/@([\w.]+)/)?.[1] || null;
}
function textOf(item) {
  return typeof item === 'string' ? item : String(keyOf(item, /search.?term|keyword|content|text|comment|title/i) || '');
}

export function analyzeExport(raw, filename = 'TikTok export') {
  let parsed = raw;
  let format = 'JSON';
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    try { parsed = JSON.parse(trimmed); }
    catch {
      format = 'TXT';
      if (!trimmed || trimmed.length < 12) throw new Error('This file looks empty. Choose a TikTok data export in JSON or TXT format.');
      parsed = textRecords(trimmed);
    }
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('We couldn’t find readable activity in this file. Try the original TikTok JSON or TXT export.');
  const events = { watch: [], search: [], like: [], comment: [], share: [], follow: [], follower: [], screen: [] };
  function visit(value, path = '', depth = 0) {
    if (!value || depth > 18) return;
    if (Array.isArray(value)) {
      const category = classify(path);
      if (category) {
        value.forEach(item => {
          events[category].push({ date: parseDate(item), creator: creatorFrom(item), text: textOf(item), durationSeconds: category === 'screen' ? parseDuration(item) : null, raw: item });
        });
      } else value.forEach((item, i) => visit(item, `${path}.${i}`, depth + 1));
      return;
    }
    if (typeof value === 'object') Object.entries(value).forEach(([key, child]) => visit(child, `${path}.${key}`, depth + 1));
  }
  if (format === 'TXT') Object.entries(parsed).forEach(([k, v]) => events[k].push(...v));
  else visit(parsed);
  const supported = Object.fromEntries(Object.entries(events).map(([k, v]) => [k, v.length]));
  const dated = Object.values(events).flat().filter(x => x.date);
  const watch = events.watch;
  const byMonth = countBy(watch.filter(e => e.date), e => `${e.date.getFullYear()}-${String(e.date.getMonth() + 1).padStart(2, '0')}`);
  const byDay = countBy(watch.filter(e => e.date), e => e.date.toLocaleDateString('en-US', { weekday: 'long' }));
  const byHour = countBy(watch.filter(e => e.date), e => `${String(e.date.getHours()).padStart(2, '0')}:00`);
  const creators = countBy(watch.filter(e => e.creator), e => e.creator);
  const interactedCreators = countBy([...events.like, ...events.comment, ...events.share].filter(e => e.creator), e => e.creator);
  const searches = events.search.map(e => e.text).filter(Boolean);
  const searchCounts = countBy(searches, term => term.toLowerCase());
  const topSearch = topEntry(searchCounts);
  const monthTop = topEntry(byMonth);
  const dayTop = topEntry(byDay);
  const hourTop = topEntry(byHour);
  const creatorTop = topEntry(creators);
  const longestSession = sessionMax(watch);
  const streak = streakMax(watch);
  const durationRecords = events.screen.filter(e => e.durationSeconds != null);
  const durationTotal = durationRecords.reduce((sum, e) => sum + e.durationSeconds, 0);
  const screenDays = new Set(durationRecords.map(e => e.date?.toISOString().slice(0, 10)).filter(Boolean));
  const activityCount = Object.values(supported).reduce((a, n) => a + n, 0);
  return {
    source: 'upload', filename, format, events, supported, activityCount,
    totalWatched: watch.length || null,
    totalTime: durationTotal > 0 ? { seconds: durationTotal } : null,
    averageDaily: durationTotal > 0 && screenDays.size > 0 ? { seconds: Math.round(durationTotal / screenDays.size), days: screenDays.size } : null,
    monthTop, dayTop, hourTop, creatorTop, interactedCreatorTop: topEntry(interactedCreators),
    liked: events.like.length || null, comments: events.comment.length || null, shares: events.share.length || null,
    followed: events.follow.length || null, followers: events.follower.length || null, searched: events.search.length || null,
    searchTerms: searches.slice(0, 100), topSearch, longestSession, streak,
    datedCount: dated.length,
    hasActivity: activityCount > 0,
    personality: buildPersonality({ watch: watch.length, searches: events.search.length, likes: events.like.length, comments: events.comment.length, shares: events.share.length, hourTop, streak }),
  };
}
function textRecords(text) {
  const result = { watch: [], search: [], like: [], comment: [], share: [], follow: [], follower: [], screen: [] };
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const normalized = trimmed.replace(/[:：]/g, '').trim();
    const category = classify(normalized);
    if (category) { current = category; continue; }
    if (current && (/https?:\/\/|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(trimmed) || /^[-•*]/.test(trimmed))) {
      result[current].push({ date: parseDate(trimmed), creator: creatorFrom(trimmed), text: trimmed.replace(/^[-•*]\s*/, ''), durationSeconds: current === 'screen' ? parseDuration(trimmed) : null });
    }
  }
  if (!Object.values(result).some(list => list.length)) throw new Error('We couldn’t identify TikTok activity sections in this TXT. Try requesting the JSON export; TXT exports vary by region.');
  return result;
}
function countBy(list, getKey) { return list.reduce((acc, item) => { const key = getKey(item); acc[key] = (acc[key] || 0) + 1; return acc; }, {}); }
function topEntry(obj) { return Object.entries(obj).sort((a, b) => b[1] - a[1])[0] || null; }
function sessionMax(records) {
  const dates = records.map(x => x.date).filter(Boolean).sort((a, b) => a - b);
  if (!dates.length) return null;
  let best = 1, current = 1, start = dates[0], bestSpan = 0, span = 0;
  for (let i = 1; i < dates.length; i++) {
    const gap = (dates[i] - dates[i - 1]) / 60000;
    if (gap <= 30) { current++; span += gap; }
    else { current = 1; span = 0; }
    if (current > best || (current === best && span > bestSpan)) { best = current; bestSpan = span; start = dates[i - current + 1]; }
  }
  return { videos: best, minutes: Math.round(bestSpan), start };
}
function streakMax(records) {
  const days = [...new Set(records.map(e => e.date?.toISOString().slice(0, 10)).filter(Boolean))].sort();
  if (!days.length) return null;
  let best = 1, run = 1;
  for (let i = 1; i < days.length; i++) {
    const gap = (new Date(days[i]) - new Date(days[i - 1])) / 86400000;
    run = gap === 1 ? run + 1 : 1; best = Math.max(best, run);
  }
  return best;
}
function buildPersonality(s) {
  if (!s.watch && !s.searches && !s.likes && !s.comments) return 'The Data Detective';
  if (s.hourTop && Number.parseInt(s.hourTop[0]) >= 0 && Number.parseInt(s.hourTop[0]) < 5) return 'The Midnight Scroller';
  if (s.searches > 0 && s.searches >= s.watch * 0.35) return 'The Rabbit Hole Explorer';
  if (s.comments > Math.max(3, s.watch * 0.1)) return 'The Comment Section Warrior';
  if (s.watch > 100) return 'The FYP Regular';
  if (s.likes > s.comments * 4) return 'The Silent Appreciator';
  return 'The Curious Scroller';
}
export const demoData = {
  source: 'demo', filename: 'sample activity', format: 'sample', hasActivity: true, activityCount: 18247,
  totalWatched: 12480, totalTime: null, averageDaily: null,
  monthTop: ['August', 1842], dayTop: ['Sunday', 2310], hourTop: ['23:00', 1976], creatorTop: ['daily.dose', 284], interactedCreatorTop: null,
  liked: 842, comments: 37, shares: 114, followed: 28, followers: null, searched: 316, searchTerms: ['easy dinner recipes', 'tiny apartments', 'weekend in Lagos', 'things I wish I knew'], topSearch: ['easy dinner recipes', 48],
  longestSession: { videos: 147, minutes: 96 }, streak: 19, datedCount: 12480, personality: 'The Midnight Scroller',
  events: { watch: [], search: [], like: [], comment: [], share: [], follow: [], follower: [], screen: [] },
};
export function modeData(username) {
  return { source: 'username', username: username.replace(/^@/, ''), hasActivity: false, activityCount: 0, totalWatched: null, totalTime: null, averageDaily: null,
    monthTop: null, dayTop: null, hourTop: null, creatorTop: null, liked: null, comments: null, shares: null, followed: null, followers: null, searched: null, searchTerms: [], longestSession: null, streak: null, datedCount: 0, personality: 'Public Profile Preview', events: { watch: [], search: [], like: [], comment: [], share: [], follow: [], follower: [], screen: [] } };
}
export const unavailable = 'Not available in your TikTok data';
