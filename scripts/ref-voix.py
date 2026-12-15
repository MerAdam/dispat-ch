# Référence : Piper officiel (Python) sur les mêmes phrases, locuteur 3, sans bruit.
import json, sys, numpy as np
from piper import PiperVoice
from piper.config import SynthesisConfig
PHRASES = ['Bonjour, il y a un accident devant chez moi, venez vite.', "C'est au septante-deux, route de Chêne, à Genève.", 'Allô, vite !']
v = PiperVoice.load(sys.argv[1])
ids = []
for t in PHRASES:
    ph = v.phonemize(t)
    ids.append([i for s in ph for i in v.phonemes_to_ids(s)])
cfg = SynthesisConfig(speaker_id=3, noise_scale=0.0, noise_w_scale=0.0, length_scale=None)
pcm = np.concatenate([c.audio_float_array for c in v.synthesize(PHRASES[1], syn_config=cfg)])
json.dump({'ids': ids, 'pcm': pcm[:40000].tolist()}, open('ref.json', 'w'))
print('espeak voice', v.config.espeak_voice, 'ids', [len(i) for i in ids])
