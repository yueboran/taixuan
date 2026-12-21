import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import ValidationError
from .. import api as h
from ..renderer import DeckSpec, render

class HtmlGenerationTests(unittest.TestCase):
    def test_standalone_app_and_custom_prefix(self):
        from ..app import app
        standalone = TestClient(app)
        self.assertEqual(standalone.get('/health').json()['module'], 'open-slide-html')
        self.assertIn('/api/html-generation/jobs', standalone.get('/openapi.json').json()['paths'])
        custom = FastAPI()
        custom.include_router(h.create_router(lambda: SimpleNamespace(id='owner-a'), prefix='/custom'))
        self.assertEqual(TestClient(custom).get('/custom/catalog').status_code, 200)

    def test_other_business_source_supported(self):
        self.request['source_type'] = 'reusable-document'
        job = self.start()
        self.assertEqual(h.read_job(job)['source_type'], 'reusable-document')

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.storage = patch.object(h, 'STORE', Path(self.temp.name)); self.storage.start()
        self.user = 'owner-a'
        app = FastAPI(); app.include_router(h.create_router(lambda: SimpleNamespace(id=self.user)))
        self.client = TestClient(app)
        self.catalog = patch.object(h, 'catalog', return_value={'providers': [{'id': 'test', 'models': [{'id': 'model', 'variants': []}]}]}); self.catalog.start()
        self.runner = patch.object(h, 'run_job'); self.runner.start()
        self.request = {'source_type': 'journal', 'source_id': 'entry', 'title': 'Source', 'content': 'Actual source', 'provider_id': 'test', 'model_id': 'model', 'editor': 'html'}

    def tearDown(self):
        self.runner.stop(); self.catalog.stop(); self.storage.stop(); h.ACTIVE.clear(); self.temp.cleanup()

    def start(self):
        r = self.client.post('/api/html-generation/jobs', json=self.request)
        self.assertEqual(r.status_code, 202)
        return r.json()['id']

    def test_user_isolation_and_private_output(self):
        job = self.start()
        self.user = 'owner-b'
        self.assertEqual(self.client.get(f'/api/html-generation/jobs/{job}').status_code, 404)
        self.assertEqual(self.client.get(f'/api/html-generation/jobs/{job}/result').status_code, 404)
        self.assertEqual(self.client.get('/api/html-generation/jobs?source_type=journal&source_id=entry').json(), [])

    def test_cancel_and_result_state(self):
        job = self.start()
        self.assertEqual(self.client.get(f'/api/html-generation/jobs/{job}/result').status_code, 409)
        self.assertEqual(self.client.post(f'/api/html-generation/jobs/{job}/cancel').json()['status'], 'cancelled')
        self.assertEqual(self.client.post(f'/api/html-generation/jobs/{job}/cancel').json()['status'], 'cancelled')

    def test_local_browser_needs_no_account_token(self):
        import uuid
        app = FastAPI(); app.include_router(h.create_router())
        client = TestClient(app)
        self.assertEqual(client.get('/api/html-generation/catalog').status_code, 200)
        client.headers['X-HTML-Client'] = str(uuid.uuid4())
        response = client.post('/api/html-generation/jobs', json=self.request)
        self.assertEqual(response.status_code, 202)
        job = response.json()['id']
        self.assertEqual(client.get(f'/api/html-generation/jobs/{job}').status_code, 200)
        client.headers['X-HTML-Client'] = str(uuid.uuid4())
        self.assertEqual(client.get(f'/api/html-generation/jobs/{job}').status_code, 404)

    def test_validations_and_active_limit(self):
        self.assertEqual(self.client.post('/api/html-generation/jobs', json={**self.request, 'model_id': 'missing'}).status_code, 422)
        self.assertEqual(self.client.post('/api/html-generation/jobs', json={**self.request, 'content': 'x' * 80001}).status_code, 422)
        self.start(); self.start()
        self.assertEqual(self.client.post('/api/html-generation/jobs', json=self.request).status_code, 429)
        self.assertEqual(self.client.get('/api/html-generation/jobs/not-a-uuid').status_code, 404)
        with patch.object(h, 'catalog', side_effect=h.httpx.ConnectError('offline')):
            self.assertEqual(self.client.post('/api/html-generation/jobs', json=self.request).status_code, 503)

    def test_restart_marks_interrupted_jobs(self):
        job = self.start(); h.ACTIVE.discard(job)
        self.assertEqual(self.client.get(f'/api/html-generation/jobs/{job}').json()['stage'], 'interrupted')

    def test_renderer_escapes_content_and_offline_csp(self):
        deck = DeckSpec(title='Test', pages=[{'kind': 'content', 'title': '<script>alert(1)</script>', 'body': 'A & B'}] * 3)
        html = render(deck, 'paper-narrative', editable=False)
        self.assertIn('&lt;script&gt;', html)
        self.assertNotIn('<script>alert(1)</script>', html)
        self.assertIn("connect-src 'none'", html)
        self.assertNotIn('https://', html)
        self.assertEqual(html.count('aria-label="第 '), 3)

    def test_diagram_integrity_and_chart_source(self):
        with self.assertRaises(ValidationError):
            DeckSpec(title='Test', pages=[{'kind': 'architecture', 'title': 'Bad', 'nodes': [{'id': 'a', 'label': 'A'}], 'edges': [{'source': 'a', 'target': 'missing'}]}] * 3)
        with self.assertRaises(ValidationError):
            DeckSpec(title='Test', pages=[{'kind': 'chart', 'title': 'Bad', 'data': [{'label': 'X', 'value': 3}]}] * 3)

    def test_bidirectional_edges_use_separate_lanes(self):
        import xml.etree.ElementTree as ET
        page = {'kind': 'architecture', 'title': 'Bidirectional', 'nodes': [{'id': 'api', 'label': 'API'}, {'id': 'cache', 'label': 'Cache'}], 'edges': [{'source': 'api', 'target': 'cache', 'label': 'read'}, {'source': 'cache', 'target': 'api', 'label': 'return'}]}
        deck = DeckSpec(title='Test', pages=[page]*3)
        html = render(deck, 'cobalt-editorial', editable=False)
        svg = ET.fromstring(html[html.index('<svg'):html.index('</svg>')+6])
        edges = [g.find('path').get('d') for g in svg.findall('g') if 'data-source' in g.attrib]
        control_y = [float(path.split('Q')[1].split()[1]) for path in edges]
        self.assertLess(control_y[0], 95)
        self.assertGreater(control_y[1], 95)

    def test_signed_and_zero_chart_preserve_values(self):
        page = {'kind': 'chart', 'title': 'Changes', 'data': [{'label': 'Loss', 'value': -10}, {'label': 'Gain', 'value': 5}, {'label': 'Flat', 'value': 0}], 'note': 'Synthetic test values'}
        html = render(DeckSpec(title='Test', pages=[page]*3), 'noir-signal')
        self.assertIn('width:50.00%;left:0.00%', html)
        self.assertIn('width:25.00%;left:50.00%', html)
        self.assertIn('width:0.00%;left:50.00%', html)

    def test_editable_runtime_and_save_isolation(self):
        from ..editable import attach_editor, MARKER
        deck = DeckSpec(title='Test', pages=[{'kind': 'content', 'title': 'Editable'}]*3)
        html = render(deck, 'cobalt-editorial')
        self.assertIn(MARKER, html)
        self.assertIn('class SlotEditor', html)
        self.assertIn('class SlideSidebar', html)
        self.assertIn('data-edit-slot=', html)
        self.assertEqual(attach_editor(html), html)
        job = self.start(); data=h.read_job(job);data['status']='succeeded';h.write_job(data)
        (h.job_path(job)/'result.html').write_text('original','utf8')
        self.assertEqual(self.client.put(f'/api/html-generation/jobs/{job}/result',json={'html':html}).status_code,200)
        self.assertEqual((h.job_path(job)/'original.html').read_text('utf8'),'original')
        self.assertEqual((h.job_path(job)/'result.html').read_text('utf8'),html)
        self.user='other'
        self.assertEqual(self.client.put(f'/api/html-generation/jobs/{job}/result',json={'html':html}).status_code,404)

    def test_native_project_ownership_and_preserve_manual_changes(self):
        from .. import native
        deck = DeckSpec(title='Native', pages=[{'kind': 'content', 'title': 'Editable {title} <script>'}]*3)
        with patch.object(native, 'STUDIO_ROOT', Path(self.temp.name)/'studio'), patch.object(native, 'ensure_studio'):
            job = self.start()
            self.assertEqual(self.client.post(f'/api/html-generation/jobs/{job}/editor').status_code, 409)
            data = h.read_job(job); data['status'] = 'succeeded'; h.write_job(data)
            (h.job_path(job)/'spec.json').write_text(deck.model_dump_json(), 'utf8')
            response = self.client.post(f'/api/html-generation/jobs/{job}/editor')
            self.assertEqual(response.status_code, 200)
            self.assertIn('knowledge-'+job, response.json()['editor_url'])
            source = native.project_path(job)
            generated = source.read_text('utf8')
            self.assertIn('export default [Page1,Page2,Page3]', generated)
            self.assertIn('\\u003cscript\\u003e', generated)
            self.assertNotIn('dangerouslySetInnerHTML', generated)
            source.write_text(generated+'\n// manual edit', 'utf8')
            self.assertEqual(self.client.post(f'/api/html-generation/jobs/{job}/editor').status_code, 200)
            self.assertTrue(source.read_text('utf8').endswith('// manual edit'))
            self.user = 'other'
            self.assertEqual(self.client.post(f'/api/html-generation/jobs/{job}/editor').status_code, 404)

    def test_native_graph_uses_typed_svg_and_compact_annotations(self):
        from ..native_renderer import render_native
        page = {'kind': 'process', 'title': 'Graph', 'nodes': [{'id':'a','label':'A'}, {'id':'b','label':'B'}], 'edges':[{'source':'a','target':'b'}], 'items':[{'label':'A','text':'Source'}, {'label':'B','text':'Result'}]}
        source = render_native(DeckSpec(title='Graph', pages=[page]*3), 'cobalt-editorial')
        self.assertIn('tabIndex={0}', source)
        self.assertNotIn('tabIndex={"0"}', source)
        self.assertIn('<svg style={{height:340}}', source)

    def test_native_speaker_notes_follow_page_order(self):
        from ..native_renderer import render_native
        deck = DeckSpec(title='Notes', pages=[
            {'kind': 'cover', 'title': 'One', 'speaker_notes': 'First note'},
            {'kind': 'content', 'title': 'Two'},
            {'kind': 'content', 'title': 'Three', 'speaker_notes': 'Third note'},
        ])
        source = render_native(deck, 'cobalt-editorial')
        self.assertIn('export const notes = ["First note", "", "Third note"];', source)

    def test_catalog_includes_channel_groups_and_filters_disabled(self):
        # 验证 catalog 能读取渠道分类配置并过滤已禁用的渠道与模型
        state_file = Path(self.temp.name) / 'channel-state.json'
        state_file.write_text(json.dumps({
            'groups': [{'id': 'g1', 'name': '机房部署'}],
            'providers': {
                'p1': {'groupId': 'g1', 'enabled': True, 'models': {'m1': {'enabled': True}, 'm2': {'enabled': False}}},
                'p2': {'groupId': 'g1', 'enabled': False, 'models': {'m3': {'enabled': True}}},
            },
        }, ensure_ascii=False), 'utf-8')
        fake_provider_resp = SimpleNamespace(
            raise_for_status=lambda: None,
            json=lambda: {
                'connected': ['p1', 'p2'],
                'default': {'p1': 'm1'},
                'all': [
                    {'id': 'p1', 'name': 'Provider1', 'models': {'m1': {'name': 'M1'}, 'm2': {'name': 'M2'}}},
                    {'id': 'p2', 'name': 'Provider2', 'models': {'m3': {'name': 'M3'}}},
                ],
            },
        )
        class FakeClient:
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def get(self, path): return fake_provider_resp

        self.catalog.stop()
        try:
            with patch.dict('os.environ', {'MODEL_CHANNEL_STATE_PATH': str(state_file)}), \
                 patch.object(h, 'ensure_server'), \
                 patch.object(h, 'client', return_value=FakeClient()):
                result = h.catalog()
        finally:
            self.catalog.start()
        self.assertEqual(result['groups'], [{'id': 'g1', 'name': '机房部署'}])
        self.assertEqual(len(result['providers']), 1)
        self.assertEqual(result['providers'][0]['id'], 'p1')
        self.assertEqual(result['providers'][0]['groupName'], '机房部署')
        self.assertEqual([m['id'] for m in result['providers'][0]['models']], ['m1'])

    def test_delete_job_and_truncation_error_message(self):
        # 验证删除任务接口（含权限隔离）及输出截断时的具体提示
        job = self.start()
        self.user = 'owner-b'
        self.assertEqual(self.client.delete(f'/api/html-generation/jobs/{job}').status_code, 404)
        self.user = 'owner-a'
        res = self.client.delete(f'/api/html-generation/jobs/{job}')
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['deleted'])
        self.assertEqual(self.client.get(f'/api/html-generation/jobs/{job}').status_code, 404)

        parsed = h.extract_json_object('<think>思考内容</think>\n```json\n{"a": 1}\n```')
        self.assertEqual(parsed, {'a': 1})

        msg = h.describe_truncation_or_parse_error(
            {'parts': [{'type': 'step-finish', 'reason': 'length', 'tokens': {'reasoning': 3378, 'output': 718}}]},
            h.json.JSONDecodeError('Unterminated string', '', 0),
        )
        self.assertIn('最大长度限制被截断', msg)
        self.assertIn('3378', msg)
        self.assertIn('718', msg)

    def test_two_stage_outline_generation(self):
        # 验证两阶段大纲生成接口：阶段一生成讲解方案，阶段二生成分页大纲并过滤有效绑定块ID
        with patch.object(
            h,
            'call_opencode_json',
            return_value={
                'outline_title': '核心方案讲解',
                'description': '总分结构型+业务流程型',
                'plan_sections': {
                    'goal': '使听众掌握平台定位与完整业务流程',
                    'storyline': '从需求出发引出架构，再串联算力、模型与应用实践。',
                    'must_cover': [{'topic': '平台定位', 'details': '面向企业用户的统一AI平台'}],
                    'logical_structure': [{'module': '建立整体认知', 'core_question': '平台是什么？', 'topics': '平台定位'}],
                    'sequence_and_transitions': [{'current': '平台定位', 'next': '平台架构', 'transition': '了解价值后理解组成'}],
                },
            },
        ):
            r1 = self.client.post(
                '/api/html-generation/outline/plan',
                json={
                    'title': '测试文档',
                    'content': '正文内容',
                    'provider_id': 'test',
                    'model_id': 'model',
                },
            )
            self.assertEqual(r1.status_code, 200)
            self.assertEqual(r1.json()['outline_title'], '核心方案讲解')
            plan_text = r1.json()['explanation_plan']
            self.assertIn('## 1. 讲解目标', plan_text)
            self.assertIn('## 2. 讲解主线', plan_text)
            self.assertIn('## 3. 必须讲清楚的内容', plan_text)
            self.assertIn('## 4. 逻辑结构', plan_text)
            self.assertIn('## 5. 讲解顺序与衔接', plan_text)

        with patch.object(
            h,
            'call_opencode_json',
            return_value={
                'pages': [
                    {
                        'title': '封面',
                        'content': '核心背景',
                        'goal': '建立共识',
                        'bound_unit_ids': ['u1', 'invalid-id'],
                    }
                ]
            },
        ) as mock_call:
            r2 = self.client.post(
                '/api/html-generation/outline/pages',
                json={
                    'title': '测试文档',
                    'content': '原始文档参数细节：并发 128',
                    'explanation_plan': '主线：背景->架构->收益',
                    'units': [{'id': 'u1', 'type_label': '正文', 'preview': '片段1'}],
                    'target_pages': 5,
                    'provider_id': 'test',
                    'model_id': 'model',
                },
            )
            self.assertEqual(r2.status_code, 200)
            self.assertIn('原始文档参数细节：并发 128', mock_call.call_args[0][2])
            pages = r2.json()['pages']
            self.assertEqual(len(pages), 1)
            self.assertEqual(pages[0]['goal'], '建立共识')
            self.assertEqual(pages[0]['bound_unit_ids'], ['u1'])

        with patch.object(
            h,
            'call_opencode_json',
            return_value={
                'bound_unit_ids': ['u1', 'u2', 'u1', 'not-exist'],
                'reason': '匹配核心段落与数据表',
            },
        ):
            r3 = self.client.post(
                '/api/html-generation/outline/assign-page',
                json={
                    'doc_title': '测试文档',
                    'page_title': '架构与性能',
                    'page_goal': '展示核心收益',
                    'units': [
                        {'id': 'u1', 'type_label': '正文', 'preview': '片段1'},
                        {'id': 'u2', 'type_label': '表格', 'preview': '对比表'},
                    ],
                    'provider_id': 'test',
                    'model_id': 'model',
                },
            )
            self.assertEqual(r3.status_code, 200)
            self.assertEqual(r3.json()['bound_unit_ids'], ['u1', 'u2'])
            self.assertEqual(r3.json()['reason'], '匹配核心段落与数据表')

if __name__ == '__main__':
    unittest.main()
