#!/usr/bin/env python3
# master.bin（MCATBIN1 紧凑格式）解析器——引擎主数据的完整读取。
# 用法: python3 parse_master_bin.py <master.bin路径> [查询关键词]
#   不带关键词: 输出顶层键 + 统计
#   带关键词: 输出包含该值的路径与父对象（如 310012）
import sys, struct

def parse(path):
    d = open(path, 'rb').read()
    assert d[:8] == b'MCATBIN1', '不是 MCATBIN1'
    count = struct.unpack('>I', d[8:12])[0]
    root = struct.unpack('>I', d[12:16])[0]
    at = 20
    nodes = []
    def tk(n):
        nonlocal at
        s = at; at += n; return s
    def u32():
        s = tk(4); return struct.unpack('>I', d[s:s+4])[0]
    def ref(i): return nodes[i]
    for i in range(count):
        kind = d[tk(1)]
        if kind == 0: v = None
        elif kind == 1: v = False
        elif kind == 2: v = True
        elif kind == 3:
            s = tk(8); v = struct.unpack('>d', d[s:s+8])[0]
        elif kind == 4:
            n = u32(); s = tk(n); v = d[s:s+n].decode('utf-8')
        elif kind == 5:
            n = u32(); v = [ref(u32()) for _ in range(n)]
        elif kind == 6:
            n = u32(); v = {}
            for _ in range(n):
                kid = u32(); key = ref(kid); vid = u32(); val = ref(vid)
                v[key] = val
            if n > 16:
                _ = [u32() for _ in range(n)]
        else:
            raise SystemExit(f'未知 kind {kind} at {at-1}')
        nodes.append(v)
    assert at == len(d), f'尾部剩余 {len(d)-at} 字节'
    return nodes[root]

def main():
    path = sys.argv[1] if len(sys.argv) > 1 else 'master.bin'
    kw = sys.argv[2] if len(sys.argv) > 2 else None
    root = parse(path)
    print(f'解析成功: {path}')
    print('顶层键:', list(root.keys()) if isinstance(root, dict) else type(root))
    if kw:
        hits = []
        def walk(o, parent=None, p=''):
            if isinstance(o, dict):
                for k, v in o.items():
                    if str(v) == kw:
                        hits.append((p, k, parent))
                    walk(v, o, p + '/' + str(k))
            elif isinstance(o, list):
                for j, v in enumerate(o):
                    walk(v, o, p + f'[{j}]')
        walk(root)
        print(f'\n「{kw}」命中 {len(hits)} 处:')
        for p, k, parent in hits[:10]:
            print(' 路径:', p)
            if isinstance(parent, dict):
                for fk in list(parent.keys())[:20]:
                    print(f'    {fk} = {str(parent[fk])[:80]}')

if __name__ == '__main__':
    main()
