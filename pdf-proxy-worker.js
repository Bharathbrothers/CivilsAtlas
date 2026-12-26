/**
 * CivilsAtlas — Optional Free Exact-Page PDF Proxy (Cloudflare Worker)
 * --------------------------------------------------------------------
 * Why this exists:
 *   Publisher sites (ForumIAS, NextIAS, VisionIAS, Vajiram, etc.) and Google
 *   Drive block browsers from streaming PDFs across origins (CORS) on static
 *   hosts like GitHub Pages. Deploying this single-file Worker on Cloudflare's
 *   free tier (100,000 requests/day) enables TRUE exact-page PDF.js viewing
 *   for BOTH publisher PDFs AND Google Drive answer booklets on GitHub Pages.
 *
 * 60-Second Setup (Free, No Card Required):
 *   1. Sign in at https://dash.cloudflare.com/
 *   2. Go to Workers & Pages -> Create -> Create Worker -> Deploy
 *   3. Click "Edit code", delete the starter code, paste THIS ENTIRE file,
 *      and click "Deploy".
 *   4. Copy your Worker URL (looks like: https://your-name.your-sub.workers.dev)
 *   5. Open your CivilsAtlas GitHub Pages site -> Menu -> Save & Sync Progress
 *      -> paste the Worker URL into "Exact-Page PDF Proxy URL" -> Save.
 *
 * Security:
 *   - Strict hostname allowlist (no open proxy / SSRF).
 *   - Allows only https: / http: targets and re-validates redirects.
 *   - Zero cookies, zero API keys, zero data stored.
 *   - Optional: set ALLOWED_ORIGIN below to "https://YOURUSER.github.io" to
 *     restrict usage strictly to your own GitHub Pages site.
 */

const ALLOWED_ORIGIN = '*'; // Optional: change to 'https://bharathbrothers.github.io'

const ALLOWED_PDF_HOSTS = new Set([
  "academy.forumias.com",
  "admin.shubhraviraj.in",
  "assets.zyrosite.com",
  "cdn.visionias.in",
  "cdnstatic.nextias.com",
  "d2bps9p1kiy4ka.cloudfront.net",
  "diasindia.com",
  "doc-00-00-docs.googleusercontent.com",
  "drive.google.com",
  "drive.usercontent.google.com",
  "forumias.com",
  "iasgyan.sgp1.digitaloceanspaces.com",
  "iasparliament.in-maa-1.linodeobjects.com",
  "ims4maths.com",
  "next-ias-appsquadz.s3.ap-south-1.amazonaws.com",
  "next-ias-cf.nextias.com",
  "s3-us-west-2.amazonaws.com",
  "sleepyclasses.com",
  "spmiasacademy.com",
  "storage.sleepyclasses.com",
  "successclap.in",
  "vajiramias.sgp1.cdn.digitaloceanspaces.com",
  "vishnuias.com",
  "visionias.in",
  "www.defactolaw.in",
  "www.drishtiias.com",
  "www.iasgyan.in",
  "www.insightsonindia.com",
  "www.lawxpertsmv.com",
  "www.nextias.com",
  "www.shankariasparliament.com",
  "www.visionias.in"
]);

function isAllowedHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (ALLOWED_PDF_HOSTS.has(h)) return true;
  if (h.endsWith('.googleusercontent.com')) return true;
  return false;
}

function corsHeaders(extra) {
  return Object.assign(
    {
      'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Range, If-Range, Content-Type',
      'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, Content-Type',
    },
    extra || {},
  );
}

function jsonError(status, error, message) {
  return new Response(JSON.stringify({ error, message }), {
    status,
    headers: corsHeaders({ 'Content-Type': 'application/json; charset=utf-8' }),
  });
}

function extractDriveFileId(rawUrl) {
  const m =
    rawUrl.match(/drive\.google\.com\/file\/d\/([^/?#]+)/i) ||
    rawUrl.match(/drive\.google\.com\/open\?id=([^&#]+)/i) ||
    rawUrl.match(/drive\.google\.com\/uc\?(?:.*&)?id=([^&#]+)/i);
  return m ? decodeURIComponent(m[1]) : null;
}

async function resolveDriveFetch(fileId, rangeHeader, userAgent) {
  const baseHeaders = { 'User-Agent': userAgent };
  if (rangeHeader) baseHeaders['Range'] = rangeHeader;

  const directUrl = 'https://drive.usercontent.google.com/download?id=' + encodeURIComponent(fileId) + '&export=download&confirm=t';
  let resp = await fetch(directUrl, { headers: baseHeaders, redirect: 'follow' });
  const ct = (resp.headers.get('content-type') || '').toLowerCase();

  if (ct.includes('text/html')) {
    const html = await resp.text();
    const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/i);
    if (uuidMatch) {
      const retryUrl = directUrl + '&uuid=' + encodeURIComponent(uuidMatch[1]);
      resp = await fetch(retryUrl, { headers: baseHeaders, redirect: 'follow' });
    } else {
      return new Response(html, { status: 422, headers: { 'Content-Type': 'text/html' } });
    }
  }
  return resp;
}

async function fetchValidated(rawTarget, rangeHeader, method) {
  let parsed;
  try {
    parsed = new URL(rawTarget);
  } catch {
    return jsonError(400, 'invalid_url', 'Invalid PDF URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return jsonError(400, 'invalid_protocol', 'Only HTTP/HTTPS URLs are allowed.');
  }
  if (!isAllowedHost(parsed.hostname)) {
    return jsonError(403, 'host_not_allowed', 'Host ' + parsed.hostname + ' is not on the allowlist.');
  }

  const userAgent = 'Mozilla/5.0 (compatible; CivilsAtlas-PdfProxy/1.0)';
  const driveId = extractDriveFileId(parsed.href);
  const isVision = /(^|\.)visionias\.in$/i.test(parsed.hostname);

  const reqHeaders = { 'User-Agent': userAgent };
  if (isVision) reqHeaders['Referer'] = 'https://visionias.in/resources/toppers-answer-copy/';
  if (rangeHeader) reqHeaders['Range'] = rangeHeader;

  const upstream = driveId
    ? await resolveDriveFetch(driveId, rangeHeader, userAgent)
    : await fetch(parsed.href, { method: method === 'HEAD' ? 'HEAD' : 'GET', headers: reqHeaders, redirect: 'follow' });

  if (upstream.url) {
    try {
      const finalParsed = new URL(upstream.url);
      if ((finalParsed.protocol !== 'https:' && finalParsed.protocol !== 'http:') || !isAllowedHost(finalParsed.hostname)) {
        return jsonError(403, 'redirect_blocked', 'PDF redirected to a host outside the allowlist.');
      }
    } catch {
      return jsonError(403, 'redirect_blocked', 'Invalid redirect destination.');
    }
  }

  if (!upstream.ok && upstream.status !== 206) {
    return jsonError(upstream.status === 403 ? 403 : 502, 'upstream_' + upstream.status, 'Upstream returned HTTP ' + upstream.status);
  }

  const ct = (upstream.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) {
    return jsonError(422, 'not_pdf', 'Upstream returned an HTML page instead of a PDF file.');
  }

  const outHeaders = corsHeaders({
    'Content-Type': 'application/pdf',
    'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
    'Cache-Control': 'public, max-age=3600',
  });
  const cl = upstream.headers.get('content-length');
  if (cl) outHeaders['Content-Length'] = cl;
  const cr = upstream.headers.get('content-range');
  if (cr) outHeaders['Content-Range'] = cr;

  return new Response(method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    headers: outHeaders,
  });
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonError(405, 'method_not_allowed', 'Only GET, HEAD, and OPTIONS are allowed.');
    }

    const reqUrl = new URL(request.url);
    if (reqUrl.pathname === '/health' || reqUrl.pathname === '/') {
      const target = reqUrl.searchParams.get('url');
      if (!target) {
        return new Response(JSON.stringify({ ok: true, service: 'CivilsAtlas PDF Proxy' }), {
          status: 200,
          headers: corsHeaders({ 'Content-Type': 'application/json; charset=utf-8' }),
        });
      }
    }

    const target = reqUrl.searchParams.get('url') || '';
    if (!target) {
      return jsonError(400, 'missing_url', 'Pass ?url=<encoded-pdf-url>.');
    }

    try {
      return await fetchValidated(target, request.headers.get('Range'), request.method);
    } catch (err) {
      return jsonError(502, 'proxy_error', 'Failed to fetch PDF: ' + String(err && err.message ? err.message : err));
    }
  },
};
