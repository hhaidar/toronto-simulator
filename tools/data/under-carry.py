# Footpaths below the railway at York, Bay and Lower Simcoe: joins the dead ends and moves the points between the arches and the wall.
# Touches these entries only, and stops if one of them is not what it was: python3 -I under-carry.py <streets.json in> <streets.json out>
import json, sys
raw = open(sys.argv[1], encoding='utf8').read(); s = json.loads(raw); N, E = s['walkNodes'], s['walkEdges']; say = lambda t: json.dumps(t, separators=(',', ':'), ensure_ascii=False)
assert say(s) == raw.rstrip('\n'), 'would be written differently as a whole'
def at(x, z): # the points of a path slide along it by a step or two when something changes at its other end (the stairs of the subway at Union did that)
    l = [i for i, n in enumerate(N) if abs(n['x'] - x) < 0.6 and abs(n['z'] - z) < 4.5]; assert l, ('no point at', x, z); return min(l, key=lambda i: abs(N[i]['x'] - x) + abs(N[i]['z'] - z))
def move(x, z, to): i = at(x, z); N[i]['x'] = to; return i
def new(x, z): N.append({'x': x, 'z': z}); return len(N) - 1
def join(a, b, w): assert not any({e['a'], e['b']} == {a, b} for e in E), ('there already', a, b); E.append({'a': a, 'b': b, 'kind': 0, 'width': w})
def narrow(a, b, w):
    l = [e for e in E if {e['a'], e['b']} == {a, b}]; assert len(l) == 1, (a, b, l); l[0]['width'] = w
n0, e0 = len(N), len(E)
# York, east side: between the arches and the front of the station; west side: beside the wall
a, b, c, d, e = at(-156.9, 216.0), new(-156.35, 236.0), move(-157.4, 322.8, -156.6), move(-157.4, 339.1, -156.65), at(-157.4, 347.4); join(a, b, 2.6); join(b, c, 2.6); narrow(c, d, 2.6); narrow(d, e, 3)
a, b, c = at(-176.1, 216.6), new(-176.95, 231.0), at(-177.2, 321.7); join(a, b, 4); join(b, c, 4)
# Bay, west side
a, b, c, d = at(102.4, 232.0), new(101.9, 237.0), move(103.1, 312.1, 102.4), move(103.3, 333.4, 102.5); join(a, b, 2.6); join(b, c, 2.6); narrow(c, d, 2.6)
# Lower Simcoe, east side behind the columns; on the west side a hotel stands on the pavement north of the bridge (buildings.json), there it stays a dead end
a, b = move(-390.4, 313.5, -391.0), at(-390.4, 333.6); narrow(a, b, 3)
l = [move(-370.3, 243.4, -369.6), move(-370.4, 261.6, -369.4), move(-370.4, 279.7, -369.4), move(-370.5, 297.2, -369.5), move(-370.5, 316.6, -369.6)]; narrow(l[0], l[1], 2.8); narrow(l[1], l[2], 2.8); join(l[2], l[3], 2.8); narrow(l[3], l[4], 2.8)
open(sys.argv[2], 'w', encoding='utf8').write(say(s) + ('\n' if raw.endswith('\n') else '')); print(len(N) - n0, 'points and', len(E) - e0, 'footpaths added,', len(raw), '→', len(say(s)), 'characters')
