// c++ -std=c++17 tools/test_cn_slotzip.cpp -lz -o testzip
#include "../original/cn-offline/MagiaSlotZip.hpp"
#include <cassert>
#include <fstream>
#include <iterator>
int main(int argc,char **argv){
    using namespace slotzip;
    Files files={{"manifest.json","{}"},{"preferences.json","{}"},{"state/off3_progress_head.json","test"}};
    auto unpack=[](const std::string &s){return read((const uint8_t*)s.data(),s.size());};
    auto bytes=write(files);
    assert(unpack(bytes)==files);
    bytes[bytes.find("test")]^=1;
    try{unpack(bytes);assert(false);}catch(const std::runtime_error&){}
    try{limit("state/../save.json");assert(false);}catch(const std::runtime_error&){}
    try{limit("state/off3_full_a_32.json");assert(false);}catch(const std::runtime_error&){}
    if(argc==3){
        std::ifstream f(argv[1],std::ios::binary);
        auto data=unpack(std::string(std::istreambuf_iterator<char>(f),{}));
        std::ofstream(argv[2],std::ios::binary)<<write(data);
    }
}
