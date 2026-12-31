"""Preserve QbSave::encode's success bit at the CN92 completion callback."""
import hashlib
import struct


# Guard the caller, constructor return convention, encoder, saveFile result,
# deleting destructor and serializer versions before changing any instruction.
REGIONS = (
    # All five encodeModel callers. The first three select the current
    # account's default file. Recovery and debug write separate files.
    (0xab900, 0xab93c, 'fc6982fc7ec02cb9f382ba8a8d18146f2189b522cdedbca4b417819f28633446'),
    (0x184cc8, 0x184d08, '55d37dbb4c3b7a8253f7a7a220a5e34080826410e8f0f6d18aebe28acdcd2b65'),
    (0x282ac0, 0x282b00, '0e9d938aead852b1b784d32695a876770e82f8d96da545a5350cda990ac884e3'),
    (0x21c598, 0x21c5b8, '999b6688146a6942b91c26b79e26e3f6f0f2cccf5c4cb5430b3cce7ddb341978'),
    (0x1414cc, 0x1414e4, 'd25e3938427fac61d035e3bc44439aaed52c68647168847999ebb58784bcacdf'),
    (0x141664, 0x1417b0, 'eda23ac4a5ae126d60203e8fad415d9955e08198486e6ed53bd87e5388ae0bab'),
    (0x18534c, 0x185490, '57ec0562be2667d00906525920f63e0d695d37d2efcdeda43827a6757ece9deb'),
    (0x24b80, 0x251ac, '31a78507cdf95518cc71d37a9b251ed93af8334b764d3369bcee2950b84440f0'),
    (0xc32e0, 0xc33e0, '1369359514c326bab72f3af4807780a97fe7f88917207bc9beeeaf1f20ec5cd2'),
    (0x185598, 0x1855ac, 'f02d550f8e78378655b314f46b2058d6d3b531b5023dee4e40bc22e38abe7877'),
    (0xf82f18, 0xf82f20, 'f3ef2d43bf5ae37452e7f59cde6b9f16c12efdc22653a3e29d10de42f082f4bb'),
    (0x187fd0, 0x188334, '0ebe8135ce543ff03c37ea558e087c93b49ebe9222ca4c373a4ab6349fd97fe3'),
    (0x11c8d0, 0x11cca4, 'a30b8f6c13220767010b4158aa8bdf786a585abc1bd2a3f070716b48f884ccdf'),
    (0x10a830, 0x10ac20, 'bcb9ce5c6537b31dee3b9d8928040691cdac8df99c7d00ff3bec15f00905c3c1'),
    (0xf83ac0, 0xf83ad8, '75c601b100099ed176b6408e7f82dd119e41e865cca2c51af0e3bd8041724d6e'),
)


def apply(out: bytearray):
    for start, end, expected in REGIONS:
        if hashlib.sha256(out[start:end]).hexdigest() != expected:
            raise ValueError(f'Unexpected CN92 battle save path at {start:#x}')

    # w4 is 0 only for the three account saves. Keep it above SaveMode
    # in callee-saved x21. All callers pass w1 and w4 as 32-bit literals.
    struct.pack_into('<I', out, 0x141684, 0xaa048035)  # orr x21,x1,x4,lsl #32

    # QbSave122's constructor already returns this in x0. Pass the original
    # mode in w1 and move the other arguments and call one instruction up.
    # Only a successful account save produces 1 (success - forced). The
    # original destructor still receives this in x0 and ignores w1.
    struct.pack_into('<I', out, 0x1416c4, 0x2a1503e1)  # mov w1,w21
    out[0x1416c8:0x1416d4] = out[0x1416cc:0x1416d8]
    struct.pack_into('<2I', out, 0x1416d4, 0x97fb8d2b, 0xcb558001)  # bl encode / sub x1,x0,x21,lsr #32
