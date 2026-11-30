"""Usage: python measure-ppl.py STUDY_CHECKOUT DECODER_ONNX TOKENIZER_JSON"""
from pathlib import Path
import hashlib
import json
import math
import subprocess
import sys

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer, __version__ as tokenizer_version

repo, weights, vocab = map(Path, sys.argv[1:])
revision = "1d05ed8242d4694a0ed7b73a79c52be8864470f9"
assert subprocess.check_output(["git", "-C", repo, "rev-parse", "HEAD"], text=True).strip() == revision
def digest(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()

assert digest(weights) == "247c4ef4ddfe8edf977b76e5f559c049c5f8d850e34e0ba395639afe3575ad47"
assert digest(vocab) == "cda20b8ca044949aa07ac4078420c80d1a57139d5f9f33700e46fb2d891e7c66"
options = ort.SessionOptions()
options.intra_op_num_threads = 4
session = ort.InferenceSession(str(weights), options, providers=["CPUExecutionProvider"])
tokenizer = Tokenizer.from_file(str(vocab))
root = repo / "Data_and_Results"
human = root / "Human_Data/TOEFL_real_91"
polished = root / "Human_Data/TOEFL_gpt4polished_91"

def read(path):
    return json.loads(path.read_text())

# Decode GPT-2 byte BPE without pretending an incomplete UTF-8 sequence is a glyph.
visible = list(range(33, 127)) + list(range(161, 173)) + list(range(174, 256))
byte_values = visible + [b for b in range(256) if b not in visible]
byte_table = dict(zip(map(chr, visible + list(range(256, 512-len(visible)))), byte_values))

def candidate_label(token_id):
    piece = tokenizer.id_to_token(token_id)
    if token_id == 50256:
        return piece
    raw = bytes(byte_table[c] for c in piece)
    try:
        return raw.decode("utf-8").replace(" ", "␠").replace("\n", "↵")
    except UnicodeDecodeError:
        return " ".join(f"0x{b:02X}" for b in raw)

def measure(text, detailed=False):
    enc = tokenizer.encode(text, add_special_tokens=False)
    assert 50256 not in enc.ids
    losses, rows = [], []
    # Score targets 1..N-1 exactly once; the first token supplies context.
    first = 1
    while first < len(enc.ids):
        end = min(len(enc.ids), 1024 if first == 1 else first + 512)
        begin = max(0, end - 1024)
        x = np.array([enc.ids[begin:end]], dtype=np.int64)
        logits = session.run(["logits"], {"input_ids": x, "attention_mask": np.ones_like(x)})[0][0]
        for i in range(first, end):
            row = logits[i-begin-1].astype(np.float64)
            log_z = row.max() + math.log(np.exp(row-row.max()).sum())
            nll = float(log_z-row[enc.ids[i]])
            losses.append(nll)
            if detailed:
                top = np.argsort(row)[-3:][::-1]
                rows.append(dict(id=enc.ids[i], start=enc.offsets[i][0], end=enc.offsets[i][1],
                                 p=math.exp(-nll), nll=nll, top=[
                                     [int(j), candidate_label(int(j)), math.exp(row[j]-log_z)] for j in top]))
        first = end
    result = dict(count=len(losses), ppl=math.exp(np.mean(losses)), meanNll=float(np.mean(losses)))
    if detailed:
        result.update(text=text, tokens=rows, contextId=enc.ids[0])
        # Independently score a prefix: later text must not influence these candidates.
        prefix=np.array([enc.ids[:5]], dtype=np.int64)
        last=session.run(["logits"],{"input_ids":prefix,"attention_mask":np.ones_like(prefix)})[0][0,-1]
        assert int(np.argmax(last)) == rows[4]["top"][0][0]
        np.testing.assert_allclose(rows[4]["nll"], np.logaddexp.reduce(last.astype(float))-last[enc.ids[5]], atol=2e-4)
    return result

original = read(human/"data.json")[0]["document"]
matches = [(i,r) for i,r in enumerate(read(polished/"data.json")) if r["prompt"].strip().endswith(original)]
assert len(matches) == 1
idx, edited = matches[0]
docs = []
for text, folder, index, starts in [
    (original,human,0,["I prefer"," First of all"," Second,"," On every"," I am really"]),
    (edited["document"],polished,idx,["I favor"," Primarily"," Secondly"," Every Spring"," I take great"])]:
    doc = measure(text,True)
    doc.update(source=str(folder.relative_to(root)/"data.json"), record=index,
               groups=[text.index(prefix) for prefix in starts])
    docs.append(doc)

# First six eligible abstracts per 50-token band per source, in repository order.
# Selection never depends on the predictions. Exclude human titles and headings.
points=[]
for source, folder in [('human','Human_Data/CS224N_real_145'),('ai','GPT_Data/CS224N_gpt3_145')]:
    counts=[0,0]
    for index,item in enumerate(read(root/folder/'data.json')):
        text=item['document']
        if source=='human' and 'Abstract:' not in text: continue
        text=text.split('Abstract:',1)[-1].strip()
        n=len(tokenizer.encode(text,add_special_tokens=False).ids)
        if not 100<=n<200: continue
        band=(n-100)//50
        if counts[band]>=6: continue
        result=measure(text)
        points.append(dict(source=source,folder=folder,row=index,**result))
        counts[band]+=1
        if counts==[6,6]: break
    assert counts==[6,6]
audit=[]
for folder in (human,polished):
    scores=[r['score'] for f in sorted(folder.glob('*.json')) if f.name not in ('name.json','data.json') for r in read(f)]
    assert len(scores)==7*91
    audit.append(dict(positive=sum(s>.5 for s in scores),total=len(scores)))
out=dict(model='Xenova/distilgpt2', modelRevision='a41c10485c18a64b6606729b6a082330cbd8f49e',
         modelFile='onnx/decoder_model.onnx', tokenizerFile='tokenizer.json', studyRevision=revision,
         ort=ort.__version__, tokenizerVersion=tokenizer_version, context=1024,stride=512,
         docs=docs, distribution=points, historicalAudit=audit)
(Path(__file__).resolve().parents[1]/'src/ppl-measurements.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print([(d['count'],d['ppl']) for d in docs], audit, len(points))
