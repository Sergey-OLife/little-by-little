"""Render local British MP3 clips from a kind<TAB>id<TAB>text manifest."""
import argparse
import json
from pathlib import Path
import re
import time

import lameenc
import numpy as np
import onnxruntime as ort
from piper import PiperVoice, SynthesisConfig
from piper.config import PiperConfig
from piper.voice import ESPEAK_DATA_DIR

DEFAULT_MODEL = Path(__file__).parent / 'tts-models' / 'cori-medium.onnx'
COMPONENT = re.compile(r'[a-zA-Z0-9][a-zA-Z0-9_-]*')

def read_jobs(manifest, output):
    jobs = {}
    for number, row in enumerate(manifest.read_text(encoding='utf-8').splitlines(), 1):
        if not row.strip():
            continue
        fields = row.split('\t')
        if len(fields) != 3:
            raise ValueError(f'Expected three fields on line {number}')
        kind, clip_id, text = fields
        if not COMPONENT.fullmatch(kind) or not COMPONENT.fullmatch(clip_id) or not text.strip():
            raise ValueError(f'Invalid clip or empty text on line {number}')
        target = output / kind / f'{clip_id}.mp3'
        if target in jobs:
            raise ValueError(f'Duplicate destination on line {number}: {target}')
        jobs[target] = kind, text
    return jobs

def load_voice(model):
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    options.add_session_config_entry('session.intra_op.allow_spinning', '0')
    options.add_session_config_entry('session.set_denormal_as_zero', '1')
    session = ort.InferenceSession(str(model), sess_options=options, providers=['CPUExecutionProvider'])
    config = PiperConfig.from_dict(json.loads(model.with_suffix('.onnx.json').read_text(encoding='utf-8')))
    return PiperVoice(
        session=session,
        config=config,
        espeak_data_dir=ESPEAK_DATA_DIR,
        download_dir=model.parent,
    )

def encode_audio(voice, text, synthesis):
    sample_rate = voice.config.sample_rate
    spoken = [chunk.audio_int16_array.astype('<i2', copy=False) for chunk in voice.synthesize(text, syn_config=synthesis)]
    if not spoken:
        raise ValueError('The model returned no audio')
    pcm = np.concatenate([np.zeros(750, dtype='<i2'), *spoken, np.zeros(1350, dtype='<i2')])
    if np.abs(pcm.astype(np.int32)).max() <= 1000:
        raise ValueError('The model returned inaudible audio')
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(32)
    encoder.set_in_sample_rate(sample_rate)
    encoder.set_out_sample_rate(sample_rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    mp3 = encoder.encode(pcm.tobytes()) + encoder.flush()
    if len(mp3) <= 1000:
        raise ValueError('The encoded clip is unexpectedly short')
    return mp3

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--model', type=Path, default=DEFAULT_MODEL)
    parser.add_argument('--limit', type=int, help='Maximum number of new clips for a small check')
    args = parser.parse_args()
    jobs = read_jobs(args.manifest, args.output)
    voice = load_voice(args.model)
    words = SynthesisConfig(length_scale=1.12, noise_scale=0.54, noise_w_scale=0.60, volume=0.82)
    phrases = SynthesisConfig(length_scale=1.07, noise_scale=0.54, noise_w_scale=0.60, volume=0.82)
    start = time.monotonic()
    rendered = 0
    skipped = 0
    for path, (kind, text) in jobs.items():
        if args.limit is not None and rendered >= args.limit:
            break
        if path.is_file() and path.stat().st_size > 1000:
            skipped += 1
            continue
        try:
            mp3 = encode_audio(voice, text, words if kind == 'word' else phrases)
        except ValueError as error:
            raise ValueError(f'{kind}/{path.stem}: {error}') from error
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix('.partial')
        tmp.write_bytes(mp3)
        tmp.replace(path)
        rendered += 1
        if rendered % 100 == 0:
            print(f'{rendered} new clips in {time.monotonic() - start:.1f}s', flush=True)
    print(f'{rendered} new clips, {skipped} already present, {time.monotonic() - start:.1f}s', flush=True)

if __name__ == '__main__':
    main()
