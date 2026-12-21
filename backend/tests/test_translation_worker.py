import io
import queue
import threading
import time
import unittest
from unittest.mock import Mock

from translation_service import IsolatedTranslationService


class WorkerProtocolTest(unittest.TestCase):
    def service(self, response):
        service = IsolatedTranslationService.__new__(IsolatedTranslationService)
        service._rpc_lock = threading.Lock()
        service._status = {"is_loaded": False}
        service._retry_after = 0
        service._worker = Mock()
        service._worker.poll.return_value = None
        service._worker.stdin = io.StringIO()
        service._replies = Mock()
        service._replies.get.return_value = response
        return service

    def test_returns_translation_and_worker_status(self):
        service = self.service({"ok": True, "result": {"translated_text": "项目说明"}, "status": {"is_loaded": True}})
        self.assertEqual(service.translate("project description")["translated_text"], "项目说明")
        self.assertTrue(service.get_status()["is_loaded"])
        self.assertIn('"operation": "translate"', service._worker.stdin.getvalue())

    def test_native_failure_does_not_exit_the_api_process(self):
        service = self.service({"ok": False, "error": "worker exited"})
        with self.assertRaisesRegex(RuntimeError, "worker exited"):
            service.translate("description")
        service._worker.kill.assert_called_once()
        self.assertFalse(service.get_status()["is_loaded"])
        self.assertGreater(service._retry_after, time.monotonic())

    def test_timeout_is_actionable_and_preload_returns_false(self):
        service = self.service(None)
        service._replies.get.side_effect = queue.Empty
        self.assertFalse(service.load_model())
        self.assertIn("响应超时", service.get_status()["load_error"])


if __name__ == "__main__":
    unittest.main()
