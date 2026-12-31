#pragma once

// Select at build time. No change to the resource plan or save format.
#ifndef MG_DIAGNOSTICS56
#define MG_DIAGNOSTICS56 0
#endif
#if MG_DIAGNOSTICS56 != 0 && MG_DIAGNOSTICS56 != 1
#error MG_DIAGNOSTICS56_must_be_zero_or_one
#endif
