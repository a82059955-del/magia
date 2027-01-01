// SPDX-License-Identifier: GPL-3.0-only
#pragma once
#include <cstdint>
#include <cstring>

namespace mg67 {
template<class T> inline T ticketField(const void *p, unsigned offset){
    T value;
    std::memcpy(&value,static_cast<const unsigned char*>(p)+offset,sizeof value);
    return value;
}
inline int character(const void *unit){
    return unit?ticketField<int>(unit,16):0; // QbUnit::getIdChar
}
inline bool diagonalCharacter(int id){
    return id==1033||id==1042||id==1133;
}

// QbTicketAttack constructor (Android 1.8.5) calls convertDiagonalDisc
// when a Connect receiver is present. With no mixed H/V and S/B hands
// in this catalogue, the selected family is exactly that of the receiver.
// A hand without Blast takes H/V. Android's table swaps H <-> S, V <-> B.
// The CN projection already preserves that axis. Keep 4/5 for A/C on CN.
struct Direction {
    int axis=0,owner=0,receiver=0;
    int resolved() const {
        return diagonalCharacter(receiver?receiver:owner)?axis:0;
    }
};
inline Direction inspectDirection(std::uintptr_t base,const void *ticket){
    if(!base||!ticket||ticketField<int>(ticket,8)!=1)return {};
    int axis=ticketField<int>(ticket,72);
    if(axis!=2&&axis!=3)return {};
    auto owner=ticketField<void*>(ticket,80);
    auto actor=ticketField<void*>(ticket,24);
    auto connected=ticketField<void*>(ticket,48);
    return {axis,character(owner?owner:actor),connected?character(actor):0};
}
inline int direction(std::uintptr_t base,void *ticket){
    return inspectDirection(base,ticket).resolved();
}
}
namespace mg66 {
// Hand display and AI target selection precede Connect conversion.
inline bool diagonalOwner(std::uintptr_t base,void *unit){
    return base&&mg67::diagonalCharacter(mg67::character(unit));
}
}
