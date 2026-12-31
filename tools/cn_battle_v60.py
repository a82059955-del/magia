"""Build the CN92 Mirrors adapters only on the verified native battle layout."""
from hashlib import sha256
from pathlib import Path
import sys

from cn_battle_v532 import stage as previous
import cn_draws60

# Lock, Magia, auto preferences, tickets, UI, Doppel, memoria, battle loop
# and both sequence tables. These are offsets in the V53.2 staged image.
REGIONS = (
    # V66: native lock propagation and ordinary / skill start-disc snapshots.
    (0xa99ec, 0xa9a04, 'c0aab6d1c53fd827fa4b6b801ccfd73d8092c8f2751b85141170e048cb437d41'),
    (0xa9b18, 0xa9bd8, '679a0aacbc93f56a3f8285cc4f2d29e6648456cc416d3c398c9a9ccd5d53016f'),
    (0xd357c, 0xd37d4, '6992aaf3ba120de7517ea21c8b445f264a111253b54a65afeff0c6f857ecfd64'),
    (0xd39fc, 0xd3d98, 'f3c2d62203fa82c58bb878cc925d090969f02012c49cc82251a41d2798247afd'),
    (0xd4760, 0xd4770, '7b4ec832ac59c1b4834976f2f604fdedfa85d7b4439c957ecbe7bb413f863b9a'),
    (0x28a7c0, 0x28a840, 'b5c9a261123dc2959ded19f764f9a128d1e6672ed21a43f33f0a1040b3a02b6e'),
    (0x189b4, 0x189f4, 'aea252dc6d05cfb47ef8bc2fcf8c66b485c00b5705768a1fb2454ba5f5aabc88'),
    (0xbce10, 0xbce70, '1ff0a056482bf1e0a539fe2848989a0ba598fc216b772bf2cfcab962d224e0e5'),
    (0x120f04, 0x122488, 'd0d61f523e1a56d9de60e94c13b039c1187d81f3f2e2f9501c6041558b4ea977'),
    (0x174bd0, 0x175870, 'f08c960c430998a71345120a16a159b48b16c427a4fd185333bee8f39d9e150c'),
    (0x22d8d4, 0x22da20, '23626a964c2aa102200773c90cd16f3cba936982a58884b457e1ae1c30a318fd'),
    (0x23bd60, 0x23bdc0, '4e8b40e317e8e0b7c04d14e9a206cecf0a53c2d9b48dac65d0e723ea828f1607'),
    (0x241a34, 0x241b30, '37c9f995a19521766e4e699426d133d5272cacde8223e9ab731fe2f2eb109ea8'),
    (0x27ff00, 0x282aa0, 'e234b2711042fce6fd7f113d3c3ca1a8394f51826f06cfa6e47dc2bf80a04c15'),
    (0x28760c, 0x28a624, 'ad0c44f1bb2fc62554a92619abb11c3b838956df0dcb7ac195f14b372fc94f83'),
    (0x2b7c6c, 0x2b82e8, 'dc810850e50fc13f8265e42386d95c6df7cfca3d6fe06daa017ba7ecaa31b097'),
    (0x1166de8, 0x11671b8, '7b88e9338b9e8fb9e1ffea4d8bb9016b189f64c667c07e4289226d6fbacd52f7'),
)


def stage(game):
    out = previous(game)
    for start, end, expected in REGIONS:
        if sha256(out[start:end]).hexdigest() != expected:
            raise ValueError(f'Unexpected CN92 Mirrors layout at {start:#x}')
    cn_draws60.apply(out)
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V60 verified CN92 battle layout and staged Mirrors gameplay draws')
