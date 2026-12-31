#pragma once
// Bits 0/1/2 correspond to the three independent IDs read by QbUnit.
// Search all roots for the native side before trying the flipped side.
// An existing but broken export must not be reported as a successful flip.
typedef struct {unsigned present,ready,flipped,forward;} MG54Forms;
static inline unsigned mg54missing(MG54Forms forms,int reverse){
    return 7u&~(forms.ready|(reverse?forms.forward:0));
}
static inline void mg54visit(MG54Forms *forms,unsigned bit,int availability,int ready,int reverse){
    if(availability>=0){
        forms->present|=bit;
        if(!reverse)forms->forward|=bit;
    }
    if(ready){
        forms->ready|=bit;
        if(reverse)forms->flipped|=bit;
    }
}
static inline int mg54ready(MG54Forms forms,unsigned requested){
    // Some records (including separate IDs) have only a base export. CN
    // resolves their action internally. Never rewrite IDs or invent _m/_d.
    unsigned required=requested&forms.present;
    if(requested&~forms.present)required|=1u;
    return required&&(forms.ready&required)==required;
}
