# Builds bikaner-data.js: every street and building within 5 km of Jawahar Nagar, Bikaner.
# Usage: python tools/build-bikaner.py <folder>   The folder holds osm.json (OpenStreetMap, from Overpass), building.parquet and
# place.parquet (Overture Maps) and dem/14_x_y.png (terrarium height tiles).
import base64, collections, heapq, json, math, os, sys
import duckdb, numpy as np, shapely
from PIL import Image
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

SRC, LAT0, LON0, R, U = sys.argv[1], 28.0214, 73.2893, 5000, .2   # U: size of one step in the stored numbers, in metres
KX, KZ = math.cos(math.radians(LAT0)) * 111412.84 - math.cos(3 * math.radians(LAT0)) * 93.5, 111132.92 - 559.82 * math.cos(2 * math.radians(LAT0))
X = lambda lon: (lon - LON0) * KX
Z = lambda lat: (LAT0 - lat) * KZ
q = lambda v: round(v / U)
b64 = lambda a: base64.b64encode(np.asarray(a, dtype="<i2").tobytes()).decode()
circle = Point(0, 0).buffer(R, 90)
els = json.load(open(SRC + "/osm.json", encoding="utf-8"))["elements"]

# ---------- ground height, on a 50 m grid. The tiles include houses and trees, so they are smoothed. ----------
N, tiles = 2 ** 14 * 256, {}
def px(x, y):
    k = (x >> 8, y >> 8)
    if k not in tiles:
        p = f"{SRC}/dem/14_{k[0]}_{k[1]}.png"
        a = np.asarray(Image.open(p).convert("RGB"), dtype=float) if os.path.exists(p) else None
        tiles[k] = None if a is None else a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return None if tiles[k] is None else tiles[k][y & 255, x & 255]
G0, GS, GN = -7000, 50, 281
H = np.full((GN, GN), np.nan)
for k in range(GN):
    for i in range(GN):
        lon, lat = LON0 + (G0 + i * GS) / KX, LAT0 - (G0 + k * GS) / KZ
        v = px(int((lon + 180) / 360 * N), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * N))
        if v is not None: H[k, i] = v
H = np.where(np.isnan(H), np.nanmean(H), H)
g = np.exp(-np.arange(-6, 7) ** 2 / (2 * 2.4 ** 2)); g /= g.sum()
P = np.pad(H, 6, mode="edge"); P = np.apply_along_axis(lambda r: np.convolve(r, g, "valid"), 0, P); H = np.apply_along_axis(lambda r: np.convolve(r, g, "valid"), 1, P)

# ---------- streets ----------
RANK = dict(track=1, service=2, living_street=2, residential=3, unclassified=4, road=3, tertiary=5, tertiary_link=5, secondary=6, secondary_link=6, primary=7, primary_link=7, trunk=8, trunk_link=8)
WIDE = {1: (1.6, 1.6), 2: (2.2, 1.6), 3: (3.0, 1.75), 4: (3.3, 2.2), 5: (4.2, 2.9), 6: (4.6, 3.3), 7: (5.2, 3.6), 8: (5.4, 3.8)}  # half width: usual, least
ways = []
for e in els:
    t = e.get("tags", {})
    if e["type"] != "way" or t.get("highway") not in RANK or t.get("area") == "yes": continue
    pts = [(q(X(p["lon"])), q(Z(p["lat"]))) for p in e["geometry"]]
    pts = [p for i, p in enumerate(pts) if not i or p != pts[i - 1]]
    run = []                                   # keep the parts inside the circle
    for p in pts + [None]:
        if p and math.hypot(*p) * U < R + 60: run.append(p); continue
        if len(run) > 1: ways.append(dict(id=e["id"], r=RANK[t["highway"]], t=t, p=run, one=t.get("oneway") in ("yes", "-1", "1")))
        run = []
for w in ways:
    if w["t"].get("oneway") == "-1": w["p"].reverse()
print("ways", len(ways))

con = duckdb.connect()
rows = con.execute(f"select id,name,class,subtype,g from '{SRC}/building.parquet'").fetchall()
raw = shapely.from_wkt([r[4] for r in rows]); raw = shapely.transform(raw, lambda c: np.column_stack([(c[:, 0] - LON0) * KX, (LAT0 - c[:, 1]) * KZ]))
keep = [(r, b) for r, b in zip(rows, raw) if circle.contains(b.centroid)]
geo = [b if b.geom_type == "Polygon" else max(b.geoms, key=lambda a: a.area) for _, b in keep]; info = [r for r, _ in keep]
geo = [Polygon(b.exterior) if b.exterior else b for b in geo]; geo = [b if b.is_valid else b.buffer(0) for b in geo]
tree = STRtree(geo); print("buildings", len(geo))

lines = [LineString([(a * U, b * U) for a, b in w["p"]]) for w in ways]
for w, L in zip(ways, lines):                  # a street is as wide as its class, or as the houses leave room for
    full, least = WIDE[w["r"]]
    if w["one"] and w["r"] >= 5: full, least = min(full, 4.0), min(least, 3.3)
    s = [L.interpolate(d) for d in np.arange(4, max(L.length, 4.1), 9)]
    i, d = tree.query_nearest(s, return_distance=True, all_matches=False); w["hw"] = round(float(min(full, max(least, np.percentile(d, 30) - .3))), 1)

# Flyovers stand 6.4 m above the ground and their roads climb at 5.5 %. On a long one the map's bridge line includes the climb
# at both ends; on a short one the roads that lead to it do the climbing.
TOP, SLOPE = 6.4, .055
def fine(p, step=100):                         # extra points, so that a climb can start between two mapped points
    o = [p[0]]
    for a, b in zip(p, p[1:]):
        n = max(1, math.ceil(math.hypot(a[0] - b[0], a[1] - b[1]) / step)); o += [(round(a[0] + (b[0] - a[0]) * k / n), round(a[1] + (b[1] - a[1]) * k / n)) for k in range(1, n + 1)]
    return [q_ for i, q_ in enumerate(o) if not i or q_ != o[i - 1]]
top, link, deck, plain = {}, collections.defaultdict(list), collections.defaultdict(list), set()
for w, L in zip(ways, lines):
    if w["t"].get("bridge") not in (None, "no") and w["r"] >= 4 and (L.length > 60 or "Flyover" in w["t"].get("name", "")): w["br"] = 1; w["p"] = fine(w["p"])
    else: plain.update(w["p"])
    for a, b in zip(w["p"], w["p"][1:]):
        d = math.hypot(a[0] - b[0], a[1] - b[1]) * U; link[a].append((b, d)); link[b].append((a, d))
        if w.get("br"): deck[a].append((b, d)); deck[b].append((a, d))
seen = set()
for start in list(deck):
    if start in seen: continue
    part, todo = {start}, [start]
    while todo:
        for o, _ in deck[todo.pop()]:
            if o not in part: part.add(o); todo.append(o)
    seen |= part; size = sum(d for p in part for _, d in deck[p]) / 2; ends_ = [p for p in part if p in plain or len(deck[p]) == 1]; far = {p: 0 for p in ends_}; hp = [(0, p) for p in ends_]; heapq.heapify(hp)
    while hp:
        d0, p = heapq.heappop(hp)
        if d0 > far[p]: continue
        for o, d in deck[p]:
            if d0 + d < far.get(o, 1e9): far[o] = d0 + d; heapq.heappush(hp, (d0 + d, o))
    for p in part: top[p] = min(TOP, far[p] * SLOPE) if size > 300 else TOP
    print("flyover", round(size), "m, at", round(start[0] * U), round(start[1] * U))
heap = [(-v, p) for p, v in top.items()]; heapq.heapify(heap)
while heap:
    v, p = heapq.heappop(heap); v = -v
    if v < top.get(p, 0): continue
    for o, d in link[p]:
        n = v - d * SLOPE
        if n > .05 and n > top.get(o, 0): top[o] = n; heapq.heappush(heap, (-n, o))
names, roads = {}, []
for w in ways:
    t = w["t"]; nm = t.get("name:en") or t.get("name") or t.get("ref") or ""; k = names.setdefault(nm, len(names))
    s = {"concrete": 1, "paving_stones": 2, "unpaved": 3, "dirt": 3, "ground": 3, "sand": 3, "compacted": 3, "gravel": 3}.get(t.get("surface"), 3 if w["r"] == 1 else 0)
    d = [w["p"][0]] + [(b[0] - a[0], b[1] - a[1]) for a, b in zip(w["p"], w["p"][1:])]
    up = [round(top.get(p, 0) * 10) for p in w["p"]]
    roads.append([w["r"], round(w["hw"] * 10), int(w["one"]), s, k, w.get("br", 0), b64(np.array(w["p"]).ravel())] + ([up] if any(up) else []))
print("raised points", len(top), "bridges", sum(w.get("br", 0) for w in ways))

# ---------- buildings: trimmed so that no house stands in a street ----------
strips = [L.buffer(w["hw"] + (.5 if w["r"] > 3 else .3), 4) for w, L in zip(ways, lines)]; roadTree = STRtree(strips)
hit = collections.defaultdict(list); a, b = roadTree.query(geo, predicate="intersects")
for i, j in zip(a, b): hit[i].append(j)
trk = [LineString([(X(p["lon"]), Z(p["lat"])) for p in e["geometry"]]) for e in els if e["type"] == "way" and e.get("tags", {}).get("railway") in ("rail", "siding", "yard")]; trk = [l for l in trk if l.distance(Point(0, 0)) < R]
railWay = shapely.union_all([l.buffer(2.6) for l in trk])
holy = [(X(e["lon"]), Z(e["lat"])) for e in els if e["type"] == "node" and e.get("tags", {}).get("amenity") == "place_of_worship" and e["tags"].get("religion") != "muslim"]
place = con.execute(f"select name,cat,confidence,x,y from '{SRC}/place.parquet' where name is not null").fetchall()
holy += [(X(p[3]), Z(p[4])) for p in place if p[1] == "hindu_place_of_worship"]
mosque = [(X(e["lon"]), Z(e["lat"])) for e in els if e["type"] == "node" and e.get("tags", {}).get("religion") == "muslim"] + [(X(p[3]), Z(p[4])) for p in place if p[1] and "islam" in p[1] or p[1] and "mosque" in p[1]]
palace = [Polygon([(X(p["lon"]), Z(p["lat"])) for p in e["geometry"]]).buffer(0) for e in els if e["type"] == "way" and len(e.get("geometry", [])) > 3 and e.get("tags", {}).get("historic") in ("castle", "manor")]
out, cut, gone = [], 0, 0; done = []
for i, B in enumerate(geo):
    A0 = B.area
    if hit[i]: B = B.difference(shapely.union_all([strips[j] for j in hit[i]])); cut += 1
    if B.intersects(railWay): B = B.difference(railWay)
    if B.is_empty: gone += 1; continue
    if B.geom_type != "Polygon": B = max((b for b in B.geoms if b.geom_type == "Polygon"), key=lambda a: a.area, default=None)
    if B is None: gone += 1; continue
    B = B.simplify(.35 if A0 < 400 else .5)
    if B.geom_type != "Polygon" or B.area < 9 or B.area < A0 * .3 or 2 * math.sqrt(math.pi * B.area) / B.length < .3: gone += 1; continue
    done.append((B, info[i]))
tr = STRtree([b for b, _ in done]); kind = [0] * len(done)
for i, (B, r) in enumerate(done): kind[i] = 4 if r[2] in ("school", "college", "university", "hospital") else 3 if r[2] == "train_station" else 0
for pts, k in ((holy, 2), (mosque, 5)):
    ok = [p for p in pts if math.hypot(*p) < R]
    for i, d in zip(*(lambda r: (r[0][1], r[1]))(tr.query_nearest([Point(p) for p in ok], return_distance=True, all_matches=False))):
        if d < 14 and done[i][0].area < 700: kind[i] = k
for P_ in palace:
    for i in tr.query(P_, predicate="intersects"):
        if done[i][0].intersection(P_).area > done[i][0].area * .5: kind[i] = 1
flat, head = [], []
for (B, r), k in zip(done, kind):
    c = list(B.exterior.coords)[:-1]
    if not B.exterior.is_ccw: c.reverse()
    head.append(len(c) * 8 + k); flat += [v for p in c for v in (q(p[0]), q(p[1]))]
print("kept", len(done), "trimmed", cut, "left out", gone, collections.Counter(kind))

# ---------- other things ----------
areas = collections.defaultdict(list)
for e in els:
    t = e.get("tags", {}); rings = [e["geometry"]] if e["type"] == "way" and "geometry" in e else [m["geometry"] for m in e.get("members", []) if m.get("role") == "outer" and "geometry" in m]
    k = "water" if t.get("natural") == "water" or t.get("landuse") in ("reservoir", "basin") else "park" if t.get("leisure") in ("park", "garden", "golf_course") else "pitch" if t.get("leisure") in ("pitch", "stadium", "track") else "wood" if t.get("natural") in ("wood", "scrub") or t.get("landuse") == "forest" else "farm" if t.get("landuse") in ("farmland", "orchard") else "fort" if t.get("name") == "Junagarh Fort" else None
    if not k: continue
    for g_ in rings:
        c = [(X(p["lon"]), Z(p["lat"])) for p in g_]
        if len(c) < 4 or c[0] != c[-1]: continue
        A = Polygon(c).buffer(0).intersection(circle)
        for a in getattr(A, "geoms", [A]):
            if a.geom_type == "Polygon" and a.area > 60: areas[k].append([q(v) for p in list(a.simplify(.6).exterior.coords)[:-1] for v in p])
rail = [b64([q(v) for p in l.intersection(circle).coords for v in p]) for l in trk if l.intersection(circle).geom_type == "LineString"]
sig = [[q(X(e["lon"])), q(Z(e["lat"]))] for e in els if e["type"] == "node" and e.get("tags", {}).get("highway") == "traffic_signals"]
spots = [[t.get("name:en") or t.get("name"), t.get("place") or t.get("historic") or t.get("railway"), q(X(e["lon"])), q(Z(e["lat"]))] for e in els if e["type"] == "node" and (t := e.get("tags", {})).get("name") and (t.get("place") or t.get("historic") or t.get("railway") == "station") and math.hypot(X(e["lon"]), Z(e["lat"])) < R]
spots += [[t.get("name:en") or t["name"], t.get("historic") or "place", q(X(c[0])), q(Z(c[1]))] for e in els if e["type"] == "way" and (t := e.get("tags", {})).get("name") and (t.get("historic") or t.get("natural") == "water") for c in [np.mean([(p["lon"], p["lat"]) for p in e["geometry"]], axis=0)] if math.hypot(X(c[0]), Z(c[1])) < R]
shops = [[p[0][:34], p[1] or "", q(X(p[3])), q(Z(p[4]))] for p in place if p[2] > .45 and len(p[0]) > 2 and "home" != p[1] and math.hypot(X(p[3]), Z(p[4])) < R and p[1] not in ("park", "home_service")]
D = dict(name="Bikaner", centre=[LAT0, LON0], radius=R, unit=U, dem=dict(x0=G0, z0=G0, s=GS, n=GN, d=b64(np.round(H.ravel() * 20) - 4000)), names=list(names), roads=roads, bn=base64.b64encode(np.array(head, dtype="<u2").tobytes()).decode(), bp=b64(flat), areas=areas, rail=rail, signals=sig, spots=spots, shops=shops)
s = "window.BIKANER=" + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";\nif(typeof module!==\"undefined\")module.exports=window.BIKANER;\n"
s = "if(typeof window===\"undefined\")globalThis.window=globalThis;" + s
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "bikaner-data.js"), "w", encoding="utf-8").write(s)
print("height", H.min().round(1), H.max().round(1), "slope max", (np.abs(np.diff(H, axis=0)).max() / GS).round(3), "size MB", round(len(s) / 1e6, 2), {k: len(v) for k, v in areas.items()}, "signs", len(shops), "spots", len(spots), "rail", len(rail), "signals", len(sig))
print([s for s in spots if s[1] in ("castle", "city_gate", "station", "place", "manor", "monument", "memorial")])
