const SCRAPPER_BASE = 'https://scrapper.rivestream.app';
const THUMBNAIL_META_URL = 'https://data.vidsrc.sh/api.php';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const REQUEST_HEADERS = { Accept: 'application/json', 'User-Agent': USER_AGENT };
const PROVIDERS = [
  { id: 'apogee', label: 'Apogee', provider: 'Peak Prime' },
  { id: 'vanguard', label: 'Vanguard', provider: 'Peak Stellar' },
  { id: 'pulse', label: 'Pulse', provider: 'Peak Nexus' },
  { id: 'citadel', label: 'Citadel', provider: 'Peak Orbit' },
];
const LANGUAGE_CODES = { english:'en',hindi:'hi',tamil:'ta',telugu:'te',kannada:'kn',malayalam:'ml',bengali:'bn',marathi:'mr',punjabi:'pa',gujarati:'gu',urdu:'ur',arabic:'ar',french:'fr',spanish:'es',german:'de',italian:'it',portuguese:'pt',japanese:'ja',korean:'ko',chinese:'zh',russian:'ru' };
function languageCode(v){const k=String(v||'').trim().toLowerCase();return LANGUAGE_CODES[k]||k.slice(0,2)||'und';}
function parseDubLanguage(q){const m=String(q||'').match(/\|\s*([A-Za-z][A-Za-z .'-]*)\s*$/);if(!m)return null;const l=m[1].trim();return l&&l.toLowerCase()!=='hls'?l:null;}
function isValhallastream(u){try{return new URL(u).hostname.toLowerCase().endsWith('valhallastream.com');}catch{return false;}}
function mapCaption(c,provider){const url=String(c?.file||c?.url||'');if(!url)return null;const label=String(c?.label||c?.language||'Subtitles');return {url,lang:languageCode(c?.language||label),label,provider};}
function mapRiveSource(entry,pi,captions=[],thumbnailVtt=null){
  if(!entry||!entry.url)return null;
  const format=String(entry.format||'hls').toLowerCase();
  if(format!=='hls')return null;
  const url=String(entry.url);
  const dub=parseDubLanguage(entry.quality);
  const provider=pi.provider;
  const subtitles=captions.map(c=>mapCaption(c,provider)).filter(Boolean);
  const proxied=isValhallastream(url);
  // hscow and most rive CDNs send permissive CORS, so the browser can play
  // them directly. Valhalla stream URLs need Referer/Origin, so route those
  // through the scraper's own m3u8 proxy.
  const stream={name:`${pi.label}${dub?' - '+dub:''}`,title:`${pi.label}${dub?' - '+dub:''}`,url,quality:entry.quality||'HLS',provider,codec:'hls',adaptive:true,expiresIn:proxied?900:14400,proxy:proxied,headers:{'User-Agent':USER_AGENT}};
  if(dub){stream.dub=dub;stream.audioLang=languageCode(dub);}
  if(thumbnailVtt)stream.thumbnailVtt=thumbnailVtt;
  if(subtitles.length)stream.subtitles=subtitles;
  return stream;
}
async function fetchProvider(pi,tmdbId,type,season,episode){
  try{
    const params=new URLSearchParams({provider:pi.id,id:tmdbId,cb:Math.floor(Date.now()/300000)});
    if(type==='tv'){params.set('season',season||1);params.set('episode',episode||1);}
    const r=await fetch(`${SCRAPPER_BASE}/api/provider?${params}`,{headers:REQUEST_HEADERS,signal:AbortSignal.timeout(9000)});
    if(!r.ok)return null;
    const data=await r.json();
    return data?.data||null;
  }catch{return null;}
}
async function fetchThumbnailVtt(tmdbId,type){
  if(type!=='movie')return null;
  try{
    const r=await fetch(`${THUMBNAIL_META_URL}?type=movie&tmdb=${tmdbId}`,{headers:REQUEST_HEADERS,signal:AbortSignal.timeout(3000)});
    if(!r.ok)return null;
    const data=await r.json();
    const url=data?.thumbnails_url;
    return typeof url==='string'&&url.startsWith('http')?url:null;
  }catch{return null;}
}
export async function getRiveStreams(tmdbId,mediaType='movie',season=null,episode=null){
  const type=mediaType==='movie'?'movie':'tv';
  // Thumbnails are a nice-to-have; never let them delay the actual stream.
  const thumbPromise=fetchThumbnailVtt(tmdbId,type).catch(()=>null);

  const attempts=PROVIDERS.map(async (pi)=>{
    const data=await fetchProvider(pi,tmdbId,type,season,episode);
    if(!data||!Array.isArray(data.sources)||data.sources.length===0)throw new Error('empty');
    const captions=Array.isArray(data.captions)?data.captions:[];
    const streams=data.sources.map(e=>mapRiveSource(e,pi,captions,null)).filter(Boolean);
    if(streams.length===0)throw new Error('empty');
    return streams;
  });

  try{
    // First provider that actually returns sources wins; the others keep
    // running but no longer block the response.
    const streams=await Promise.any(attempts);
    const thumb=await Promise.race([thumbPromise,new Promise(r=>setTimeout(()=>r(null),400))]);
    if(thumb){for(const s of streams)s.thumbnailVtt=thumb;}
    return streams;
  }catch{return [];}
}
