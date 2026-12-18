import os, json, hashlib
from pathlib import Path
import pandas as pd
import numpy as np
from sentence_transformers import SentenceTransformer
root=Path(__file__).resolve().parent
D=pd.read_csv(root/'data/articles.csv')
ids=D.doc_id.tolist()
cfg=json.loads((root/'results/config.json').read_text())
K,fusion=cfg['k'],cfg['rrf']
model_id,revision=cfg['model'],cfg['revision']
encoder=SentenceTransformer(os.environ.get('RIMBUN_MODEL') or model_id,revision=revision,device='cpu')
texts = (D.title+'. '+D.content).str.replace(r'\s+',' ',regex=True).tolist()
key = hashlib.sha256(json.dumps([model_id,revision,ids,texts,16,encoder.max_seq_length]).encode()).hexdigest()
cache = root/'data'/f'mean_{key}.npy'

assert key==cfg['hash_input'], 'Urutan atau teks artikel berubah'
X=np.load(cache,allow_pickle=False)
assert X.shape==(350,384) and np.allclose(np.linalg.norm(X,axis=1),1)
import re
import unicodedata
from functools import lru_cache

try:
    from Sastrawi.Stemmer.StemmerFactory import StemmerFactory
    from Sastrawi.StopWordRemover.StopWordRemoverFactory import StopWordRemoverFactory
except ImportError:
    StemmerFactory = StopWordRemoverFactory = None

class IndonesianPreprocessor:
    def __init__(self, require_sastrawi=True):
        if StemmerFactory is None and require_sastrawi:
            raise RuntimeError('Sastrawi belum terpasang. Jalankan: pip install Sastrawi')
        self.stemmer = StemmerFactory().create_stemmer() if StemmerFactory else None
        self.stopwords = set(StopWordRemoverFactory().get_stop_words()) if StopWordRemoverFactory else set()
        self.stopwords.update({'jakarta','greeners'})
        self.cache = {}

    def process(self, text):
        text = unicodedata.normalize('NFKC', str(text)).lower()
        text = re.sub(r'https?://\S+|www\.\S+', ' ', text)
        raw_tokens = re.findall(r'[^\W\d_]+', text, flags=re.UNICODE)
        out=[]
        for token in raw_tokens:
            if len(token)<2 or token in self.stopwords: continue
            if token not in self.cache:
                stemmed=self.stemmer.stem(token) if self.stemmer else token
                # PENTING: stemming Sastrawi dapat menghasilkan beberapa kata.
                # Pecah sekarang, bukan hanya ketika akan masuk ke TF-IDF.
                parts=tuple(t for t in stemmed.split() if len(t)>1)
                self.cache[token]=parts
            out.extend(self.cache[token])
        return out

"""BM25 menggunakan IDF Robertson (positif) dan normalisasi panjang dokumen."""
from math import log
import numpy as np
class BM25Retriever:
    def __init__(self,token_lists,index,doc_ids,k1=1.2,b=0.75):
        self.tokens=token_lists; self.index=index; self.doc_ids=list(map(str,doc_ids))
        self.lookup={doc:i for i,doc in enumerate(self.doc_ids)}
        self.N=len(token_lists)
        self.lengths=np.array([len(v) for v in token_lists],dtype=float)
        self.avgdl=float(self.lengths.mean()) if self.N else 0
        self.k1=float(k1);self.b=float(b)
        if self.avgdl<=0:raise ValueError('Semua dokumen kosong; BM25 tidak dapat dihitung')
        if not (self.k1>0 and 0<=self.b<=1):raise ValueError('Parameter BM25 tidak valid')
    def scores(self,query_tokens):
        scores=np.zeros(self.N,dtype=float)
        for term in dict.fromkeys(query_tokens):
            postings=self.index.get(term,{})
            df=len(postings)
            if not df:continue
            idf=log(1+(self.N-df+0.5)/(df+0.5))
            for doc,tf in postings.items():
                i=self.lookup[doc]
                denom=tf+self.k1*(1-self.b+self.b*self.lengths[i]/self.avgdl)
                scores[i]+=idf*tf*(self.k1+1)/denom
        return scores

from collections import Counter,defaultdict
prep = IndonesianPreprocessor()
tokens = D.processed_text.str.split().tolist()
inv = defaultdict(dict)
for doc, words in zip(ids,tokens):
    for term,count in Counter(words).items():
        inv[term][doc]=count
bm = BM25Retriever(tokens,inv,ids,k1=1.2,b=0.75)
def order(scores):
    return np.lexsort((D.doc_id.str[1:].astype(int).values,-scores))
def contribution(indices):
    values=np.zeros(len(D))
    values[indices]=1/(fusion+np.arange(1,len(indices)+1))
    return values
def search(query,k=K):
    query=query.strip()
    if not query: raise ValueError('Masukkan kueri')
    a=bm.scores(prep.process(query))
    b=X @ encoder.encode(query,normalize_embeddings=True,show_progress_bar=False)
    ia=order(a)
    ia=ia[a[ia]>0]
    ib=order(b)
    h=contribution(ia)+contribution(ib)
    tables=[]
    for name,scores,idx in [('BM25',a,ia),('Semantic',b,ib),('Hybrid',h,order(h))]:
        top=idx[:k]
        rows=D.iloc[top][['doc_id','title','url','category']].copy()
        rows['snippet']=D.content.iloc[top].str.replace(r'\s+',' ',regex=True).str[:300]
        tables.append(rows.assign(method=name,rank=np.arange(1,len(top)+1),score=scores[top]))
    return pd.concat(tables,ignore_index=True)
