(() => {
  'use strict';

  const STORAGE_KEY = 'dobonQuiz.questions.v1';
  const INDEX_KEY = 'dobonQuiz.current.v1';
  const SUSPENSE_MS = 2000; // 「〇〇は…」を表示する時間
  const RESULT_AUTO_CLOSE_MS = 3000;

  const $ = (sel) => document.querySelector(sel);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- data helpers ----------
  function toList(v) {
    if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
    if (typeof v === 'string') return v.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    return [];
  }
  function uniq(list) { return [...new Set(list)]; }
  function parseLines(text) { return uniq(toList(text)); }

  // 「表示名|開いた後の補足|開く前の補足」形式（| は全角の ｜ でも可、2つ目・3つ目は省略可）
  function splitItem(raw) {
    const parts = String(raw).split(/\s*[|｜]\s*/);
    if (!parts[0]) return { text: String(raw), note: '', hint: '' };
    return { text: parts[0], note: parts[1] || '', hint: parts[2] || '' };
  }
  const labelOf = (raw) => splitItem(raw).text;

  function normalize(q) {
    if (!q || typeof q !== 'object') return null;
    const correct = uniq(toList(q.correct));
    const dobon = uniq(toList(q.dobon));
    let cc = parseInt(q.correctCount, 10);
    let dc = parseInt(q.dobonCount, 10);
    if (!(cc >= 1)) cc = Math.max(1, correct.length);
    if (!(dc >= 1)) dc = Math.max(1, dobon.length);
    return { title: String(q.title || '無題の問題'), correct, dobon, correctCount: cc, dobonCount: dc };
  }

  function effectiveCounts(q) {
    return {
      cc: Math.min(Math.max(1, q.correctCount | 0), q.correct.length),
      dc: Math.min(Math.max(1, q.dobonCount | 0), q.dobon.length),
    };
  }
  function playable(q) { return !!q && q.correct.length > 0 && q.dobon.length > 0; }

  function defaults() {
    return (Array.isArray(window.DEFAULT_QUESTIONS) ? window.DEFAULT_QUESTIONS : [])
      .map(normalize).filter(Boolean);
  }

  function loadQuestions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.map(normalize).filter(Boolean);
      }
    } catch (e) { /* ignore */ }
    return defaults();
  }
  function saveQuestions() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(questions)); } catch (e) { /* ignore */ }
  }
  function saveIndex() {
    try { localStorage.setItem(INDEX_KEY, String(currentIndex)); } catch (e) { /* ignore */ }
  }
  function loadIndex() {
    try { return parseInt(localStorage.getItem(INDEX_KEY), 10) || 0; } catch (e) { return 0; }
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const sample = (list, n) => shuffle(list).slice(0, n);

  // ---------- state ----------
  let questions = loadQuestions();
  let currentIndex = Math.min(Math.max(0, loadIndex()), Math.max(0, questions.length - 1));
  let board = null; // { cells: [{text, type, opened, late}], ended, endReason }
  let busy = false;

  // ---------- play view ----------
  const els = {
    select: $('#question-select'),
    qTitle: $('#q-title'),
    sCorrect: $('#s-correct'),
    sCorrectTotal: $('#s-correct-total'),
    sDobon: $('#s-dobon'),
    sDobonTotal: $('#s-dobon-total'),
    board: $('#board'),
    emptyMsg: $('#empty-msg'),
    endBanner: $('#end-banner'),
    endText: $('#end-text'),
    btnReveal: $('#btn-reveal'),
    confirm: $('#confirm-modal'),
    confirmText: $('#confirm-text'),
    btnOk: $('#btn-ok'),
    btnCancel: $('#btn-cancel'),
    suspense: $('#suspense'),
    suspenseText: $('#suspense-text'),
    result: $('#result'),
    rMark: $('#r-mark'),
    rWord: $('#r-word'),
    rChoice: $('#r-choice'),
    rSub: $('#r-sub'),
  };

  function populateSelect() {
    els.select.textContent = '';
    questions.forEach((q, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = `Q${i + 1}${playable(q) ? '' : '（未完成）'}`;
      els.select.appendChild(opt);
    });
    els.select.disabled = questions.length === 0;
    if (questions.length) els.select.value = String(currentIndex);
  }

  function newBoard() {
    const q = questions[currentIndex];
    if (!playable(q)) { board = null; renderPlay(); return; }
    const { cc, dc } = effectiveCounts(q);
    const cells = [
      ...sample(q.correct, cc).map((raw) => ({ ...splitItem(raw), type: 'correct' })),
      ...sample(q.dobon, dc).map((raw) => ({ ...splitItem(raw), type: 'dobon' })),
    ];
    board = {
      cells: shuffle(cells).map((c) => ({ ...c, opened: false, late: false })),
      ended: false,
      endReason: null,
    };
    renderPlay();
  }

  function stats() {
    const s = { oc: 0, tc: 0, od: 0, td: 0 };
    if (!board) return s;
    for (const c of board.cells) {
      if (c.type === 'correct') { s.tc++; if (c.opened && !c.late) s.oc++; }
      else { s.td++; if (c.opened && !c.late) s.od++; }
    }
    return s;
  }

  function renderPlay() {
    const q = questions[currentIndex];
    els.qTitle.textContent = q ? q.title : '';

    const s = stats();
    els.sCorrect.textContent = s.oc;
    els.sCorrectTotal.textContent = s.tc;
    els.sDobon.textContent = s.od;
    els.sDobonTotal.textContent = s.td;

    els.board.textContent = '';
    if (!board) {
      els.endBanner.hidden = true;
      els.emptyMsg.hidden = false;
      els.emptyMsg.textContent = !q
        ? '問題がありません。「問題を編集」から追加してください。'
        : 'この問題は正解リストとドボンリストがそろっていません。「問題を編集」から入力してください。';
      return;
    }
    els.emptyMsg.hidden = true;

    board.cells.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'panel';
      if (c.opened) b.classList.add('opened', c.type);
      if (c.late) b.classList.add('late');
      b.disabled = c.opened || board.ended;

      if (c.opened) {
        const mark = document.createElement('span');
        mark.className = 'panel-mark';
        mark.textContent = c.type === 'correct' ? '〇' : '✕';
        mark.setAttribute('aria-hidden', 'true');
        b.appendChild(mark);
      }

      const txt = document.createElement('span');
      txt.className = 'panel-text';
      txt.textContent = c.text;
      b.appendChild(txt);

      const sub = c.opened ? c.note : c.hint;
      if (sub) {
        const note = document.createElement('span');
        note.className = c.opened ? 'panel-note' : 'panel-note panel-hint';
        note.textContent = sub;
        b.appendChild(note);
      }

      b.setAttribute('aria-label', c.opened
        ? `${c.text}：${c.type === 'correct' ? '正解' : 'ドボン'}${c.note ? `（${c.note}）` : ''}`
        : `${c.text}${c.hint ? `（${c.hint}）` : ''}`);
      b.addEventListener('click', () => onPanelClick(i));
      els.board.appendChild(b);
    });

    els.endBanner.hidden = !board.ended;
    if (board.ended) {
      els.endText.textContent = board.endReason === 'correct'
        ? 'ゲーム終了 ― 全ての正解が出ました！'
        : 'ゲーム終了 ― 全てのドボンが出ました！';
      els.btnReveal.hidden = board.cells.every((c) => c.opened);
    }
  }

  function inProgress() {
    return board && !board.ended && board.cells.some((c) => c.opened);
  }

  // ---------- answer flow ----------
  let pendingIndex = null;
  let lastFocus = null;

  function onPanelClick(i) {
    if (busy || !board || board.ended) return;
    const c = board.cells[i];
    if (!c || c.opened) return;
    pendingIndex = i;
    lastFocus = document.activeElement;
    els.confirmText.textContent = c.text;
    els.confirm.hidden = false;
    els.btnOk.focus();
  }

  function closeConfirm() {
    els.confirm.hidden = true;
    pendingIndex = null;
  }

  async function onConfirmOk() {
    if (pendingIndex === null || busy) return;
    const i = pendingIndex;
    closeConfirm();
    busy = true;
    const cell = board.cells[i];

    // 「〇〇は…」
    const t = els.suspenseText;
    t.textContent = '';
    const choice = document.createElement('span');
    choice.textContent = cell.text;
    const wa = document.createElement('span');
    wa.className = 'wa';
    wa.textContent = 'は…';
    t.append(choice, wa);
    t.classList.remove('recede');
    els.suspense.hidden = false;
    void t.offsetWidth; // restart animation
    t.classList.add('recede');
    await sleep(SUSPENSE_MS);
    els.suspense.hidden = true;

    // reveal
    cell.opened = true;
    const s = stats();
    if (s.oc === s.tc) { board.ended = true; board.endReason = 'correct'; }
    else if (s.od === s.td) { board.ended = true; board.endReason = 'dobon'; }
    renderPlay();
    showResult(cell);
  }

  let resultTimer = null;
  function showResult(cell) {
    const ok = cell.type === 'correct';
    els.result.classList.remove('correct', 'dobon');
    els.result.classList.add(ok ? 'correct' : 'dobon');
    els.rMark.textContent = ok ? '〇' : '✕';
    els.rWord.textContent = ok ? '正解！' : 'ドボン！';
    els.rChoice.textContent = cell.text;
    els.rSub.textContent = board.ended
      ? (board.endReason === 'correct' ? '全ての正解が出ました！' : '全てのドボンが出ました！')
      : '';
    // restart stamp animation
    els.rMark.style.animation = 'none';
    void els.rMark.offsetWidth;
    els.rMark.style.animation = '';
    els.result.hidden = false;
    clearTimeout(resultTimer);
    resultTimer = setTimeout(closeResult, RESULT_AUTO_CLOSE_MS);
  }
  function closeResult() {
    clearTimeout(resultTimer);
    if (els.result.hidden) return;
    els.result.hidden = true;
    busy = false;
    if (lastFocus && document.body.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  function revealRest() {
    if (!board) return;
    board.cells.forEach((c) => { if (!c.opened) { c.opened = true; c.late = true; } });
    renderPlay();
  }

  // ---------- play events ----------
  els.select.addEventListener('change', () => {
    const next = parseInt(els.select.value, 10);
    if (inProgress() && !confirm('進行中のゲームを終了して問題を切り替えますか？')) {
      els.select.value = String(currentIndex);
      return;
    }
    currentIndex = next;
    saveIndex();
    newBoard();
  });

  $('#btn-reshuffle').addEventListener('click', () => {
    if (inProgress() && !confirm('進行中のゲームをリセットして並べ直しますか？')) return;
    newBoard();
  });
  $('#btn-again').addEventListener('click', newBoard);
  els.btnReveal.addEventListener('click', revealRest);

  els.btnOk.addEventListener('click', onConfirmOk);
  els.btnCancel.addEventListener('click', closeConfirm);
  els.confirm.addEventListener('click', (e) => { if (e.target === els.confirm) closeConfirm(); });
  els.result.addEventListener('click', closeResult);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.confirm.hidden) closeConfirm();
    else if ((e.key === 'Escape' || e.key === 'Enter') && !els.result.hidden) { e.preventDefault(); closeResult(); }
  });

  // ---------- editor ----------
  const ed = {
    list: $('#q-list'),
    form: $('#form'),
    formEmpty: $('#form-empty'),
    title: $('#f-title'),
    correct: $('#f-correct'),
    dobon: $('#f-dobon'),
    cc: $('#f-cc'),
    dc: $('#f-dc'),
    total: $('#f-total'),
    hCorrect: $('#h-correct'),
    hDobon: $('#h-dobon'),
    msg: $('#f-msg'),
    file: $('#file-import'),
  };
  let editIndex = 0;
  let playingRef = null;      // question object being played when editor opened
  const modified = new Set(); // question objects edited in this session

  function openEditor() {
    if (busy || !canEdit) return;
    playingRef = questions[currentIndex] || null;
    modified.clear();
    editIndex = Math.min(currentIndex, Math.max(0, questions.length - 1));
    document.body.dataset.view = 'edit';
    renderList();
    fillForm();
    window.scrollTo(0, 0);
  }

  function closeEditor() {
    document.body.dataset.view = 'play';
    const idx = playingRef ? questions.indexOf(playingRef) : -1;
    if (idx >= 0 && !modified.has(playingRef) && board) {
      currentIndex = idx; // keep current game as-is
    } else {
      currentIndex = idx >= 0 ? idx : 0;
      newBoard();
    }
    currentIndex = Math.min(currentIndex, Math.max(0, questions.length - 1));
    saveIndex();
    populateSelect();
    renderPlay();
    window.scrollTo(0, 0);
  }

  function renderList() {
    ed.list.textContent = '';
    questions.forEach((q, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      if (i === editIndex) b.classList.add('active');
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = `Q${i + 1}`;
      const ttl = document.createElement('span');
      ttl.className = 'ttl';
      ttl.textContent = q.title || '（無題）';
      b.append(num, ttl);
      if (!playable(q)) {
        const w = document.createElement('span');
        w.className = 'warn';
        w.textContent = '未完成';
        b.appendChild(w);
      }
      b.addEventListener('click', () => { editIndex = i; renderList(); fillForm(); });
      li.appendChild(b);
      ed.list.appendChild(li);
    });
  }

  function fillForm() {
    const q = questions[editIndex];
    ed.form.hidden = !q;
    ed.formEmpty.hidden = !!q;
    if (!q) return;
    ed.title.value = q.title;
    ed.correct.value = q.correct.join('\n');
    ed.dobon.value = q.dobon.join('\n');
    ed.cc.value = q.correctCount;
    ed.dc.value = q.dobonCount;
    updateSummary();
  }

  function updateSummary() {
    const q = questions[editIndex];
    if (!q) return;
    ed.hCorrect.textContent = `（${q.correct.length}件）`;
    ed.hDobon.textContent = `（${q.dobon.length}件）`;
    ed.cc.max = Math.max(1, q.correct.length);
    ed.dc.max = Math.max(1, q.dobon.length);

    const msgs = [];
    if (!q.correct.length) msgs.push(['err', '正解リストを1つ以上入力してください。']);
    if (!q.dobon.length) msgs.push(['err', 'ドボンリストを1つ以上入力してください。']);
    if (q.correct.length && q.correctCount > q.correct.length) {
      msgs.push(['', `正解数が正解リストの件数を超えています（${q.correct.length}個で出題されます）。`]);
    }
    if (q.dobon.length && q.dobonCount > q.dobon.length) {
      msgs.push(['', `ドボン数がドボンリストの件数を超えています（${q.dobon.length}個で出題されます）。`]);
    }
    const dobonLabels = q.dobon.map(labelOf);
    const dup = q.correct.map(labelOf).filter((x) => dobonLabels.includes(x));
    if (dup.length) msgs.push(['', `両方のリストに入っている項目があります：${dup.join('、')}`]);

    if (playable(q)) {
      const { cc, dc } = effectiveCounts(q);
      ed.total.textContent = cc + dc;
      if (!msgs.length) msgs.push(['ok', `正解${cc}個 ＋ ドボン${dc}個 ＝ 選択肢${cc + dc}個 で出題されます。`]);
    } else {
      ed.total.textContent = '-';
    }

    ed.msg.textContent = '';
    for (const [cls, text] of msgs) {
      const li = document.createElement('li');
      if (cls) li.className = cls;
      li.textContent = text;
      ed.msg.appendChild(li);
    }
  }

  function touch() {
    const q = questions[editIndex];
    if (q) modified.add(q);
    saveQuestions();
  }

  ed.title.addEventListener('input', () => {
    const q = questions[editIndex]; if (!q) return;
    q.title = ed.title.value;
    touch();
    renderList();
  });
  ed.correct.addEventListener('input', () => {
    const q = questions[editIndex]; if (!q) return;
    q.correct = parseLines(ed.correct.value);
    touch(); updateSummary(); renderList();
  });
  ed.dobon.addEventListener('input', () => {
    const q = questions[editIndex]; if (!q) return;
    q.dobon = parseLines(ed.dobon.value);
    touch(); updateSummary(); renderList();
  });
  function bindCount(input, key, listKey) {
    input.addEventListener('input', () => {
      const q = questions[editIndex]; if (!q) return;
      const v = parseInt(input.value, 10);
      if (v >= 1) { q[key] = v; touch(); updateSummary(); }
    });
    input.addEventListener('change', () => {
      const q = questions[editIndex]; if (!q) return;
      let v = parseInt(input.value, 10);
      if (!(v >= 1)) v = 1;
      if (q[listKey].length) v = Math.min(v, q[listKey].length);
      q[key] = v;
      input.value = v;
      touch(); updateSummary();
    });
  }
  bindCount(ed.cc, 'correctCount', 'correct');
  bindCount(ed.dc, 'dobonCount', 'dobon');

  $('#btn-add').addEventListener('click', () => {
    questions.push({ title: '新しい問題', correct: [], dobon: [], correctCount: 1, dobonCount: 1 });
    editIndex = questions.length - 1;
    saveQuestions(); renderList(); fillForm();
    ed.title.focus(); ed.title.select();
  });
  $('#btn-dup').addEventListener('click', () => {
    const q = questions[editIndex]; if (!q) return;
    const copy = JSON.parse(JSON.stringify(q));
    copy.title += '（コピー）';
    questions.splice(editIndex + 1, 0, copy);
    editIndex++;
    saveQuestions(); renderList(); fillForm();
  });
  $('#btn-delete').addEventListener('click', () => {
    const q = questions[editIndex]; if (!q) return;
    if (!confirm(`「${q.title}」を削除しますか？`)) return;
    questions.splice(editIndex, 1);
    editIndex = Math.min(editIndex, Math.max(0, questions.length - 1));
    saveQuestions(); renderList(); fillForm();
  });
  function move(delta) {
    const j = editIndex + delta;
    if (j < 0 || j >= questions.length) return;
    [questions[editIndex], questions[j]] = [questions[j], questions[editIndex]];
    editIndex = j;
    saveQuestions(); renderList();
  }
  $('#btn-up').addEventListener('click', () => move(-1));
  $('#btn-down').addEventListener('click', () => move(1));

  function download(filename, text, type) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $('#btn-export').addEventListener('click', () => {
    download('dobon-questions.json', JSON.stringify(questions, null, 2), 'application/json');
  });
  $('#btn-export-js').addEventListener('click', () => {
    const body = '// 初期データ（公開時に最初から入っている問題）\n' +
      `window.DEFAULT_QUESTIONS = ${JSON.stringify(questions, null, 2)};\n`;
    download('questions.js', body, 'text/javascript');
  });
  ed.file.addEventListener('change', () => {
    const f = ed.file.files && ed.file.files[0];
    ed.file.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const arr = Array.isArray(data) ? data : (data && data.questions);
        const list = (Array.isArray(arr) ? arr : []).map(normalize).filter(Boolean);
        if (!list.length) { alert('問題が見つかりませんでした。'); return; }
        if (!confirm(`${list.length}問を読み込みます。現在の問題はすべて置き換えられます。よろしいですか？`)) return;
        questions = list;
        editIndex = 0;
        saveQuestions(); renderList(); fillForm();
      } catch (e) {
        alert('JSONの読み込みに失敗しました。ファイルの形式を確認してください。');
      }
    };
    reader.readAsText(f, 'utf-8');
  });
  $('#btn-reset').addEventListener('click', () => {
    if (!confirm('編集した内容をすべて破棄して、初期データ（questions.js）に戻しますか？')) return;
    questions = defaults();
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    editIndex = 0;
    renderList(); fillForm();
  });

  $('#btn-edit').addEventListener('click', openEditor);
  $('#btn-back').addEventListener('click', closeEditor);

  // ---------- init ----------
  // 「問題を編集」は URL に ?edit を付けて開いたときだけ表示する（隠しコマンド）
  const canEdit = new URLSearchParams(location.search).has('edit');
  $('#btn-edit').hidden = !canEdit;
  populateSelect();
  newBoard();
})();
