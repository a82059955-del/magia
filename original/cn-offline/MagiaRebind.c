// MagiaRebind：fishhook 式符号改写——不走 dyld 符号层（dlsym 被插桩污染，
// RTLD_NEXT 解析回自身导致无限递归），直接改写各镜像 __la_symbol_ptr /
// __nl_symbol_ptr 的绑定槽，并保存原实现指针。
#include <mach-o/dyld.h>
#include <mach-o/loader.h>
#include <mach-o/nlist.h>
#include <mach/vm_prot.h>
#include <string.h>
#include <stdint.h>
#include <stdarg.h>

// 诊断日志钩子（由 ObjC 侧注入 magiaFileLog）
static void (*magiaRebindLog)(const char *fmt, ...) = NULL;
void magiaRebindSetLogger(void (*logger)(const char *, ...)) { magiaRebindLog = logger; }
#define RLOG(...) do { if (magiaRebindLog) magiaRebindLog(__VA_ARGS__); } while (0)

// File offsets in LC_SYMTAB and LC_DYSYMTAB are relative to the file,
// not the mapped header. Build 92 has a zero-fill gap before __LINKEDIT.
static const void *tableAt(const struct segment_command_64 *link, uintptr_t slide,
                           uint64_t offset, uint64_t length) {
    if (offset < link->fileoff) return NULL;
    uint64_t delta = offset - link->fileoff;
    if (delta > link->filesize || length > link->filesize-delta ||
        delta > link->vmsize || length > link->vmsize-delta) return NULL;
    return (const void *)(slide + link->vmaddr + delta);
}

int magiaRebindSymbol(const char *name, void *replacement, void **original) {
    const struct mach_header_64 *mh = (const void *)_dyld_get_image_header(0);
    if (!mh || mh->magic != MH_MAGIC_64 || !name || !replacement) return 0;
    uintptr_t slide = _dyld_get_image_vmaddr_slide(0);
    const struct symtab_command *st = NULL;
    const struct dysymtab_command *dt = NULL;
    const struct segment_command_64 *link = NULL, *data = NULL;
    const uint8_t *p = (const uint8_t *)(mh+1);
    size_t left = mh->sizeofcmds;
    for (uint32_t j=0; j<mh->ncmds; ++j) {
        if (left < sizeof(struct load_command)) return 0;
        const struct load_command *lc = (const void *)p;
        if (lc->cmdsize < sizeof(*lc) || lc->cmdsize > left) return 0;
        if (lc->cmd == LC_SYMTAB && lc->cmdsize >= sizeof(*st)) st = (const void *)p;
        if (lc->cmd == LC_DYSYMTAB && lc->cmdsize >= sizeof(*dt)) dt = (const void *)p;
        if (lc->cmd == LC_SEGMENT_64 && lc->cmdsize >= sizeof(*link)) {
            const struct segment_command_64 *seg = (const void *)p;
            if (!strncmp(seg->segname,"__LINKEDIT",16)) link = seg;
            if (!strncmp(seg->segname,"__DATA",16) && (seg->initprot & VM_PROT_WRITE)) data = seg;
        }
        left -= lc->cmdsize;
        p += lc->cmdsize;
    }
    if (!link || !data || !st || !dt ||
        data->nsects > (data->cmdsize-sizeof(*data))/sizeof(struct section_64)) return 0;
    const struct nlist_64 *syms = tableAt(link,slide,st->symoff,(uint64_t)st->nsyms*sizeof(*syms));
    const char *strs = tableAt(link,slide,st->stroff,st->strsize);
    const uint32_t *ids = tableAt(link,slide,dt->indirectsymoff,(uint64_t)dt->nindirectsyms*4);
    if (!syms || !strs || !ids) return 0;
    int verified=0;
    // Only existing writable data pointers. No decoding or alteration of text stubs.
    const struct section_64 *sec=(const void *)(data+1);
    for (uint32_t i=0; i<data->nsects; ++i,++sec) {
        if (strncmp(sec->sectname,"__la_symbol_ptr",16) &&
            strncmp(sec->sectname,"__nl_symbol_ptr",16)) continue;
        if (sec->addr < data->vmaddr || sec->size > data->vmsize ||
            sec->addr-data->vmaddr > data->vmsize-sec->size ||
            sec->reserved1 > dt->nindirectsyms ||
            sec->size/sizeof(void *) > dt->nindirectsyms-sec->reserved1) continue;
        void *volatile *slots=(void *volatile *)(slide+sec->addr);
        for (size_t k=0; k<sec->size/sizeof(void *); ++k) {
            uint32_t idx=ids[sec->reserved1+k];
            if (idx>=st->nsyms) continue;
            uint32_t off=syms[idx].n_un.n_strx;
            if (off>=st->strsize || !memchr(strs+off,0,st->strsize-off) ||
                strcmp(strs+off,name)) continue;
            if (slots[k]!=replacement) {
                if (original && !*original) *original=slots[k];
                slots[k]=replacement;
            }
            if (slots[k]==replacement) ++verified;
        }
    }
    if (verified) RLOG("[Rebind] %s verified=%d",name,verified);
    return verified;
}
