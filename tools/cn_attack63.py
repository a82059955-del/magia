# SPDX-License-Identifier: GPL-3.0-only
"""CN92 fixed-grid frame functions and input layout used by MagiaAttack63.hpp."""
REGIONS = (
    # QbTicket::getUnitTarget
    (0x23d2c, 0x23d34, 'f289023bfc90be5c90aa1a98a40c5b356af639e69af0399f5914b2202364955c'),
    # QbTicketAttack::getUnitProtect and getUnitProtected
    (0x71efc, 0x71f14, '910635776d90a69978fb839503b0c1004d371cd4058e272ab5735a817c3b32a3'),
    # QbUnit::getGridX and getGridY
    (0xbcec0, 0xbced0, '0a1de907725c876499271a4d207dca8127aebe0912756cb6470d056ad27da08a'),
    # QbFrameEvent::onAttackFixed and result list layout
    (0x10eba0, 0x10edb0, '7e3788a9269db289e7dc2e28387b57eb1b42c21ace2bb781ee4a2235ce61c861'),
    # QbFrameEvent::onPlayUnit and onPlayField
    (0x10f034, 0x10f718, 'db7c3f29316480df60343f485a9bcc6a9811075be87958d3a68187a6badb7bf8'),
    # QbFrameEvent::onPlayUnitFixed
    (0x110770, 0x1108ec, '8c874c5c8519a0829f6259770a9b7b0bbf43e1118cba9862ea060476921275d5'),
    # QbFrameEvent::onPlayFieldFixed
    (0x110fdc, 0x11108c, 'c8a1a122ae12c1d6669af1d8a3f6af6bd690e3e887913b2b824c61ce240120ba'),
    # QbFrameEvent::getUnitTarget and cast from ticket to attack ticket
    (0x11225c, 0x1123b4, '1dd750bc85a80d4dc3731bd14c634d59c4ed0aa704927d22c7bc9d1f6fabf2db'),
    # QbFrameEvent::setAttackParam
    (0x112f1c, 0x11302c, '7c90b3102125cff401688450e76addbc53913cd2556200ba389a0c1df341630c'),
    # QbFrameEvent::setDamageMotion
    (0x113158, 0x1133c0, '484001c365390cd208f604b466065db6240897348a54aa5604e64e0f3a2ce2d5'),
    # QbResult::getUnit
    (0x1bbd8c, 0x1bbd94, '19647f57f48e23c8730ecfc85bdce80bf67ce4eae56e82f97661432fa2018025'),
    # __dynamic_cast
    (0xce5228, 0xce5234, 'ab0209b8900fd8077d0da4ffc30304ca1c009fa2b57f9c4e422d026ec9af6065'),
    # CN92 playUnit and playField selector alphabets
    (0xcfc9b5, 0xcfc9c7, '8361c100e3c681401b5505f54439db1a4a1e97da88f16d1f65d62028f3d460d2'),
    # QbTicketAttack RTTI
    (0xf61ec0, 0xf61ed8, '913eac463be86a4855af10d1dbfdc019701e9dfd6494fe0b0d1c89f39f082c71'),
    # QbTicket RTTI
    (0xf88dd8, 0xf88de8, '50c213f355122933ff409e750676dfb43d3e8b3d641292db84aba32d319a0626'),
    # playUnit and playField dispatch slots
    (0x1164e50, 0x1164e70, 'bdc0206f62106a259c1542d83a57d055e6f9514962ed0ce05a9435d37a1812aa'),
)
