"""Build a multi-resolution Windows icon from the existing workshop mascot."""
import struct
import sys
from pathlib import Path

import cv2
import numpy as np


image = cv2.imdecode(np.frombuffer(Path(sys.argv[1]).read_bytes(), np.uint8), cv2.IMREAD_UNCHANGED)
sizes = (16, 32, 48, 64, 128, 256)
images = [cv2.imencode('.png', cv2.resize(image, (size, size), interpolation=cv2.INTER_AREA))[1].tobytes()
          for size in sizes]
offset = 6 + 16 * len(images)
with Path(sys.argv[2]).open('wb') as output:
    output.write(struct.pack('<HHH', 0, 1, len(images)))
    for size, png in zip(sizes, images):
        output.write(struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(png), offset))
        offset += len(png)
    output.write(b''.join(images))
