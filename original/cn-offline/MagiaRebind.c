// MagiaRebind：fishhook 式符号改写——不走 dyld 符号层（dlsym 被插桩污染，
// RTLD_NEXT 解析回自身导致无限递归），直接改写各镜像 __la_symbol_ptr /
// __nl_symbol_ptr 的绑定槽，并保存原实现指针。
#include <mach-o/dyld.h>
#include <mach-o/loader.h>
#include <mach-o/nlist.h>
#include <string.h>
#include <stdint.h>

static void magiaRebind(const char *name, void *replacement, void **original) {
    // 只处理主可执行镜像：游戏与 SDK 对系统符号的调用都经主镜像的惰性槽；
    // 系统共享缓存镜像的 symoff 是相对整个缓存的偏移，不可按镜像基址解读。
    for (uint32_t i = 0; i < 1; i++) {
        const struct mach_header_64 *mh =
            (const struct mach_header_64 *)_dyld_get_image_header(i);
        if (!mh || mh->magic != MH_MAGIC_64) continue;
        uint8_t *base = (uint8_t *)mh;
        uintptr_t slide = _dyld_get_image_vmaddr_slide(i);
        struct symtab_command *symtab = NULL;
        struct dysymtab_command *dysym = NULL;
        const struct section_64 *la = NULL, *nl = NULL;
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
                }
            }
            lc = (struct load_command *)((uint8_t *)lc + lc->cmdsize);
        }
        if (!symtab || !dysym || !(la || nl)) continue;
        (void)i;
        struct nlist_64 *syms = (struct nlist_64 *)(base + symtab->symoff);
        const char *strs = (const char *)(base + symtab->stroff);
        uint32_t *indirect = (uint32_t *)(base + dysym->indirectsymoff);
        int foundName=0;
        for (uint32_t s = 0; s < symtab->nsyms; s++) {
            if (syms[s].n_un.n_strx > symtab->strsize) continue;
            if (strcmp(strs + syms[s].n_un.n_strx, name)) continue;
            foundName=1;
            // 命中符号：在 indirect 表里找引用它的槽
            const struct section_64 *secs[2] = { la, nl };
            for (int t = 0; t < 2; t++) {
                const struct section_64 *sec = secs[t];
                if (!sec) continue;
                uint32_t start = sec->reserved1;
                uint32_t count = (uint32_t)(sec->size / 8);
                for (uint32_t k = 0; k < count; k++) {
                    if (start + k >= dysym->nindirectsyms) break;  // 越界保护
                    if (indirect[start + k] == s) {
                        // 运行时槽地址 = 文件内绝对地址 + ASLR slide（主可执行）
                        void **slot = (void **)(sec->addr + slide + k * 8);
                        if (original) *original = *slot;
                        *slot = replacement;
                    }
                }
            }
        }
    }
}

// 便捷封装：一次改一个符号
void magiaRebindSymbol(const char *name, void *replacement, void **original) {
    magiaRebind(name, replacement, original);
}
