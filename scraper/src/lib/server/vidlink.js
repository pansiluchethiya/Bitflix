const VIDLINK_HEADERS = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36', 'Referer': 'https://vidlink.pro' };
function qualityToNumber(q){if(q==='4k')return 2160;if(q==='Auto'||q==='unknown')return 0;const p=parseInt(q,10);return isNaN(p)?0:p;}
function qualityLabel(q){if(q==='4k')return '4K';if(q==='Auto'||q==='unknown')return 'Auto';return `${q}p`;}
export async function getVidlinkStreams(tmdbId, mediaType='movie', seasonNum=null, episodeNum=null) {
  try {
    const encRes = await fetch(`https://enc-dec.app/api/enc-vidlink?text=${encodeURIComponent(String(tmdbId))}`, { signal: AbortSignal.timeout(8000) });
    const encData = await encRes.json();
    const encodedTmdb = encData?.result;
    if (!encodedTmdb) return [];
    const apiUrl = mediaType === 'tv' ? `https://vidlink.pro/api/b/tv/${encodedTmdb}/${seasonNum}/${episodeNum}?multiLang=0` : `https://vidlink.pro/api/b/movie/${encodedTmdb}?multiLang=0`;
    const apiRes = await fetch(apiUrl, { headers: VIDLINK_HEADERS, signal: AbortSignal.timeout(8000) });
    const apiData = await apiRes.json();
    const streamData = apiData?.stream;
    if (!streamData || !streamData.qualities) return [];
    const streams = Object.entries(streamData.qualities)
      .filter(([,e]) => e && e.url)
      .sort((a,b) => qualityToNumber(b[0]) - qualityToNumber(a[0]))
      .map(([q, e]) => ({ name:'Vidlink', title:`Vidlink - ${qualityLabel(q)}`, url:e.url, quality:q, provider:'vidlink', headers:{'Referer':'https://vidlink.pro'} }));
    return streams;
  } catch { return []; }
}
