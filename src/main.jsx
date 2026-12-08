import React, { useMemo, useRef, useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { analyzeExport, demoData, modeData, unavailable } from './data.js';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, CircleHelp, Clapperboard, Copy, FileJson2, FileText, Fingerprint, Heart, LockKeyhole, Menu, Moon, Music2, Play, RotateCcw, Share2, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import './style.css';
import './centered.css';

const Logo = ({ small = false }) => <a className={`logo ${small ? 'logo-small' : ''}`} href="#home" aria-label="TOKWRAPPED home"><span className="logo-glyph"><i/><i/><i/><i/></span><span>TOK<span className="logo-pink">WRAPPED</span><sup>26</sup></span></a>;
const formatNum = n => n == null ? unavailable : Number(n).toLocaleString('en-US');
const formatDuration = seconds => { if (seconds == null) return null; const hours = Math.floor(seconds / 3600), minutes = Math.floor((seconds % 3600) / 60); return hours ? `${hours}h ${minutes}m` : `${minutes}m`; };
const dateLabel = key => key ? new Date(`${key}-01T12:00:00`).toLocaleString('en-US', { month: 'long' }) : null;
function makeShareUrl(data) {
  const fields = ['source','username','totalWatched','totalTime','averageDaily','monthTop','dayTop','hourTop','creatorTop','interactedCreatorTop','liked','comments','shares','followed','followers','searched','searchTerms','topSearch','longestSession','streak','datedCount','personality','hasActivity','activityCount'];
  const payload = Object.fromEntries(fields.filter(key => data[key] !== undefined).map(key => [key, data[key]]));
  payload.source = ['demo','username'].includes(data.source) ? data.source : 'shared';
  if (Array.isArray(payload.searchTerms)) payload.searchTerms = payload.searchTerms.slice(0, 8);
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = ''; bytes.forEach(byte => binary += String.fromCharCode(byte));
  const token = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const url = new URL(location.href); url.searchParams.set('wrapped', token); return url.toString();
}
function readSharedData() {
  const token = new URLSearchParams(location.search).get('wrapped');
  if (!token || token.length > 12000) return null;
  try {
    const binary = atob(token.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    const value = JSON.parse(new TextDecoder().decode(bytes));
    if (!value || typeof value !== 'object' || !['shared','demo','username'].includes(value.source)) return null;
    const number = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
    const pair = (v, keyNumber = true) => Array.isArray(v) && typeof v[0] === 'string' && v[0].length < 100 && (!keyNumber || number(v[1]) !== null) ? [v[0], number(v[1])] : null;
    const safe = { source: value.source, username: typeof value.username === 'string' ? value.username.replace(/[^\w.]/g, '').slice(0, 24) : '', hasActivity: Boolean(value.hasActivity), activityCount: number(value.activityCount), totalWatched: number(value.totalWatched), totalTime: value.totalTime && number(value.totalTime.seconds) !== null ? { seconds: number(value.totalTime.seconds) } : null, averageDaily: value.averageDaily && number(value.averageDaily.seconds) !== null ? { seconds: number(value.averageDaily.seconds), days: number(value.averageDaily.days) } : null, monthTop: pair(value.monthTop), dayTop: pair(value.dayTop), hourTop: pair(value.hourTop), creatorTop: pair(value.creatorTop), interactedCreatorTop: pair(value.interactedCreatorTop), liked: number(value.liked), comments: number(value.comments), shares: number(value.shares), followed: number(value.followed), followers: number(value.followers), searched: number(value.searched), topSearch: pair(value.topSearch), searchTerms: Array.isArray(value.searchTerms) ? value.searchTerms.slice(0, 8).filter(term => typeof term === 'string').map(term => term.slice(0, 100)) : [], streak: number(value.streak), datedCount: number(value.datedCount), personality: typeof value.personality === 'string' ? value.personality.slice(0, 80) : 'The Curious Scroller', longestSession: value.longestSession && typeof value.longestSession === 'object' ? { videos: number(value.longestSession.videos), minutes: number(value.longestSession.minutes) } : null };
    if (safe.monthTop && typeof safe.monthTop[0] !== 'string') safe.monthTop = null;
    return safe;
  } catch { return null; }
}

function App() {
  const [mode, setMode] = useState('username');
  const [username, setUsername] = useState('');
  const [data, setData] = useState(() => readSharedData());
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [slide, setSlide] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [format, setFormat] = useState('story');
  const [isDragging, setIsDragging] = useState(false);
  const fileInput = useRef(null);
  const storyRef = useRef(null);
  const isDemo = data?.source === 'demo';
  const profileMode = data?.source === 'username';
  const slides = useMemo(() => data ? buildSlides(data) : [], [data]);
  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 2700); };
  const startDemo = () => { setData(demoData); setFileName(''); setSlide(0); setError(''); setUploadOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const handleFile = async file => {
    if (!file) return;
    setError('');
    if (!/\.(json|txt)$/i.test(file.name)) { setError('Choose a .json or .txt file from your TikTok download.'); return; }
    if (file.size > 50 * 1024 * 1024) { setError('That file is over 50 MB. Please use a smaller TikTok export.'); return; }
    setBusy(true);
    try {
      const text = await file.text();
      const result = analyzeExport(text, file.name);
      result.source = 'upload'; setData(result); setFileName(file.name); setSlide(0); setUploadOpen(false);
      if (!result.hasActivity) notify('File read. No recognised activity categories were found.');
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { setError(e.message || 'Something went wrong reading this file.'); }
    finally { setBusy(false); if (fileInput.current) fileInput.current.value = ''; }
  };
  const revealUsername = e => { e.preventDefault(); if (!username.trim()) return; setData(modeData(username.trim())); setFileName(''); setSlide(0); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const restart = () => { setData(null); setFileName(''); setUsername(''); setSlide(0); setError(''); history.replaceState(null, '', location.pathname); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const go = next => setSlide(s => Math.max(0, Math.min(slides.length - 1, s + next)));
  useEffect(() => {
    const key = e => { if (!data) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'Escape') setShareOpen(false); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [data, slides.length]);

  const downloadImage = async (kind = 'current') => {
    if (!data) return;
    try {
      const items = kind === 'summary' ? slides.filter(s => s.kind !== 'intro') : [slides[slide]];
      const canvas = await composeCanvas(data, items, format);
      const link = document.createElement('a'); link.download = `tokwrapped-2026-${kind === 'summary' ? 'summary' : format}.png`; link.href = canvas.toDataURL('image/png'); link.click();
      setShareOpen(false); notify(kind === 'summary' ? 'Your Wrapped summary is ready.' : 'Your card is ready to share.');
    } catch { notify('Could not create that image. Please try again.'); }
  };
  const share = async () => {
    const text = `${data.personality || 'My TikTok year'} — my 2026, unfiltered. Made with TOKWRAPPED.`;
    const url = makeShareUrl(data);
    try {
      if (navigator.share) await navigator.share({ title: 'My TOKWRAPPED 2026', text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); notify('Your recap link is copied. The link includes the stats shown in your recap.'); }
    } catch (e) { if (e.name !== 'AbortError') { try { await navigator.clipboard.writeText(`${text} ${url}`); notify('Your recap link is copied. The link includes the stats shown in your recap.'); } catch { notify('Sharing is not available in this browser.'); } } }
    setShareOpen(false);
  };
  const deleteData = () => { setData(null); setFileName(''); setUsername(''); setSlide(0); setShareOpen(false); setUploadOpen(false); history.replaceState(null, '', location.pathname); notify('Your data was cleared from this session.'); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return <>
    <header className="topbar app-bar"><Logo/><div className="top-actions"><span className="private-label"><LockKeyhole size={12}/> NO LOGIN · PRIVATE BY DESIGN</span></div></header>
    {data ? <main className="wrapped-page">
      <div className="wrapped-top"><button className="back-link" onClick={restart}><ArrowLeft size={15}/> Back to home</button><div className="year-pill"><span className="live-dot"/>{isDemo ? 'DEMO · SAMPLE DATA' : profileMode ? 'PUBLIC PROFILE PREVIEW' : data.source==='shared' ? 'SHARED RECAP' : 'YOUR 2026 WRAPPED'}</div><button className="clear-button" onClick={deleteData}><X size={14}/> Clear data</button></div>
      <div className={`story-stage ${slides[slide]?.theme || 'theme-hot'}`}>
        <div className="stage-grain"/><div className="stage-orb orb-one"/><div className="stage-orb orb-two"/>
        <div className="story-progress">{slides.map((_, i) => <button key={i} aria-label={`Go to slide ${i + 1}`} className={`progress-segment ${i <= slide ? 'filled' : ''}`} onClick={() => setSlide(i)}/>)}</div>
        <div className="story-frame" ref={storyRef} key={`${slide}-${data.source}`}>
          <div className="story-meta"><Logo small/><span>{isDemo ? 'A LITTLE PREVIEW' : profileMode ? `@${data.username}` : 'YOUR YEAR IN REVIEW'}</span></div>
          <SlideContent item={slides[slide]} data={data} profileMode={profileMode} isDemo={isDemo}/>
          <div className="story-footer"><span>2026, THROUGH YOUR FYP</span><span>{String(slide + 1).padStart(2, '0')} <i/> {String(slides.length).padStart(2, '0')}</span></div>
        </div>
        <button className="story-arrow prev" aria-label="Previous slide" onClick={() => go(-1)} disabled={slide === 0}><ArrowLeft/></button>
        <button className="story-arrow next" aria-label="Next slide" onClick={() => go(1)} disabled={slide === slides.length - 1}><ArrowRight/></button>
      </div>
      <div className="story-controls"><button className="control-quiet" onClick={() => setSlide(0)}><RotateCcw size={15}/> Replay</button><span className="keyboard-hint">← → TO NAVIGATE</span><div className="share-wrap"><button className="share-main" onClick={() => setShareOpen(s => !s)}><Share2 size={15}/> Share my year <ChevronDown size={13}/></button>{shareOpen && <div className="share-popover"><div className="popover-head"><b>Make it yours</b><button onClick={() => setShareOpen(false)}><X size={14}/></button></div><p>Choose a format, then download your card. Shared links embed recap stats and up to eight search terms.</p><div className="format-picks">{[['story','Story'],['tiktok','TikTok'],['x','X card']].map(([id,label])=><button key={id} className={format===id?'selected':''} onClick={()=>setFormat(id)}>{label}</button>)}</div><button className="popover-action" onClick={()=>downloadImage('current')}><ArrowDown size={15}/> Download this stat</button><button className="popover-action secondary" onClick={()=>downloadImage('summary')}><FileText size={15}/> Download full summary</button><button className="popover-action secondary" onClick={share}><Share2 size={15}/> Share or copy link</button></div>}</div></div>
      {isDemo && <p className="data-disclaimer"><Sparkles size={14}/> You’re seeing sample data. It’s just for the experience — nothing here came from your account.</p>}
      {profileMode && <p className="data-disclaimer"><ShieldCheck size={14}/> Public username previews don’t include private watch history or account analytics. Nothing was scraped or accessed.</p>}
      {data.source === 'upload' && <p className="data-disclaimer"><LockKeyhole size={14}/> Processed in this browser only. Your export is not uploaded to a server.</p>}
      {data.source === 'shared' && <p className="data-disclaimer"><Share2 size={14}/> Shared recap stats are encoded in this link, not stored on a TOKWRAPPED server.</p>}
    </main> : <>
      <main className="unwrap-home" id="home">
        <div className="home-glow glow-pink"/><div className="home-glow glow-cyan"/>
        <div className="float-card float-sample"><div className="float-card-top"><span className="sample-dot"/> SAMPLE RECAP <span>26</span></div><b>12,480</b><small>videos watched*</small><div className="float-sparkline"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></div>
        <div className="float-card float-personality"><div className="float-orbit"><Sparkles size={17}/></div><span>YOUR POSSIBLE ERA</span><b>Midnight<br/>Scroller.</b><small>sample personality</small></div>
        <div className="float-sticker sticker-left">“one more<br/>video”<span>× 47</span></div><div className="float-sticker sticker-right">2026<br/><span>THE REPLAY</span></div>
        <div className="reel-card" aria-hidden="true"><div className="reel-screen"><span className="reel-tag"><Music2 size={10}/> FYP LOOP</span><div className="reel-scene"><i className="reel-sun"/><i className="reel-blob blob-a"/><i className="reel-blob blob-b"/><span className="reel-copy">POV: one<br/>last scroll</span><span className="reel-play"><Play size={15} fill="currentColor"/></span></div><div className="reel-caption">your bedtime is buffering…</div><div className="reel-progress"><i/></div><div className="reel-side-icons"><Heart size={13} fill="currentColor"/><span>∞</span><Music2 size={13}/></div></div><div className="reel-label">A LITTLE FYP ENERGY</div></div>
        <section className="unwrap-core">
          <div className="home-kicker"><span className="kicker-star">✳</span> THE YEAR-END RECAP FOR YOUR FYP <span className="kicker-star">✳</span></div>
          <h1>Your 2026 on TikTok,<br/><em>wrapped.</em></h1>
          <p className="home-subtitle">The scrolls, the searches, the “wait, that was three hours?”<br className="desktop-break"/> Find out what your TikTok year looked like.</p>
          <div className="access-switch" role="tablist" aria-label="Choose how to create your recap">
            <button role="tab" aria-selected={mode==='username'} className={mode==='username'?'active':''} onClick={()=>{setMode('username');setError('');}}><Fingerprint size={15}/> Username preview</button>
            <button role="tab" aria-selected={mode==='upload'} className={mode==='upload'?'active':''} onClick={()=>{setMode('upload');setError('');}}><FileJson2 size={15}/> Upload my data</button>
          </div>
          {mode==='username' ? <form className="unwrap-form" onSubmit={revealUsername}>
            <label className="sr-only" htmlFor="username">TikTok username</label><span className="input-at">@</span><input id="username" autoComplete="off" placeholder="yourhandle" value={username} onChange={e=>setUsername(e.target.value.replace(/^@/,''))}/><button type="submit" disabled={!username.trim()}>Unwrap my year <ArrowRight size={16}/></button>
          </form> : <div className="unwrap-form upload-form"><span className="input-file-icon"><FileJson2 size={17}/></span><span className="upload-prompt"><b>Your official TikTok export</b><small>JSON or TXT · stays on this device</small></span><button type="button" onClick={()=>{setUploadOpen(true);setError('');}}>Choose a file <ArrowUpRight size={15}/></button></div>}
          {error && <div className="home-error" role="alert">{error}</div>}
          <p className="mode-note">{mode==='username' ? 'Public profile preview only. No private stats, watch history or scraping.' : 'Your data is read in this browser. Stats only appear when TikTok included them.'}</p>
          <div className="center-divider"><span/> OR <span/></div>
          <button className="demo-cta" onClick={startDemo}><Play size={13} fill="currentColor"/> See an example <ArrowUpRight size={14}/></button>
          <p className="home-footnote"><LockKeyhole size={12}/> No login. No TikTok password. No made-up stats.</p>
        </section>
        <div className="home-orbit orbit-left"/><div className="home-orbit orbit-right"/>
        <div className="home-bottom-note"><span>TOKWRAPPED · 2026</span><span>Made for your FYP lore</span></div>
      </main>
    </>}
    {uploadOpen && !data && <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setUploadOpen(false)}><div className="upload-modal" role="dialog" aria-modal="true" aria-labelledby="upload-title"><button className="modal-close" aria-label="Close" onClick={()=>setUploadOpen(false)}><X size={18}/></button><div className="section-kicker">THE FULL RECAP · ON DEVICE</div><h2 id="upload-title">Bring your<br/><span>year along.</span></h2><p className="modal-lead">Choose the official data export you downloaded from TikTok. We’ll read it here in your browser.</p><div className={`drop-zone ${isDragging?'dragging':''}`} onDragOver={e=>{e.preventDefault();setIsDragging(true);}} onDragLeave={()=>setIsDragging(false)} onDrop={e=>{e.preventDefault();setIsDragging(false);handleFile(e.dataTransfer.files?.[0]);}} onClick={()=>fileInput.current?.click()}><input ref={fileInput} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={e=>handleFile(e.target.files?.[0])}/><span className="drop-icon"><Upload size={21}/></span><b>{busy?'Reading your export…':'Drop your file here'}</b><span>or <u>browse files</u></span><small>JSON or TXT · up to 50 MB · processed on this device</small></div>{error && <div className="error-message" role="alert">{error}</div>}<div className="guide"><b><CircleHelp size={15}/> Getting your export</b><ol><li>Open TikTok → Settings and privacy.</li><li>Choose Account → Download your data.</li><li>Select JSON, request your data, then download it when ready.</li><li>Upload the downloaded file here.</li></ol></div><div className="modal-privacy"><LockKeyhole size={14}/> Your file never leaves this browser.</div></div></div>}
    {toast && <div className="toast"><Check size={15}/>{toast}</div>}
  </>;
}

function buildSlides(d) {
  const profile = d.source === 'username';
  if (profile) return [
    {kind:'intro', kicker:'THE PUBLIC PROFILE EDITION', title:'The feed is yours.', display:'The data? Not quite.', description:`A public preview for @${d.username}. A username cannot unlock private account insights, so we’ll keep it real.`, theme:'theme-lime', stat:'@'+d.username},
    {kind:'profile', kicker:'WHAT A USERNAME CAN TELL US', title:'Public profile stats', display:'Not available from public profile data', description:'We don’t have an official public profile connection available right now. We won’t guess your follower count or video total.', theme:'theme-violet', stat:'NO API · NO GUESSES'},
    {kind:'limits', kicker:'THE PRIVATE STUFF STAYS PRIVATE', title:'Your watch history', display:'Not accessible by username.', description:'Watched videos, screen time, your searches and private engagement are only available from your own TikTok data export — if TikTok includes them.', theme:'theme-cyan', stat:'THIS IS YOUR SIGN TO GET YOUR EXPORT'},
    {kind:'outro', kicker:'WANT THE REAL RECAP?', title:'Bring your data.', display:'Get the full story.', description:'Request your official TikTok data export and upload it securely, right here in your browser.', theme:'theme-hot', stat:'YOUR YEAR, UNFILTERED'}
  ];
  if (!d.hasActivity) return [{kind:'empty',kicker:'YOUR EXPORT, READ',title:'The file opened.',display:'No activity found.',description:'We could read the file, but didn’t find supported activity categories. Try the original JSON export from TikTok — TXT exports can vary by region.',theme:'theme-cyan',stat:'NOTHING INVENTED'}, ...baseSlides(d)];
  return baseSlides(d);
}
function baseSlides(d) {
  const watched = d.totalWatched;
  const hotHour = d.hourTop ? `${String(d.hourTop[0]).slice(0,2)}:00` : null;
  const watchedLine = d.totalWatched ? `${d.totalWatched.toLocaleString()} watch records` : 'the watch records we found';
  const shortDesc = d.personality === 'The Midnight Scroller' ? `${watchedLine}, and your peak hour landed at ${d.hourTop?.[0] || 'late-night o’clock'}. Your bedtime was a suggestion. The algorithm took it personally.` : d.personality === 'The Rabbit Hole Explorer' ? `${d.searched?.toLocaleString() || 'A few'} searches later, one innocent question turned into a documentary about something you never knew existed.` : d.personality === 'The Comment Section Warrior' ? `${d.comments?.toLocaleString() || 'A few'} comments say you don’t just watch the conversation. You make sure it knows you were there.` : d.personality === 'The Silent Appreciator' ? `${d.liked?.toLocaleString() || 'A few'} likes. Not a lot of noise. Quietly keeping the For You page in business.` : d.personality === 'The Data Detective' ? 'Your export keeps its secrets. We won’t invent a personality from an empty page.' : `${watchedLine}, a little curiosity, a lot of “just one more.” That’s a year well spent.`;
  const peakWord = d.monthTop ? dateLabel(String(d.monthTop[0])) || d.monthTop[0] : null;
  return [
    {kind:'intro', kicker:'YOUR TIKTOK YEAR, UNFILTERED', title:'This was your year.', display:'And it had a plot.', description:'The scrolls, the searches, the stories you stayed for. Here’s what your TikTok data actually says.', theme:'theme-hot', stat:d.source==='demo'?'SAMPLE DATA':'2026 · YOUR RECAP'},
    {kind:'watch', kicker:'ALL THOSE “ONE MORE”S', title:'Videos watched', display:formatNum(watched), description:watched ? 'Every video record we found, counted once. The file didn’t include video duration, so no made-up hours here.' : unavailable, theme:'theme-cyan', stat:watched ? `${d.datedCount.toLocaleString()} WITH A DATE` : 'NO WATCH HISTORY FOUND'},
    {kind:'peak', kicker:'THE YEAR HAD A FAVOURITE', title:'Your peak month', display:peakWord || unavailable, description:d.monthTop?`${d.monthTop[1].toLocaleString()} video records landed in ${peakWord}. You were in your element.`:'We need dated watch history to find your most active month.',theme:'theme-lime',stat:d.monthTop?`${d.monthTop[1].toLocaleString()} VIDEO RECORDS`:'DATES NOT INCLUDED'},
    {kind:'hour', kicker:'THE “JUST ONE MORE” ZONE', title:'Peak scroll hour', display:hotHour || unavailable, description:hotHour?`Your watch history had more activity around ${hotHour}. Your circadian rhythm would like a word.`:'Time-stamped video history wasn’t available, so we can’t name your peak hour.',theme:'theme-violet',stat:d.hourTop?`${d.hourTop[1].toLocaleString()} VIDEOS AROUND THIS HOUR`:'NO TIMESTAMPS FOUND'},
    {kind:'rhythm', kicker:'YOUR WEEK, ACCORDING TO THE FYP', title:'Main character day', display:d.dayTop?.[0]||unavailable, description:d.dayTop?`${d.dayTop[1].toLocaleString()} video records on ${d.dayTop[0]}. This day was basically your recurring guest star.`:'We couldn’t identify a most active day from the records available.',theme:'theme-pink',stat:d.dayTop?'YOUR MOST ACTIVE WEEKDAY':'NOT ENOUGH DATED ACTIVITY'},
    {kind:'creator', kicker:'THE CREATOR ON REPEAT', title:'Your most-watched creator', display:d.creatorTop?`@${d.creatorTop[0]}`:'Not identifiable', description:d.creatorTop?`${d.creatorTop[1].toLocaleString()} watch records point to this creator. Creator names only show up when they’re present in the video links.`:'Creator names weren’t present in the watch-history records. We won’t guess who made your FYP.',theme:'theme-violet',stat:d.creatorTop?'IDENTIFIED FROM VIDEO LINKS':'CREATOR DATA NOT INCLUDED'},
    {kind:'interactor', kicker:'WHO GOT YOUR ENGAGEMENT?', title:'You showed love to…', display:d.interactedCreatorTop?`@${d.interactedCreatorTop[0]}`:'Not identifiable', description:d.interactedCreatorTop?`${d.interactedCreatorTop[1].toLocaleString()} likes, comments or shares in your export were linked to this creator.`:'Your interaction records didn’t include creator names we could identify.',theme:'theme-pink',stat:d.interactedCreatorTop?'FROM IDENTIFIABLE LIKE, COMMENT + SHARE LINKS':'CREATOR DETAILS NOT INCLUDED'},
    {kind:'streak', kicker:'THE CHECK-IN STREAK', title:'A habit, apparently.', display:d.streak?`${d.streak} days`:'Not available', description:d.streak?`Your dated watch records span a longest run of ${d.streak} consecutive calendar days. A day counts when at least one record landed.`:'A scrolling streak needs dated watch records. No dates, no streak — simple as that.',theme:'theme-lime',stat:d.streak?'MEASURED FROM DATED WATCH RECORDS':'NOT ENOUGH DATES'},
    {kind:'time', kicker:'TIME SPENT, NO FIBS', title:'Hours on TikTok', display:formatDuration(d.totalTime?.seconds)||'Not in this export.', description:d.totalTime?`Recorded screen time in your export.${d.averageDaily?` That averages ${formatDuration(d.averageDaily.seconds)} across ${d.averageDaily.days.toLocaleString()} dated days.`:' No dated daily breakdown was available for an average.'}`:'TikTok didn’t include watch duration or screen-time totals we could interpret. We won’t multiply video counts by a made-up average.',theme:'theme-orange',stat:d.totalTime?'MEASURED · SCREEN-TIME RECORDS IN YOUR EXPORT':'TIME SPENT + DAILY AVERAGE · NOT AVAILABLE IN YOUR TIKTOK DATA'},
    {kind:'categories', kicker:'THE GENRE OF YOUR YEAR', title:'Favorite content category', display:'Not classifiable', description:'TikTok’s export doesn’t label watched videos with a consistent content category. A username or a watch count alone can’t tell us what you watched.',theme:'theme-violet',stat:'NO GUESSING FROM VIDEO LINKS'},
    {kind:'habits', kicker:'THE INTERACTION DIARY', title:'You made it a two-way thing.', display:d.liked!=null?`${d.liked.toLocaleString()} likes`:'Interactions', description:`${d.comments!=null?`${d.comments.toLocaleString()} comments`:'Comments: '+unavailable} · ${d.shares!=null?`${d.shares.toLocaleString()} shares`:'Shares: '+unavailable} · ${d.followed!=null?`${d.followed.toLocaleString()} follows`:'Follows: '+unavailable} · ${d.followers!=null?`${d.followers.toLocaleString()} followers`:'Followers: '+unavailable}`,theme:'theme-orange',stat:'ONLY RECORDS FOUND IN YOUR EXPORT'},
    {kind:'search', kicker:'A QUICK LOOK INSIDE YOUR BRAIN', title:'The search spiral', display:d.searched!=null?`${d.searched.toLocaleString()} searches`:'No search data', description:d.searchTerms?.length?`Your recent searches: ${d.searchTerms.slice(0,3).join(' · ')}.`:'Search history wasn’t included in this export, so the rabbit-hole topics remain a mystery.',theme:'theme-cyan',stat:d.searchTerms?.length?'WORDS FROM YOUR SEARCH HISTORY':'NO SEARCH HISTORY FOUND'},
    {kind:'session', kicker:'A SESSION FOR THE HISTORY BOOKS', title:'One long scroll', display:d.longestSession?`${d.longestSession.videos} videos`:'Not enough timestamps', description:d.longestSession?`The longest run we could group: roughly ${d.longestSession.minutes} minutes between first and last timestamp. We define a session as activity with gaps under 30 minutes.`:'A reliable session needs timestamps in your watch history. This export didn’t give us enough to calculate one.',theme:'theme-pink',stat:'ESTIMATED · 30-MINUTE GAP RULE'},
    {kind:'rabbit', kicker:'THE BIGGEST RABBIT HOLE', title:'You kept coming back to…', display:d.topSearch?`“${d.topSearch[0]}”`:d.searchTerms?.length?`“${d.searchTerms[0]}”`:'Not available', description:d.topSearch?`This was your most repeated exact search, found ${d.topSearch[1]} times. Search terms are shown as they appear in your export.`:d.searchTerms?.length?'Your export contains search activity, but not enough repeated terms to call a single topic your biggest rabbit hole.':'No search records in this export. The rabbit hole stays your business.',theme:'theme-cyan',stat:d.topSearch?'MOST REPEATED EXACT SEARCH':'NO SEARCH TOPIC TO RANK'},
    {kind:'personality', kicker:'YOUR UNOFFICIAL OFFICIAL TYPE', title:'The plot twist is…', display:d.personality||'The Curious Scroller', description:shortDesc,theme:'theme-hot',stat:`YOUR 2026 TIKTOK ERA · ${d.personality||'THE CURIOUS SCROLLER'}`},
    {kind:'word', kicker:'THE WHOLE YEAR, IN ONE WORD', title:'Your year in one word', display:d.topSearch?'Curious':d.hourTop&&Number.parseInt(d.hourTop[0])>=22?'Unbothered':d.totalWatched>1000?'Immersed':'Unfolding', description:'A playful caption for the activity we could actually see — not a diagnosis, just a little year-end shorthand.',theme:'theme-lime',stat:'THE 2026 WORD'},
    {kind:'fyp', kicker:'YOUR FYP IN ONE SENTENCE', title:'The year’s whole vibe', display:d.hourTop&&Number.parseInt(d.hourTop[0])>=22?'You came for one video and left at tomorrow.':d.topSearch?`Curiosity said “${d.topSearch[0]}” and the FYP said “say less.”`:'A year of little detours, measured only where your export kept the receipts.', description:'A playful line based on the activity records we found — not an AI diagnosis, and never a substitute for missing data.',theme:'theme-pink',stat:'YOUR YEAR · ONE SENTENCE'},
    {kind:'outro', kicker:'THAT’S YOUR YEAR, WRAPPED.', title:'Same feed.', display:'Different story.', description:'Keep the card. Send it to the group chat. Then maybe give your eyes a little break.',theme:'theme-violet',stat:'TOKWRAPPED · 2026'}
  ];
}
function SlideContent({item,data,profileMode,isDemo}) {
  if (!item) return null;
  return <div className={`slide-content slide-${item.kind}`}>
    <div className="slide-kicker"><span/> {item.kicker}</div>
    {item.kind==='intro' ? <><h1>{item.title}<br/><em>{item.display}</em></h1><p className="slide-description">{item.description}</p><div className="intro-art"><span className="intro-ring ring-a"/><span className="intro-ring ring-b"/><span className="intro-core"><Music2 size={38}/></span><span className="intro-float float-a">✳</span><span className="intro-float float-b">“</span><span className="intro-float float-c">FYP</span></div><span className="slide-big-note">{item.stat}</span></> : item.kind==='personality' ? <><h2>{item.title}</h2><div className="personality-emblem"><div className="emblem-orbit orbit-a"/><div className="emblem-orbit orbit-b"/><Sparkles size={29}/></div><div className="personality-name">{item.display}</div><p className="slide-description">{item.description}</p><div className="slide-big-note">{item.stat}</div></> : item.kind==='habits' ? <><h2>{item.title}</h2><div className="interaction-counts">{[[data.liked,'LIKES'],[data.comments,'COMMENTS'],[data.shares,'SHARES']].map(([n,label],i)=><div key={label} className={`inter-count inter-${i}`}><b>{n == null ? '—' : formatNum(n)}</b><span>{label}</span><i>{i===0?'♥':i===1?'↗':'↗'}</i></div>)}</div><p className="slide-description">{item.description}</p><div className="slide-big-note">{item.stat}</div></> : item.kind==='search' ? <><h2>{item.title}</h2><div className="search-count">{item.display}</div><div className="search-chips">{(item.description.includes('recent searches:')?data.searchTerms.slice(0,4):['search history not included']).map((t,i)=><span key={i} style={{'--i':i}}>{t}</span>)}</div><p className="slide-description">{item.description}</p><div className="slide-big-note">{item.stat}</div></> : item.kind==='empty' || item.kind==='profile' || item.kind==='limits' ? <><h2>{item.title}</h2><div className="empty-display">{item.display}</div><p className="slide-description">{item.description}</p><div className="slide-big-note">{item.stat}</div></> : <><h2>{item.title}</h2><div className={`stat-display ${String(item.display).length>17?'small-stat':''}`}>{item.display}</div>{item.kind==='peak'&&data.monthTop&&<div className="stat-bar"><span style={{width:'78%'}}/><i>{data.monthTop[1]?.toLocaleString()} records</i></div>}{item.kind==='hour'&&<div className="hours-visual">{Array.from({length:12},(_,i)=><span key={i} style={{'--bar':`${22+Math.abs(Math.sin(i*3.7))*75}%`,'--delay':`${i*35}ms`}} className={i===11?'bar-hot':''}/>)}</div>}{item.kind==='rhythm'&&data.dayTop&&<div className="week-dots">{['M','T','W','T','F','S','S'].map((d,i)=><span key={i} className={i===5?'active':''}>{d}</span>)}</div>}{item.kind==='session'&&data.longestSession&&<div className="session-graphic"><span>START</span><i/><i/><i/><i/><i/><i/><i/><b/><span>THEN…</span></div>}<p className="slide-description">{item.description}</p><div className="slide-big-note">{item.stat}</div></>}
  </div>;
}

function composeCanvas(data, slides, format) {
  const w = format === 'x' ? 1200 : 1080;
  const h = format === 'x' ? 675 : 1920;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const dpr = w / 1080;
  const backgrounds = { 'theme-hot':['#ff4b7c','#19111d'], 'theme-cyan':['#12d9d2','#101722'], 'theme-lime':['#d8f675','#142016'], 'theme-violet':['#af91ff','#1a1424'], 'theme-pink':['#fc9fc8','#20131c'], 'theme-orange':['#ffbd6c','#21170f'] };
  if (slides.length === 1) drawCard(slides[0], 0, h, backgrounds[slides[0].theme]||backgrounds['theme-hot']);
  else {
    ctx.fillStyle = '#101012'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#faf8f3'; ctx.font=`700 ${50*dpr}px 'Space Grotesk',sans-serif`;ctx.fillText('Your year, unfiltered.',70*dpr,130*dpr);
    ctx.font=`400 ${20*dpr}px 'DM Mono',monospace`;ctx.fillStyle='#aaa';ctx.fillText(data.source==='demo'?'DEMO · SAMPLE DATA':'TOKWRAPPED 2026',72*dpr,174*dpr);
    const cards = slides; const compact = format === 'x'; const cols = compact ? 4 : 3; const pad = 65*dpr, gap = (compact ? 13 : 22)*dpr; const cardW = (w-pad*2-gap*(cols-1))/cols, cardH = compact ? 103 : 290; const rowGap = compact ? 11 : 22;
    cards.forEach((s,i)=>{const col=i%cols,row=Math.floor(i/cols),x=pad+col*(cardW+gap),y=(compact?162:235)*dpr+row*(cardH+rowGap);const grad=ctx.createLinearGradient(x,y,x+cardW,y+cardH);const pair=backgrounds[s.theme]||backgrounds['theme-hot'];grad.addColorStop(0,pair[0]);grad.addColorStop(1,pair[1]);ctx.fillStyle=grad;roundRect(ctx,x,y,cardW,cardH,15*dpr);ctx.fill();ctx.fillStyle='rgba(255,255,255,.65)';ctx.font=`500 ${(compact?7:10)*dpr}px 'DM Mono',monospace`;wrapText(ctx,s.kicker.toUpperCase(),x+14*dpr,y+(compact?19:32)*dpr,cardW-28*dpr,(compact?9:14)*dpr,2);ctx.fillStyle='#fff';ctx.font=`700 ${(compact?14:22)*dpr}px 'Space Grotesk',sans-serif`;wrapText(ctx,String(s.display),x+14*dpr,y+(compact?42:75)*dpr,cardW-28*dpr,(compact?17:27)*dpr,compact?2:2);ctx.fillStyle='rgba(255,255,255,.78)';ctx.font=`400 ${(compact?7:11)*dpr}px 'DM Sans',sans-serif`;wrapText(ctx,String(s.description||''),x+14*dpr,y+(compact?77:145)*dpr,cardW-28*dpr,(compact?9:15)*dpr,compact?2:5);});
    const footerY=format==='x'?h-12*dpr:h-55*dpr;ctx.fillStyle='#e7dfff';ctx.font=`700 ${22*dpr}px 'Space Grotesk',sans-serif`;ctx.fillText('TOK',70*dpr,footerY);ctx.fillStyle='#ff4b7c';ctx.fillText('WRAPPED',117*dpr,footerY);ctx.fillStyle='#888';ctx.font=`400 ${13*dpr}px 'DM Mono',monospace`;ctx.fillText('KEEP THE LORE. KEEP YOUR DATA.',w-315*dpr,footerY);
    return Promise.resolve(c);
  }
  function drawCard(slide, yOffset, height, pair) {
    const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,pair[0]);g.addColorStop(.48,pair[1]);g.addColorStop(1,'#101012');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    ctx.globalAlpha=.1;for(let i=0;i<9;i++){ctx.beginPath();ctx.arc(w*.76,h*.36,(110+i*42)*dpr,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=2*dpr;ctx.stroke();}ctx.globalAlpha=1;
    ctx.fillStyle='#faf8f3';ctx.font=`700 ${38*dpr}px 'Space Grotesk',sans-serif`;ctx.fillText('TOK',70*dpr,105*dpr);ctx.fillStyle='#ff4b7c';ctx.fillText('WRAPPED',143*dpr,105*dpr);ctx.fillStyle='rgba(255,255,255,.55)';ctx.font=`500 ${14*dpr}px 'DM Mono',monospace`;ctx.fillText('2026',w-130*dpr,104*dpr);
    ctx.fillStyle='rgba(255,255,255,.75)';ctx.font=`500 ${16*dpr}px 'DM Mono',monospace`;wrapText(ctx,slide.kicker.toUpperCase(),70*dpr,h*.30,w-140*dpr,25*dpr);
    ctx.fillStyle='#fff';ctx.font=`700 ${Math.min(106*dpr,slide.display?.length>18?65*dpr:92*dpr)}px 'Space Grotesk',sans-serif`;wrapText(ctx,String(slide.display),70*dpr,h*.46,w-140*dpr,105*dpr);
    ctx.fillStyle='rgba(255,255,255,.82)';ctx.font=`400 ${24*dpr}px 'DM Sans',sans-serif`;wrapText(ctx,String(slide.description||''),70*dpr,h*.65,w-150*dpr,36*dpr,4);
    ctx.fillStyle='rgba(255,255,255,.55)';ctx.font=`500 ${14*dpr}px 'DM Mono',monospace`;wrapText(ctx,slide.stat||'TOKWRAPPED · 2026',70*dpr,h*.89,w-140*dpr,24*dpr);
    ctx.fillStyle='#fff';ctx.font=`700 ${19*dpr}px 'Space Grotesk',sans-serif`;ctx.fillText('TOK',70*dpr,h-62*dpr);ctx.fillStyle='#ff4b7c';ctx.fillText('WRAPPED',113*dpr,h-62*dpr);
    if(data.source==='demo'){ctx.fillStyle='rgba(255,255,255,.72)';ctx.font=`500 ${13*dpr}px 'DM Mono',monospace`;ctx.fillText('SAMPLE DATA',w-190*dpr,h-62*dpr);}
  }
  return document.fonts?.ready.then(()=>c) || Promise.resolve(c);
}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
function wrapText(ctx,text,x,y,maxWidth,lineHeight,maxLines=4){const words=text.split(' ');let line='',count=0;for(const word of words){const test=line+word+' ';if(ctx.measureText(test).width>maxWidth&&line){ctx.fillText(line.trim(),x,y+count*lineHeight);line=word+' ';count++;if(count>=maxLines)return;}else line=test;}if(line)ctx.fillText(line.trim(),x,y+count*lineHeight);}

createRoot(document.getElementById('root')).render(<App/>);
