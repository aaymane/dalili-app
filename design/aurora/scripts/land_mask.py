"""Masque des terres (équirectangulaire) pour le globe : Natural Earth 1:110m (domaine public) -> PGM.
usage : python3 -I land_mask.py land.geojson sortie.pgm [largeur]"""
import json, sys
src, out = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
H = W // 2
SS = 2  # suréchantillonnage : bords doux
w, h = W * SS, H * SS
grid = [bytearray(w) for _ in range(h)]
polys = []
for f in json.load(open(src))["features"]:
    g = f["geometry"]
    polys += g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
for rings in polys:
    pts = [[((x + 180) / 360 * w, (90 - y) / 180 * h) for x, y in r] for r in rings]
    ys = [p[1] for r in pts for p in r]
    for row in range(max(0, int(min(ys))), min(h, int(max(ys)) + 1)):
        yc, xs = row + 0.5, []
        for r in pts:
            for (x1, y1), (x2, y2) in zip(r, r[1:]):
                if (y1 <= yc) != (y2 <= yc):
                    xs.append(x1 + (yc - y1) * (x2 - x1) / (y2 - y1))
        xs.sort()
        for a, b in zip(xs[::2], xs[1::2]):
            i, j = max(0, int(a + 0.5)), min(w, int(b + 0.5))
            if j > i:
                grid[row][i:j] = b"\x01" * (j - i)
with open(out, "wb") as o:
    o.write(b"P5 %d %d 255\n" % (W, H))
    for y in range(H):
        o.write(bytes(255 * sum(grid[y * SS + b][x * SS + a] for a in range(SS) for b in range(SS)) // (SS * SS) for x in range(W)))
