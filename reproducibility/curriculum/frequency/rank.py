import csv
import re
from pathlib import Path

src = Path(__file__).with_name('subtlex.tsv')
with src.open(encoding='utf-8-sig', errors='replace') as f:
    rows = list(csv.DictReader(f, delimiter='\t'))
exclude = set('th ls ln hasn s t m re ll d don didn doesn isn aren wasn weren won wouldn couldn shouldn haven has hadn ain ve couldn shouldnt wouldnt cant wont dont didnt doesnt isn isnt y em n u o l c b e r j x aint il al de la le mr mrs dr ms st jr jack michael john jesus frank george york joe sam christmas mike charlie tom david ben ray paul bob christ peter mary johnny harry mark danny jimmy henry ed richard joey max bobby steve paris billy tony james america god'.split())
# Has and won are genuine standalone English words.
exclude -= {'has', 'won', 'god'}
ranked = sorted((r for r in rows if r['FREQcount'].isdigit()), key=lambda r: -int(r['FREQcount']))
selected = []
for i,r in enumerate(ranked,1):
    word = r['Word'].lower()
    if not re.fullmatch('[a-z]+', word) or word in exclude or len(word)==1 and word not in {'a','i'}:
        continue
    selected.append((word,int(r['FREQcount']),i))
    if len(selected) == 1000:
        break
path = Path(__file__).with_name('ranked.tsv')
path.write_text(''.join(f'{word}\t{freq}\t{rank}\n' for word,freq,rank in selected))
for i in range(0,len(selected),50):
    print(f'{i+1}-{i+50}:', ' '.join(w for w,_,_ in selected[i:i+50]))
