import sys
print('1. torch.nn...')
import torch.nn
print('2. torch.cuda...')
import torch.cuda
print('3. torch.cuda.is_available():', torch.cuda.is_available())
print('4. transformers.models...')
import transformers.models
print('5. transformers.models.auto...')
import transformers.models.auto
print('6. AutoTokenizer...')
from transformers import AutoTokenizer
print('7. AutoModelForCausalLM...')
from transformers import AutoModelForCausalLM
print('All OK!')
