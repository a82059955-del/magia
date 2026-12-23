#ifndef MAGIA_HCA_DECRYPT_H
#define MAGIA_HCA_DECRYPT_H
/* HCA (CRI ADX2) header parse + cipher type 0/1/56 decryption. */
#include <stdint.h>
#include <string.h>

#define MAGIA_HCA_KEY 20536401ULL

static const unsigned short hca_crc_table[256] = {
 0x0000,0x8005,0x800F,0x000A,0x801B,0x001E,0x0014,0x8011,0x8033,0x0036,0x003C,0x8039,0x0028,0x802D,0x8027,0x0022,
 0x8063,0x0066,0x006C,0x8069,0x0078,0x807D,0x8077,0x0072,0x0050,0x8055,0x805F,0x005A,0x804B,0x004E,0x0044,0x8041,
 0x80C3,0x00C6,0x00CC,0x80C9,0x00D8,0x80DD,0x80D7,0x00D2,0x00F0,0x80F5,0x80FF,0x00FA,0x80EB,0x00EE,0x00E4,0x80E1,
 0x00A0,0x80A5,0x80AF,0x00AA,0x80BB,0x00BE,0x00B4,0x80B1,0x8093,0x0096,0x009C,0x8099,0x0088,0x808D,0x8087,0x0082,
 0x8183,0x0186,0x018C,0x8189,0x0198,0x819D,0x8197,0x0192,0x01B0,0x81B5,0x81BF,0x01BA,0x81AB,0x01AE,0x01A4,0x81A1,
 0x01E0,0x81E5,0x81EF,0x01EA,0x81FB,0x01FE,0x01F4,0x81F1,0x81D3,0x01D6,0x01DC,0x81D9,0x01C8,0x81CD,0x81C7,0x01C2,
 0x0140,0x8145,0x814F,0x014A,0x815B,0x015E,0x0154,0x8151,0x8173,0x0176,0x017C,0x8179,0x0168,0x816D,0x8167,0x0162,
 0x8123,0x0126,0x012C,0x8129,0x0138,0x813D,0x8137,0x0132,0x0110,0x8115,0x811F,0x011A,0x810B,0x010E,0x0104,0x8101,
 0x8303,0x0306,0x030C,0x8309,0x0318,0x831D,0x8317,0x0312,0x0330,0x8335,0x833F,0x033A,0x832B,0x032E,0x0324,0x8321,
 0x0360,0x8365,0x836F,0x036A,0x837B,0x037E,0x0374,0x8371,0x8353,0x0356,0x035C,0x8359,0x0348,0x834D,0x8347,0x0342,
 0x03C0,0x83C5,0x83CF,0x03CA,0x83DB,0x03DE,0x03D4,0x83D1,0x83F3,0x03F6,0x03FC,0x83F9,0x03E8,0x83ED,0x83E7,0x03E2,
 0x83A3,0x03A6,0x03AC,0x83A9,0x03B8,0x83BD,0x83B7,0x03B2,0x0390,0x8395,0x839F,0x039A,0x838B,0x038E,0x0384,0x8381,
 0x0280,0x8285,0x828F,0x028A,0x829B,0x029E,0x0294,0x8291,0x82B3,0x02B6,0x02BC,0x82B9,0x02A8,0x82AD,0x82A7,0x02A2,
 0x82E3,0x02E6,0x02EC,0x82E9,0x02F8,0x82FD,0x82F7,0x02F2,0x02D0,0x82D5,0x82DF,0x02DA,0x82CB,0x02CE,0x02C4,0x82C1,
 0x8243,0x0246,0x024C,0x8249,0x0258,0x825D,0x8257,0x0252,0x0270,0x8275,0x827F,0x027A,0x826B,0x026E,0x0264,0x8261,
 0x0220,0x8225,0x822F,0x022A,0x823B,0x023E,0x0234,0x8231,0x8213,0x0216,0x021C,0x8219,0x0208,0x820D,0x8207,0x0202,
};

static unsigned short hca_crc16(const unsigned char *d, unsigned n) {
    unsigned short sum = 0;
    for (unsigned i = 0; i < n; i++)
        sum = (unsigned short)((sum << 8) ^ hca_crc_table[(sum >> 8) ^ d[i]]);
    return sum;
}

static void hca_row(unsigned char r[16], unsigned char seed) {
    int x = seed >> 4;
    int mul = ((seed & 1) << 3) | 5;
    int add = (seed & 0xE) | 1;
    for (int i = 0; i < 16; i++) { x = (x * mul + add) & 0xF; r[i] = (unsigned char)x; }
}

static void hca_cipher_init0(unsigned char t[256]) { for (int i = 0; i < 256; i++) t[i] = (unsigned char)i; }

static void hca_cipher_init1(unsigned char t[256]) {
    int v = 0;
    for (int i = 1; i < 255; i++) {
        v = (v * 13 + 11) & 0xFF;
        if (v == 0 || v == 0xFF) v = (v * 13 + 11) & 0xFF;
        t[i] = (unsigned char)v;
    }
    t[0] = 0; t[255] = 0xFF;
}

static void hca_cipher_init56(unsigned char t[256], unsigned long long keycode) {
    unsigned char kc[8], seed[16], base[256], row[16], col[16];
    int r, c;
    if (keycode != 0) keycode--;
    for (r = 0; r < 7; r++) { kc[r] = (unsigned char)(keycode & 0xFF); keycode >>= 8; }
    kc[7] = 0;
    seed[0x00] = kc[1];           seed[0x01] = (unsigned char)(kc[1] ^ kc[6]);
    seed[0x02] = (unsigned char)(kc[2] ^ kc[3]); seed[0x03] = kc[2];
    seed[0x04] = (unsigned char)(kc[2] ^ kc[1]); seed[0x05] = (unsigned char)(kc[3] ^ kc[4]);
    seed[0x06] = kc[3];           seed[0x07] = (unsigned char)(kc[3] ^ kc[2]);
    seed[0x08] = (unsigned char)(kc[4] ^ kc[5]); seed[0x09] = kc[4];
    seed[0x0A] = (unsigned char)(kc[4] ^ kc[3]); seed[0x0B] = (unsigned char)(kc[5] ^ kc[6]);
    seed[0x0C] = kc[5];           seed[0x0D] = (unsigned char)(kc[5] ^ kc[4]);
    seed[0x0E] = (unsigned char)(kc[6] ^ kc[1]); seed[0x0F] = kc[6];
    hca_row(row, kc[0]);
    for (r = 0; r < 16; r++) {
        hca_row(col, seed[r]);
        unsigned char nb = (unsigned char)(row[r] << 4);
        for (c = 0; c < 16; c++) base[r * 16 + c] = (unsigned char)(nb | col[c]);
    }
    int x = 0, pos = 1;
    for (int i = 0; i < 256; i++) {
        x = (x + 17) & 0xFF;
        if (base[x] != 0 && base[x] != 0xFF) t[pos++] = base[x];
    }
    t[0] = 0; t[255] = 0xFF;
}

static void hca_invert_table(const unsigned char t[256], unsigned char inv[256]) {
    for (int i = 0; i < 256; i++) inv[t[i]] = (unsigned char)i;
}

static int hca_find_chunk(const unsigned char *b, unsigned head,
                          unsigned char t0, unsigned char t1, unsigned char t2, unsigned char t3) {
    for (unsigned j = 8; j + 6 <= head; j++) {
        if (((b[j] & 0x7F) == t0) && ((b[j + 1] & 0x7F) == t1) &&
            ((b[j + 2] & 0x7F) == t2) && ((b[j + 3] & 0x7F) == t3))
            return (int)j;
    }
    return -1;
}

static unsigned hca_chunk_size(const unsigned char *b, unsigned p, unsigned head) {
    unsigned char a = b[p] & 0x7F, c = b[p + 1] & 0x7F, d = b[p + 2] & 0x7F, e = b[p + 3] & 0x7F;
    if (a == 'f' && c == 'm' && d == 't' && e == 0) return 16;
    if (a == 'c' && c == 'o' && d == 'm' && e == 'p') return 16;
    if (a == 'd' && c == 'e' && d == 'c' && e == 0) return 12;
    if (a == 'v' && c == 'b' && d == 'r' && e == 0) return 8;
    if (a == 'a' && c == 't' && d == 'h' && e == 0) return 6;
    if (a == 'l' && c == 'o' && d == 'o' && e == 'p') return 16;
    if (a == 'c' && c == 'i' && d == 'p' && e == 'h') return 6;
    if (a == 'r' && c == 'v' && d == 'a' && e == 0) return 8;
    if (a == 'c' && c == 'o' && d == 'm' && e == 'm') {
        if (p + 4 >= head) return 0;
        return 5 + b[p + 4];
    }
    if (a == 'p' && c == 'a' && d == 'd' && e == 0) {
        if (p + 4 > head - 2) return 0;
        return head - 2 - p;
    }
    return 0;
}

static int hca_decrypt(void *buf, unsigned n, unsigned long long key) {
    unsigned char *b = (unsigned char *)buf;
    if (n < 16) return -1;
    if (((b[0] & 0x7F) != 'H') || ((b[1] & 0x7F) != 'C') ||
        ((b[2] & 0x7F) != 'A') || ((b[3] & 0x7F) != 0)) return -1;
    unsigned head = (unsigned)b[6] * 256u + b[7];
    if (head < 8 || head > n) return -2;

    int ci = hca_find_chunk(b, head, 'c', 'i', 'p', 'h');
    if (ci < 0) return 0;
    unsigned ciph_type = (unsigned)b[ci + 4] * 256u + b[ci + 5];
    if (ciph_type == 0) return 0;
    if (ciph_type != 1 && ciph_type != 56) return -4;

    int cm = hca_find_chunk(b, head, 'c', 'o', 'm', 'p');
    int fm = hca_find_chunk(b, head, 'f', 'm', 't', 0);
    if (cm < 0 || fm < 0) return -3;
    unsigned frame_size  = (unsigned)b[cm + 4] * 256u + b[cm + 5];
    unsigned frame_count = ((unsigned)b[fm + 8] << 24) | ((unsigned)b[fm + 9] << 16) |
                           ((unsigned)b[fm + 10] << 8) | (unsigned)b[fm + 11];
    if (frame_size < 2 || frame_count == 0) return -5;
    if ((unsigned long long)head + (unsigned long long)frame_size * frame_count > n) return -6;

    unsigned char table[256];
    if (ciph_type == 1) hca_cipher_init1(table);
    else hca_cipher_init56(table, key);

    for (unsigned f = 0; f < frame_count; f++) {
        unsigned char *frame = b + head + (unsigned long long)f * frame_size;
        for (unsigned i = 0; i < frame_size - 2; i++) frame[i] = table[frame[i]];
        unsigned short c = hca_crc16(frame, frame_size - 2);
        frame[frame_size - 2] = (unsigned char)(c >> 8);
        frame[frame_size - 1] = (unsigned char)(c & 0xFF);
    }

    b[0] &= 0x7F; b[1] &= 0x7F; b[2] &= 0x7F; b[3] &= 0x7F;
    for (unsigned p = 8; p + 4 <= head - 2; ) {
        unsigned sz = hca_chunk_size(b, p, head);
        if (sz < 4 || p + sz > head - 2) break;
        b[p] &= 0x7F; b[p + 1] &= 0x7F; b[p + 2] &= 0x7F; b[p + 3] &= 0x7F;
        p += sz;
    }

    b[ci + 4] = 0; b[ci + 5] = 0;
    unsigned short hc = hca_crc16(b, head - 2);
    b[head - 2] = (unsigned char)(hc >> 8);
    b[head - 1] = (unsigned char)(hc & 0xFF);
    return 1;
}
#endif
