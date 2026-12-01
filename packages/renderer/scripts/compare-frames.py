#!/usr/bin/env python3
"""
Fidélité : compare deux rendus du même extrait, image par image.

    python3 compare-frames.py reference.mp4 candidat.mp4 [--n 6] [--seuil 0.98]
                              [--json sortie.json] [--diffs dossier/]

Un rendu rapide mais différent ne compte pas. Le GPU ne produit pas
nécessairement les mêmes pixels que SwiftShader : filtrage de textures,
ordre de rastérisation et précision des ombres diffèrent. On mesure donc
l'écart au lieu de le supposer nul.

SSIM est implémenté ici parce qu'ImageMagick 6 ne le propose pas
(`compare -metric SSIM` → « unrecognized metric type »). Implémentation
classique : fenêtre glissante 8x8, moyenne sur l'image, canal luminance.
"""
import argparse, json, subprocess, sys, tempfile
from pathlib import Path

import numpy as np
from PIL import Image

C1 = (0.01 * 255) ** 2
C2 = (0.03 * 255) ** 2


def duration(path):
    out = subprocess.run(
        ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
         '-of', 'default=nw=1:nk=1', str(path)],
        capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


def grab(path, t, dest):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{t:.3f}',
                    '-i', str(path), '-frames:v', '1', str(dest)], check=True)
    return Image.open(dest).convert('RGB')


def ssim(a, b, win=8):
    """SSIM moyen sur la luminance, fenêtres 8x8 non chevauchantes."""
    ya = np.asarray(a.convert('L'), dtype=np.float64)
    yb = np.asarray(b.convert('L'), dtype=np.float64)
    h, w = (min(ya.shape[0], yb.shape[0]) // win) * win, (min(ya.shape[1], yb.shape[1]) // win) * win
    ya, yb = ya[:h, :w], yb[:h, :w]
    # (blocs, win, win) → statistiques par bloc, sans boucle Python.
    sa = ya.reshape(h // win, win, w // win, win).transpose(0, 2, 1, 3).reshape(-1, win * win)
    sb = yb.reshape(h // win, win, w // win, win).transpose(0, 2, 1, 3).reshape(-1, win * win)
    ma, mb = sa.mean(1), sb.mean(1)
    va, vb = sa.var(1), sb.var(1)
    cov = ((sa - ma[:, None]) * (sb - mb[:, None])).mean(1)
    num = (2 * ma * mb + C1) * (2 * cov + C2)
    den = (ma ** 2 + mb ** 2 + C1) * (va + vb + C2)
    return float(np.mean(num / den))


def pixel_diff(a, b):
    """Part des pixels dont un canal s'écarte de plus de 2 niveaux sur 255."""
    xa = np.asarray(a, dtype=np.int16)
    xb = np.asarray(b, dtype=np.int16)
    h, w = min(xa.shape[0], xb.shape[0]), min(xa.shape[1], xb.shape[1])
    d = np.abs(xa[:h, :w] - xb[:h, :w]).max(axis=2)
    return float((d > 2).mean()), int(d.max())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('reference'); ap.add_argument('candidat')
    ap.add_argument('--n', type=int, default=6)
    ap.add_argument('--seuil', type=float, default=0.98)
    ap.add_argument('--json'); ap.add_argument('--diffs')
    a = ap.parse_args()

    ref, cand = Path(a.reference), Path(a.candidat)
    for p in (ref, cand):
        if not p.exists():
            sys.exit(f'introuvable : {p}')

    d = min(duration(ref), duration(cand))
    # Points également répartis, en évitant la toute première et la dernière
    # image (encodage et fondus y diffèrent pour des raisons sans rapport).
    times = [d * (i + 1) / (a.n + 1) for i in range(a.n)]

    if a.diffs:
        Path(a.diffs).mkdir(parents=True, exist_ok=True)

    rows = []
    with tempfile.TemporaryDirectory() as tmp:
        for i, t in enumerate(times):
            ia = grab(ref, t, Path(tmp) / f'r{i}.png')
            ib = grab(cand, t, Path(tmp) / f'c{i}.png')
            s = ssim(ia, ib)
            frac, worst = pixel_diff(ia, ib)
            rows.append({'t': round(t, 3), 'ssim': round(s, 5),
                         'pixelsDifferents': round(frac, 5), 'ecartMax': worst})
            if a.diffs:
                ha, hb = np.asarray(ia, np.int16), np.asarray(ib, np.int16)
                h, w = min(ha.shape[0], hb.shape[0]), min(ha.shape[1], hb.shape[1])
                amp = np.clip(np.abs(ha[:h, :w] - hb[:h, :w]) * 8, 0, 255).astype(np.uint8)
                Image.fromarray(amp).save(Path(a.diffs) / f'diff_{i}_t{t:.2f}.png')
            print(f'  t={t:6.2f}s  SSIM {s:.5f}  pixels différents {frac*100:6.3f} %  écart max {worst}')

    low = min(r['ssim'] for r in rows)
    mean = sum(r['ssim'] for r in rows) / len(rows)
    verdict = 'fidèle' if low >= a.seuil else 'ÉCART'
    out = {'reference': str(ref), 'candidat': str(cand), 'seuil': a.seuil,
           'ssimMoyen': round(mean, 5), 'ssimMin': round(low, 5),
           'verdict': verdict, 'images': rows}
    print(f'\nSSIM moyen {mean:.5f} · minimum {low:.5f} · seuil {a.seuil} → {verdict}')
    if a.json:
        Path(a.json).write_text(json.dumps(out, indent=2, ensure_ascii=False))
        print(f'écrit dans {a.json}')
    sys.exit(0 if verdict == 'fidèle' else 2)


if __name__ == '__main__':
    main()
