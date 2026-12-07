"""Pin the signed-in visual artifact independently of the native data fixture."""
from pathlib import Path


SIGNED_IN_SOURCE_PATH = Path(__file__).with_name('approved-v3-signed-in.html')
SIGNED_IN_SOURCE_SHA256 = 'e25b66ba653fbca7a8f36a34b0c37798122daf9b193cb02b191eae7cfb90b653'
