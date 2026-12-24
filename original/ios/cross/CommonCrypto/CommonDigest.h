#include <stdint.h>
#define CC_SHA256_DIGEST_LENGTH 32
typedef uint32_t CC_LONG;
typedef struct {uint64_t storage[32];} CC_SHA256_CTX;
extern int CC_SHA256_Init(CC_SHA256_CTX*);
extern int CC_SHA256_Update(CC_SHA256_CTX*,const void*,CC_LONG);
extern int CC_SHA256_Final(unsigned char*,CC_SHA256_CTX*);
