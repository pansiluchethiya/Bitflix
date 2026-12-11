import { error } from '@sveltejs/kit';

const PROXY_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
};

function rewrite(masterUrl, text, baseOrigin) {
  // Rewrite relative and absolute URIs in an HLS playlist to go through the proxy.
  return text.replace(/^\s*(?:[^#\s][^\s]*|URI="[^"]+")\s*$/gm, (line) => {
    const m = line.match(/(?:URI=")([^"]+)(")/);
    let uri;
    if (m) uri = m[1];
    else {
      const t = line.trim();
      if (!t || t.startsWith('#')) return line;
      uri = t;
    }
    if (/^(https?:)?\/\//i.test(uri) || uri.startsWith('/')) {
      let abs;
      try { abs = new URL(uri, masterUrl).href; } catch { return line; }
      const proxied = `${baseOrigin}/m3u8-proxy?url=${encodeURIComponent(abs)}`;
      if (m) return line.replace(m[1], proxied);
      return proxied;
    }
    return line;
  });
}

export async function GET({ url, request }) {
  const target = url.searchParams.get('url');
  if (!target) return error(400, 'missing url');
  let upstream;
  try {
    const base = url;
    const origin = `${base.origin}`;
    const targetUrl = new URL(target);
    const upstreamHeaders = { ...PROXY_HEADERS };
    // Some wrappers gate on a matching Origin/Referer; send them only where
    // the upstream actually needs them so other CDNs keep working as-is.
    if (targetUrl.hostname.toLowerCase().endsWith('valhallastream.com')) {
      upstreamHeaders.Origin = targetUrl.origin;
      upstreamHeaders.Referer = `${targetUrl.origin}/`;
    }
    const range = request?.headers?.get('range');
    if (range) upstreamHeaders.Range = range;
    upstream = await fetch(target, { headers: upstreamHeaders, redirect: 'follow' });
    const ct = upstream.headers.get('content-type') || '';
    const body = await upstream.arrayBuffer();
    const isPlaylist = ct.includes('mpegurl') || /\.m3u8(\?|$)/i.test(target) || body.byteLength < 64_000 && new TextDecoder().decode(body).trimStart().startsWith('#EXTM3U');
    if (isPlaylist) {
      const text = new TextDecoder().decode(body);
      const rewritten = rewrite(target, text, origin);
      return new Response(rewritten, {
        status: 200,
        headers: { 'content-type': 'application/vnd.apple.mpegurl', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }
      });
    }
    const headers = { 'content-type': ct || 'application/octet-stream', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' };
    if (upstream.headers.get('content-range')) headers['content-range'] = upstream.headers.get('content-range');
    if (upstream.headers.get('accept-ranges')) headers['accept-ranges'] = upstream.headers.get('accept-ranges');
    if (upstream.headers.get('content-length')) headers['content-length'] = upstream.headers.get('content-length');
    return new Response(body, { status: upstream.status, headers });
  } catch (e) {
    console.error('m3u8-proxy error', e);
    return error(502, 'upstream fetch failed');
  }
}