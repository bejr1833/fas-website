import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookOpen, Headphones, Image as ImageIcon, NotebookPen, Pause, X } from "lucide-react";
import { findMeaning, normaliseWord } from "./devotionalGlossary";
import "./devotional-reader.css";

/* ---------- Small safe helpers ---------- */

const readStored = (key) => {
  try { return localStorage.getItem(key) || ""; } catch { return ""; }
};
const writeStored = (key, value) => {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
    return true;
  } catch { return false; }
};

const splitParagraphs = (text = "") =>
  String(text || "").split(/\r?\n\s*\r?\n/).map((part) => part.trim()).filter(Boolean);

/* ---------- Text: word meanings and automatic italics ---------- */

// Marks the first use of each listed word, so the page stays calm to read.
function markWords(text, seen, keyPrefix) {
  return text.split(/([A-Za-z]+(?:[-’'][A-Za-z]+)*)/).map((part, index) => {
    if (index % 2 === 0) return part;
    const entry = findMeaning(part);
    if (!entry || seen.has(entry.title)) return part;
    seen.add(entry.title);
    return (
      <span key={`${keyPrefix}-${index}`} className="readerWord" data-reader-word={part}
        role="button" tabIndex={0} aria-haspopup="dialog">{part}</span>
    );
  });
}

// Anything inside double quotation marks becomes italic, with curly marks.
// An opening mark that is never closed is left exactly as it was written.
export function renderReaderText(text = "", seen = new Set()) {
  return String(text).split(/(“[^“”]+”|"[^"]+")/).map((part, index) => {
    if (index % 2 === 0) return <Fragment key={index}>{markWords(part, seen, index)}</Fragment>;
    const inner = part.slice(1, -1);
    const isLong = inner.trim().split(/\s+/).length >= 6;
    return (
      <em key={index} className={isLong ? "readerQuote readerQuote--long" : "readerQuote"}>
        “{markWords(inner, seen, index)}”
      </em>
    );
  });
}

function ReaderParagraph({ text, seen }) {
  const [firstLine, ...rest] = text.split(/\r?\n/);
  const heading = firstLine.match(/^(\d{1,2})[.)]\s+(.{2,90})$/);
  // "1. Title" on its own line is a point heading, not a sentence.
  if (heading && !/[.;,]$/.test(heading[2])) {
    return (
      <>
        <h2 className="readerPoint" data-read>
          <span className="readerPointNumber">{heading[1]}</span>
          <span>{renderReaderText(heading[2], seen)}</span>
        </h2>
        {rest.length > 0 && <p data-read>{renderReaderText(rest.join("\n"), seen)}</p>}
      </>
    );
  }
  return (
    <p data-read className={/^think about it\b/i.test(text) ? "readerThink" : undefined}>
      {renderReaderText(text, seen)}
    </p>
  );
}

const PrayerIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11Z" /><path d="M8 12h8M12 8v8" /></svg>
);
const LiveItOutIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 17.5 9 11l4 4 8-9" /><path d="M15 6h6v6" /><path d="M4 21h16" /></svg>
);

export const DevotionalBody = memo(function DevotionalBody({ slug, reflection, prayer, application }) {
  const seen = new Set();
  return (
    <div className="devotionalBody">
      <span className="devotionalBodyLabel">REFLECTION</span>
      {splitParagraphs(reflection).map((text, index) => <Fragment key={index}>{ReaderParagraph({ text, seen })}</Fragment>)}
      <div className="devotionalPrayer">
        <div className="devotionalPanelHeading"><PrayerIcon /><span>PRAYER</span></div>
        {splitParagraphs(prayer).map((text, index) => <p key={index} data-read>{renderReaderText(text, seen)}</p>)}
      </div>
      {application && (
        <div className="devotionalApplication">
          <div className="devotionalPanelHeading"><LiveItOutIcon /><span>LIVE IT OUT</span></div>
          {splitParagraphs(application).map((text, index) => <p key={index} data-read>{renderReaderText(text, seen)}</p>)}
        </div>
      )}
      <ReaderNotes key={slug} slug={slug} />
    </div>
  );
});

export const getReadingMinutes = (post) => {
  const words = [post.scripture_text, post.impact_line, post.reflection, post.prayer, post.application]
    .join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
};

/* ---------- Private notes ---------- */

function ReaderNotes({ slug }) {
  const key = `fas-devotional-note:${slug}`;
  const [note, setNote] = useState(() => readStored(key));
  const [status, setStatus] = useState("");
  const update = (event) => {
    setNote(event.target.value);
    setStatus(writeStored(key, event.target.value) ? "Saved on this device" : "This browser could not save your note");
  };
  return (
    <section className="readerNotes" aria-labelledby="reader-notes-title">
      <h2 id="reader-notes-title"><NotebookPen size={17} aria-hidden="true" /> My notes</h2>
      <p id="reader-notes-help">What is God saying to you today? Only you can see this. It stays on this device.</p>
      <textarea value={note} onChange={update} rows={4} maxLength={5000}
        aria-labelledby="reader-notes-title" aria-describedby="reader-notes-help"
        placeholder="Write a thought, a prayer, or one step you will take..." />
      <span className="readerNotesStatus" role="status">{status}</span>
    </section>
  );
}

/* ---------- Reading progress ---------- */

export function ReaderProgress() {
  const bar = useRef(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = 0;
      const body = document.querySelector(".devotionalBody");
      if (!body || !bar.current) return;
      const end = body.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
      const progress = end <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / end));
      bar.current.style.transform = `scaleX(${progress})`;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    draw();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return <div className="readerProgress" aria-hidden="true"><span ref={bar} /></div>;
}

/* ---------- Listen ---------- */

const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

function pickVoice() {
  const voices = window.speechSynthesis.getVoices();
  return ["en-IN", "en-GB", "en-US", "en"].map((lang) =>
    voices.find((voice) => voice.lang.replace("_", "-").startsWith(lang))).find(Boolean) || null;
}

// Initials such as "J.C." do not end a sentence.
function splitSentences(text) {
  const sentences = [];
  let current = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    current.push(word);
    if (/[.!?]["”’)]*$/.test(word) && !/^["“(]?(?:[A-Z]\.)+$/.test(word)) {
      sentences.push(current.join(" "));
      current = [];
    }
  }
  if (current.length) sentences.push(current.join(" "));
  return sentences;
}

function useListen() {
  const [playing, setPlaying] = useState(false);
  const position = useRef(0);
  const run = useRef(0); // Cancelled speech still fires events; this ignores them.

  const clearHighlight = () =>
    document.querySelectorAll(".readerSpeaking").forEach((node) => node.classList.remove("readerSpeaking"));

  const stop = useCallback(() => {
    run.current += 1;
    window.speechSynthesis?.cancel();
    clearHighlight();
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    const nodes = [...document.querySelectorAll(".devotionalArticle [data-read]")];
    // Short sentences keep long readings from being cut off in Chrome.
    const queue = nodes.flatMap((node) =>
      splitSentences(node.textContent.replace(/^(\d{1,2})(?=[A-Z“])/, "$1. ")).map((text) => ({ node, text })));
    const thisRun = run.current + 1;
    run.current = thisRun;
    window.speechSynthesis.cancel();
    setPlaying(true);

    const next = () => {
      if (run.current !== thisRun) return;
      const item = queue[position.current];
      if (!item) { position.current = 0; stop(); return; }
      if (!item.node.classList.contains("readerSpeaking")) {
        clearHighlight();
        item.node.classList.add("readerSpeaking");
        const box = item.node.getBoundingClientRect();
        if (box.top < 90 || box.bottom > window.innerHeight - 40) {
          const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          item.node.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
        }
      }
      const speech = new SpeechSynthesisUtterance(item.text);
      const voice = pickVoice();
      if (voice) speech.voice = voice;
      speech.lang = voice?.lang || "en-IN";
      speech.rate = 0.95;
      speech.onend = () => {
        if (run.current !== thisRun) return;
        position.current += 1;
        next();
      };
      speech.onerror = () => { if (run.current === thisRun) stop(); };
      window.speechSynthesis.speak(speech);
    };
    next();
  }, [stop]);

  useEffect(() => {
    if (!canSpeak()) return undefined;
    window.speechSynthesis.getVoices(); // Starts loading voices early.
    window.addEventListener("pagehide", stop);
    return () => { window.removeEventListener("pagehide", stop); stop(); };
  }, [stop]);

  return { playing, play, stop };
}

/* ---------- Verse picture ---------- */

function wrapLines(context, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const trial = line ? `${line} ${word}` : word;
    if (line && context.measureText(trial).width > width) { lines.push(line); line = word; }
    else line = trial;
  }
  return line ? [...lines, line] : lines;
}

async function createVersePicture(post) {
  const serif = '"Playfair Display", Georgia, serif';
  const sans = '"DM Sans", system-ui, sans-serif';
  await Promise.all([document.fonts?.load(`500 60px ${serif}`), document.fonts?.load(`700 28px ${sans}`)]).catch(() => {});

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const context = canvas.getContext("2d");
  context.fillStyle = "#14110e";
  context.fillRect(0, 0, 1080, 1350);
  const glow = context.createRadialGradient(900, 120, 0, 900, 120, 900);
  glow.addColorStop(0, "rgba(184,137,50,.34)");
  glow.addColorStop(1, "rgba(184,137,50,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, 1080, 1350);
  context.strokeStyle = "rgba(216,182,106,.45)";
  context.lineWidth = 2;
  context.strokeRect(48, 48, 984, 1254);

  context.textAlign = "center";
  context.fillStyle = "#d8b66a";
  context.font = `700 26px ${sans}`;
  context.fillText("FAS DAILY DEVOTIONAL", 540, 136);

  // Shrink long passages until they fit between the heading and the reference.
  const verse = `“${post.scripture_text.trim().replace(/\s+/g, " ")}”`;
  let size = 68;
  let lines;
  do {
    size -= 2;
    context.font = `500 ${size}px ${serif}`;
    lines = wrapLines(context, verse, 840);
  } while (lines.length * size * 1.4 > 880 && size > 22);
  const lineHeight = size * 1.4;
  context.fillStyle = "#f7f1e6";
  let y = 640 - (lines.length * lineHeight) / 2 + size;
  for (const line of lines) { context.fillText(line, 540, y); y += lineHeight; }

  context.fillStyle = "#d8b66a";
  context.font = `700 34px ${sans}`;
  context.fillText(post.scripture_reference, 540, 1170);
  context.fillStyle = "rgba(247,241,230,.7)";
  context.font = `500 26px ${sans}`;
  context.fillText("fas-fellowship.org", 540, 1236);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Picture could not be created"))), "image/png"));
}

function VersePicture({ post, onClose }) {
  const [picture, setPicture] = useState(null);
  const [message, setMessage] = useState("");
  const panel = useDialog(onClose);

  useEffect(() => {
    let active = true;
    let url = "";
    createVersePicture(post).then((blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setPicture({ url, file: new File([blob], `${post.slug}-verse.png`, { type: "image/png" }) });
    }).catch(() => active && setMessage("The picture could not be made. Please try again."));
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [post]);

  const canShareFile = picture && navigator.canShare?.({ files: [picture.file] });
  const share = async () => {
    try { await navigator.share({ files: [picture.file], title: post.scripture_reference }); }
    catch (error) { if (error?.name !== "AbortError") setMessage("Sharing did not work. You can save the picture instead."); }
  };

  return (
    <div className="readerOverlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="readerPicture" role="dialog" aria-modal="true" aria-labelledby="reader-picture-title" ref={panel} tabIndex={-1}>
        <div className="readerDialogTop">
          <h2 id="reader-picture-title">Share this verse</h2>
          <button type="button" className="readerClose" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {picture
          ? <img src={picture.url} alt={`Verse picture of ${post.scripture_reference}`} width="1080" height="1350" />
          : !message && <p role="status">Making your picture...</p>}
        {message && <p role="alert">{message}</p>}
        {picture && (
          <div className="readerPictureActions">
            {canShareFile && <button type="button" onClick={share}>Share picture</button>}
            <a href={picture.url} download={picture.file.name}>Save picture</a>
          </div>
        )}
      </div>
    </div>
  );
}

// Escape closes, Tab stays inside, and focus returns to where it was.
function useDialog(onClose) {
  const panel = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    panel.current?.focus({ preventScroll: true });
    const onKey = (event) => {
      if (event.key === "Escape") { close.current(); return; }
      if (event.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll("button, a[href]")];
      if (!items.length) { event.preventDefault(); return; }
      const edge = event.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || (event.shiftKey && document.activeElement === panel.current)) {
        event.preventDefault();
        (event.shiftKey ? items[items.length - 1] : items[0]).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, []);
  return panel;
}

/* ---------- Toolbar ---------- */

const SIZES = ["1", "1.12", "1.25", "1.4"];

export function ReaderToolbar({ post }) {
  const { playing, play, stop } = useListen();
  const [showPicture, setShowPicture] = useState(false);
  const [size, setSize] = useState(() => Math.max(0, SIZES.indexOf(readStored("fas-reader-size"))));
  const closePicture = useCallback(() => setShowPicture(false), []);

  useLayoutEffect(() => {
    document.querySelector(".devotionalArticle")?.style.setProperty("--reader-scale", SIZES[size]);
    writeStored("fas-reader-size", size ? SIZES[size] : "");
  }, [size]);

  return (
    <>
      <div className="readerToolbar" role="group" aria-label="Reading tools">
        {canSpeak() && (
          <button type="button" onClick={playing ? stop : play}>
            {playing ? <Pause size={16} aria-hidden="true" /> : <Headphones size={16} aria-hidden="true" />}
            <span>{playing ? "Pause" : "Listen"}</span>
          </button>
        )}
        <button type="button" onClick={() => setShowPicture(true)}>
          <ImageIcon size={16} aria-hidden="true" /><span>Verse picture</span>
        </button>
        <span className="readerSizes" role="group" aria-label="Text size">
          <button type="button" onClick={() => setSize(size - 1)} disabled={size === 0} aria-label="Smaller text">A−</button>
          <button type="button" onClick={() => setSize(size + 1)} disabled={size === SIZES.length - 1} aria-label="Larger text">A+</button>
        </span>
      </div>
      <p className="readerHint">
        <BookOpen size={14} aria-hidden="true" />
        <span>Tap a <span className="readerHintWord">dotted word</span> for its meaning, or select any other word.</span>
      </p>
      {showPicture && <VersePicture post={post} onClose={closePicture} />}
    </>
  );
}

/* ---------- Word meanings ---------- */

const lookups = new Map();

// Any word outside the FAS list is looked up in the free Wiktionary-based API.
// Only the single word is sent.
async function lookUpWord(word) {
  if (lookups.has(word)) return lookups.get(word);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, { signal: controller.signal });
    if (response.status === 404) { lookups.set(word, null); return null; }
    if (!response.ok) throw new Error(`Dictionary returned ${response.status}`);
    const entries = await response.json();
    const meanings = entries.flatMap((entry) => entry.meanings || []).map((meaning) => {
      const definitions = (meaning.definitions || []).map((item) => item.definition).filter(Boolean);
      // "third-person singular of testify" tells a reader nothing, so prefer real meanings.
      const useful = definitions.filter((text) => !/\b(singular|plural|participle|tense|indicative|form) .*\bof\b/i.test(text));
      return {
        part: meaning.partOfSpeech,
        text: (useful[0] || definitions[0] || "").replace(/^Base \w+ [\w'-]+ — /, ""),
      };
    }).filter((item) => item.text).slice(0, 3);
    const result = meanings.length ? { meanings } : null;
    lookups.set(word, result);
    return result;
  } finally { clearTimeout(timer); }
}

const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1);

function WordCard({ word, rect, onClose }) {
  const entry = findMeaning(word);
  const [state, setState] = useState(entry ? { status: "ready" } : { status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const panel = useDialog(onClose);

  useEffect(() => {
    if (entry) return undefined;
    let active = true;
    setState({ status: "loading" });
    lookUpWord(normaliseWord(word))
      .then((result) => active && setState(result ? { status: "ready", result } : { status: "missing" }))
      .catch(() => active && setState({ status: "error" }));
    return () => { active = false; };
  }, [word, entry, attempt]);

  // Beside the word on larger screens; a bottom sheet on phones (see CSS).
  const left = Math.min(Math.max(16, rect.left + rect.width / 2 - 170), Math.max(16, window.innerWidth - 356));
  // The word itself may have been scrolled out of view, so keep the card on screen.
  const onScreen = (value) => Math.min(Math.max(80, value), window.innerHeight - 80);
  const style = onScreen(rect.bottom) > window.innerHeight * 0.5
    ? { left, bottom: window.innerHeight - onScreen(rect.top) + 10 }
    : { left, top: onScreen(rect.bottom) + 10 };

  return (
    <div className="readerCardLayer" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="readerCard" style={style} role="dialog" aria-modal="true" aria-labelledby="reader-card-title" ref={panel} tabIndex={-1}>
        <div className="readerDialogTop">
          <h2 id="reader-card-title">{entry?.title || capitalise(word)}</h2>
          <button type="button" className="readerClose" onClick={onClose} aria-label="Close meaning"><X size={18} /></button>
        </div>
        {entry && <p>{entry.meaning}</p>}
        {entry?.telugu && <p className="readerCardTelugu" lang="te">{entry.telugu}</p>}
        {state.status === "loading" && <p role="status">Finding the meaning...</p>}
        {state.status === "missing" && <p role="status">We could not find a meaning for this word.</p>}
        {state.status === "error" && (
          <>
            <p role="alert">The dictionary did not respond. Check your connection and try again.</p>
            <button type="button" className="readerRetry" onClick={() => setAttempt(attempt + 1)}>Try again</button>
          </>
        )}
        {state.result && (
          <>
            <ul>{state.result.meanings.map((item, index) => <li key={index}><em>{item.part}</em> {item.text}</li>)}</ul>
            <a className="readerCardSource" href={`https://en.wiktionary.org/wiki/${encodeURIComponent(normaliseWord(word))}`} target="_blank" rel="noopener noreferrer">From Wiktionary, CC BY-SA</a>
          </>
        )}
      </div>
    </div>
  );
}

export function WordMeanings() {
  const [card, setCard] = useState(null);
  const [selected, setSelected] = useState(null);
  const close = useCallback(() => setCard(null), []);

  useEffect(() => {
    const open = (node) => {
      const rect = node.getBoundingClientRect();
      window.getSelection()?.removeAllRanges();
      setSelected(null);
      setCard({ word: node.dataset.readerWord, rect });
    };
    const onClick = (event) => {
      const node = event.target.closest?.("[data-reader-word]");
      if (node) open(node);
    };
    const onKey = (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const node = event.target.closest?.("[data-reader-word]");
      if (node) { event.preventDefault(); open(node); }
    };
    let timer = 0;
    const onSelect = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const selection = window.getSelection();
        const word = selection?.toString().trim().replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "") || "";
        const node = selection?.anchorNode?.parentElement;
        const inside = node?.closest(".devotionalScripture, .devotionalImpact, .devotionalBody") && !node.closest(".readerNotes");
        if (!inside || !/^[A-Za-z]{2,}(?:[-’'][A-Za-z]+)*$/.test(word)) { setSelected(null); return; }
        setSelected({ word, rect: selection.getRangeAt(0).getBoundingClientRect() });
      }, 220);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    document.addEventListener("selectionchange", onSelect);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("selectionchange", onSelect);
    };
  }, []);

  return (
    <>
      {selected && !card && (
        <button type="button" className="readerLookup"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => { setCard(selected); setSelected(null); window.getSelection()?.removeAllRanges(); }}>
          <BookOpen size={16} aria-hidden="true" /> Meaning of “{selected.word}”
        </button>
      )}
      {card && <WordCard key={card.word} word={card.word} rect={card.rect} onClose={close} />}
    </>
  );
}
