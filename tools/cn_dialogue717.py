# SPDX-License-Identifier: GPL-3.0-only
"""Bind Daily Tower's display-only challenge keys without changing quests."""

from pathlib import Path

from cn_web_v17 import once


# The 1.8.9 catalog uses synthetic 90/95/98 section IDs for these editions.
# Their installed oneShots use 30/40/50. 1165 and 1179 have no endless mode.
# Keep the scope explicit: e.g. the very next edition 1216 uses reviewed
# selection atoms and earlier editions can have *two* challenge sections.
_HELPERS = r"""
function actorKey717(event,sectionId){
 var original=String(sectionId),id=event&&event.eventId;
 if(!event||event.eventType!=="DAILYTOWER"||!event.parameterMap||[
   1140,1141,1142,1144,1147,1150,1153,1154,1157,1159,
   1160,1161,1164,1165,1166,1167,1171,1172,1173,1176,
   1178,1179,1180,1181,1182,1183,1184,1185,1186,1188,
   1189,1190,1191,1193,1194,1195,1196,1199,1200,1201,
   1203,1204,1205,1206,1208,1209,1211,1212,1215
 ].indexOf(id)<0)return original;
 var base=(4000+id)*100,slot=sectionId-base,map=event.parameterMap;
 if(slot===90&&map.CHALLENGESECTIONID===original)return String(base+30);
 if(slot===95&&map.EXCHALLENGESECTIONID===original)return String(base+40);
 if(slot===98&&id!==1165&&id!==1179&&map.ENDLESSCHALLENGESECTIONID===original)return String(base+50);
 return original;
}
function showDialogue717(section,atom){
 function present(text){return typeof text==="string"&&!!text.replace(/[＠@\s]/g,"");}
 var line=atom&&atom.textCn,name=atom&&atom.speakerName;
 // A section message is bound to its own oneShot. A selection atom may
 // instead show a different speaker from the same event.
 if(!present(line)&&(!atom||(atom.native&&atom.native.charaId===section.charaId&&
     atom.native.key===String(section.sectionId)))){
   line=section.message;
   name=section.charaName;
 }
 var box=b.doc.querySelector("#EventDailyTower .charaSerif");
 if(!box)return;
 var visible=present(line);
 box.querySelector(".charaName").textContent=visible?name||"":"";
 box.querySelector(".serifFont").innerHTML=visible?cnAtoms.html(line):"";
 box.style.display=visible?"":"none";
}
"""


def stage_dialogue717(web):
    path = Path(web) / 'js/event/dailytower/EventDailyTowerTop.js'
    page = path.read_text(encoding='utf8')
    page = once(page, 'var cnAtom=null;', 'var cnAtom=null;' + _HELPERS)
    # Let the native selector consume the unmodified row first, including
    # its date/progress guards and the special cases without cnSelectionAtoms.
    page = once(page, 'b.doc.querySelector(".charaName").textContent=cnAtom?cnAtom.speakerName:f.section.charaName,'
                'b.doc.querySelector(".serifFont").innerHTML=cnAtom?cnAtoms.html(cnAtom.textCn):'
                r'f.section.message.replace(/＠/g,"\x3cbr\x3e")', 'showDialogue717(f.section,cnAtom)')
    page = once(page, 'a.key=cnAtom?cnAtom.native.key:String(z);',
                'a.key=cnAtom?cnAtom.native.key:actorKey717(d,z);')
    path.write_text(page, encoding='utf8')
    from cn_event_labels7111 import stage_event_labels7111
    stage_event_labels7111(web)
