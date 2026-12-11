"""Pin the signed-in visual artifact independently of the native data fixture."""
from pathlib import Path


SIGNED_IN_SOURCE_PATH = Path(__file__).with_name('approved-v3-signed-in.html')
SIGNED_IN_SOURCE_SHA256 = '49849b7200f5c2bc05c8be8ada76bb0583eb284405328911b3c1c3743a56fc34'
