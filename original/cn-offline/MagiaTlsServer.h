#pragma once
#import <Foundation/Foundation.h>
#import <Security/Security.h>
#import <Security/SecureTransport.h>
#include "MagiaTransport.h"

// Borrowed context and socket, valid only for the synchronous callback.
void magiaServeTls(MagiaSocket *io, unsigned tid, void (^onHttp2)(SSLContextRef));
