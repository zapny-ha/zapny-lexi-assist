/**
 * LexiAssist 1.4.0b7 – speakers: which Voice satellites a phrase applies to, and on which
 * media player the reply is spoken. Installed onto the panel class by lexi-assist-panel.js.
 */

const methods = {
  /** Satellites, media players, text-to-speech entities and the saved config from the server. */
  async _spkLoad() {
    try {
      this._spk = await this._hass.callWS({ type: "lexi_assist/speakers", action: "get" });
    } catch (err) {
      this._spk = this._spk || { config: { satellites: {} }, satellites: [], players: [], tts: [] };
    }
    this._render();
  },

  _spkSatellites() {
    return (this._spk && this._spk.satellites) || [];
  },

  /** The record a scope picker edits: kind ent | grp | attr | cmd, idx in its list. */
  _spkRecord(kind, idx) {
    const ws = this._workspace || {};
    if (kind === "ent") return (ws.entities || [])[idx];
    if (kind === "grp") return (ws.groupCommands || [])[idx];
    if (kind === "attr") return (ws.attributeCommands || [])[idx];
    if (kind === "seq") return (ws.sequences || [])[idx];
    if (kind === "cmd") return this._cmdDraft && this._cmdDraft.items[idx];
    return null;
  },

  /** "Applies to speakers" chips; nothing when the home has no Voice satellite and none is set. */
  _renderSatScope(kind, idx, rec) {
    const sats = this._spkSatellites();
    const chosen = (rec && rec.satellites) || [];
    if (!sats.length && !chosen.length) return "";
    const known = new Set(sats.map((s) => s.device_id));
    const list = [...sats, ...chosen.filter((d) => !known.has(d)).map((d) => ({ device_id: d, name: d }))];
    const chip = (dev, label, on) =>
      `<button type="button" class="sat-chip ${on ? "on" : ""}" aria-pressed="${on}" data-sat-kind="${kind}" data-sat-idx="${idx}" data-sat-dev="${this._escapeHtml(dev)}">${this._escapeHtml(label)}</button>`;
    return `<div class="sat-scope">
      <label>${this._escapeHtml(this._t("spk.scope"))}</label>
      <div class="sat-chips">${chip("", this._t("spk.all"), !chosen.length)}${list.map((s) => chip(s.device_id, s.name, chosen.includes(s.device_id))).join("")}</div>
      <div class="muted" style="margin-top:4px;">${this._escapeHtml(this._t("spk.scope_hint"))}</div>
    </div>`;
  },

  _spkPlayerName(entityId) {
    const p = ((this._spk && this._spk.players) || []).find((x) => x.entity_id === entityId);
    return p ? p.name : entityId;
  },

  /** Commands tab → Speakers: default reply speaker, voice, and a choice per Voice satellite. */
  _renderSpeakersSettings() {
    const spk = this._spk || { config: { satellites: {} }, satellites: [], players: [], tts: [] };
    const cfg = spk.config || { satellites: {} };
    const esc = (v) => this._escapeHtml(v);
    const opt = (value, label, sel) => `<option value="${esc(value)}" ${sel ? "selected" : ""}>${esc(label)}</option>`;
    const players = spk.players || [];
    const playerOpts = (sel) => players.map((p) => opt(p.entity_id, p.name + " · " + p.entity_id, sel === p.entity_id)).join("");
    const defName = cfg.replyPlayer ? this._spkPlayerName(cfg.replyPlayer) : this._t("spk.self");
    const autoTts = (spk.tts || [])[0];
    const sats = spk.satellites || [];
    return `
      <div style="font-weight:700;margin-bottom:6px;">${esc(this._t("spk.title"))}</div>
      <div class="muted" style="margin-bottom:14px;">${esc(this._t("spk.intro"))}</div>
      <div class="grid2">
        <div>
          <label for="spkDefault">${esc(this._t("spk.default"))}</label>
          <select id="spkDefault" data-spk="replyPlayer">${opt("", this._t("spk.self"), !cfg.replyPlayer)}${playerOpts(cfg.replyPlayer)}</select>
        </div>
        <div>
          <label for="spkTts">${esc(this._t("spk.tts"))}</label>
          ${(spk.tts || []).length
            ? `<select id="spkTts" data-spk="ttsEntity">${opt("", this._t("spk.tts_auto", { name: autoTts.name }), !cfg.ttsEntity)}${spk.tts.map((t) => opt(t.entity_id, t.name + " · " + t.entity_id, cfg.ttsEntity === t.entity_id)).join("")}</select>`
            : `<div class="muted">${esc(this._t("spk.tts_none"))}</div>`}
        </div>
        <div>
          <label for="spkLang">${esc(this._t("spk.lang"))}</label>
          <input id="spkLang" data-spk="ttsLanguage" value="${esc(cfg.ttsLanguage || "")}" placeholder="sk" />
          <div class="muted" style="margin-top:4px;">${esc(this._t("spk.lang_hint"))}</div>
        </div>
      </div>
      <div style="font-weight:700;margin:16px 0 8px;padding-top:12px;border-top:1px solid var(--divider-color,#e2e8f0);">${esc(this._t("spk.sats"))}</div>
      ${sats.length ? sats.map((s) => {
        const own = ((cfg.satellites || {})[s.device_id] || {}).replyPlayer || "";
        return `<div class="grid2" style="margin-bottom:8px;align-items:center;">
          <div style="font-size:13px;">${esc(s.name)}</div>
          <select aria-label="${esc(s.name)}" data-spk-sat="${esc(s.device_id)}">${opt("", this._t("spk.use_default", { name: defName }), !own)}${opt("self", this._t("spk.self"), own === "self")}${playerOpts(own)}</select>
        </div>`;
      }).join("") : `<div class="muted">${esc(this._t("spk.none"))}</div>`}
      <div class="muted" style="margin-top:12px;">${esc(this._t("spk.announce"))}</div>
    `;
  },

  async _spkSave(cfg) {
    try {
      this._spk = await this._hass.callWS({ type: "lexi_assist/speakers", action: "save", config: cfg });
      this._statusMsg = this._t("spk.saved");
    } catch (err) {
      this._statusMsg = String((err && err.message) || err);
    }
    this._render();
  },

  _bindSpeakers() {
    const root = this.shadowRoot;
    root.querySelectorAll("[data-sat-kind]").forEach((b) => {
      b.onclick = () => {
        const kind = b.getAttribute("data-sat-kind");
        const idx = Number(b.getAttribute("data-sat-idx"));
        const dev = b.getAttribute("data-sat-dev");
        const rec = this._spkRecord(kind, idx);
        if (!rec) return;
        const cur = new Set(rec.satellites || []);
        if (!dev) cur.clear();
        else if (cur.has(dev)) cur.delete(dev);
        else cur.add(dev);
        rec.satellites = [...cur];
        if (kind === "cmd") this._cmdErrors = this._commitCmdDraft(this._workspace);
        else this._markDirty(kind, rec);
        this._render();
      };
    });
    const cfgNow = () => JSON.parse(JSON.stringify((this._spk && this._spk.config) || { satellites: {} }));
    root.querySelectorAll("[data-spk]").forEach((el) => {
      el.onchange = (e) => {
        const cfg = cfgNow();
        cfg[el.getAttribute("data-spk")] = e.target.value.trim();
        this._spkSave(cfg);
      };
    });
    root.querySelectorAll("[data-spk-sat]").forEach((el) => {
      el.onchange = (e) => {
        const cfg = cfgNow();
        cfg.satellites = cfg.satellites || {};
        const dev = el.getAttribute("data-spk-sat");
        if (e.target.value) cfg.satellites[dev] = { replyPlayer: e.target.value };
        else delete cfg.satellites[dev];
        this._spkSave(cfg);
      };
    });
    const testDev = root.getElementById("testDevSel");
    if (testDev) testDev.onchange = (e) => (this._testDevice = e.target.value);
  },

  /** Tester: "as if said on" satellite selector. */
  _renderTestDevice() {
    const sats = this._spkSatellites();
    if (!sats.length) return "";
    const esc = (v) => this._escapeHtml(v);
    return `<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
      <label for="testDevSel" style="margin:0;">${esc(this._t("test.as_device"))}</label>
      <select id="testDevSel" style="width:auto;">
        <option value="">${esc(this._t("test.typed"))}</option>
        ${sats.map((s) => `<option value="${esc(s.device_id)}" ${this._testDevice === s.device_id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}
      </select></div>`;
  },
};

export function installSpeakers(proto) {
  Object.assign(proto, methods);
}
