#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "HcaDecrypt.h"

static int failures = 0;
#define CHECK(c, msg) do { if (!(c)) { printf("FAIL  %s\n", msg); failures++; } else printf("ok    %s\n", msg); } while (0)

static int is_permutation(const unsigned char t[256]) {
    unsigned char seen[256]; memset(seen, 0, sizeof seen);
    for (int i = 0; i < 256; i++) seen[t[i]] = 1;
    for (int i = 0; i < 256; i++) if (!seen[i]) return 0;
    return 1;
}

int main(void) {
    CHECK(hca_crc16((const unsigned char *)"", 0) == 0, "crc16(empty) == 0");
    { unsigned char v[1] = {0x01}; CHECK(hca_crc16(v, 1) == 0x8005, "crc16([0x01]) == 0x8005"); }
    { unsigned char v[3] = {0x01, 0x80, 0x05}; CHECK(hca_crc16(v, 3) == 0, "crc16 appended-checksum property"); }
    { unsigned char t[256]; hca_cipher_init1(t);
      CHECK(t[0] == 0 && t[1] == 11 && t[2] == 154 && t[3] == 221 &&
            t[4] == 68 && t[5] == 127 && t[6] == 126, "type1 table known prefix");
      CHECK(t[255] == 0xFF, "type1 table[255] == 0xFF");
      CHECK(is_permutation(t), "type1 table is a permutation"); }
    { unsigned char t[256], inv[256], buf[256], rt[256]; int bad = 0;
      hca_cipher_init56(t, MAGIA_HCA_KEY);
      CHECK(is_permutation(t), "type56 table is a permutation");
      hca_invert_table(t, inv);
      for (int i = 0; i < 256; i++) buf[i] = (unsigned char)i;
      for (int i = 0; i < 256; i++) rt[i] = inv[buf[i]];
      for (int i = 0; i < 256; i++) rt[i] = t[rt[i]];
      for (int i = 0; i < 256; i++) if (rt[i] != buf[i]) bad++;
      CHECK(bad == 0, "type56 encrypt->decrypt round-trip"); }
    printf("%s (%d failure(s))\n", failures ? "FAILED" : "PASSED", failures);
    return failures ? 1 : 0;
}
