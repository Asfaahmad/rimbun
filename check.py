from server import rows,queries
from engine import search
for q in queries:
    test=search(q['query'],10)
    ref=[r for r in rows if r['query_id']==q['query_id']]
    assert test.doc_id.tolist()==[r['doc_id'] for r in ref],q
assert len(search('bagaimana cara warga menjaga pesisir?'))>=10
print('300 posisi sesuai dan kueri bebas berhasil')
