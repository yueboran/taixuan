"""Compatibility alias. Canonical implementation: tools.open_slide.api."""
import sys
from tools.open_slide import api
sys.modules[__name__] = api
