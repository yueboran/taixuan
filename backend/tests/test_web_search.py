import json
import os
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import patch

from web_search import complete_with_search


class SearchIntegrationTest(unittest.TestCase):
    def test_model_tool_roundtrip_preserves_source(self):
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                body = json.dumps({'results': [{'title': 'Source', 'url': 'https://example.org/evidence',
                    'content': 'Verified fixture', 'engines': ['fixture']}], 'unresponsive_engines': []}).encode()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(body)
            def log_message(self, *_):
                pass
        server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        calls = []
        def model(request):
            calls.append(request)
            if len(calls) == 1:
                self.assertEqual(request['tools'][0]['function']['name'], 'web_run')
                return {'choices': [{'message': {'role': 'assistant', 'content': None, 'tool_calls': [
                    {'id': 'call_1', 'type': 'function', 'function': {'name': 'web_run',
                        'arguments': json.dumps({'search_query': [{'q': 'evidence'}]})}}]}}]}
            tool = json.loads(request['messages'][-1]['content'])
            source = tool['operations'][0]['results'][0]
            self.assertEqual(source['citation']['url'], 'https://example.org/evidence')
            self.assertEqual(source['provenance']['effective_query'], 'evidence')
            return {'choices': [{'message': {'role': 'assistant',
                'content': 'Evidence [Source](https://example.org/evidence)'}}]}
        try:
            with patch.dict(os.environ, {'SEARXNG_URL': f'http://127.0.0.1:{server.server_port}/'}):
                result = complete_with_search({'messages': [{'role': 'user', 'content': 'search'}]}, model)
            self.assertEqual(len(calls), 2)
            self.assertEqual(result['search_sources'][0]['url'], 'https://example.org/evidence')
        finally:
            server.shutdown()
            server.server_close()
