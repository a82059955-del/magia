// MagiaRebind：fishhook 式符号改写——不走 dyld 符号层（dlsym 被插桩污染，
// RTLD_NEXT 解析回自身导致无限递归），直接改写各镜像 __la_symbol_ptr /
// __nl_symbol_ptr 的绑定槽，并保存原实现指针。
#include <mach-o/dyld.h>
#include <mach-o/loader.h>
#include <mach-o/nlist.h>
#include <string.h>
#include <stdint.h>
#include <stdarg.h>

// 诊断日志钩子（由 ObjC 侧注入 magiaFileLog）
static void (*magiaRebindLog)(const char *fmt, ...) = NULL;
void magiaRebindSetLogger(void (*logger)(const char *, ...)) { magiaRebindLog = logger; }
#define RLOG(...) do { if (magiaRebindLog) magiaRebindLog(__VA_ARGS__); } while (0)

static int magiaRebind(const char *name, void *replacement, void **original) {
    int patched = 0;
    // 只处理主可执行镜像：游戏与 SDK 对系统符号的调用都经主镜像的惰性槽；
    // 系统共享缓存镜像的 symoff 是相对整个缓存的偏移，不可按镜像基址解读。
    for (uint32_t i = 0; i < 1; i++) {
        const struct mach_header_64 *mh =
            (const struct mach_header_64 *)_dyld_get_image_header(i);
        if (!mh || mh->magic != MH_MAGIC_64) { RLOG("[Rebind] 镜像 %d mh=%p magic=%08x 跳过", i, (const void *)mh, mh ? mh->magic : 0); continue; }
        uint8_t *base = (uint8_t *)mh;
        uintptr_t slide = _dyld_get_image_vmaddr_slide(i);
        struct symtab_command *symtab = NULL;
        struct dysymtab_command *dysym = NULL;
        const struct section_64 *la = NULL, *nl = NULL, *stubs = NULL;
        uint32_t ncmds = mh->ncmds;
        struct load_command *lc = (struct load_command *)(base + sizeof(struct mach_header_64));
        for (uint32_t j = 0; j < ncmds; j++) {
            if (lc->cmd == LC_SYMTAB) symtab = (struct symtab_command *)lc;
            else if (lc->cmd == LC_DYSYMTAB) dysym = (struct dysymtab_command *)lc;
            else if (lc->cmd == LC_SEGMENT_64) {
                struct segment_command_64 *seg = (struct segment_command_64 *)lc;
                struct section_64 *sec = (struct section_64 *)((uint8_t *)seg + sizeof(struct segment_command_64));
                for (uint32_t k = 0; k < seg->nsects; k++, sec++) {
                    if (!strcmp(sec->sectname, "__la_symbol_ptr")) la = sec;
                    else if (!strcmp(sec->sectname, "__nl_symbol_ptr")) nl = sec;
                    else if (!strcmp(sec->sectname, "__stubs")) stubs = sec;
                }
            }
            lc = (struct load_command *)((uint8_t *)lc + lc->cmdsize);
        }
        if (!symtab || !dysym || !(la || nl || stubs)) {
            RLOG("[Rebind] 镜像 %d 缺结构 symtab=%p dysym=%p la=%p nl=%p stubs=%p", i,
                 (const void *)symtab, (const void *)dysym, (const void *)la, (const void *)nl, (const void *)stubs);
            continue;
        }
        (void)patched;
        (void)i;
        struct nlist_64 *syms = (struct nlist_64 *)(base + symtab->symoff);
        const char *strs = (const char *)(base + symtab->stroff);
        uint32_t *indirect = (uint32_t *)(base + dysym->indirectsymoff);
        int foundName=0;
        for (uint32_t s = 0; s < symtab->nsyms; s++) {
            if (syms[s].n_un.n_strx > symtab->strsize) continue;
            if (strcmp(strs + syms[s].n_un.n_strx, name)) continue;
            foundName=1;
            RLOG("[Rebind] %s 命中 idx=%u type=%02x sect=%u", name, s, syms[s].n_type, syms[s].n_sect);
            // 命中符号：在 indirect 表里找引用它的槽
            const struct section_64 *secs[3] = { la, nl, stubs };
            for (int t = 0; t < 3; t++) {
                const struct section_64 *sec = secs[t];
                if (!sec) continue;
                uint32_t start = sec->reserved1;
                // __stubs 每条 12 字节（adrp+ldr+br），其余指针节 8 字节
                uint32_t stride = (sec == stubs) ? 12 : 8;
                uint32_t count = (uint32_t)(sec->size / stride);
                for (uint32_t k = 0; k < count; k++) {
                    if (start + k >= dysym->nindirectsyms) break;  // 越界保护
                    if (indirect[start + k] != s) continue;
                    uintptr_t slotAddr = sec->addr + slide + k * stride;
                    if (sec == stubs) {
                        // 认证桩：adrp x16,page; ldr x16,[x16,#off] → GOT 槽位
                        uint32_t ins1 = *(uint32_t *)slotAddr;
                        uint32_t ins2 = *(uint32_t *)(slotAddr + 4);
                        if ((ins1 & 0x9F00001F) != 0x90000010 || (ins2 & 0xFFC003FF) != 0xF9400210) continue;
                        int64_t imm = ((int64_t)((ins1 >> 5) & 0x7FFFF) | ((int64_t)((ins1 >> 29) & 0x3) << 19));
                        imm = (imm << 13) >> 13;   // 21 位符号扩展
                        int64_t page = ((int64_t)slotAddr & ~0xfffLL) + (imm << 12);
                        uint32_t off = ((ins2 >> 10) & 0xFFF) << 3;
                        slotAddr = (uintptr_t)(page + off);  // 落到 __got
                    }
                    void **slot = (void **)slotAddr;
                    if (original && !*original) *original = *slot;
                    *slot = replacement;
                    patched++;
                }
            }
        }
    }
}

// 便捷封装：一次改一个符号；返回补上的槽位数（0 = 未命中任何槽位）
int magiaRebindSymbol(const char *name, void *replacement, void **original) {
    return magiaRebind(name, replacement, original);
}
