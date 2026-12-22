#!/usr/bin/env python3
# (step 108) THE CO-DRIVER'S VOICE: every pace note of every stage spoken once by Kokoro (an open speech model, Apache 2.0, voice bm_lewis),
# checked by listening back with Whisper, put into one MP3 -> src/codriver_data.js. Run again after adding a stage (test/codriver108 fails
# when a note has no clip).
#   node tools/codriver_phrases.mjs > /tmp/phrases.json
#   pip install sherpa-onnx==1.10.46 numpy scipy; ffmpeg; in <models>: kokoro-en-v0_19 and sherpa-onnx-whisper-small.en, both from
#   github.com/k2-fsa/sherpa-onnx/releases (tts-models, asr-models)
#   python3 tools/codriver.py <models dir> /tmp/phrases.json src/codriver_data.js
import sys, json, re, base64, subprocess, os
import numpy as np, sherpa_onnx
from scipy.signal import butter, sosfilt, resample_poly
M, PH, OUT = sys.argv[1:4]
VOICE = int(os.environ.get('VOICE', 10)); SPEED = float(os.environ.get('SPEED', 1.3))
d = M + '/kokoro-en-v0_19/'
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=d + 'model.onnx', voices=d + 'voices.bin', tokens=d + 'tokens.txt', data_dir=d + 'espeak-ng-data'), num_threads=2), max_num_sentences=1))
w = M + '/sherpa-onnx-whisper-small.en/small.en-'
asr = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=w + 'encoder.int8.onnx', decoder=w + 'decoder.int8.onnx', tokens=w + 'tokens.txt', num_threads=2)
NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six']
GAPS = {'into': 'into', 'and': 'and', '50': 'fifty', '100': 'one hundred', '150': 'one fifty', '200': 'two hundred', '250': 'two fifty', '300': 'three hundred'}
def spoken(t): return re.sub(r'\b([1-6])\b', lambda m: NUM[int(m[1])], t)
def variants(t):
    s = 'over crest' if t == 'crest' else spoken(t); c = re.sub(r' (long|tightens|opens|don\'t cut)', r', \1', s); k = re.sub(r'^caution ', 'caution, ', c)
    out = []
    for q in (k, c, s):
        for v in (q[0].upper() + q[1:] + '.', q[0].upper() + q[1:] + '!', q):
            if v not in out: out.append(v)
    return out
def trim(x, sr):
    n = int(sr * .01); e = np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same')); on = np.where(e > max(.003, .012 * e.max()))[0]
    a, b = max(0, on[0] - int(.015 * sr)), min(len(x), on[-1] + int(.07 * sr)); y = x[a:b].copy(); f = int(.006 * sr); y[:f] *= np.linspace(0, 1, f); y[-3 * f:] *= np.linspace(1, 0, 3 * f); return y
def tight(x, sr, keep=.07): # the pauses inside a call cut to 70 ms
    n = int(sr * .01); e = np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same')); q = e < max(.003, .015 * e.max()); out = []; i = 0
    while i < len(x):
        if q[i]:
            j = i
            while j < len(x) and q[j]: j += 1
            k = int(keep * sr)
            if j - i > k: out.append(x[i:i + k // 2]); out.append(x[j - k // 2:j])
            else: out.append(x[i:j])
            i = j
        else:
            j = i
            while j < len(x) and not q[j]: j += 1
            out.append(x[i:j]); i = j
    return np.concatenate(out)
def intercom(x, sr): # the sound of a helmet intercom: no lows, a presence lift, a little saturation, even loudness
    y = sosfilt(butter(2, [260, 6500], 'bandpass', fs=sr, output='sos'), x); y = y + .6 * sosfilt(butter(1, [1600, 4200], 'bandpass', fs=sr, output='sos'), y)
    y = np.tanh(y / (np.sqrt(np.mean(y * y)) + 1e-9) * .28 * 1.6); return y / np.abs(y).max() * .86
def norm(t):
    t = t.lower().replace('’', "'"); t = re.sub(r'[^a-z0-9\' ]', ' ', t)
    for a, b in (('fifty', '50'), ('one hundred', '100'), ('one 50', '150'), ('two hundred', '200'), ('two 50', '250'), ('three hundred', '300'), ('over crest', 'overcrest')): t = t.replace(a, b)
    for i in range(1, 7): t = re.sub(rf'\b{NUM[i]}\b', str(i), t)
    for a, b in ((r'\bhair pin\b', 'hairpin'), (r'\btitans\b|\btighten\b|\btightness\b|\btighten s\b', 'tightens'), (r'\bdo not\b|\bdont\b', "don't"), (r'\bfour\b|\bfor\b', '4'), (r'\bto\b|\btoo\b', '2'), (r'\bwrite\b', 'right'), (r'\bopen\b', 'opens'), (r'\bcrests\b', 'crest'), (r'\bwon\b', '1')): t = re.sub(a, b, t)
    return re.sub(r'\s+', ' ', t).strip()
def hear(x, sr):
    y = resample_poly(np.concatenate([np.zeros(int(sr * .4)), x, np.zeros(int(sr * .6))]), 2, 3).astype(np.float32); s = asr.create_stream(); s.accept_waveform(16000, y); asr.decode_stream(s); return s.result.text
import pickle
CF = M + '/codriver_cache.pkl'; C = pickle.load(open(CF, 'rb')) if os.path.exists(CF) else {} # (the clips that were heard back right are kept)
P = json.load(open(PH)); clips, bad = {}, []; sr = 24000
for t in P + ['~' + g for g in GAPS]:
    if (t, VOICE, SPEED) in C: clips[t] = C[(t, VOICE, SPEED)]; continue
    want = norm(GAPS[t[1:]]) if t[0] == '~' else norm('over crest' if t == 'crest' else t); best = None
    for v in (variants(GAPS[t[1:]]) if t[0] == '~' else variants(t)):
        for sp in (SPEED, SPEED * .9, SPEED * .8) + ((1.0, .9, .8) if ' ' not in t or 'big crest right 5' in t else ()):
            a = tts.generate(v, sid=VOICE, speed=sp); sr = a.sample_rate; x = intercom(tight(trim(np.array(a.samples, dtype=np.float64), sr), sr), sr); h = norm(hear(x, sr)); ok = h == want
            if best is None or (ok and not best[1]): best = (x, ok, h)
            if ok: break
        if best[1]: break
    clips[t] = best[0]
    if not best[1]: bad.append((t, best[2]))
    else: C[(t, VOICE, SPEED)] = best[0]; pickle.dump(C, open(CF, 'wb'))
print(len(clips), 'clips, not heard back exactly:', len(bad)); [print('  ', b) for b in bad]
gap = np.zeros(int(sr * .12)); at = len(gap); parts = [gap]; tab = {}
for t, x in clips.items(): tab[t] = [round(at / sr, 3), round(len(x) / sr, 3)]; parts += [x, gap]; at += len(x) + len(gap)
pcm = (np.clip(np.concatenate(parts), -1, 1) * 32767).astype('<i2').tobytes()
mp3 = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '24000', '-b:a', '40k', '-f', 'mp3', '-write_xing', '1', '-'], input=pcm, stdout=subprocess.PIPE, check=True).stdout
open(OUT, 'w').write("// made by tools/codriver.py: the co-driver's calls (Kokoro-82M, Apache 2.0) in one MP3 and where each one is: text -> [start, length] in seconds ('~' = the gap)\nexport const CALLS = " + json.dumps(tab, separators=(',', ':')) + ";\nexport const CALLS_MP3 = '" + base64.b64encode(mp3).decode() + "';\n")
print(round(at / sr, 1), 's', len(mp3) // 1024, 'KB mp3')
