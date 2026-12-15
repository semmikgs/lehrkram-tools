/* Prüfungsfassung von Scratchiope, automatisch erzeugt von server/editor-bauen.py */

/* continuous-toolbox.js */
/*! For license information please see index.js.LICENSE.txt */
!function(t,e){if("object"==typeof exports&&"object"==typeof module)module.exports=e(require("blockly/core"));else if("function"==typeof define&&define.amd)define(["blockly/core"],e);else{var o="object"==typeof exports?e(require("blockly/core")):e(t.Blockly);for(var s in o)("object"==typeof exports?exports:t)[s]=o[s]}}(this,t=>(()=>{"use strict";var e={370:e=>{e.exports=t}},o={};function s(t){var i=o[t];if(void 0!==i)return i.exports;var r=o[t]={exports:{}};return e[t](r,r.exports,s),r.exports}s.d=(t,e)=>{for(var o in e)s.o(e,o)&&!s.o(t,o)&&Object.defineProperty(t,o,{enumerable:!0,get:e[o]})},s.o=(t,e)=>Object.prototype.hasOwnProperty.call(t,e),s.r=t=>{"undefined"!=typeof Symbol&&Symbol.toStringTag&&Object.defineProperty(t,Symbol.toStringTag,{value:"Module"}),Object.defineProperty(t,"__esModule",{value:!0})};var i={};s.r(i),s.d(i,{ContinuousCategory:()=>l,ContinuousFlyout:()=>h,ContinuousMetrics:()=>g,ContinuousToolbox:()=>n,RecyclableBlockFlyoutInflater:()=>a,registerContinuousToolbox:()=>u});var r=s(370);class l extends r.ToolboxCategory{createLabelDom_(t){var e;const o=document.createElement("div");return o.setAttribute("id",this.getId()+".label"),o.textContent=t,o.classList.add(null!==(e=this.cssConfig_.label)&&void 0!==e?e:""),o}createIconDom_(){const t=document.createElement("div");return t.classList.add("categoryBubble"),t.style.backgroundColor=this.colour_,t}addColourBorder_(){}setSelected(t){var e,o;this.rowDiv_&&this.htmlDiv_&&(t?(this.rowDiv_.style.backgroundColor="gray",r.utils.dom.addClass(this.rowDiv_,null!==(e=this.cssConfig_.selected)&&void 0!==e?e:"")):(this.rowDiv_.style.backgroundColor="",r.utils.dom.removeClass(this.rowDiv_,null!==(o=this.cssConfig_.selected)&&void 0!==o?o:"")),r.utils.aria.setState(this.htmlDiv_,r.utils.aria.State.SELECTED,t))}}class n extends r.Toolbox{init(){super.init(),this.getFlyout().show(this.getInitialFlyoutContents()),this.getWorkspace().addChangeListener(t=>{t.type!==r.Events.BLOCK_CREATE&&t.type!==r.Events.BLOCK_DELETE&&t.type!==r.Events.BLOCK_CHANGE||this.refreshSelection()})}getFlyout(){return super.getFlyout()}getInitialFlyoutContents(){return this.getToolboxItems().flatMap(this.convertToolboxItemToFlyoutItems)}convertToolboxItemToFlyoutItems(t){let e=[];if(t instanceof r.ToolboxCategory){e.push({kind:"LABEL",text:t.getName()});let o=t.getContents();"string"==typeof o&&(o=[{custom:o,kind:"CATEGORY"}]),e=e.concat(o)}return e}refreshSelection(){this.getFlyout().isVisible()&&(this.refreshDebouncer&&clearTimeout(this.refreshDebouncer),this.refreshDebouncer=setTimeout(()=>{this.getFlyout().show(this.getInitialFlyoutContents())},100))}updateFlyout_(t,e){e?(this.getFlyout().scrollToCategory(e),this.getFlyout().isVisible()||this.getFlyout().show(this.getInitialFlyoutContents())):this.getFlyout().autoClose&&this.getFlyout().hide()}shouldDeselectItem_(t,e){return!(!t||t===e)}getCategoryByName(t){return this.getToolboxItems().find(e=>e instanceof r.ToolboxCategory&&e.isSelectable()&&t===e.getName())||null}selectCategoryByName(t){const e=this.getCategoryByName(t);if(!e)return;const o=this.selectedItem_;o&&this.shouldDeselectItem_(o,e)&&this.deselectItem_(o),this.shouldSelectItem_(o,e)&&this.selectItem_(o,e)}getClientRect(){const t=this.getFlyout();return t&&!t.autoClose?t.getClientRect():super.getClientRect()}}class c extends r.FlyoutMetricsManager{getScrollMetrics(t,e,o){const s=super.getScrollMetrics(t,e,o),i=o||this.getContentMetrics(t),r=e||this.getViewMetrics(t);return s&&(s.height+=this.flyout_.calculateBottomPadding(i,r)),s}}class a extends r.BlockFlyoutInflater{constructor(){super(...arguments),this.recyclingEnabled=!1,this.recycledBlocks=new Map}createBlock(t,e){var o;const s=this.getTypeFromDefinition(t);return null!==(o=this.getRecycledBlock(s))&&void 0!==o?o:super.createBlock(t,e)}getTypeFromDefinition(t){let e;if(e=t.blockxml?("string"==typeof t.blockxml?r.utils.xml.textToDom(t.blockxml):t.blockxml).getAttribute("type"):t.type,!e)throw new Error(`Block type is not specified in block definition: ${JSON.stringify(t)}`);return e}recycleBlock(t){const e=t.getRelativeToSurfaceXY();t.moveBy(-e.x,-e.y),this.recycledBlocks.set(t.type,t)}getRecycledBlock(t){const e=this.recycledBlocks.get(t);return this.recycledBlocks.delete(t),e}blockIsRecyclable(t){if(!this.recyclingEnabled)return!1;if(this.recycleEligibilityChecker)return this.recycleEligibilityChecker(t);if(t.mutationToDom||t.domToMutation||t.saveExtraState||t.loadExtraState)return!1;if(!t.isEnabled())return!1;for(const e of t.inputList){for(const t of e.fieldRow){if(t.referencesVariables())return!1;if(t instanceof r.FieldDropdown&&t.isOptionListDynamic())return!1}if(e.connection){const t=e.connection.targetBlock();if(t&&!this.blockIsRecyclable(t))return!1}}return!0}disposeItem(t){const e=t.getElement();e instanceof r.BlockSvg&&this.blockIsRecyclable(e)?(this.removeListeners(e.id),this.recycleBlock(e)):super.disposeItem(t)}emptyRecycledBlocks(){this.recycledBlocks.forEach(t=>t.dispose(!1,!1)),this.recycledBlocks.clear()}}class h extends r.VerticalFlyout{constructor(t){super(t),this.scrollPositions=new Map,this.scrollAnimationFraction=.3,this.autoClose=!1,this.getWorkspace().setMetricsManager(new c(this.getWorkspace(),this)),this.getWorkspace().addChangeListener(t=>{t.type===r.Events.VIEWPORT_CHANGE&&this.selectCategoryByScrollPosition(-this.getWorkspace().scrollY)}),this.setRecyclingEnabled(!0)}getParentToolbox(){const t=this.targetWorkspace.getToolbox();return!t||t instanceof n?t:(console.warn("Expected a `ContinuousToolbox` instance but did not find one. Make sure `registerContinuousToolbox()` has been called and the continuous toolbox has been injected."),null)}recordScrollPositions(){this.scrollPositions.clear(),this.getContents().filter(this.toolboxItemIsLabel.bind(this)).map(t=>t.getElement()).forEach(t=>{this.scrollPositions.set(t.getButtonText(),Math.max(0,t.getPosition().y-this.GAP_Y/2))})}toolboxItemIsLabel(t){var e;const o=t.getElement();return!!("label"===t.getType()&&o instanceof r.FlyoutButton&&o.isLabel()&&(null===(e=this.getParentToolbox())||void 0===e?void 0:e.getCategoryByName(o.getButtonText())))}getCategoryScrollPosition(t){const e=this.scrollPositions.get(t);return void 0===e&&console.warn(`Scroll position not recorded for category ${t}`),null!=e?e:null}selectCategoryByScrollPosition(t){var e;if(this.scrollTarget)return;const o=Math.round(t/this.getWorkspace().scale);for(const[t,s]of[...this.scrollPositions.entries()].reverse())if(o>=s)return void(null===(e=this.getParentToolbox())||void 0===e||e.selectCategoryByName(t))}scrollTo(t){const e=this.getWorkspace().getMetrics();this.scrollTarget=Math.min(t*this.getWorkspace().scale,e.scrollHeight-e.viewHeight),this.stepScrollAnimation()}scrollToCategory(t){const e=this.scrollPositions.get(t.getName());void 0!==e?this.scrollTo(e):console.warn(`Scroll position not recorded for category ${name}`)}stepScrollAnimation(){var t,e;if(void 0===this.scrollTarget)return;const o=-this.getWorkspace().scrollY,s=this.scrollTarget-o;if(Math.abs(s)<1)return null===(t=this.getWorkspace().scrollbar)||void 0===t||t.setY(this.scrollTarget),void(this.scrollTarget=void 0);null===(e=this.getWorkspace().scrollbar)||void 0===e||e.setY(o+s*this.scrollAnimationFraction),requestAnimationFrame(this.stepScrollAnimation.bind(this))}wheel_(t){this.scrollTarget||super.wheel_(t)}calculateBottomPadding(t,e){var o;if(0===this.scrollPositions.size)return 0;const s=(null!==(o=[...this.scrollPositions.values()].pop())&&void 0!==o?o:0)*this.getWorkspace().scale,i=t.height-s;return i<e.height?e.height-i:0}getX(){return this.isVisible()&&this.targetWorkspace.toolboxPosition===this.toolboxPosition_&&this.targetWorkspace.getToolbox()&&this.toolboxPosition_!==r.utils.toolbox.Position.LEFT?this.targetWorkspace.getMetricsManager().getViewMetrics().width:super.getX()}show(t){var e;super.show(t),this.recordScrollPositions(),this.getWorkspace().resizeContents(),(null===(e=this.getParentToolbox())||void 0===e?void 0:e.getSelectedItem())||this.selectCategoryByScrollPosition(0),this.getRecyclableInflater().emptyRecycledBlocks()}setBlockIsRecyclable(t){this.getRecyclableInflater().recycleEligibilityChecker=t}setRecyclingEnabled(t){this.getRecyclableInflater().recyclingEnabled=t}getRecyclableInflater(){const t=this.getInflaterForType("block");if(!(t instanceof a))throw new Error("The RecyclableBlockFlyoutInflater is not registered.");return t}}class g extends r.MetricsManager{getViewMetrics(t=!1){const e=t?this.workspace_.scale:1,o=this.getSvgMetrics(),s=this.getToolboxMetrics(),i=this.getFlyoutMetrics(!1),l=s.position;return this.workspace_.getToolbox()&&(l==r.TOOLBOX_AT_TOP||l==r.TOOLBOX_AT_BOTTOM?o.height-=s.height+i.height:l!=r.TOOLBOX_AT_LEFT&&l!=r.TOOLBOX_AT_RIGHT||(o.width-=s.width+i.width)),{height:o.height/e,width:o.width/e,top:-this.workspace_.scrollY/e,left:-this.workspace_.scrollX/e}}getAbsoluteMetrics(){const t=this.getToolboxMetrics(),e=this.getFlyoutMetrics(!1),o=t.position;let s=0;this.workspace_.getToolbox()&&o==r.TOOLBOX_AT_LEFT&&(s=t.width+e.width);let i=0;return this.workspace_.getToolbox()&&o==r.TOOLBOX_AT_TOP&&(i=t.height+e.height),{top:i,left:s}}}function u(){r.registry.register(r.registry.Type.TOOLBOX_ITEM,r.ToolboxCategory.registrationName,l,!0),r.registry.register(r.registry.Type.METRICS_MANAGER,"ContinuousMetrics",g,!0),r.registry.register(r.registry.Type.FLYOUTS_VERTICAL_TOOLBOX,"ContinuousFlyout",h,!0),r.registry.register(r.registry.Type.TOOLBOX,"ContinuousToolbox",n,!0),r.registry.register(r.registry.Type.FLYOUT_INFLATER,"block",a,!0),r.Css.register("\n  .categoryBubble {\n    margin: 0 auto 0.125rem;\n    border-radius: 100%;\n    border: 1px solid;\n    width: 1.25rem;\n    height: 1.25rem;\n  }\n  .blocklyToolboxCategory {\n    height: initial;\n    padding: 3px 0;\n  }\n  .blocklyTreeRowContentContainer {\n    display: flex;\n    flex-direction: column;\n  }\n  .blocklyToolboxCategoryLabel {\n    margin: auto;\n  }\n  .blocklyToolboxCategoryLabel {\n    text-align: center;\n  }\n  ")}return i})());



/* src/main.js */
/* Start der Anwendung */
(function () {
  /* Kategorie-Darstellung wie in Scratch: farbiger Kreis, Name darunter */
  class ScratchCategory extends ContinuousCategory {
    setSelected(isSelected) {
      super.setSelected(isSelected);
      if (this.rowDiv_) this.rowDiv_.style.backgroundColor = '';
    }
  }

  registerContinuousToolbox();
  Blockly.registry.register(Blockly.registry.Type.TOOLBOX_ITEM,
    Blockly.ToolboxCategory.registrationName, ScratchCategory, true);

  /* Kontextmenü auf das Nötige reduzieren */
  ['blockInline', 'blockHelp', 'blockDisable', 'blockComment', 'blockCollapseExpand',
    'collapseWorkspace', 'expandWorkspace', 'workspaceComment'].forEach(id => {
    try { Blockly.ContextMenuRegistry.registry.unregister(id); } catch (e) { /* nicht vorhanden */ }
  });

  /* ---------- Dialogfenster im Scratch-Stil (ersetzt prompt/alert/confirm) ---------- */
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalOk = document.getElementById('modalOk');
  const modalCancel = document.getElementById('modalCancel');
  let modalClose = null;

  let modalLocked = false;
  const modalActions = modal.querySelector('.modalActions');

  function openModal({ title, body, okText = 'OK', cancelText = 'Abbrechen', cancel = true, buttons = true, locked = false, onOk, onCancel, focus }) {
    modalTitle.textContent = title;
    modalBody.replaceChildren(...body);
    modalOk.textContent = okText;
    modalCancel.textContent = cancelText;
    modalActions.hidden = !buttons;
    modalCancel.hidden = !cancel;
    modalLocked = locked;
    modal.hidden = false;
    const close = ok => {
      if (modalClose !== close) return;
      modal.hidden = true;
      modalClose = null;
      modalLocked = false;
      ok ? onOk && onOk() : onCancel && onCancel();
    };
    modalClose = close;
    (focus || (buttons ? modalOk : modal.querySelector('.modal'))).focus();
    return { close: (ok = false) => close(ok) };
  }
  modalOk.addEventListener('click', () => modalClose && modalClose(true));
  modalCancel.addEventListener('click', () => modalClose && modalClose(false));
  modal.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); if (!modalLocked) modalClose && modalClose(false); }
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text') { e.preventDefault(); modalClose && modalClose(true); }
  });
  modal.addEventListener('mousedown', e => { if (e.target === modal && !modalLocked) modalClose && modalClose(false); });

  const para = text => { const p = document.createElement('p'); p.textContent = text; return p; };

  Blockly.dialog.setPrompt((message, defaultValue, callback) => {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = defaultValue || '';
    input.className = 'modalInput';
    const title = /neuen Variable/i.test(message) ? 'Neue Variable'
      : /umbenennen/i.test(message) ? 'Variable umbenennen' : 'Eingabe';
    const label = document.createElement('label');
    label.className = 'modalLabel';
    label.append(message, input);
    openModal({
      title, body: [label], focus: input,
      onOk: () => callback(input.value.trim() || null),
      onCancel: () => callback(null)
    });
    input.select();
  });
  Blockly.dialog.setAlert((message, callback) => {
    openModal({ title: 'Hinweis', body: [para(message)], cancel: false, onOk: callback, onCancel: callback });
  });
  Blockly.dialog.setConfirm((message, callback) => {
    openModal({ title: 'Bitte bestätigen', body: [para(message)], onOk: () => callback(true), onCancel: () => callback(false) });
  });


  /* ---------- Arbeitsfläche ---------- */
  const workspace = Blockly.inject('blocklyDiv', {
    toolbox: CalBlocks.toolboxWithoutVariables,
    theme: CalBlocks.theme,
    renderer: 'zelos',
    media: 'media/',
    sounds: false,
    trashcan: false,
    comments: false,
    disable: false,
    collapse: false,
    zoom: { controls: false, wheel: true, startScale: 0.8, maxScale: 2.5, minScale: 0.35, scaleSpeed: 1.15, pinch: true },
    move: { scrollbars: true, drag: true, wheel: true },
    plugins: {
      flyoutsVerticalToolbox: 'ContinuousFlyout',
      metricsManager: 'ContinuousMetrics',
      toolbox: 'ContinuousToolbox'
    }
  });

  const radioBus = new CalRuntime.RadioBus();
  const jacdac = null;
  const sim = new CalRuntime.CalliopeSim(document.getElementById('board'));
  const runtime = new CalRuntime.Runtime(workspace, sim, { name: 'Calliope 1', radio: radioBus, jacdac });

  /* Der zweite Calliope entsteht erst, wenn er gebraucht wird */
  const boards = [{ sim, runtime }];
  let partner = null;
  function partnerBoard() {
    if (!partner) {
      const sim2 = new CalRuntime.CalliopeSim(document.getElementById('board2'));
      const runtime2 = new CalRuntime.Runtime(workspace, sim2, { name: 'Calliope 2', radio: radioBus, jacdac });
      partner = { sim: sim2, runtime: runtime2 };
      applySensors();
    }
    return partner;
  }
  const active = () => (partner && partner.on ? boards.concat([partner]) : boards);

  /* Variablen-Kategorie erst nach dem Registrieren der Rückrufe einblenden */
  workspace.registerToolboxCategoryCallback('CAL_VARIABLES', CalBlocks.variablesFlyout);
  workspace.registerButtonCallback('CAL_NEW_VAR', () => Blockly.Variables.createVariableButtonHandler(workspace, null, ''));
  workspace.registerButtonCallback('CAL_MONITORS', () => openMonitorDialog());
  workspace.updateToolbox({ kind: 'categoryToolbox', contents: CalBlocks.toolbox.contents.filter(c => c.custom !== 'CAL_JACDAC') });

  /* neue Variablen automatisch auf der Bühne zeigen (während Laden aus) */
  const app = { autoMonitor: false };
  app.resetBoards = () => active().forEach(bd => { bd.runtime.stopAll(); bd.sim.reset(); });

  const refreshToolbox = () => { const tb = workspace.getToolbox(); if (tb) tb.refreshSelection(); };
  workspace.addChangeListener(e => {
    if (e.type === Blockly.Events.VAR_CREATE) {
      if (app.autoMonitor) runtime.setMonitor(e.varId, true);   // neue Variablen sichtbar, wie in Scratch
      refreshToolbox();
    } else if (e.type === Blockly.Events.VAR_DELETE) {
      runtime.forgetVar(e.varId);
      refreshToolbox();
    } else if (e.type === Blockly.Events.VAR_RENAME) {
      runtime.emitMonitors();
      refreshToolbox();
    }
  });

  /* ---------- Bühnenanzeige der Variablen ---------- */
  const monitorsEl = document.getElementById('monitors');
  function renderMonitors() {
    const map = workspace.getVariableMap();
    const items = [];
    for (const id of runtime.monitors) {
      const v = map.getVariableById(id);
      if (!v) continue;
      const row = document.createElement('div');
      row.className = 'monitor';
      const name = document.createElement('span');
      name.className = 'monitorName';
      name.textContent = v.getName();
      const val = document.createElement('span');
      val.className = 'monitorValue';
      val.textContent = CalRuntime.toText(runtime.getVar(id));
      row.append(name, val);
      items.push(row);
    }
    monitorsEl.replaceChildren(...items);
  }
  let monitorQueued = false;
  runtime.onMonitors(() => {
    if (monitorQueued) return;
    monitorQueued = true;
    requestAnimationFrame(() => { monitorQueued = false; renderMonitors(); });
  });

  function openMonitorDialog() {
    const vars = workspace.getVariableMap().getAllVariables()
      .slice().sort((a, b) => a.getName().localeCompare(b.getName(), 'de'));
    const list = document.createElement('div');
    list.className = 'monitorChoice';
    const boxes = vars.map(v => {
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = runtime.monitors.has(v.getId());
      box.dataset.id = v.getId();
      label.append(box, v.getName());
      list.appendChild(label);
      return box;
    });
    openModal({
      title: 'Bühnenanzeige', body: [para('Welche Variablen sollen auf der Bühne angezeigt werden?'), list],
      focus: boxes[0],
      onOk: () => boxes.forEach(b => runtime.setMonitor(b.dataset.id, b.checked))
    });
  }

  /* Prüfungsfassung: keine Erweiterungen */
  app.activateUsedModules = () => {};
  app.jacdacActive = () => [];
  app.setJacdacModules = () => {};

  /* ---------- Start / Stopp ---------- */
  const flagBtn = document.getElementById('flagBtn');
  const stopBtn = document.getElementById('stopBtn');
  const status = document.getElementById('runStatus');
  flagBtn.addEventListener('click', () => { sim.speaker.ensure(); active().forEach(bd => bd.runtime.greenFlag()); });
  stopBtn.addEventListener('click', () => active().forEach(bd => bd.runtime.stopAll()));
  runtime.onChange(running => {
    flagBtn.classList.toggle('active', running);
    status.textContent = running ? 'Programm läuft' : 'Angehalten';
  });

  /* Skript anklicken = starten bzw. anhalten (wie in Scratch) */
  workspace.addChangeListener(e => {
    if (e.type === Blockly.Events.CLICK && e.targetType === 'block' && e.blockId) {
      const block = workspace.getBlockById(e.blockId);
      if (!block) return;
      sim.speaker.ensure();
      const root = block.getRootBlock();
      if (runtime.isRunning(root)) runtime.stopRoot(root); else runtime.start(root);
    }
  });

  /* Wert eines angeklickten Reporters als Sprechblase zeigen */
  const bubble = document.getElementById('valueBubble');
  let bubbleTimer = null;
  runtime.bubbleHandler = (block, text) => {
    const r = block.getSvgRoot().getBoundingClientRect();
    bubble.textContent = text === '' ? '(leer)' : text;
    bubble.style.left = `${r.left + r.width / 2}px`;
    bubble.style.top = `${r.top - 8}px`;
    bubble.hidden = false;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { bubble.hidden = true; }, 2500);
  };
  workspace.addChangeListener(e => { if (e.type === Blockly.Events.VIEWPORT_CHANGE || e.type === Blockly.Events.BLOCK_DRAG) bubble.hidden = true; });

  /* Laufende Skripte nach dem Verschieben weiter hervorheben */
  workspace.addChangeListener(e => {
    if (e.type === Blockly.Events.BLOCK_MOVE || e.type === Blockly.Events.BLOCK_DELETE) runtime.emit();
  });

  /* ---------- Eingänge: A+B, Sensoren ---------- */
  const abBtn = document.getElementById('abBtn');
  const abDown = e => { e.preventDefault(); abBtn.setPointerCapture(e.pointerId); abBtn.classList.add('down'); sim.press('AB'); };
  const abUp = () => { abBtn.classList.remove('down'); sim.release('AB'); };
  abBtn.addEventListener('pointerdown', abDown);
  abBtn.addEventListener('pointerup', abUp);
  abBtn.addEventListener('pointercancel', abUp);
  abBtn.addEventListener('lostpointercapture', abUp);

  /* Alle Regler wirken auf jeden angezeigten Calliope */
  const sliders = [...document.querySelectorAll('[data-sensor], [data-tilt], [data-heading]')];
  const sims = () => active().map(bd => bd.sim);
  const sval = id => Number(document.getElementById(id).value);
  function applySensors() {
    sliders.forEach(sl => {
      const out = document.getElementById(sl.id + 'Out');
      if (out) out.textContent = sl.value + (sl.dataset.unit || '');
    });
    sims().forEach(s => {
      s.setSensor('LIGHT', sval('sLight'));
      s.setSensor('TEMP', sval('sTemp'));
      s.setSensor('SOUND', sval('sSound'));
      s.setTilt(sval('sRoll'), sval('sPitch'));
      s.setHeading(sval('sHeading'));
    });
  }
  sliders.forEach(sl => sl.addEventListener('input', applySensors));
  applySensors();

  document.getElementById('clapBtn').addEventListener('click', () => sims().forEach(s => s.clap()));
  document.getElementById('shakeBtn').addEventListener('click', () => sims().forEach(s => s.gesture('shake', 500)));
  document.getElementById('fallBtn').addEventListener('click', () => sims().forEach(s => s.gesture('freefall', 500)));
  document.getElementById('flatBtn').addEventListener('click', () => {
    document.getElementById('sRoll').value = 0;
    document.getElementById('sPitch').value = 0;
    applySensors();
  });

  /* ---------- Funk ---------- */
  const partnerToggle = document.getElementById('partnerToggle');
  const board2Box = document.getElementById('board2Box');
  const boardsEl = document.querySelector('.boards');
  partnerToggle.addEventListener('change', () => {
    const bd = partnerBoard();
    bd.on = partnerToggle.checked;
    board2Box.hidden = !bd.on;
    boardsEl.classList.toggle('two', bd.on);
    boardsEl.closest('.stage').classList.toggle('two', bd.on);
    if (bd.on) { applySensors(); } else { bd.runtime.stopAll(); bd.sim.reset(); }
    Blockly.svgResize(workspace);
    updateRadioStatus();
  });

  const radioStatus = document.getElementById('radioStatus');
  function updateRadioStatus() {
    radioStatus.textContent = active().map(bd => `${bd.runtime.name}: Kanal ${bd.sim.radioChannel}`).join(' · ');
  }
  setInterval(updateRadioStatus, 400);

  const radioLog = document.getElementById('radioLog');
  radioBus.onLog(entries => {
    if (!entries.length) {
      radioLog.replaceChildren(Object.assign(document.createElement('li'), { className: 'radioEmpty', textContent: 'Noch keine Nachrichten.' }));
      return;
    }
    const rows = entries.slice(-20).map(e => {
      const li = document.createElement('li');
      const from = document.createElement('span'); from.className = 'radioFrom'; from.textContent = e.from;
      const ch = document.createElement('span'); ch.className = 'radioChan'; ch.textContent = 'K' + e.channel;
      const body = document.createElement('span'); body.className = 'radioBody'; body.textContent = e.text === '' ? '(leer)' : e.text;
      const heard = document.createElement('span'); heard.className = 'radioHeard';
      heard.textContent = e.heard === 0 ? 'niemand hört' : e.heard === 1 ? '1 hört' : e.heard + ' hören';
      li.append(from, ch, body, heard);
      return li;
    });
    radioLog.replaceChildren(...rows);
    radioLog.scrollTop = radioLog.scrollHeight;
  });

  document.getElementById('radioSendBtn').addEventListener('click', () => {
    const ch = Math.max(0, Math.min(83, Math.round(Number(document.getElementById('radioChannel').value) || 0)));
    document.getElementById('radioChannel').value = ch;
    radioBus.inject(ch, document.getElementById('radioText').value);
  });
  document.getElementById('radioText').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('radioSendBtn').click(); }
  });

  /* Tastatur: A und B */
  const typing = () => {
    const a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable) || !modal.hidden;
  };
  window.addEventListener('keydown', e => {
    if (e.repeat || typing() || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'b') { sim.press(k.toUpperCase()); e.preventDefault(); }
  });
  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'b') sim.release(k.toUpperCase());
  });
  window.addEventListener('blur', () => active().forEach(bd => bd.sim.releaseAll()));

  /* Zoom-Knöpfe */
  document.getElementById('zoomIn').addEventListener('click', () => workspace.zoomCenter(1));
  document.getElementById('zoomOut').addEventListener('click', () => workspace.zoomCenter(-1));
  document.getElementById('zoomReset').addEventListener('click', () => {
    workspace.setScale(0.8);
    workspace.scrollCenter();
  });

  window.addEventListener('resize', () => Blockly.svgResize(workspace));
  window.calApp = Object.assign(app, { workspace, sim, runtime, radioBus, jacdac, boards: active, openModal, para, isModalOpen: () => !modal.hidden });
  PruefwerkEditor.init(window.calApp);
})();

