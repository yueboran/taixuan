import unittest
from unittest.mock import Mock

class TranslationBatchTest(unittest.TestCase):
    def setUp(self):
        import torch
        from translation_service import HyMTTranslationService, AutoTokenizer
        self.service = HyMTTranslationService()
        self.service.device = "cuda"
        self.service.model = Mock(device="cpu")
        self.service.is_loaded = True
        self.service.model.generation_config.eos_token_id = 120020
        import os
        if not os.path.exists(os.path.join(self.service.model_path, "tokenizer.json")):
            self.skipTest("Local model tokenizer not installed")
        self.service.tokenizer = AutoTokenizer.from_pretrained(self.service.model_path, local_files_only=True, fix_mistral_regex=True)
        self.service.model.generate.side_effect = lambda input_ids, **kwargs: torch.cat(
            (input_ids, torch.tensor([[120020]] * len(input_ids))), dim=1)

    def test_batch_decodes_only_generated_tokens_in_source_order(self):
        import torch
        texts = ["A short heading", "A much longer paragraph about an open source project."]
        expected = ["短标题", "较长的项目说明。"]
        def generate(input_ids, attention_mask, **kwargs):
            self.assertEqual(input_ids.shape, attention_mask.shape)
            self.assertEqual(attention_mask[:, -1].tolist(), [1, 1])
            self.assertEqual(attention_mask[:, 0].tolist(), [0, 1])
            tokenizer = self.service.tokenizer
            generated = tokenizer(expected, padding=True, add_special_tokens=False, return_tensors="pt")
            return torch.cat((input_ids, generated.input_ids), dim=1)
        self.service.model.generate.side_effect = generate
        rows = self.service.batch_translate(texts)
        self.assertEqual(self.service.model.generate.call_count, 1)
        self.assertEqual([r["source_text"] for r in rows], texts)
        self.assertEqual([r["translated_text"] for r in rows], expected)

    def test_truncated_output_is_rejected(self):
        import torch
        self.service.model.generate.side_effect = lambda input_ids, **kwargs: torch.cat(
            (input_ids, torch.tensor([[1, 2], [3, 4]])), dim=1)
        with self.assertRaisesRegex(RuntimeError, "token limit"):
            self.service.batch_translate(["one", "two"], max_new_tokens=2)
