#ifndef MAGIA_PACK51_H
#define MAGIA_PACK51_H

#include <errno.h>
#include <stdint.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/types.h>
#include <unistd.h>
#include <zlib.h>

/* Wire constants mirror tools/cn_split51.py. Input FDs are caller-owned
 * regular files. All reads use pread so callbacks can reuse the same FD. */
static inline uint32_t mg51be(const unsigned char *p) {
    return ((uint32_t)p[0] << 24) | ((uint32_t)p[1] << 16) |
           ((uint32_t)p[2] << 8) | p[3];
}

static inline int mg51lengths(uint32_t packed, uint32_t size) {
    return packed && packed <= (129u << 20) && size && size <= (128u << 20);
}

/* Call only after checking offset and length against fstat. */
static inline int mg51readat(int fd, unsigned char *buf, size_t n, off_t offset) {
    while (n) {
        ssize_t got = pread(fd, buf, n, offset);
        if (got < 0 && errno == EINTR) continue;
        if (got <= 0) return 0;
        n -= (size_t)got;
        buf += got;
        offset += got;
    }
    return 1;
}

/* Walk validates framing and sorted, unique keys. The consumer verifies
 * selected bodies with mg51inflate and its trusted content hashes. The hex
 * string is valid only for the duration of visit. Empty upgrades are valid. */
static inline int mg51walk(int fd, void *ctx,
                          int (*visit)(void *, const char *, uint32_t, uint32_t, off_t)) {
    static const char digits[] = "0123456789abcdef";
    struct stat st;
    unsigned char header[12], entry[40], prev[32] = {0};
    char hex[65];
    off_t pos = 12;
    if (!visit || fstat(fd, &st) != 0 || !S_ISREG(st.st_mode) || st.st_size < pos ||
        !mg51readat(fd, header, sizeof header, 0) || memcmp(header, "MGPK51\r\n", 8)) return 0;
    uint32_t count = mg51be(header + 8);
    if (count > 100000 || (off_t)count > (st.st_size - pos) / 41) return 0;
    for (uint32_t i = 0; i < count; ++i) {
        if (st.st_size - pos < 40 || !mg51readat(fd, entry, sizeof entry, pos)) return 0;
        pos += 40;
        uint32_t size = mg51be(entry + 32), packed = mg51be(entry + 36);
        if (!mg51lengths(packed, size) || (off_t)packed > st.st_size - pos ||
            (i && memcmp(entry, prev, 32) <= 0)) return 0;
        memcpy(prev, entry, 32);
        for (int j = 0; j < 32; ++j) {
            hex[2*j] = digits[entry[j] >> 4];
            hex[2*j+1] = digits[entry[j] & 15];
        }
        hex[64] = 0;
        if (!visit(ctx, hex, size, packed, pos)) return 0;
        pos += (off_t)packed;
    }
    return pos == st.st_size && fstat(fd, &st) == 0 && pos == st.st_size;
}

/* Decode one zlib stream into an empty temporary file. Publish only after
 * success and digest verification. On error discard any partial output. */
static inline int mg51inflate(int fd, off_t offset, uint32_t packed,
                             uint32_t size, int outfd) {
    struct stat st;
    if (fd == outfd || outfd < 0 || offset < 0 || !mg51lengths(packed, size) ||
        fstat(fd, &st) != 0 || !S_ISREG(st.st_mode) || offset > st.st_size ||
        (off_t)packed > st.st_size - offset) return 0;
    unsigned char input[16384], output[16384];
    z_stream stream;
    memset(&stream, 0, sizeof stream);
    if (inflateInit(&stream) != Z_OK) return 0;
    uint32_t unread = packed, remaining = size;
    int success = 0;
    for (;;) {
        if (!stream.avail_in && unread) {
            size_t n = unread < sizeof input ? unread : sizeof input;
            if (!mg51readat(fd, input, n, offset)) break;
            offset += (off_t)n;
            unread -= (uint32_t)n;
            stream.next_in = input;
            stream.avail_in = (uInt)n;
        }
        uInt before = stream.avail_in;
        stream.next_out = output;
        stream.avail_out = (uInt)sizeof output;
        int status = inflate(&stream, Z_NO_FLUSH);
        if (status != Z_OK && status != Z_STREAM_END) break;
        size_t made = sizeof output - stream.avail_out;
        if (made > remaining) break;
        size_t written = 0;
        while (written < made) {
            ssize_t n = write(outfd, output + written, made - written);
            if (n < 0 && errno == EINTR) continue;
            if (n <= 0) goto done;
            written += (size_t)n;
        }
        remaining -= (uint32_t)made;
        if (status == Z_STREAM_END) {
            success = !unread && !stream.avail_in && !remaining;
            break;
        }
        if (!made && before == stream.avail_in) break;
    }
done:
    return inflateEnd(&stream) == Z_OK && success;
}
#endif
