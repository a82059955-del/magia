"""Exercise the phone proof and scoped reader against real filesystem changes."""
from pathlib import Path
import os
import subprocess
from tempfile import TemporaryDirectory
import unittest

SRC = Path(__file__).resolve().parents[1] / 'original/cn-offline'

CHECK = r"""
#include "MagiaVerify57.h"
#include <assert.h>
#include <stdio.h>
static MGDirs57 dirs;
static char digest[65],different[65];
static MGProof57 probe(const char *base,const char *sha){
    struct stat s;
    MGProof57 proof;
    int fd=mg57open(&dirs,base,"art/portrait");
    assert(fd>=0&&!fstat(fd,&s));
    close(fd);
    assert(!mg57proof(&proof,&s,7,sha));
    assert(!mg57proof(&proof,&s,4,"short"));
    assert(mg57proof(&proof,&s,4,sha));
    return proof;
}
int main(void){
    memset(digest,'a',64);
    memset(different,'b',64);
    MGProof57 a=probe("game",digest),b=probe("other",digest),other=probe("game",different);
    MGProof57 rows[]={b,a};
    qsort(rows,2,sizeof a,mg57compare);
    assert(mg57contains(rows,sizeof rows,&a));
    assert(mg57contains(rows,sizeof rows,&b));
    assert(!mg57contains(rows,sizeof rows-1,&b));
    assert(!mg57contains(rows,sizeof rows,&other));
    assert(!mg57contains(NULL,0,&a));
    MGProof57 changed=a;
    for(unsigned i=0;i<7;i++){
        changed=a;changed.id[i]++;
        assert(mg57compare(&a,&changed));
    }
    assert(mg57open(&dirs,"game","art/symlink")<0);
    assert(mg57open(&dirs,"game","via/portrait")<0);
    assert(mg57open(&dirs,"game","art/..")<0);
    assert(mg57open(&dirs,"game","art/../other")<0);
    assert(mg57open(&dirs,"game","art/.hidden")<0);
    mg57close(&dirs);
    assert(!rename("game/new","game/art/portrait"));
    changed=probe("game",digest);
    assert(!mg57contains(rows,sizeof rows,&changed));
    assert(!rename("game/art","game/old"));
    // A new read phase must resolve all components again.
    mg57close(&dirs);
    assert(mg57open(&dirs,"game","art/portrait")<0);
    mg57close(&dirs);
    return 0;
}
"""


class PhoneVerification(unittest.TestCase):
    def test_files(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            for base in ('game', 'other'):
                folder = root / base / 'art'
                folder.mkdir(parents=True)
                for item in ('portrait', '.hidden'):
                    (folder / item).write_bytes(b'data')
            (root / 'game/art/symlink').symlink_to('portrait')
            (root / 'game/via').symlink_to('art')
            (root / 'game/new').write_bytes(b'edit')
            runner = root / 'test'
            subprocess.run([os.environ.get('CC', 'cc'), '-Wall', '-Wextra', '-Werror',
                            '-I', SRC, '-x', 'c', '-', '-o', runner],
                           input=CHECK, text=True, check=True)
            subprocess.run([runner], cwd=root, check=True)


if __name__ == '__main__':
    unittest.main()
