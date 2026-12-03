"""python3 tools/stagegeo/unchunk.py out.json piece0.txt piece1.txt ...: join the pieces read from the page (get_page_text of SK.show(i);
each holds '<<SK i/n>>...<<END>>'), un-base64, gunzip -> out.json. Checks that every piece 0..n-1 is there."""
import sys, re, base64, gzip, json
out, files = sys.argv[1], sys.argv[2:]; parts = {}; total = None
for f in files:
    t = open(f, encoding='utf-8').read()
    for m in re.finditer(r'<<SK (\d+)/(\d+)>>([A-Za-z0-9+/=\s]*?)<<END>>', t):
        parts[int(m.group(1))] = re.sub(r'\s', '', m.group(3)); total = int(m.group(2))
missing = [i for i in range(total or 0) if i not in parts]
if not total or missing: sys.exit('missing pieces: %s' % missing)
data = json.loads(gzip.decompress(base64.b64decode(''.join(parts[i] for i in range(total)))))
json.dump(data, open(out, 'w')); print('ok: %d pieces -> %s' % (total, out))
