// 카페 실무 한국어 — 정적 화면 하나. 자료는 data/book.js(변환.py 가 만듦), 소리는 au/*.mp3
"use strict";
const BOOK = window.BOOK;
const KEY = "cafeKo.v1";
const INTERVAL = [1, 3, 7, 14, 30];          // 라이트너 상자 칸마다 다음 복습까지 날 수
const STAGE_NAMES = ["학습 목표", "핵심 어휘", "핵심 문법", "실전 회화", "수업 연습", "과제 및 복습"];
const RATES = ["잘한다", "조금 한다", "아직 못 한다"];

// ── 기록 ──────────────────────────────────────────────
let S = load();
function load() {
  try { return Object.assign({ zh: true, units: {}, cards: {}, wrong: {} }, JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch (e) { return { zh: true, units: {}, cards: {}, wrong: {} }; }
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
function U(uid) {
  return S.units[uid] || (S.units[uid] = { stage: 1, done: [], start: {}, end: {}, ex: {}, store: {}, writing: "", quiz: {}, completed: null });
}

// ── 날짜 ──────────────────────────────────────────────
function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function today() { return ymd(new Date()); }
function addDays(s, n) { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return ymd(d); }
function md(s) { const [, m, d] = s.split("-"); return (+m) + "월 " + (+d) + "일"; }

// ── 작은 도구 ─────────────────────────────────────────
const h = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const zh = s => s ? `<div class="zh" lang="zh-CN">${h(s)}</div>` : "";
const norm = s => String(s).replace(/[\s.,!?·~「」"'()（）。，？！]/g, "");
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ── 소리 ──────────────────────────────────────────────
// 소리 단추는 data-a="보통열쇠" data-s="느린열쇠" data-t="글"(파일이 없을 때 기기 읽어주기)
const audio = new Audio();
let playingBtn = null;
function playKey(key, text, slow, btn) {
  return new Promise(res => {
    audio.onended = audio.onerror = null;
    if (playingBtn) playingBtn.classList.remove("playing");
    playingBtn = btn || null;
    if (btn) btn.classList.add("playing");
    const done = () => { if (btn) btn.classList.remove("playing"); res(); };
    const speak = () => {
      if (!("speechSynthesis" in window) || !text) return done();
      const u = new SpeechSynthesisUtterance(text.replace(/⟦([^⟧]*)⟧/g, "$1"));
      u.lang = "ko-KR"; u.rate = slow ? 0.7 : 1; u.onend = done; u.onerror = done;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    };
    if (!key) return speak();
    audio.src = "au/" + key + ".mp3";
    audio.onended = done;
    audio.onerror = speak;
    audio.play().catch(speak);
  });
}
function sayBtns(a, text, opt = {}) {
  if (!a) return "";
  const id = a.n;
  return `<div class="say" data-id="${id}">
    <button class="play" data-a="${a.n}" data-t="${h(text)}">듣기</button>
    <button data-a="${a.s}" data-t="${h(text)}" data-slow="1">느리게</button>
    ${opt.norec ? "" : `<button class="rec" data-rec="${id}">녹음</button>
    <button class="mine" data-mine="${id}" ${recs[id] ? "" : "hidden"}>내 소리</button>
    <button class="mine" data-both="${id}" data-a2="${a.n}" data-t="${h(text)}" ${recs[id] ? "" : "hidden"}>번갈아 듣기</button>`}
  </div>`;
}

// ── 녹음: 폰 안(이 화면의 메모리)에만 둔다. 어디에도 보내지 않는다 ──
const recs = {};
let rec = null;
async function toggleRec(btn) {
  const id = btn.dataset.rec;
  if (rec && rec.state === "recording") { rec.stop(); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { alert("마이크를 쓸 수 없습니다. 브라우저 설정에서 이 페이지의 마이크를 허용해 주세요."); return; }
  const chunks = [];
  rec = new MediaRecorder(stream);
  rec.ondataavailable = e => chunks.push(e.data);
  rec.onstop = () => {
    stream.getTracks().forEach(t => t.stop());
    recs[id] = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
    btn.classList.remove("on"); btn.textContent = "다시 녹음";
    $$(`[data-mine="${id}"],[data-both="${id}"]`).forEach(b => b.hidden = false);
  };
  rec.start();
  btn.classList.add("on"); btn.textContent = "멈추기";
  setTimeout(() => { if (rec && rec.state === "recording") rec.stop(); }, 12000);
}
function playMine(id, btn) {
  return new Promise(res => {
    const done = () => { if (btn) btn.classList.remove("playing"); res(); };
    audio.src = recs[id];
    if (btn) btn.classList.add("playing");
    audio.onended = audio.onerror = done;
    audio.play().catch(done);
  });
}

// ── 복습 카드 ─────────────────────────────────────────
function cardsOf(uid) {
  const u = BOOK.units[uid], st = u.stages, out = [];
  if (st[1]) {
    st[1].vocab.forEach((v, i) => out.push({ id: `${uid}:v:${i}`, stage: 2, front: v.ko, a: v.a, back: [v.zh, v.hanja, v.memo].filter(Boolean).join("  "), kind: "단어" }));
    st[1].chunks.forEach((c, i) => out.push({ id: `${uid}:c:${i}`, stage: 2, front: c.when || c.zh, frontZh: c.zh, back: c.ko, a: c.a, kind: "덩어리 표현", produce: true }));
  }
  if (st[2]) st[2].mistakes.forEach((m, i) => out.push({ id: `${uid}:m:${i}`, stage: 3, front: "바르게 고치면? " + m.wrong, back: m.right, note: m.why, kind: "실수 대비", produce: true }));
  if (st[4]) st[4].exercises.filter(e => e.type === "recall").forEach(e => e.items.forEach((it, i) =>
    out.push({ id: `${uid}:r:${e.no}:${i}`, stage: 5, front: it.q, back: it.answer, a: it.a, kind: "떠올리기", produce: true })));
  return out;
}
const allCards = () => Object.keys(BOOK.units).flatMap(cardsOf);
function enroll(uid, stage) {
  const t = today();
  cardsOf(uid).filter(c => c.stage === stage && !S.cards[c.id]).forEach(c => S.cards[c.id] = { box: 0, due: addDays(t, INTERVAL[0]) });
}
function grade(id, ok) {
  const c = S.cards[id] || { box: 0 };
  c.box = ok ? Math.min(c.box + 1, INTERVAL.length - 1) : 0;
  c.due = addDays(today(), INTERVAL[c.box]);
  S.cards[id] = c;
  if (!ok) S.wrong[id] = (S.wrong[id] || 0) + 1;
  save();
}
function dueCards() {
  const t = today();
  return allCards().filter(c => S.cards[c.id] && S.cards[c.id].due <= t);
}

// ── 단원 차례 ─────────────────────────────────────────
function unitOrder(book) {
  return Object.keys(BOOK.plan).filter(k => k.startsWith(book + "-"));
}
function unitState(uid) {
  if (!BOOK.units[uid]) return "wait";
  const u = S.units[uid];
  if (u && u.completed) return "done";
  return u ? "doing" : "ready";
}
function nextUnit() {
  const ids = unitOrder(1).filter(k => BOOK.units[k]);
  return ids.find(k => unitState(k) === "doing") || ids.find(k => unitState(k) === "ready") || ids[0];
}

// ── 화면 나누기 ───────────────────────────────────────
function route() {
  const p = location.hash.replace(/^#\/?/, "").split("/");
  document.body.classList.toggle("hide-zh", !S.zh);
  window.scrollTo(0, 0);
  if (p[0] === "u" && BOOK.units[p[1]]) return unitView(p[1], Math.min(6, Math.max(1, +p[2] || U(p[1]).stage || 1)));
  if (p[0] === "review") return reviewView();
  if (p[0] === "me") return meView();
  homeView();
}
window.addEventListener("hashchange", route);
const zhBtn = () => `<button class="zhbtn" data-act="zh" aria-pressed="${S.zh}">中文 뜻 ${S.zh ? "숨기기" : "보이기"}</button>`;
function render(html, foot = "") {
  $("#app").innerHTML = html + (foot ? `<div class="foot"><div class="in">${foot}</div></div>` : "");
}
// 원고에서 아직 매장에 물어봐야 하는 자리(⟦이름⟧) → 작은 「사장님께 여쭤보기」 표시
const ASK = '<small class="asktag">사장님께 여쭤보기<span class="zh" lang="zh-CN"> · 问问老板</span></small>';
new MutationObserver(() => {
  const w = document.createTreeWalker($("#app"), NodeFilter.SHOW_TEXT), hit = [];
  while (w.nextNode()) if (w.currentNode.nodeValue.includes("⟦")) hit.push(w.currentNode);
  hit.forEach(n => {
    const s = document.createElement("span");
    s.innerHTML = h(n.nodeValue).replace(/⟦([^⟧]*)⟧/g, (_, x) => `<span class="ask">${x}${ASK}</span>`);
    n.replaceWith(...s.childNodes);
  });
}).observe($("#app"), { childList: true, subtree: true, characterData: true });

// ── 첫 화면: 오늘 ────────────────────────────────────
function homeView() {
  const due = dueCards().length, nu = nextUnit(), t = today();
  const plan = [];
  Object.entries(S.units).forEach(([uid, u]) => {
    if (!u.completed || !BOOK.units[uid]) return;
    BOOK.units[uid].stages[5].review.forEach(r => { if (addDays(u.completed, r.day) === t) plan.push(`${unitLabel(uid)} ${r.text}`); });
  });
  const nuS = (nu && S.units[nu]) || { stage: 1 };
  const storeTask = nu && BOOK.units[nu].stages[5] && BOOK.units[nu].stages[5].store[0];
  const menu = [1, 2].map(b => {
    const ids = unitOrder(b), done = ids.filter(k => unitState(k) === "done").length;
    return `<section class="menu"><h2>${b}권 ${b === 1 ? "초급 2 심화편" : "중급편"}<small>${done} / ${ids.length}</small></h2>
      <div class="bar"><i style="width:${ids.length ? done / ids.length * 100 : 0}%"></i></div>
      ${ids.map(k => {
        const s = unitState(k), p = BOOK.plan[k];
        const st = { wait: "준비 중", ready: "시작 전", doing: `${U(k).done.filter(Boolean).length}/6 단계`, done: "다 함" }[s];
        const tag = s === "wait" ? "div" : "a";
        return `<${tag} class="mi ${s}${k === nu ? " next" : ""}" ${s === "wait" ? "" : `href="#/u/${k}"`}>
          <span class="k">${h(k.split("-")[1].replace(/^0/, ""))}</span><span class="t">${h(p.title)}</span><span class="st">${st}</span></${tag}>`;
      }).join("")}</section>`;
  }).join("");
  render(`
  <header class="top"><div class="row"><span class="brand">카페 실무 한국어</span>${zhBtn()}</div>
    <div class="today">${md(t)}<small>베이크우드에서 쓰는 한국어를 하루 30분씩</small></div></header>
  <a class="due ${due ? "" : "zero"}" href="#/review"><div class="n">${due}장</div>
    <div>${due ? "오늘 다시 볼 카드가 있습니다. 먼저 떠올려 보고 뒤집으세요." : "오늘 다시 볼 카드는 없습니다. 단원을 공부하면 카드가 생깁니다."}</div>
    ${plan.map(x => `<div class="muted">${h(x)}</div>`).join("")}</a>
  ${nu ? `<a class="cont" href="#/u/${nu}"><small>이어서 하기</small>
    <div class="t">${h(unitLabel(nu))} ${h(BOOK.units[nu].title)}</div>
    <div class="muted">${nuS.stage}단계 ${STAGE_NAMES[nuS.stage - 1]}</div>
    ${storeTask ? `<div class="note">이번 근무 때 해 볼 것: ${h(storeTask)}</div>` : ""}</a>` : ""}
  ${menu}
  <nav class="nav"><a href="#/review">오늘 복습</a><a href="#/me">내 기록</a></nav>`);
}
const unitLabel = uid => { const [b, n] = uid.split("-"); return /\d/.test(n) ? `${b}권 ${+n}단원` : `${b}권 ${n}`; };

// ── 단원 화면 ─────────────────────────────────────────
function unitView(uid, n) {
  const unit = BOOK.units[uid], us = U(uid), st = unit.stages[n - 1];
  us.stage = n; save();
  const tabs = STAGE_NAMES.map((nm, i) => `<a href="#/u/${uid}/${i + 1}" class="${i + 1 === n ? "on" : ""} ${us.done[i] ? "done" : ""}"><b>${i + 1}</b>${nm}</a>`).join("");
  const body = st ? [s1, s2, s3, s4, s5, s6][n - 1](uid, st, us) : `<div class="sec"><p>이 단계 내용이 아직 없습니다.</p></div>`;
  const foot = `${n > 1 ? `<a class="btn" href="#/u/${uid}/${n - 1}">이전 단계</a>` : ""}
    <button class="btn main" data-act="stage-done" data-uid="${uid}" data-n="${n}">${us.done[n - 1] ? (n < 6 ? "다음 단계로" : "목록으로") : "다 했어요"}</button>`;
  const p = BOOK.plan[uid] || {};
  render(`<div class="unit-head"><div class="row" style="display:flex;justify-content:space-between;align-items:flex-start;padding-right:14px;color:var(--sheet)"><a class="back" href="#/">← 단원 목록</a>${zhBtn()}</div>
    <div class="ticket"><div class="no"><span>${h(unitLabel(uid))}</span><span>${us.done.filter(Boolean).length} / 6 단계</span></div>
    <h1>${h(unit.title)}</h1>${p.scene ? `<div class="scene">${h(p.scene)}</div>` : ""}</div></div>
    <nav class="steps">${tabs}</nav>${body}`, foot);
  const on = $(".steps .on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
  bindUnit(uid, n);
}

function goalRows(st, us, which) {
  return st.goals.map((g, i) => `<div class="goal"><div>${i + 1}. ${h(g)}</div>
    <div class="rate" data-which="${which}" data-i="${i}">${RATES.map((r, k) => `<button class="r${2 - k}" data-v="${2 - k}" aria-pressed="${us[which][i] === 2 - k}">${r}</button>`).join("")}</div>
    ${which === "end" && us.start[i] != null ? `<div class="cmp">시작 때 <span>${RATES[2 - us.start[i]]}</span>지금 <span>${us.end[i] != null ? RATES[2 - us.end[i]] : "—"}</span></div>` : ""}
  </div>`).join("");
}
function s1(uid, st, us) {
  return `<section class="sec"><h2>이 단원을 마치면</h2><p class="lead">${h(st.lead)} 지금 나는 어느 정도인지 하나씩 눌러 보세요. 단원 끝에서 같은 목록을 다시 누르고 둘을 나란히 봅니다.</p>
  <div class="box">${goalRows(st, us, "start")}</div></section>`;
}
function s2(uid, st, us) {
  const cards = st.vocab.map((v, i) => {
    const c = S.cards[`${uid}:v:${i}`], mark = us.ex["v" + i];
    return `<div class="vcard"><button class="ko" data-act="flip" aria-label="${h(v.ko)} 뒤집기">${h(v.ko)}</button>
      <div class="back">${zh(v.zh)}${v.hanja ? `<div class="hanja">${h(v.hanja)}</div>` : ""}${v.memo ? `<div class="muted">${h(v.memo)}</div>` : ""}</div>
      ${sayBtns(v.a, v.ko, { norec: true })}
      <div class="flip">
      <button class="know" data-act="vmark" data-i="${i}" data-v="1" aria-pressed="${mark === 1}">알아요</button>
      <button class="unsure" data-act="vmark" data-i="${i}" data-v="0" aria-pressed="${mark === 0}">헷갈려요</button></div></div>`;
  }).join("");
  const chunks = st.chunks.map(c => `<div class="box chunk"><div class="when">${h(c.when)}</div><div class="ko">${h(c.ko)}</div>${zh(c.zh)}${sayBtns(c.a, c.ko)}</div>`).join("");
  return `<section class="sec"><h2>단어</h2><p class="lead">듣고 바로 따라 말한 뒤 낱말을 눌러 뜻을 확인하세요. 「알아요」「헷갈려요」에 따라 다시 볼 날이 정해집니다.</p>
    <div class="vgrid">${cards}</div>
    <h3 class="sub">덩어리 표현</h3><p class="lead">문법을 따지지 말고 통째로 입에 붙입니다. 녹음해서 원래 소리와 번갈아 들어 보세요.</p>${chunks}</section>`;
}
function s3(uid, st) {
  const g = st.grammar.map((g, i) => `<div class="box"><h3>문법 ${i + 1}. ${h(g.title)}</h3>${zh(g.titleZh)}
    <p>${h(g.meaning)}</p>${zh(g.zh)}
    ${g.formsLead ? `<h4 class="sub" style="margin-top:12px">꼴 만들기</h4><p>${h(g.formsLead)}</p>` : ""}
    ${g.forms.length ? `<ul class="forms">${g.forms.map(f => `<li>${h(f)}</li>`).join("")}</ul>` : ""}
    ${g.examples.length ? `<h4 class="sub" style="margin-top:12px">매장 예문</h4>${g.examples.map(e => `<div class="ex"><div class="ko">${h(e.ko)}</div>${zh(e.zh)}${sayBtns(e.a, e.ko)}</div>`).join("")}` : ""}
    ${g.note ? `<div class="note">${h(g.note)}${zh(g.noteZh)}</div>` : ""}</div>`).join("");
  const m = st.mistakes.length ? `<h3 class="sub">자주 틀리는 말</h3><div class="box">${st.mistakes.map(m => `<div class="mist ex">
    <span class="x">✕</span><span class="wrong">${h(m.wrong)}</span><span class="o">○</span><span>${h(m.right)}</span><span class="why">${h(m.why)}</span>${m.zh ? `<span></span>${zh(m.zh)}` : ""}</div>`).join("")}</div>` : "";
  const sn = st.soundNote ? (() => { const [ko, z] = splitZhTail(st.soundNote); return `<div class="note"><b>소리</b> ${h(ko)}${zh(z)}</div>`; })() : "";
  return `<section class="sec"><h2>핵심 문법</h2>${g}${m}${sn}</section>`;
}
function splitZhTail(s) { const m = s.match(/^(.*?)\s*（([^]*)）\s*$/); return m ? [m[1], m[2]] : [s, ""]; }

function s4(uid, st) {
  const ds = st.dialogues.map((d, di) => `<div class="box dlg" data-d="${di}"><h3>회화 ${di + 1}</h3><div class="muted">${h(d.title)}</div>
    <div class="dctl"><button data-act="dplay">전체 듣기</button><button data-act="dhide" aria-pressed="false">글 가리기</button>
      <button data-act="dslow" aria-pressed="false">느리게</button><button data-act="dgap" aria-pressed="false">리나 대사 비우기</button></div>
    <div class="dlines">${d.lines.map((l, li) => l.stage ? `<div class="stage-dir">${h(l.stage)}</div>` :
      `<div class="bub ${l.staff ? "staff" : ""}" data-li="${li}"><div class="who">${h(l.who)}</div><div class="yourturn">지금 말해 보세요</div><div class="ko">${h(l.ko)}</div>${zh(l.zh)}${sayBtns(l.a, l.ko)}</div>`).join("")}</div>
    ${d.note ? `<div class="note">${h(d.note)}</div>` : ""}</div>`).join("");
  const steps = st.shadowSteps.length ? `<h3 class="sub">듣고 따라 읽기 순서</h3><ol class="box" style="padding-left:34px">${st.shadowSteps.map(s => `<li>${h(s)}</li>`).join("")}</ol>` : "";
  return `<section class="sec"><h2>실전 회화</h2><p class="lead">「리나 대사 비우기」를 켜고 전체 듣기를 누르면 손님 말만 나오고 리나 차례에 내가 말합니다.</p>${steps}${ds}</section>`;
}

function exScore(us, key) { const r = us.ex[key]; return r ? `<span class="score">${r.ok} / ${r.n}</span>` : ""; }
function s5(uid, st, us) {
  const html = st.exercises.map(e => {
    const key = "e" + e.no;
    let inner = "";
    if (e.type === "choice") inner = e.items.map((it, i) => `<div class="q" data-q="${i}"><div>${i + 1}. ${it.a ? "" : h(it.q)}</div>
      ${it.a ? `${sayBtns(it.a, it.heard, { norec: true })}<div class="muted">${h(it.q.replace(/「[^」]*」\s*/, "")) || "들은 주문을 고르세요."}</div>` : ""}
      <div class="opts">${it.options.map((o, k) => `<button data-act="choose" data-k="${k}">${"①②③④⑤⑥"[k]} ${h(o)}</button>`).join("")}</div><div class="res"></div></div>`).join("");
    else if (e.type === "blank" || e.type === "fix") inner = e.items.map((it, i) => `<div class="q" data-q="${i}">
      <div>${i + 1}. ${e.type === "fix" ? `<span class="wrong" style="text-decoration:line-through;text-decoration-color:var(--berry)">${h(it.q)}</span>` : h(it.q)}</div>
      <div class="fill">${e.type === "blank" && it.arrow ? "→ " : ""}<input data-ans aria-label="답 쓰기" autocomplete="off">${e.type === "blank" ? h(it.after) : ""}<button class="btn" data-act="check">확인</button></div>
      <div class="res"></div></div>`).join("");
    else if (e.type === "order") inner = `<div class="order-line"></div><div class="order-pick">${e.items.map(it => `<button data-act="opick" data-k="${it.k}">${it.k}. ${h(it.ko)}</button>`).join("")}</div>
      <div class="fill"><button class="btn" data-act="oreset">다시</button></div><div class="res"></div>`;
    else if (e.type === "recall") inner = e.items.map((it, i) => `<div class="q" data-q="${i}"><div>${i + 1}. ${h(it.q)}</div>
      <div class="fill"><button class="btn wood" data-act="reveal">말해 봤어요, 답 보기</button></div>
      <div class="res" hidden><div class="ans">${h(it.answer)}</div>${sayBtns(it.a, it.answer)}
      <div class="fill"><button class="btn" data-act="rgrade" data-v="1">떠올렸다</button><button class="btn" data-act="rgrade" data-v="0">못 떠올렸다</button></div></div></div>`).join("");
    else if (e.type === "roleplay") inner = `<p class="muted">${h(e.solo)}</p><button class="btn wood" data-act="draw">손님 카드 뽑기</button>
      <div class="rcard" hidden><small>손님 카드</small><h3 data-card></h3><p data-text></p>
      <div class="say"><button class="rec" data-rec="role-${uid}">내 응대 녹음</button><button class="mine" data-mine="role-${uid}" hidden>내 소리</button></div></div>
      <div class="checks">${e.checks.map((c, i) => `<label><input type="checkbox" data-act="rcheck" data-i="${i}">${h(c)}</label>`).join("")}</div>`;
    else inner = e.items.map((it, i) => `<div class="q" data-q="${i}"><div>${i + 1}. ${h(it.q)}</div>
      <div class="fill"><button class="btn wood" data-act="reveal">말해 봤어요, 답 보기</button></div><div class="res" hidden><div class="ans">${h(it.answer)}</div></div></div>`).join("");
    return `<div class="box ex-box" data-ex="${e.no}"><h3 style="display:flex;justify-content:space-between;gap:8px"><span>연습 ${e.no}</span>${exScore(us, key)}</h3><div class="muted">${h(e.title)}</div>${inner}</div>`;
  }).join("");
  return `<section class="sec"><h2>수업 연습</h2><p class="lead">답을 보기 전에 먼저 소리 내어 말해 보세요. 꺼내 본 말이 오래 남습니다.</p>${html}</section>`;
}

function s6(uid, st, us) {
  const done = us.completed;
  const sched = st.review.map(r => `<li><b>${r.day}일 뒤</b><span>${h(r.text)}${done ? `<br><small>${md(addDays(done, r.day))}</small>` : ""}</span></li>`).join("");
  const s1st = BOOK.units[uid].stages[0];
  return `<section class="sec"><h2>매장에서 써 보기</h2>
    ${st.store.map((t, i) => `<div class="box"><p>${h(t)}</p><label class="checks"><label><input type="checkbox" data-act="store" data-i="${i}" ${us.store[i] && us.store[i].done ? "checked" : ""}>해 봤다</label></label>
      <textarea data-act="storenote" data-i="${i}" placeholder="손님이 되물은 말이나 어려웠던 말 한 줄">${h(us.store[i] && us.store[i].note)}</textarea></div>`).join("")}
    ${st.writing.length ? `<h3 class="sub">짧은 쓰기</h3><div class="box">${st.writing.map(t => `<p>${h(t)}</p>`).join("")}<textarea data-act="writing" placeholder="여기에 써 보세요">${h(us.writing)}</textarea></div>` : ""}
    <h3 class="sub">단원 끝 점검</h3><div class="box">${s1st ? goalRows(s1st, us, "end") : ""}</div>
    <h3 class="sub">확인 질문</h3><div class="box quiz">${st.quiz.map((q, i) => `<div class="q" data-q="${i}"><div>${i + 1}. ${h(q.q)}</div>
      <div class="fill"><input data-ans aria-label="답 쓰기" autocomplete="off" value="${us.quiz[i] ? h(q.answers[0]) : ""}"><button class="btn" data-act="quiz">확인</button></div>
      <div class="res ${us.quiz[i] ? "ok" : ""}">${us.quiz[i] ? "맞았습니다." : ""}</div></div>`).join("")}</div>
    <h3 class="sub">다시 보는 날</h3><div class="box">
      ${done ? `<div class="stamp">단원 완료 ${md(done)}</div>` : `<p class="muted">확인 질문을 모두 맞히면 단원이 끝나고, 끝낸 날부터 날짜가 정해집니다.</p>`}
      <ul class="sched">${sched}</ul>
      ${done ? `<div class="fill"><button class="btn main" data-act="ics">복습 일정을 달력에 넣기</button></div><p class="muted">받은 파일을 열면 폰 달력에 네 번의 복습 일정이 들어가고, 그날 저녁 8시에 달력이 알려 줍니다.</p>` : ""}
    </div></section>`;
}

// ── 단원 화면의 단추들 ─────────────────────────────────
function bindUnit(uid, n) {
  const unit = BOOK.units[uid], us = U(uid), st = unit.stages[n - 1];
  const app = $("#app");
  app.onclick = async ev => {
    const b = ev.target.closest("button");
    if (!b) return;
    const act = b.dataset.act;
    if (b.dataset.a) return playKey(b.dataset.a, b.dataset.t, !!b.dataset.slow, b);
    if (b.dataset.rec) return toggleRec(b);
    if (b.dataset.mine) return playMine(b.dataset.mine, b);
    if (b.dataset.both) { await playKey(b.dataset.a2, b.dataset.t, false, b); await playMine(b.dataset.both, b); return; }
    if (act === "zh") { S.zh = !S.zh; save(); return route(); }
    if (act === "stage-done") {
      if (!us.done[n - 1]) {
        us.done[n - 1] = true; enroll(uid, n); save();
      }
      location.hash = n < 6 ? `#/u/${uid}/${n + 1}` : "#/";
      return;
    }
    const box = b.closest(".ex-box"), q = b.closest(".q");
    if (b.closest(".rate")) {
      const r = b.closest(".rate");
      us[r.dataset.which][r.dataset.i] = +b.dataset.v;
      if (r.dataset.which === "end" && +b.dataset.v === 0) cardsOf(uid).forEach(c => { if (S.cards[c.id]) S.cards[c.id] = { box: 0, due: addDays(today(), 1) }; });
      save(); $$("button", r).forEach(x => x.setAttribute("aria-pressed", x === b));
      if (r.dataset.which === "end") route();
      return;
    }
    if (act === "flip") return b.closest(".vcard").classList.toggle("open");
    if (act === "vmark") {
      const i = +b.dataset.i, v = +b.dataset.v, id = `${uid}:v:${i}`;
      us.ex["v" + i] = v;
      S.cards[id] = { box: v, due: addDays(today(), INTERVAL[v]) };
      save(); $$("[data-act=vmark]", b.parentNode).forEach(x => x.setAttribute("aria-pressed", x === b));
      b.closest(".vcard").classList.add("open");
      return;
    }
    if (b.closest(".dctl")) return dialogueCtl(b, unit.stages[3].dialogues[+b.closest(".dlg").dataset.d]);
    if (act === "choose") {
      const e = st.exercises.find(x => x.no == box.dataset.ex), it = e.items[+q.dataset.q];
      if (q.dataset.done) return;
      const ok = +b.dataset.k === it.answer;
      $$(".opts button", q)[it.answer].classList.add("right");
      if (!ok) b.classList.add("wrongpick");
      q.dataset.done = 1;
      $(".res", q).className = "res " + (ok ? "ok" : "no");
      $(".res", q).innerHTML = (ok ? "맞았습니다. " : "다시 들어 보세요. ") + h(it.why);
      return tally(us, box, ok);
    }
    if (act === "check") {
      const e = st.exercises.find(x => x.no == box.dataset.ex), it = e.items[+q.dataset.q];
      const val = $("input", q).value;
      const ok = it.answers.some(a => norm(a) === norm(val));
      const res = $(".res", q);
      res.className = "res " + (ok ? "ok" : "no");
      res.innerHTML = (ok ? "맞았습니다." : "바른 답:") + ` <span class="ans">${h(it.answers.join(" / "))}</span>${it.why ? `<div class="muted">${h(it.why)}</div>` : ""}
        ${ok ? "" : `<div><button class="linkbtn" data-act="override">뜻이 같으니 맞음으로 치기</button></div>`}${sayBtns(it.a, it.answers[0], { norec: true })}`;
      if (!q.dataset.done) { q.dataset.done = 1; tally(us, box, ok); }
      return;
    }
    if (act === "override") { tally(us, box, true, true); b.parentNode.textContent = "맞음으로 쳤습니다."; return; }
    if (act === "opick") {
      const line = $(".order-line", box), e = st.exercises.find(x => x.no == box.dataset.ex);
      line.insertAdjacentHTML("beforeend", `<span>${b.dataset.k}</span>`); b.disabled = true;
      const got = $$("span", line).map(s => s.textContent);
      if (got.length === e.items.length) {
        const ok = got.join() === e.answer.join();
        $(".res", box).className = "res " + (ok ? "ok" : "no");
        $(".res", box).textContent = ok ? "맞았습니다." : "바른 순서: " + e.answer.join(" → ");
        if (!box.dataset.done) { box.dataset.done = 1; us.ex["e" + e.no] = { ok: ok ? 1 : 0, n: 1 }; save(); }
      }
      return;
    }
    if (act === "oreset") { $(".order-line", box).innerHTML = ""; $$(".order-pick button", box).forEach(x => x.disabled = false); $(".res", box).textContent = ""; return; }
    if (act === "reveal") { $(".res", q).hidden = false; b.hidden = true; const p = $(".res .play", q); if (p) p.click(); return; }
    if (act === "rgrade") {
      const e = st.exercises.find(x => x.no == box.dataset.ex);
      grade(`${uid}:r:${e.no}:${q.dataset.q}`, b.dataset.v === "1");
      b.parentNode.innerHTML = b.dataset.v === "1" ? "좋습니다. 며칠 뒤 다시 나옵니다." : "내일 다시 나옵니다.";
      if (!q.dataset.done) { q.dataset.done = 1; tally(us, box, b.dataset.v === "1"); }
      return;
    }
    if (act === "draw") {
      const e = st.exercises.find(x => x.no == box.dataset.ex), c = e.cards[Math.floor(Math.random() * e.cards.length)];
      const rc = $(".rcard", box); rc.hidden = false;
      $("[data-card]", rc).textContent = c.name; $("[data-text]", rc).textContent = c.text;
      $$("[data-act=rcheck]", box).forEach(x => x.checked = false);
      b.textContent = "다른 카드 뽑기";
      return;
    }
    if (act === "quiz") {
      const it = st.quiz[+q.dataset.q], ok = it.answers.some(a => norm(a) === norm($("input", q).value));
      const res = $(".res", q);
      res.className = "res " + (ok ? "ok" : "no");
      res.innerHTML = ok ? "맞았습니다." : `다시 생각해 보세요. <button class="linkbtn" data-act="qshow">답 보기</button>`;
      if (ok) { us.quiz[q.dataset.q] = true; save(); finishCheck(uid); }
      return;
    }
    if (act === "qshow") { b.parentNode.innerHTML = `바른 답: <span class="ans">${h(st.quiz[+q.dataset.q].show)}</span> — 답을 직접 써서 다시 확인을 누르세요.`; return; }
    if (act === "ics") return makeIcs(uid);
  };
  app.onchange = ev => {
    const t = ev.target, act = t.dataset.act;
    if (act === "store") { us.store[t.dataset.i] = Object.assign(us.store[t.dataset.i] || {}, { done: t.checked }); save(); }
    if (act === "rcheck") { us.ex.role = $$("[data-act=rcheck]").map(x => x.checked); save(); }
  };
  app.oninput = ev => {
    const t = ev.target, act = t.dataset.act;
    if (act === "storenote") { us.store[t.dataset.i] = Object.assign(us.store[t.dataset.i] || {}, { note: t.value }); save(); }
    if (act === "writing") { us.writing = t.value; save(); }
  };
  app.onkeydown = ev => { if (ev.key === "Enter" && ev.target.matches("input[data-ans]")) $("button", ev.target.parentNode).click(); };
}
function tally(us, box, ok, fix) {
  const key = "e" + box.dataset.ex, r = us.ex[key] || { ok: 0, n: 0 };
  if (fix) r.ok++; else { r.n++; if (ok) r.ok++; }
  us.ex[key] = r; save();
  const sc = $(".score", box);
  if (sc) sc.textContent = `${r.ok} / ${r.n}`; else $("h3", box).insertAdjacentHTML("beforeend", `<span class="score">${r.ok} / ${r.n}</span>`);
}
function finishCheck(uid) {
  const us = U(uid), q = BOOK.units[uid].stages[5].quiz;
  if (!us.completed && q.every((_, i) => us.quiz[i])) {
    us.completed = today(); us.done[5] = true;
    BOOK.units[uid].stages.forEach((_, i) => enroll(uid, i + 1));
    save(); route();
  }
}

// ── 회화 재생: 전체 듣기, 리나 대사 비우기 ─────────────────
let dRun = 0;
async function dialogueCtl(b, d) {
  const box = b.closest(".dlg"), act = b.dataset.act;
  if (act !== "dplay") {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", on);
    if (act === "dhide") box.classList.toggle("hide-text", on);
    return;
  }
  const run = ++dRun;
  const slow = $("[data-act=dslow]", box).getAttribute("aria-pressed") === "true";
  const gap = $("[data-act=dgap]", box).getAttribute("aria-pressed") === "true";
  b.textContent = "처음부터 다시";
  for (const el of $$(".bub", box)) {
    if (run !== dRun) return;
    const l = d.lines[+el.dataset.li];
    $$(".bub.now", box).forEach(x => x.classList.remove("now", "gap"));
    el.classList.add("now"); el.scrollIntoView({ block: "center", behavior: "smooth" });
    if (gap && l.staff) {
      el.classList.add("gap");
      await new Promise(r => setTimeout(r, Math.max(2500, l.ko.length * 260 * (slow ? 1.4 : 1))));
      el.classList.remove("gap");
    } else await playKey(slow ? l.a && l.a.s : l.a && l.a.n, l.ko, slow);
  }
  $$(".bub.now", box).forEach(x => x.classList.remove("now"));
  b.textContent = "전체 듣기";
}

// ── 달력 파일(.ics): 끝낸 날 기준 1·3·7·14일 뒤 저녁 8시 ────
function makeIcs(uid) {
  const u = BOOK.units[uid], done = U(uid).completed;
  const esc = s => String(s).replace(/([,;\\])/g, "\\$1");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const ev = u.stages[5].review.map(r => {
    const d = addDays(done, r.day).replace(/-/g, "");
    return ["BEGIN:VEVENT", `UID:cafeko-${uid}-${r.day}-${d}@cafe-korean`, `DTSTAMP:${stamp}`,
      `DTSTART:${d}T200000`, `DTEND:${d}T202000`,
      `SUMMARY:${esc(`카페 한국어 복습 — ${unitLabel(uid)} (${r.day}일 뒤)`)}`,
      `DESCRIPTION:${esc(r.text)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc("카페 한국어 복습할 시간입니다")}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT"].join("\r\n");
  });
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//cafe-korean//KO", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR", ""].join("\r\n");
  download(`카페한국어_복습_${uid}.ics`, ics, "text/calendar");
}

// ── 오늘 복습 ─────────────────────────────────────────
let rq = [];
function reviewView() {
  rq = shuffle(dueCards());
  showCard(0);
}
function showCard(i) {
  const c = rq[i];
  const head = `<header class="top"><div class="row"><a class="brand" href="#/">← 오늘</a>${zhBtn()}</div><div class="today">오늘 복습<small>${rq.length ? `${Math.min(i + 1, rq.length)} / ${rq.length}장, 앞 단원 카드도 섞여 나옵니다` : ""}</small></div></header>`;
  if (!c) {
    render(head + `<div class="flash"><div class="front">${rq.length ? "오늘 복습을 다 했습니다." : "오늘 다시 볼 카드가 없습니다."}</div><p class="muted">맞힌 카드는 더 긴 간격 뒤에, 틀린 카드는 내일 다시 나옵니다.</p><a class="btn main" href="#/" style="text-align:center;text-decoration:none">첫 화면으로</a></div>`);
    $("#app").onclick = ev => { if (ev.target.dataset.act === "zh") { S.zh = !S.zh; save(); document.body.classList.toggle("hide-zh", !S.zh); ev.target.outerHTML = zhBtn(); } };
    return;
  }
  render(head + `<div class="flash"><div class="from">${h(unitLabel(c.id.split(":")[0]))} ${h(c.kind)}</div>
    <div class="front">${h(c.front)}</div>${c.produce && c.frontZh && c.front !== c.frontZh ? zh(c.frontZh) : ""}
    ${c.produce ? "" : sayBtns(c.a, c.front, { norec: true })}
    <p class="muted">${c.produce ? "한국어로 소리 내어 말해 본 뒤 뒤집으세요." : "뜻을 떠올려 본 뒤 뒤집으세요."}</p>
    <div class="backside" hidden><div class="front" style="font-size:22px">${c.produce ? h(c.back) : ""}</div>${c.produce ? "" : `<div lang="zh-CN" style="font-family:var(--zh);font-size:22px">${h(c.back)}</div>`}${c.note ? `<p class="muted">${h(c.note)}</p>` : ""}
      ${c.produce ? sayBtns(c.a, c.back) : ""}</div></div>`,
    `<button class="btn main" data-act="turn">뒤집기</button>`);
  $("#app").onclick = ev => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.a) return playKey(b.dataset.a, b.dataset.t, !!b.dataset.slow, b);
    if (b.dataset.rec) return toggleRec(b);
    if (b.dataset.mine) return playMine(b.dataset.mine, b);
    if (b.dataset.both) return playKey(b.dataset.a2, b.dataset.t, false, b).then(() => playMine(b.dataset.both, b));
    if (b.dataset.act === "zh") { S.zh = !S.zh; save(); document.body.classList.toggle("hide-zh", !S.zh); b.outerHTML = zhBtn(); return; }
    if (b.dataset.act === "turn") {
      $(".backside").hidden = false;
      $(".foot .in").innerHTML = `<button class="btn" data-act="g0">틀렸다</button><button class="btn main" data-act="g1">맞았다</button>`;
      return;
    }
    if (b.dataset.act === "g0" || b.dataset.act === "g1") { grade(c.id, b.dataset.act === "g1"); showCard(i + 1); }
  };
}

// ── 내 기록 ───────────────────────────────────────────
function meView() {
  const units = Object.keys(S.units).filter(k => BOOK.units[k]);
  const byId = Object.fromEntries(allCards().map(c => [c.id, c]));
  const wrong = Object.entries(S.wrong).filter(([id]) => byId[id]).sort((a, b) => b[1] - a[1]).slice(0, 12);
  render(`<header class="top"><div class="row"><a class="brand" href="#/">← 오늘</a>${zhBtn()}</div><div class="today">내 기록<small>이 폰의 브라우저 안에만 저장됩니다</small></div></header>
  <section class="sec"><h2>시작 때와 끝날 때</h2>${units.length ? units.map(k => {
    const us = S.units[k], g = BOOK.units[k].stages[0];
    return `<div class="box"><h3>${h(unitLabel(k))} ${h(BOOK.units[k].title)}</h3>${us.completed ? `<div class="muted">끝낸 날 ${md(us.completed)}</div>` : ""}
      ${g ? g.goals.map((t, i) => `<div class="goal"><div>${h(t)}</div><div class="cmp">시작 <span>${us.start[i] != null ? RATES[2 - us.start[i]] : "—"}</span>끝 <span>${us.end[i] != null ? RATES[2 - us.end[i]] : "—"}</span></div></div>`).join("") : ""}
      ${Object.entries(us.ex).filter(([key]) => /^e\d/.test(key)).map(([key, r]) => `<span class="cmp" style="display:inline-flex;margin-right:6px">연습 ${key.slice(1)} <span>${r.ok}/${r.n}</span></span>`).join("")}</div>`;
  }).join("") : `<p class="muted">아직 시작한 단원이 없습니다.</p>`}
  <h3 class="sub">많이 틀린 카드</h3><div class="box">${wrong.length ? wrong.map(([id, n]) => `<div class="ex"><b>${h(byId[id].produce ? byId[id].back : byId[id].front)}</b> <small>${n}번</small></div>`).join("") : `<p class="muted">아직 없습니다.</p>`}</div>
  <h3 class="sub">기록 옮기기</h3><div class="box"><p>폰을 바꾸거나 브라우저 기록을 지우면 진도가 사라집니다. 가끔 내려받아 두세요.</p>
    <div class="fill"><button class="btn main" data-act="export">내 기록 내려받기</button>
    <label class="btn" style="display:inline-flex;align-items:center">기록 불러오기<input type="file" accept=".json,application/json" data-act="import" hidden></label></div><div class="res"></div></div></section>`);
  $("#app").onclick = ev => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.act === "zh") { S.zh = !S.zh; save(); return route(); }
    if (b.dataset.act === "export") download(`카페한국어_기록_${today()}.json`, JSON.stringify(S, null, 1), "application/json");
  };
  $("#app").onchange = async ev => {
    if (ev.target.dataset.act !== "import") return;
    const f = ev.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d.units || !d.cards) throw 0;
      if (!confirm("지금 이 폰의 기록을 불러온 기록으로 바꿉니다. 계속할까요?")) return;
      S = Object.assign({ zh: true, units: {}, cards: {}, wrong: {} }, d); save(); route();
      $(".res").className = "res ok"; $(".res").textContent = "기록을 불러왔습니다.";
    } catch (e) { $(".res").className = "res no"; $(".res").textContent = "이 파일은 카페 한국어 기록 파일이 아닙니다."; }
  };
}

route();
