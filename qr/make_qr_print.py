"""Make a 3D-printable QR code: a white plate with raised squares to paint black.

python3 qr/make_qr_print.py  ->  qr/qr-print-70mm.stl and .3mf
"""
import numpy as np, segno, trimesh

URL = "https://eduardo-dreams.github.io/"
SIZE = 70.0       # mm, whole plate including the white border
BORDER = 4        # quiet zone in modules (scanners need this light margin)
BASE = 1.2        # mm, plate thickness
RAISE = 1.0       # mm, height of the squares above the plate

qr = segno.make(URL, error="h")
m = np.array([[bool(v) for v in row] for row in qr.matrix])  # True = dark module
n = m.shape[0]
cell = SIZE / (n + 2 * BORDER)

parts = [trimesh.creation.box(extents=(SIZE, SIZE, BASE), transform=trimesh.transformations.translation_matrix((SIZE / 2, SIZE / 2, BASE / 2)))]
for r in range(n):
    c = 0
    while c < n:  # merge runs of dark modules in a row into one bar
        if not m[r, c]:
            c += 1; continue
        start = c
        while c < n and m[r, c]: c += 1
        w = (c - start) * cell
        x = (BORDER + start) * cell + w / 2
        y = SIZE - (BORDER + r + 0.5) * cell  # row 0 at the top
        parts.append(trimesh.creation.box(extents=(w, cell, RAISE + 0.02),
                     transform=trimesh.transformations.translation_matrix((x, y, BASE + RAISE / 2 - 0.01))))
mesh = trimesh.boolean.union(parts, engine="manifold")
print("modules", n, "x", n, "| cell %.2f mm | watertight %s | %d faces" % (cell, mesh.is_watertight, len(mesh.faces)))
mesh.export("qr/qr-print-70mm.stl")
mesh.export("qr/qr-print-70mm.3mf")
