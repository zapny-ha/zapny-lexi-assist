"""Speakers (1.4.0b7): where LexiAssist speaks its reply for each voice satellite.

Pure Python (no Home Assistant imports) so the Pyodide sandbox uses the same code.

Config, kept in the library (shared by every dictionary):
    {
      "replyPlayer": "media_player.nest",   # default reply speaker; "" = the satellite itself
      "ttsEntity": "tts.google_translate",  # "" = the first text-to-speech entity
      "ttsLanguage": "",                    # "" = the voice's default language
      "satellites": {"<device_id>": {"replyPlayer": "" | "self" | "media_player.x"}},
    }

Per satellite: "" uses the default reply speaker, "self" answers on the satellite itself.
The typed Assist dialog (no device) always answers in the dialog.
"""

from __future__ import annotations

from typing import Any
from urllib.parse import quote

SELF = "self"
# MediaPlayerEntityFeature.MEDIA_ANNOUNCE: the player can play an announcement over music.
FEATURE_ANNOUNCE = 1048576


def _player(value: Any, allow_self: bool = False) -> str:
    value = str(value or "").strip()
    if allow_self and value == SELF:
        return SELF
    return value if value.startswith("media_player.") else ""


def normalize_speakers(cfg: Any) -> dict[str, Any]:
    cfg = cfg if isinstance(cfg, dict) else {}
    tts = str(cfg.get("ttsEntity") or "").strip()
    sats: dict[str, dict[str, str]] = {}
    for dev, item in (cfg.get("satellites") or {}).items():
        if not str(dev).strip() or not isinstance(item, dict):
            continue
        player = _player(item.get("replyPlayer"), allow_self=True)
        if player:
            sats[str(dev).strip()] = {"replyPlayer": player}
    return {
        "replyPlayer": _player(cfg.get("replyPlayer")),
        "ttsEntity": tts if tts.startswith("tts.") else "",
        "ttsLanguage": str(cfg.get("ttsLanguage") or "").strip(),
        "satellites": sats,
    }


def reply_player(cfg: dict[str, Any], device_id: Any) -> str:
    """Media player that speaks the reply for this satellite; "" = the satellite answers itself."""
    if not device_id:
        return ""
    own = ((cfg.get("satellites") or {}).get(str(device_id)) or {}).get("replyPlayer") or ""
    if own == SELF:
        return ""
    return own or str(cfg.get("replyPlayer") or "")


def reply_calls(
    cfg: dict[str, Any], player: str, message: str, tts_entity: str, state: str = "", features: int = 0
) -> list[dict[str, Any]]:
    """Service calls that speak `message` on `player`.

    A player that is playing and supports announcements (Music Assistant, Sonos, ...) gets the
    reply as an announcement, so the music pauses and comes back; any other player gets tts.speak.
    """
    language = cfg.get("ttsLanguage") or ""
    if state == "playing" and int(features or 0) & FEATURE_ANNOUNCE:
        media = f"media-source://tts/{tts_entity}?message={quote(message)}"
        if language:
            media += f"&language={quote(language)}"
        return [
            {
                "domain": "media_player",
                "service": "play_media",
                "data": {
                    "entity_id": player,
                    "media_content_id": media,
                    "media_content_type": "music",
                    "announce": True,
                },
            }
        ]
    data: dict[str, Any] = {"entity_id": tts_entity, "media_player_entity_id": player, "message": message}
    if language:
        data["language"] = language
    return [{"domain": "tts", "service": "speak", "data": data}]
