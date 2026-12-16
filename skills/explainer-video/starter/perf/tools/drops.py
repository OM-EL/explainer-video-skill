"""Where viewers leave, in words.

    python3 -I perf/tools/drops.py <slug> <retention.json>      (run from the project root)

<retention.json> is a list of [seconds, percent_still_watching] points read off the Studio
retention chart (hub_engagement → "Moments clés de la rétention d'audience", once Studio has
processed it, up to 2 days after posting). Prints the steepest 2-second drops with the words being
spoken at that moment, and how many viewers are left at the reel's answer line (perf/reels.json).
"""
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def main(slug, path, top=6, win=2.0):
    pts = sorted((float(t), float(p)) for t, p in json.load(open(path)))
    W = json.load(open(os.path.join(ROOT, 'reels', slug, 'words.json')))['words']
    reel = next((r for r in json.load(open(os.path.join(ROOT, 'perf', 'reels.json')))['reels'] if r['slug'] == slug), {})

    def at(t):
        prev = pts[0]
        for q in pts:
            if q[0] >= t:
                if q[0] == prev[0]:
                    return q[1]
                return prev[1] + (q[1] - prev[1]) * (t - prev[0]) / (q[0] - prev[0])
            prev = q
        return pts[-1][1]

    end = pts[-1][0]
    drops, t = [], pts[0][0]
    while t + win <= end:
        drops.append((at(t) - at(t + win), t))
        t += 0.5
    drops.sort(reverse=True)
    picked = []
    for d, t in drops:
        if all(abs(t - u) >= win * 2 for _, u in picked):
            picked.append((d, t))
        if len(picked) == top:
            break
    print(f'# {slug}: steepest {win:.0f}-s drops')
    for d, t in sorted(picked, key=lambda x: x[1]):
        said = ' '.join(x['text'] for x in W if t - 1 <= x['t0'] <= t + win)
        print(f'{t:6.1f}s  -{d:4.1f} pts  ({at(t):.0f}% → {at(t + win):.0f}%)  "{said}"')
    a = reel.get('answer_s')
    if a:
        print(f'\nAt the answer line ({a:.1f}s) {at(a):.0f}% are still watching; 5 s later {at(a + 5):.0f}%; '
              f'the 5 s before it lost {at(a - 5) - at(a):.1f} pts, the 5 s after it {at(a) - at(a + 5):.1f} pts.')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
