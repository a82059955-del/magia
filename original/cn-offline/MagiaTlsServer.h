#pragma once
#import <Foundation/Foundation.h>
#import <Network/Network.h>
#include "MagiaTransport.h"
#include "MagiaH2Wire.h"

nw_listener_t magiaListener(uint16_t port,BOOL tls);
BOOL magiaNegotiatedH2(nw_connection_t connection,unsigned tid);
