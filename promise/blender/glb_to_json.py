# models/*.glb を、中身を埋めこんだ glTF の JSON（*.gltf.json）に変える。公開ページは .glb を置けないため
import json, struct, base64, sys, pathlib
for f in sys.argv[1:]:
    b = pathlib.Path(f).read_bytes()
    assert b[:4] == b'glTF'
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    o = 20 + jl
    bl = struct.unpack('<I', b[o:o + 4])[0]
    binary = b[o + 8:o + 8 + bl]
    j['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(binary).decode()
    out = pathlib.Path(f).with_suffix('.gltf.json')
    out.write_text(json.dumps(j, separators=(',', ':')))
    print(out, out.stat().st_size)
