#ifndef MAGIA_TRANSPORT_H
#define MAGIA_TRANSPORT_H
#include <errno.h>
#include <poll.h>
#include <stdint.h>
#include <sys/socket.h>
#include <time.h>
#include <unistd.h>

typedef struct { int fd; uint64_t deadline; int error; } MagiaSocket;
static inline uint64_t magiaIOTime(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC,&ts);
    return (uint64_t)ts.tv_sec*1000 + ts.tv_nsec/1000000;
}

// One worker owns each socket. Partial transfers share the operation deadline.
static inline int magiaWait(MagiaSocket *io, short events) {
    struct pollfd p={.fd=io->fd,.events=events};
    for (;;) {
        uint64_t now=magiaIOTime();
        if (now>=io->deadline) return io->error=ETIMEDOUT;
        int result=poll(&p,1,(int)(io->deadline-now));
        if (result>0) return 0; // recv/send reports EOF or the precise socket error
        if (result==0) return io->error=ETIMEDOUT;
        if (errno!=EINTR) return io->error=errno;
    }
}

static inline ssize_t magiaTransfer(MagiaSocket *io, void *dest, const void *src, size_t len, int flags) {
    for (;;) {
        if (magiaWait(io,src ? POLLOUT : POLLIN)) return -1;
        ssize_t n=src ? send(io->fd,src,len,MSG_DONTWAIT) :
                        recv(io->fd,dest,len,MSG_DONTWAIT|flags);
        if (n>=0) return n;
        if (errno==EAGAIN || errno==EWOULDBLOCK || errno==EINTR) continue;
        io->error=errno;
        return -1;
    }
}

// SecureTransport requests an exact byte count. Never overwrite the
// requested size until it has been copied, even on an EOF or a timeout.
static inline int magiaExact(MagiaSocket *io, void *dest, const void *src, size_t *length) {
    size_t wanted=*length;
    *length=0;
    while (*length<wanted) {
        ssize_t n=magiaTransfer(io,dest ? (uint8_t *)dest+*length : NULL,
            src ? (const uint8_t *)src+*length : NULL,wanted-*length,0);
        if (n<=0) return n<0 ? -1 : 0;
        *length+=(size_t)n;
    }
    return 1;
}
#endif
