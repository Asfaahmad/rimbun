import json
import threading
import unittest
from urllib.parse import urlencode
from urllib.request import urlopen

from server import HTTPServer, Handler, queries, summary, read


class ArchiveTest(unittest.TestCase):
    def test_rankings(self):
        with HTTPServer(('127.0.0.1', 0), Handler) as http:
            base = 'http://127.0.0.1:%d' % http.server_port
            worker = threading.Thread(target=http.serve_forever, daemon=True)
            worker.start()
            try:
                with urlopen(base + '/info') as response:
                    info = json.load(response)
                self.assertFalse(info['live'])
                self.assertEqual(len(info['queries']), 10)
                labels = {(r['query_id'], r['doc_id']): int(r['relevant'])
                          for r in read('results/labels_used')}
                self.assertEqual(len(labels), 3500)
                self.assertEqual(len(read('data/articles')), 350)
                totals = {m: [0, 0, 0] for m in ('BM25', 'Semantic', 'Hybrid')}
                for q in queries:
                    with urlopen(base + '/find?' + urlencode({'q': q['query']})) as response:
                        rows = json.load(response)
                    qid = q['query_id']
                    count = sum(v for (k, _), v in labels.items() if k == qid)
                    for method, values in totals.items():
                        group = [r for r in rows if r['method'] == method]
                        self.assertEqual([int(r['rank']) for r in group], list(range(1, 11)))
                        self.assertEqual(len({r['doc_id'] for r in group}), 10)
                        hits = [labels[qid, r['doc_id']] for r in group[:5]]
                        values[0] += sum(hits) / 5
                        values[1] += sum(hits) / count
                        values[2] += 1 / (1 + hits.index(1)) if any(hits) else 0
                self.assertEqual(len(summary), 3)
                for row in summary:
                    for key, value in zip(('P@5', 'Recall@5', 'MRR@5'), totals[row['method']]):
                        self.assertAlmostEqual(value / 10, float(row[key]))
            finally:
                http.shutdown()
                worker.join()
