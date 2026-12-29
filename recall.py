"""Local-only archive retrieval. Store embeddings beside the source, outside Git."""
from pathlib import Path
import sys,os,json,re,hashlib
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer,Padding,Truncation
root=Path(sys.argv[1])
os.umask(0o077)
raw=(root/'archive.json').read_bytes()
chunks=[(name,i,t[i:i+1200]) for name,t in json.loads(raw).items() for i in range(0,len(t),1050)]
cache=root/(hashlib.sha256(raw).hexdigest()+'.npy')
def encoder():
    tok=Tokenizer.from_file(str(root/'model/tokenizer.json'))
    tok.padding=Padding(pad_id=1,pad_token='<pad>')
    tok.truncation=Truncation(max_length=128)
    tokenizer=tok.compile()
    options=ort.SessionOptions()
    options.intra_op_num_threads=3
    session=ort.InferenceSession(str(root/'model/model_quantized.onnx'),options,providers=['CPUExecutionProvider'])
    def encode(lines):
        batch=tokenizer.encode_batch(lines)
        attrs={'input_ids':'ids','attention_mask':'attention_mask','token_type_ids':'type_ids'}
        inputs={x.name:np.asarray([getattr(b,attrs[x.name]) for b in batch],dtype=np.int64) for x in session.get_inputs()}
        hidden=session.run(None,inputs)[0]
        pooled=np.einsum('ijk,ij->ik',hidden,inputs['attention_mask'].astype('f'))
        return pooled/np.linalg.norm(pooled,axis=1,keepdims=True).clip(min=1e-7)
    return encode
if sys.argv[2]=='build':
    encode=encoder()
    vectors=[]
    for i in range(0,len(chunks),24):
        vectors.append(encode([x[2] for x in chunks[i:i+24]]))
    tmp=cache.with_suffix('.tmp.npy')
    np.save(tmp,np.concatenate(vectors))
    tmp.replace(cache)
    print(len(chunks))
else:
    request=json.load(sys.stdin)
    q=request['text']
    size={'Ekonomik':2,'Dengeli':5,'Tam':8}.get(request.get('mode'),5)
    video=request.get('video',False)
    forbidden=re.compile(r'video (?:edit|kurgu|montaj)|premiere pro|davinci resolve|final cut',re.I)
    def tokens(s):return set(re.findall(r'\d+(?:\.\d+)*|[a-zçğışöü]{4,}',s.lower().replace('̇','')))
    keys=tokens(q)
    ids=set(re.findall(r'\d+(?:\.\d+)+',q))
    scores=np.array([len(keys&tokens(t)) for _,_,t in chunks],dtype=float)
    method='Sözcük'
    if cache.exists():
        sims=np.load(cache,allow_pickle=False)@encoder()([q])[0]
        scores+=np.maximum(sims-.32,0)*12
        method='Anlamsal + sözcük'
    rows=[]
    for j in scores.argsort()[::-1]:
        name,i,t=chunks[j]
        if scores[j]<1:break
        if ids and not ids&tokens(t):continue
        if not video and forbidden.search(t):continue
        rows.append(dict(name=f'{name} · {i+1}–{i+len(t)}',text=t))
        if len(rows)==size:break
    if request.get('mode')=='Tam':
        rows=[dict(name=k,text=v) for k,v in json.loads(raw).items()]
    if request.get('documents') and (root/'folder').exists():
        hits=[]
        snapshot=root/'docs.json'
        docs=json.loads(snapshot.read_text()) if snapshot.exists() else {}
        for relative,text in docs.items():
            name=Path(relative).name
            for start in range(0,len(text),1600):
                block=text[start:start+1800]
                if not video and forbidden.search(relative+' '+block):continue
                terms=tokens(relative+' '+block)
                if ids and not ids&terms:continue
                score=len(terms&keys)+3*len(keys&tokens(name))
                if score:hits.append((score,relative,start,block))
        for score,path,start,text in sorted(hits,reverse=True)[:size]:
            rows.append(dict(name=f'{path} · {start+1}',text=text))
    print(json.dumps(dict(method=method,rows=rows)))
