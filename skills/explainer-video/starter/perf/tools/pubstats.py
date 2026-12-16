"""Public YouTube numbers for your Shorts when YouTube Studio is unavailable (signed out, or no access).

  python3 -I perf/tools/pubstats.py perf/snapshots/public/<YYYY-MM-DDTHHMM>.json [--channel @yourhandle] [video ids...]
  (no ids: every yt.id in perf/reels.json)

Reads, from public pages through curl: views (playerMicroformatRenderer.viewCount), likes, publish date, length,
the first page of top comments (youtubei/v1/browse continuation) and the channel's subscriber text. No sign-in,
nothing personal sent. You lose what only Studio has: stayed %, % viewed, shares, retention curves, traffic
sources and per-video subscribers, so a public reading can only rank videos by views, likes and comments.
Write it under perf/snapshots/public/, never next to the Studio snapshots: the report treats those as complete.
Page layouts change: if a field comes back empty for every video, the parser needs updating, not the videos.
"""
import json, re, sys, urllib.request, datetime, time
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
HDR = {"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9", "Cookie": "SOCS=CAI; CONSENT=YES+cb"}
import subprocess
def get(url, data=None, extra=None):
    h = dict(HDR); h.update(extra or {})
    cmd = ["curl", "-s", "-L", "--max-time", "30"]
    for k, v in h.items(): cmd += ["-H", f"{k}: {v}"]
    if data is not None: cmd += ["--data-binary", "@-"]
    cmd.append(url)
    return subprocess.run(cmd, input=data, capture_output=True).stdout.decode('utf-8', 'replace')
def initial(html, name):
    m = re.search(r'%s\s*=\s*\{' % name, html)
    if not m: return None
    try:
        return json.JSONDecoder().raw_decode(html, m.end() - 1)[0]
    except Exception:
        return None
def walk(o, key):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == key: yield v
            yield from walk(v, key)
    elif isinstance(o, list):
        for v in o: yield from walk(v, key)
def comments(vid, html):
    key = re.search(r'"INNERTUBE_API_KEY":"([^"]+)"', html)
    ver = re.search(r'"INNERTUBE_CLIENT_VERSION":"([^"]+)"', html)
    if not (key and ver): return None, []
    toks = []
    for t in re.findall(r'"continuationCommand":\{"token":"([^"]+)"', html):
        if t not in toks: toks.append(t)
    out = []; count = None
    ctx = {"context": {"client": {"clientName": "WEB", "clientVersion": ver.group(1), "hl": "en", "gl": "US"}}}
    for t in toks[:6]:
        body = dict(ctx); body["continuation"] = t
        try:
            r = json.loads(get("https://www.youtube.com/youtubei/v1/browse?key=" + key.group(1), json.dumps(body).encode(), {"Content-Type": "application/json"}))
        except Exception as e:
            continue
        for c in walk(r, 'commentEntityPayload'):
            p = c.get('properties', {}); a = c.get('author', {}); tb = c.get('toolbar', {})
            out.append({"author": a.get('displayName'), "text": (p.get('content') or {}).get('content'), "published": p.get('publishedTime'), "likes": tb.get('likeCountNotliked'), "replies": tb.get('replyCount'), "is_reply": '.' in (p.get('commentId') or '')})
        for h in walk(r, 'commentsHeaderRenderer'):
            ct = h.get('countText', {})
            count = ''.join(x.get('text', '') for x in ct.get('runs', [])) or count
        if out: break
    return count, out
argv = sys.argv[1:]
if not argv or argv[0].startswith('-'):
    sys.exit(__doc__)
out_path = argv.pop(0)
channel = None
if '--channel' in argv:
    i = argv.index('--channel'); channel = argv[i + 1]; del argv[i:i + 2]
ids = argv
if not ids:
    import os
    here = os.path.dirname(os.path.abspath(__file__))
    reels = json.load(open(os.path.join(here, '..', 'reels.json'))).get('reels', [])
    ids = [r['yt']['id'] for r in reels if (r.get('yt') or {}).get('id')]
    if not ids: sys.exit('no video ids given and none in perf/reels.json (yt.id)')
res = []
for vid in ids:
    try:
        html = get("https://www.youtube.com/shorts/" + vid)
    except Exception as e:
        res.append({"id": vid, "error": str(e)}); continue
    pr = initial(html, 'ytInitialPlayerResponse') or {}
    vd = pr.get('videoDetails', {}); mf = (pr.get('microformat') or {}).get('playerMicroformatRenderer', {})
    lk = re.search(r'"likeCount":"?(\d+)', html)
    ccount, cms = comments(vid, html)
    res.append({"id": vid, "title": vd.get('title'), "views": int(vd.get('viewCount') or mf.get('viewCount') or 0), "likes": int(lk.group(1)) if lk else None,
                "publish": mf.get('publishDate'), "length_s": int(vd.get('lengthSeconds') or 0), "comments_count_text": ccount, "comments": cms})
    time.sleep(0.6)
subs = None
if channel:
    handle = channel if channel.startswith('http') else 'https://www.youtube.com/' + (channel if channel.startswith('@') else '@' + channel)
    m = re.search(r'"(\d[\d,.]*\s*[KM]?\s*subscribers?)"', get(handle))
    subs = m.group(1) if m else None
out = {"fetched_at": datetime.datetime.now().astimezone().isoformat(timespec='seconds'), "source": "public YouTube pages (signed out); Studio unavailable", "channel_subscribers_text": subs, "videos": res}
import os
os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
json.dump(out, open(out_path, 'w'), indent=1, ensure_ascii=False)
for v in res: print(v.get('views'), v.get('likes'), v.get('comments_count_text'), len(v.get('comments', [])), v.get('publish'), (v.get('title') or '')[:60])
print(out['channel_subscribers_text'])
