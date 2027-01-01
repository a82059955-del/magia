# SPDX-License-Identifier: GPL-3.0-only
"""Adapt only the staged Android 1.8.9 mobile editor session, never core.zip.

In core.zip 0a90e4bb6a70edeb87ba06221579f92e7911c5633edd41e08664f7325331acdb,
story.set checks stories.sections[*].charaId (the displayed character). For
134 CHARA sections the playable variant's ownerCharaId is different. In all
134 cases the variant agrees with both byChara and battle.characterStoryOwner.
"""

_OWNER = """
# MG711_STORY_OWNER
_story_meta_original711 = session.editor._story_meta
def _story_meta711(section_id):
    row = _story_meta_original711(section_id)
    owner = row.get('ownerCharaId')
    if row.get('questType') == 'CHARA' and owner and owner != row.get('charaId'):
        index = session.editor.stories_catalog()['byChara']
        if section_id not in index.get(str(owner), {}).get('chara', []):
            raise ValueError('角色剧情归属数据不一致')
        return dict(row, charaId=owner)
    return row
session.editor._story_meta = _story_meta711
"""


def adapt_session711(source: str) -> str:
    """Keep the change local to this loaded slot and its story validator."""
    anchor = "session=Session('/selected.zip')"
    if source.count(anchor) != 1 or "MG711_STORY_OWNER" in source:
        raise ValueError("Unexpected editor session bootstrap")
    return source.replace(anchor, anchor + _OWNER)
