# SPDX-License-Identifier: GPL-3.0-only
"""CN92 native layout used by MagiaVisibility63.hpp, prior to installing the new dispatch."""
REGIONS = (
    # QbView::getFieldManager
    (0x62ff0, 0x62ff8, '4939247deacad83a9084cc3d49a86bcdea5a0c7f3a3d2612abe554ae75566fa1'),
    # QbAvatar::setToneDown (also shows the avatar)
    (0x68bec, 0x68cf4, '8826fc18745b8aa06be2eb770f438f5dc313cac9a7b9d47a8369b4883c1339b1'),
    # QbFrameEvent::commonInitialize (view and field)
    (0x111db4, 0x111e00, 'bc604db72b5363f434fbed0ade080624d97db39fadb35d5484c3c00f514822b0'),
    # QbFrameEvent::execute (first integer argument)
    (0x112794, 0x1127f8, '7ba78f83d65d0264990e766a9d33bc9b03307d00e6cd834409e25d354ac8e3ce'),
    # QbModel::getCampPlayer
    (0x1223ac, 0x1223b4, '6b819324b4a3bc2d390c83c7fe02ea41a1f57ae5d4f2a9b0c9256341a5b8d37f'),
    # QbFieldManager::viewMagicSquare
    (0x22ad78, 0x22ada0, '71617feec07928ff5be33f24dc07c45a578b6c38db661d477dbe7ac176402b1c'),
    # QbFieldManager::getBgId
    (0x22c558, 0x22c584, 'b292f60162fcd99b7a5dca1164cd39234577c082ca44043fb082d43070682bcb'),
    # QbFieldManager::setActiveBg
    (0x22c7bc, 0x22c8b8, '5ecef0fbe41a4deda43e4b030ffc1679e28f229adb3a401b79d948a6f6b716a9'),
    # QbFieldManager::viewAvatar
    (0x22d8d4, 0x22d9d4, '77cd31273818365a087f9cdf5ec32ff3e5974788c8365c6800eb5d2de1451fb4'),
    # QbDirector::getInstance (singleton location)
    (0x252308, 0x2523bc, '9faf17a13d0cb715e260773c1df060ebe12c630a0a3e6faadd0dfe6a30cbb07d'),
    # QbDirector::getModel and getView
    (0x253b8c, 0x253b9c, 'df6ad838f5d88d24367338efa2471296d308c3327c2208210dbe4cb37de1ff41'),
)
