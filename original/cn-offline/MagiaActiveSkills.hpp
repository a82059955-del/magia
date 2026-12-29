#pragma once
#include "MagiaBattleEffects.hpp"
#include <cstdint>
#include <memory>
#include <new>
#include <cstring>

// CN 2.2.1 (92), arm64. QbArtBase owns the behavior registered with
// setBehavior. No executable changes and no retained units across frames.
namespace mgactive {
using Obj=void*;
using Skill=std::shared_ptr<void>;
using magia_effects::Extend;
static const unsigned char *image;
template<class F> static F entry(unsigned offset){
    const auto address=reinterpret_cast<std::uintptr_t>(image+offset);
    return reinterpret_cast<F>(address);
}
static Obj get(Obj obj,unsigned offset){
    return obj?entry<Obj(*)(Obj)>(offset)(obj):nullptr;
}
static int number(Obj obj,unsigned offset){return entry<int(*)(Obj)>(offset)(obj);}
static Obj model(){
    Obj director=nullptr;
    std::memcpy(&director,image+0x11f97d0,sizeof director);
    return get(director,0x253b8c);
}

template<class Visit> static void members(Obj camp,Visit visit){
    if(!camp)return;
    Obj seen[9]={};int n=0;
    for(int x=0;x<=3;x++)for(int y=0;y<=3;y++){
        Obj avatar=entry<Obj(*)(Obj,int,int)>(0xa76b0)(camp,x,y);
        Obj unit=get(avatar,0x6d850);
        if(unit&&n<9&&std::find(seen,seen+n,unit)==seen+n){
            seen[n++]=unit;
            visit(unit);
        }
    }
}

// Layout used by QbUnit::checkArtActTurn and QbArtAct::getTurn.
// Negative elapsed time is permanent in CN, never write it.
struct ActNode { ActNode *previous,*next; Obj act; };
struct ActiveList { ActNode *previous,*next; size_t size; };
static int extend(Obj unit,Extend kind){
    if(!unit)return 0;
    auto list=reinterpret_cast<ActiveList*>(static_cast<unsigned char*>(unit)+584);
    if(!list->size||list->size>512)return 0;
    int changed=0;
    auto node=list->next;
    for(size_t i=0;i<list->size&&node&&static_cast<Obj>(node)!=list;i++,node=node->next){
        Obj act=node->act;
        if(!act||!entry<bool(*)(Obj)>(0x1458b0)(act)||entry<bool(*)(Obj)>(0x145920)(act))continue;
        Obj base=get(act,0x1460d8);
        if(!base||entry<bool(*)(Obj)>(0x145d30)(act))continue;
        const int elapsed=number(act,0x1460e0);
        int next=magia_effects::elapsedAfterExtension(elapsed,number(base,0x11dcbc),false,kind,1);
        if(next>=0&&next<elapsed){
            std::memcpy(static_cast<unsigned char*>(act)+40,&next,sizeof next);
            ++changed;
        }
    }
    return changed;
}
static void status(Obj ticket,Obj unit){
    entry<void(*)(Obj,Obj,Obj)>(0x1c0a3c)(ticket,unit,nullptr);
}

// QbArtBehavior interface order for this build. Only resolve and target
// selection differ from QbArtBehaviorDummy. Native code owns the cast.
struct Active final {
    Obj base;
    int skill,maxHp;
    Active(Obj art,int skillId,int hp):base(art),skill(skillId),maxHp(hp){}
    virtual ~Active()=default;
    virtual void resolve(Obj ticket){
        Obj caster=get(ticket,0x23d24);
        if(!caster)return;
        int applied=0;
        if(skill==197700||skill==197701||skill==2203113){
            auto apply=[&](Obj target,Extend kind){
                int count=extend(target,kind);
                if(count){status(ticket,target);applied+=count;}
            };
            Obj scene=model();
            members(get(scene,0x1223ac),[&](Obj u){apply(u,Extend::AllyBuff);});
            if(skill==2203113)members(get(scene,0x1223b4),[&](Obj u){apply(u,Extend::EnemyDebuff);});
            else apply(get(ticket,0x23d2c),Extend::EnemyDebuff);
        }else{
            // getDependHpRate(1000) returns the lost fraction at cast time.
            float lost=entry<float(*)(Obj,int)>(0x23a5c0)(caster,1000);
            if(!(lost>=0.f&&lost<=1.f))return;
            int hp=int(std::lround((1.0-lost)*maxHp));
            int damage=magia_effects::allyDamage(hp,801);
            if(damage>0){
                entry<void(*)(Obj)>(0x23b5ec)(caster);
                applied=entry<int(*)(Obj,int,int)>(0x23b938)(caster,damage,8);
                status(ticket,caster);
            }
        }
        report(skill,applied);
    }
    virtual bool invoke(Obj,Obj,Skill,int){return false;}
    virtual void applyResult(Obj){}
    virtual int scanTarget(int,Obj){return 0;}
    virtual bool scanAuto(Obj,Obj){return false;}
    virtual const char* gear(){return nullptr;}
    virtual const char* invoked(){return nullptr;}
    virtual const char* upper(){return nullptr;}
    virtual int priority(){return 11;}
    virtual Obj autoplay(){return nullptr;}
    virtual int icon(){return 0;}
    virtual int seResolved(){return -1;}
    virtual int seInvoked(){return -1;}
    static void report(int,int);
};
static bool bind(Obj unit,int skillId,int marker,int hp){
    Skill skill=entry<Skill(*)(Obj,int)>(0x241a34)(unit,skillId);
    if(!skill||!entry<bool(*)(Obj)>(0x290f44)(skill.get()))return false;
    Obj art=entry<Obj(*)(Obj,int)>(0x290e9c)(skill.get(),20);
    if(!art||number(art,0x11dcb4)!=marker)return false;
    Obj old=get(art,0x11ded8),type=nullptr;
    if(!old)return false;
    std::memcpy(&type,old,sizeof type);
    Obj owner=nullptr;
    std::memcpy(&owner,static_cast<unsigned char*>(old)+sizeof type,sizeof owner);
    if(type!=image+0xf6e650||owner!=art)return false; // only this art's own CN dummy
    auto behavior=new(std::nothrow) Active(art,skillId,hp);
    if(!behavior)return false;
    entry<void(*)(Obj,Obj)>(0x11dee0)(art,behavior);
    entry<void(*)(Obj)>(0xf33a4)(old);
    return true;
}
}
