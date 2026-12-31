# SPDX-License-Identifier: GPL-3.0-only
"""CN92 battle movie dependencies checked before installing the frame dispatch."""
REGIONS = (
    # Node parent
    (0x558c, 0x559c, '4bd08860e1508013a3add55a2f36993306659ad8916b5828f0ed857054855a59'),
    # Node dispatcher and scheduler
    (0x55c8, 0x55f0, 'f25786e1d0bdfb3f7f940d56e185d71429a51f6db3aa7f6f3e1c9c437ae3eb04'),
    # QbView shake, field and UI order
    (0x5fb44, 0x5fc20, '9897bcc6a2461c26bddd56b7ef5631a4758e8b19e9bf4193107afb66380ce1c8'),
    # QbView rapid menu
    (0x615dc, 0x61620, '01aa3db1c7f0d8d5eefdfd7800870909c77d7e869230da0cc4245182502b5e8e'),
    # QbView::setEnabledControlButtons
    (0x61dd8, 0x61e00, 'c6d336905a156f89c5f87984a3f8bf39e5c3bbf73dd7ef29a5f6ff941d6123bc'),
    # CriMovieLayer queue, touch handling, playback and callback
    (0x8ef7c, 0x90220, '3af5e6ac34c274cc4cd3ca65956b0e7eecca6af4df4e9d1ac3d98563819502a2'),
    # QbFrameEvent::commonInitialize
    (0x111db4, 0x111e00, 'bc604db72b5363f434fbed0ade080624d97db39fadb35d5484c3c00f514822b0'),
    # QbModel battle scheduler speed
    (0x121160, 0x121190, '8233a6821f0652f9e6b69a320c1235afd3bce47963f94a0ef06a2aa403517f94'),
    # QbDirector singleton
    (0x252308, 0x2523c0, '37aa967410ab34084537a8b20dc05f331c8ba8f6813cda07ff744dc60cb7f85b'),
    # QbDirector scene and view
    (0x253b84, 0x253b9c, '4a9a380048b7d12097542aa49916dc1ce8c2b20b35f8c42f62c05ea7c896a432'),
    # mana::Player status and stop
    (0x269b34, 0x269c04, '6ef3958806a82c1026c6da5c2652f749bd9de541136940a3d1b2faf3af6fdff9'),
    # mana::Player start and prepare
    (0x269d48, 0x269e20, 'aecb782b2b2d4168f9f3c02ee80018f17c14c13bd9fdb0d432e2df4dfa7bc1f3'),
    # mana::Player pause and loop
    (0x269e78, 0x269eb0, '8500d2c1d6534dd675fe2e619303cc809914b0c266dfa5a4b0cf1aa5d1a200a5'),
    # QbScenePlayGame constructor and vptr
    (0x27ea08, 0x27ea58, '133e95f3bcdb5e152a6e080affe7711e0912a811ad77f76db99a2085d001b665'),
    # QbScenePlayGame pause and resume
    (0x27ec2c, 0x27ec58, '2ea8e521c5a351217cac927f1cd1de88b7e19972ed83753d276229443cce98f9'),
    # CRI master clock selection
    (0x3ac4ec, 0x3ac584, 'a3b4641669fe81ffbf992f05e7aacd4d6f8c8f8c39a4580b3c3f589ed7347851'),
    # CRI manual clock unit and advance
    (0x3ac5f8, 0x3ac698, '1b2714395f64dfc4fdd3eb36002ca885aa441d95948ca6b0a89b6ecc5341439b'),
    # CRI system timer
    (0x3b079c, 0x3b07d8, '57cc9ab4eac617d5dbd7d32a94c845afffb04b2c9e5237c2540a443c4b4cb012'),
    # Scheduler::schedule
    (0x93f59c, 0x93f624, 'c0fda400a3af00c3285b7f187760bafb8da2419092bffad54723e6a19e1c2b75'),
    # Scheduler scaled animation delta
    (0x94143c, 0x9414bc, 'b81e157cebd87b058cec8f3a7290f0a0bdaf2a69970634e2bbeb1b375651e7bd'),
    # Node::setScale
    (0x9607f0, 0x960828, '1ff2e8c7a4ccc5269230f210ed0a8b0a0c00e73fbcad31b838f11a6ac8f9adf5'),
    # Node::setPosition
    (0x9608dc, 0x960910, 'ddcf7388ef847683d4f6f9783360ae52482e5cdd4b36ad25fd3de236b4e668bc'),
    # Node parent binding and removal
    (0x96195c, 0x9619e4, '89a4bd0eb2072ba1ee551e5dc01b10fac8e3b3842fdeb2acee850e451152099f'),
    # Menu enabled state
    (0x9a1758, 0x9a1768, 'a562b0f743d8f13990532660411188010693733ba23ce43bc0445fc2c8f6f928'),
    # EventDispatcher target removal
    (0x9e9f68, 0x9e9f9c, 'b65fe544ff81e7069c17c572af886f539f0dae5216cdd1a37a782e2eb64e1326'),
    # Ref retention and autorelease
    (0x9fa1a8, 0x9fa258, '32c2a237d649e4fe574783c0e18152374afa83b8839444f6c2915ca805a96fad'),
    # QbScenePlayGame vtable
    (0xfa3e00, 0xfa3e30, 'ffcf34593dcf15e9bb6983cde316985d7a3f974ecf736c1d98a87c4046259ccb'),
)
