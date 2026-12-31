/**
 * LexiAssist 1.3.9 / 1.4.0b8 – "Sequences" tab: several steps one after another with a pause
 * between them (e.g. RF covers one by one, a vacuum mode before its script).
 * Installed onto the panel class by lexi-assist-panel.js.
 */

const DEFAULT_DELAY = 500;
const ONOFF = ["turn_on", "turn_off", "toggle"];
// Services offered per domain; "@custom" lets the user type any service and JSON data.
const SEQ_SERVICES = {
  light: ONOFF, switch: ONOFF, input_boolean: ONOFF, fan: [...ONOFF, "set_percentage"],
  cover: ["open_cover", "close_cover", "stop_cover", "set_cover_position"],
  lock: ["lock", "unlock"],
  script: ["turn_on"], scene: ["turn_on"],
  button: ["press"], input_button: ["press"],
  input_number: ["set_value"], number: ["set_value"],
  select: ["select_option"], input_select: ["select_option"],
  vacuum: ["start", "pause", "stop", "return_to_base", "set_fan_speed"],
  media_player: ["turn_on", "turn_off", "media_play", "media_pause", "media_stop", "volume_set"],
  climate: ["turn_on", "turn_off", "set_temperature", "set_hvac_mode", "set_preset_mode"],
  humidifier: ["turn_on", "turn_off"],
  automation: ["trigger", "turn_on", "turn_off"],
  remote: ["turn_on", "turn_off"],
};
const VALUE_SERVICES = ["set_value", "select_option", "set_cover_position", "volume_set", "set_temperature", "set_percentage", "set_hvac_mode", "set_preset_mode", "set_fan_speed"];
// Attribute with the allowed values of a "pick one" service.
const VALUE_LISTS = { select_option: "options", set_hvac_mode: "hvac_modes", set_preset_mode: "preset_modes", set_fan_speed: "fan_speed_list" };
const SVC_LABELS = {
  turn_on: "svc.turn_on", turn_off: "svc.turn_off", toggle: "svc.toggle", lock: "svc.lock", unlock: "svc.unlock",
  open_cover: "svc.open", close_cover: "svc.close", stop_cover: "svc.stop", set_cover_position: "svc.position",
  set_temperature: "svc.temperature", set_hvac_mode: "svc.hvac_mode", set_preset_mode: "svc.preset_mode",
  set_percentage: "svc.percentage", media_play: "svc.play", media_pause: "svc.pause", media_stop: "svc.stop",
  start: "svc.start", pause: "svc.pause", stop: "svc.stop", return_to_base: "svc.return", set_fan_speed: "svc.fan_speed",
  select_option: "svc.select_option", set_value: "svc.set_value", press: "seq.svc_press", trigger: "seq.svc_trigger",
  volume_set: "seq.svc_volume",
};

const domainOf = (eid) => String(eid || "").split(".")[0];
const svcName = (svc) => String(svc || "").split(".").pop();

const methods = {
  _seqServicesFor(entityId) {
    return SEQ_SERVICES[domainOf(entityId)] || ONOFF;
  },

  _seqSvcLabel(entityId, service) {
    const name = svcName(service);
    const dom = domainOf(entityId);
    if (name === "turn_on" && dom === "script") return this._t("svc.run_script");
    if (name === "turn_on" && dom === "scene") return this._t("svc.scene");
    return SVC_LABELS[name] ? this._t(SVC_LABELS[name]) : name;
  },

  _seqName(s) {
    return (s.phrases && s.phrases[0]) || s.name || this._t("seq.untitled");
  },

  _seqSeconds(s) {
    const steps = s.steps || [];
    const ms = steps.slice(0, -1).reduce((sum, st) => sum + (Number(st.delayMs ?? DEFAULT_DELAY) || 0), 0);
    const sec = Math.round(ms / 100) / 10;
    try {
      return sec.toLocaleString(this._uiLang || undefined);
    } catch {
      return String(sec);
    }
  },

  _renderSeqValue(idx, st) {
    const name = svcName(st.service);
    if (!VALUE_SERVICES.includes(name) || st.service === "@custom") return "";
    const esc = (v) => this._escapeHtml(v);
    const state = this._hass && this._hass.states && this._hass.states[st.entityId];
    const list = VALUE_LISTS[name] && state ? state.attributes[VALUE_LISTS[name]] || [] : [];
    const field = list.length
      ? `<select data-seq-step="${idx}" data-sfield="value">${list.includes(st.value) || !st.value ? "" : `<option value="${esc(st.value)}" selected>${esc(st.value)}</option>`}<option value="" ${st.value ? "" : "selected"}>—</option>${list.map((o) => `<option value="${esc(o)}" ${String(st.value) === String(o) ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
      : `<input data-seq-step="${idx}" data-sfield="value" value="${esc(st.value ?? "")}" inputmode="${VALUE_LISTS[name] ? "text" : "decimal"}" />`;
    return `<div><label>${esc(this._t("seq.value"))}</label>${field}</div>`;
  },

  _renderSequencesTab(ws) {
    const seqs = ws.sequences || [];
    const esc = (v) => this._escapeHtml(v);
    const shown = this._filterSortList(
      "seq",
      seqs,
      (s) => [
        [[...(s.phrases || []), s.name || ""].join(" "), 3],
        [(s.steps || []).map((st) => (this._liveName(st.entityId) || "") + " " + (st.entityId || "")).join(" "), 1.5],
      ],
      (s) => this._seqName(s)
    );
    const selVisible = shown.some(({ idx }) => idx === this._selectedSeqIdx);
    const active = (selVisible ? seqs[this._selectedSeqIdx] : shown[0] && shown[0].rec) || null;
    const activeIdx = active ? seqs.indexOf(active) : -1;
    if (activeIdx >= 0) this._selectedSeqIdx = activeIdx;
    const summary = (s) => this._t("seq.step_count", { count: (s.steps || []).length }) + ((s.steps || []).length > 1 ? " · " + this._t("seq.duration", { seconds: this._seqSeconds(s) }) : "");
    const steps = active ? active.steps || [] : [];
    return `
      <div class="row toolbar">
        <div class="muted" style="flex:1;min-width:240px;">${esc(this._t("seq.intro"))}</div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${this._renderListTools("seq", ["newest", "oldest", "name_asc", "name_desc"])}
          <button class="btn" id="newSeqBtn">+ ${esc(this._t("seq.new"))}</button>
        </div>
      </div>
      <div class="split">
        <div class="card list-card">
          ${seqs.length === 0 ? `<div style="padding:24px;text-align:center;" class="muted">${esc(this._t("seq.empty_list"))}</div>` : !shown.length ? this._renderListNone("seq") : shown.map(({ rec, idx }) => `
            <button class="list-btn ${idx === activeIdx ? "active" : ""}" data-select-seq="${idx}">
              <div style="font-weight:600;font-size:13px;"><span data-seq-title="${idx}">${esc(this._seqName(rec))}</span>${rec._copyOf ? '<span class="badge badge-copy">' + esc(this._t("common.copy_badge")) + "</span>" : ""}</div>
              <div class="muted" style="margin-top:2px;" data-seq-sum="${idx}">${esc(summary(rec))}</div>
            </button>`).join("")}
        </div>
        <div class="card editor-card">
          ${active ? `
            <div class="row" style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--divider-color,#e2e8f0);">
              <div>
                <div style="font-size:16px;font-weight:700;">${esc(this._t("seq.editor"))}</div>
                <div class="muted">${esc(this._t("grp.save_hint"))}</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-sec" id="dupSeqBtn">${esc(this._t("common.duplicate"))}</button>
                <button class="btn btn-danger" id="delSeqBtn">${esc(this._t("common.remove"))}</button>
              </div>
            </div>
            <div style="margin-bottom:14px;">
              <label>${esc(this._t("seq.phrases"))}</label>
              <input value="${esc((active.phrases || []).join(", "))}" data-seq-edit="${activeIdx}" data-field="phrases" placeholder="${esc(this._eg("ex.seq_phrases"))}" />
            </div>
            <div style="margin-bottom:14px;">
              <label>${esc(this._t("seq.reply"))}</label>
              <input value="${esc(active.responseTemplate || "")}" data-seq-edit="${activeIdx}" data-field="responseTemplate" placeholder="${esc(this._t("common.silent"))}" />
              <div class="muted" style="margin-top:4px;">${esc(this._t("seq.reply_hint"))}</div>
            </div>
            <label>${esc(this._t("seq.steps"))} · <span id="seqSum">${esc(summary(active))}</span></label>
            <ol class="seq-steps">
              ${steps.map((st, i) => {
                const custom = st.service === "@custom" || (st.service && !this._seqServicesFor(st.entityId).includes(svcName(st.service)));
                const svcs = this._seqServicesFor(st.entityId);
                return `<li class="seq-step">
                  <div class="seq-step-head">
                    <strong>${i + 1}.</strong>
                    <span class="muted">${esc(this._liveName(st.entityId) || "")}</span>
                    <span style="flex:1"></span>
                    <button type="button" class="btn btn-sec btn-sm" data-seq-move="${i}:-1" ${i === 0 ? "disabled" : ""} aria-label="${esc(this._t("seq.up"))}" title="${esc(this._t("seq.up"))}">↑</button>
                    <button type="button" class="btn btn-sec btn-sm" data-seq-move="${i}:1" ${i === steps.length - 1 ? "disabled" : ""} aria-label="${esc(this._t("seq.down"))}" title="${esc(this._t("seq.down"))}">↓</button>
                    <button type="button" class="btn btn-danger btn-sm" data-seq-del="${i}" aria-label="${esc(this._t("common.remove"))}">${esc(this._t("common.remove"))}</button>
                  </div>
                  <div class="grid2">
                    <div><label>${esc(this._t("seq.entity"))}</label>${this._renderEntityPicker(`data-seq-step="${i}" data-sfield="entityId"`, st.entityId, this._t("ent.picker_ph"))}</div>
                    <div><label>${esc(this._t("seq.action"))}</label>
                      <select data-seq-step="${i}" data-sfield="service">
                        ${svcs.map((s) => `<option value="${esc(s)}" ${!custom && svcName(st.service) === s ? "selected" : ""}>${esc(this._seqSvcLabel(st.entityId, s))}</option>`).join("")}
                        <option value="@custom" ${custom ? "selected" : ""}>${esc(this._t("seq.custom"))}</option>
                      </select>
                    </div>
                    ${custom ? `
                      <div><label>${esc(this._t("seq.custom_service"))}</label><input class="mono" data-seq-step="${i}" data-sfield="customService" value="${esc(st.service === "@custom" ? "" : st.service)}" placeholder="${esc(domainOf(st.entityId) || "light")}.turn_on" /></div>
                      <div><label>${esc(this._t("seq.custom_data"))}</label><input class="mono" data-seq-step="${i}" data-sfield="data" value="${esc(st.data || "")}" placeholder='{"brightness_pct": 30}' /></div>
                    ` : this._renderSeqValue(i, st)}
                    ${i < steps.length - 1 ? `<div><label>${esc(this._t("seq.delay"))}</label><input type="number" min="0" max="60000" step="100" data-seq-step="${i}" data-sfield="delayMs" value="${esc(st.delayMs ?? DEFAULT_DELAY)}" /></div>` : ""}
                  </div>
                </li>`;
              }).join("") || `<li class="muted" style="list-style:none;">${esc(this._t("seq.no_steps"))}</li>`}
            </ol>
            <button class="btn btn-sec" id="addSeqStepBtn">+ ${esc(this._t("seq.add_step"))}</button>
            ${this._renderSatScope ? this._renderSatScope("seq", activeIdx, active) : ""}
          ` : `<div class="muted">${esc(this._t("seq.empty_list"))}</div>`}
        </div>
      </div>
    `;
  },

  _bindSequenceEvents(ws) {
    const root = this.shadowRoot;
    const $ = (id) => root.getElementById(id);
    const $$ = (sel) => root.querySelectorAll(sel);
    const cur = () => (ws.sequences || [])[this._selectedSeqIdx];
    const changed = (rerender) => {
      const s = cur();
      if (s) this._markDirty("seq", s);
      if (rerender) this._render();
    };
    const newBtn = $("newSeqBtn");
    if (newBtn) newBtn.onclick = () => {
      ws.sequences = ws.sequences || [];
      ws.sequences.unshift({ id: "seq-" + Date.now(), name: "", phrases: [], steps: [{ entityId: "", service: "turn_on", delayMs: DEFAULT_DELAY }], responseTemplate: "", enabled: true, createdAt: Date.now() });
      this._listQ.seq = "";
      this._selectedSeqIdx = 0;
      this._scrollToActive = true;
      changed(true);
    };
    $$("[data-select-seq]").forEach((b) => (b.onclick = () => { this._selectedSeqIdx = Number(b.getAttribute("data-select-seq")); this._render(); }));
    $$("[data-seq-edit]").forEach((el) => {
      const field = el.getAttribute("data-field");
      el.oninput = el.onchange = (e) => {
        const s = cur();
        if (!s) return;
        if (field === "phrases") {
          s.phrases = this._splitCsv(e.target.value);
          s.name = s.phrases[0] || "";
          const t = root.querySelector('[data-seq-title="' + this._selectedSeqIdx + '"]');
          if (t) t.textContent = this._seqName(s);
        } else s[field] = e.target.value;
        changed(false);
      };
    });
    $$("[data-seq-step]").forEach((el) => {
      const i = Number(el.getAttribute("data-seq-step"));
      const field = el.getAttribute("data-sfield");
      const apply = (e, final) => {
        const s = cur();
        const st = s && (s.steps || [])[i];
        if (!st) return;
        const v = e.target.value;
        if (field === "entityId") {
          const before = domainOf(st.entityId);
          st.entityId = v.trim();
          if (final && domainOf(st.entityId) !== before && st.service !== "@custom") {
            st.service = this._seqServicesFor(st.entityId)[0];
            delete st.value;
          }
          changed(final);
        } else if (field === "service") {
          st.service = v;
          delete st.value;
          changed(true);
        } else if (field === "customService") {
          st.service = v.trim() || "@custom";
          changed(false);
        } else if (field === "delayMs") {
          st.delayMs = Math.max(0, Math.min(60000, Number(v) || 0));
          const sum = $("seqSum");
          if (sum) sum.textContent = this._t("seq.step_count", { count: s.steps.length }) + " · " + this._t("seq.duration", { seconds: this._seqSeconds(s) });
          changed(false);
        } else {
          st[field] = v;
          changed(field === "value" && el.tagName === "SELECT");
        }
      };
      el.oninput = (e) => apply(e, false);
      el.onchange = (e) => apply(e, true);
    });
    $$("[data-seq-move]").forEach((b) => (b.onclick = () => {
      const [i, d] = b.getAttribute("data-seq-move").split(":").map(Number);
      const steps = (cur() || {}).steps || [];
      if (!steps[i + d]) return;
      [steps[i], steps[i + d]] = [steps[i + d], steps[i]];
      changed(true);
    }));
    $$("[data-seq-del]").forEach((b) => (b.onclick = () => {
      const s = cur();
      if (!s) return;
      s.steps.splice(Number(b.getAttribute("data-seq-del")), 1);
      changed(true);
    }));
    const add = $("addSeqStepBtn");
    if (add) add.onclick = () => {
      const s = cur();
      if (!s) return;
      s.steps = s.steps || [];
      const last = s.steps[s.steps.length - 1];
      // a new step usually repeats the previous one on another entity (covers one by one)
      s.steps.push(last ? { entityId: "", service: last.service, delayMs: last.delayMs ?? DEFAULT_DELAY } : { entityId: "", service: "turn_on", delayMs: DEFAULT_DELAY });
      changed(true);
      const pickers = root.querySelectorAll('input[data-sfield="entityId"]');
      if (pickers.length) pickers[pickers.length - 1].focus();
    };
    const dup = $("dupSeqBtn");
    if (dup) dup.onclick = () => {
      const s = cur();
      if (!s) return;
      ws.sequences.unshift(this._cloneRecord(s, "seq"));
      this._selectedSeqIdx = 0;
      this._statusMsg = this._t("status.copied");
      this._render();
    };
    const del = $("delSeqBtn");
    if (del) del.onclick = () => {
      ws.sequences.splice(this._selectedSeqIdx, 1);
      this._selectedSeqIdx = Math.max(0, this._selectedSeqIdx - 1);
      this._render();
    };
  },
};

export function installSequences(proto) {
  Object.assign(proto, methods);
}
