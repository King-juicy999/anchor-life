# Writes a 1024 JPEG of a texture. With a donor head texture, repaints the skin in the donor's tone.
import sys
import numpy as np
from PIL import Image


def load(path):
    return np.array(Image.open(path).convert('RGB').resize((1024, 1024)), dtype=float)


def skin(pixels):
    r, g, b = pixels[..., 0], pixels[..., 1], pixels[..., 2]
    return (r > 70) & (r > g) & (g > b) & (r - b > 30)


image = load(sys.argv[1])
if len(sys.argv) > 2:
    tone = np.median(load(sys.argv[2])[skin(load(sys.argv[2]))], axis=0)
    mask = skin(image)
    image[mask] = np.clip(image[mask] * tone / np.median(image[mask], axis=0), 0, 255)
Image.fromarray(image.astype(np.uint8)).save(sys.stdout.buffer, 'JPEG', quality=75)
