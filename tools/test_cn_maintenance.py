"""Exercise the same route and bytes compiled into both CN transports."""
import json
import os
from pathlib import Path
import subprocess
import tempfile

include = Path(__file__).resolve().parents[1] / 'original/cn-offline'
source = r'''
#include "MagiaMaintenance.h"
#include "MagiaHostRoute.h"
#include <assert.h>
#include <stdio.h>
int main(int argc, char **argv) {
    for (int i=1; i<argc; ++i)
        assert(magiaHostRoute(argv[i]) == MagiaCNGame);
    assert(magiaMaintenanceGET("GET", "/maintenance/magica/config"));
    assert(magiaMaintenanceGET("GET", "/maintenance/magica/config?v=1&k=2"));
    assert(!magiaMaintenanceGET("POST", MAGIA_CONFIG_PATH));
    assert(!magiaMaintenanceGET(NULL, MAGIA_CONFIG_PATH));
    assert(!magiaMaintenanceGET("GET", NULL));
    assert(!magiaMaintenanceGET("GET", MAGIA_CONFIG_PATH "/"));
    assert(!magiaMaintenanceGET("GET", MAGIA_CONFIG_PATH ".json"));
    assert(!magiaMaintenanceGET("GET", "/x" MAGIA_CONFIG_PATH));
    assert(!magiaMaintenanceGET("GET", "/magica/api/system/native/getDomainPath"));
    assert(!magiaMaintenanceGET("GET", "/magica/index.html"));
    fwrite(magiaMaintenanceJSON,1,sizeof(magiaMaintenanceJSON)-1,stdout);
    return 0;
}
'''
hosts = [f'l{i}-prod-all-gs-mfsn2.bilibiligame.net' for i in range(1, 4)]
origins = ['https://' + h for h in hosts]
with tempfile.TemporaryDirectory() as tmp:
    exe = str(Path(tmp) / 'config')
    subprocess.run([os.getenv('CC', 'cc'), '-x', 'c', '-Wall', '-Wextra', '-Werror',
                    '-I', str(include), '-', '-o', exe], input=source.encode(), check=True)
    raw = subprocess.check_output([exe, *hosts])
    obj = json.loads(raw)
    assert type(obj['status']) is int
    assert obj == dict(domain=origins, resourceLocation=origins, status=0,
                       leastversion='0', assetver='0', resDir='master',
                       forcelocation='', servicelocation='', ipAddr='127.0.0.1')
    print(f'CN config route, hosts and nine fields passed ({len(raw)} bytes)')
