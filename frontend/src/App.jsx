import { Fragment, useEffect, useRef, useState } from "react";
const API_BASE = import.meta.env.VITE_API_BASE_URL || "https://fas-backend-eta.vercel.app";

// Keep fresh content for 24h and allow up to 7 days of stale content during backend cold starts.
const CONTENT_STALE_TTL = 7 * 24 * 60 * 60 * 1000;

function readContentCache(key) {
  try {
    const raw = localStorage.getItem(`fas-content-cache:${key}`);
    if (!raw) return null;

    const cached = JSON.parse(raw);
    if (!cached || !cached.data || Date.now() - cached.timestamp > CONTENT_STALE_TTL) {
      return null;
    }

    return cached.data;
  } catch {
    return null;
  }
}

function writeContentCache(key, data) {
  try {
    localStorage.setItem(
      `fas-content-cache:${key}`,
      JSON.stringify({ data, timestamp: Date.now() })
    );
  } catch {
    // Ignore storage quota/privacy errors.
  }
}

async function fetchJsonWithRetry(path, attempts = 3, cacheKey = null) {
  // Keep startup resilient without flooding a cold backend with duplicate calls.
  const maxAttempts = Math.min(Math.max(Number(attempts) || 1, 1), 3);
  let lastError;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    // The deadline covers both response headers and JSON body parsing.
    const requestTimeout = window.setTimeout(() => controller.abort(), 9000);
    let shouldRetry = false;

    try {
      const response = await fetch(path, {
        cache: "no-store",
        signal: controller.signal,
      });

      if (!response.ok) {
        const error = new Error(`Request failed: ${response.status}`);
        error.status = response.status;
        throw error;
      }

      const data = await response.json();
      if (cacheKey) writeContentCache(cacheKey, data);
      return data;
    } catch (error) {
      lastError = error;

      // Do not retry permanent client errors such as 400, 401, 403, or 404.
      const isRetryableStatus =
        !error.status ||
        error.status === 408 ||
        error.status === 429 ||
        error.status >= 500;

      shouldRetry = isRetryableStatus && attempt < maxAttempts - 1;
    } finally {
      window.clearTimeout(requestTimeout);
    }

    if (!shouldRetry) break;

    // Wait only after the previous request's timeout has been cleared.
    const retryDelay = Math.min(700 * Math.pow(2, attempt), 2800);
    await new Promise((resolve) => window.setTimeout(resolve, retryDelay));
  }

  throw lastError || new Error("Request failed");
}
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  CalendarDays,
  Clock3,
  Instagram,
  Mail,
  MapPin,
  Menu,
  Moon,
  Play,
  Quote,
  Share2,
  Heart,
  MessageCircle,
  Sparkles,
  Send,
  UserRound,
  Sun,
  Users,
  Youtube,
  X
} from "lucide-react";

const fallback = {
  organization_name: "Faith Alone Saves",
  tagline: "LOVE IN FELLOWSHIP & TRUTH",
  hero_title: "Growing together in Christ.",
  hero_intro:
    "Equipping campus students to grow in God's Word, use their spiritual gifts, and selflessly impact their campuses.",
  vision:
    "To equip campus students wholistically - grounding them in God's Word, helping them worship and exercise their spiritual gifts, and inspiring them to selflessly expand God's Kingdom.",
  mission:
    "Connecting students through online meetings, in-person gatherings, and retreats; nurturing them wholistically through God's Word and mentorship; and creating opportunities for them to use their spiritual gifts to lead, serve, and selflessly impact their campuses.",
  tuesday_time: "Every Tuesday - 7:00 PM",
  whatsapp_url: "",
  instagram_url: "",
  youtube_url: "",
  email: ""
};

const RELATED_STOP_WORDS = new Set(["about","after","again","also","been","being","between","could","does","each","from","have","here","into","just","more","most","only","other","over","same","some","such","than","that","their","them","then","there","these","they","this","those","through","under","very","what","when","where","which","while","with","would","your","you","the","and","for","are","was","were","but","not","our","his","her","him","who","why","how","can","all","any","its","out","unto","god","lord"]);
const devotionalTokens = (value = "") => new Set(String(value).toLowerCase().match(/[a-z0-9]{3,}/g)?.filter((word) => !RELATED_STOP_WORDS.has(word)) || []);
const devotionalBook = (reference = "") => String(reference).toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim().replace(/\s+/g, " ").replace(/^\d+ /, "");
const selectRelatedDevotionals = (source, items, limit = 6) => items
  .filter((item) => item?.slug && item?.title && item.slug !== source?.slug)
  .map((item, index) => {
    const sourceTitle = devotionalTokens(source?.title || "");
    const itemTitle = devotionalTokens(item.title);
    const sourceContent = devotionalTokens([source?.impact_line, source?.reflection || source?.content || ""].join(" "));
    const itemContent = devotionalTokens([item.title, item.impact_line, item.reflection || item.content || ""].join(" "));
    const titleOverlap = [...sourceTitle].filter((word) => itemTitle.has(word)).length;
    const contentOverlap = [...sourceContent].filter((word) => itemContent.has(word)).length;
    const sourceBook = devotionalBook(source?.scripture_reference);
    const itemBook = devotionalBook(item.scripture_reference);
    const score = titleOverlap * 8 + contentOverlap + (sourceBook && sourceBook === itemBook ? 12 : 0);
    return { item, index, score, date: new Date(item.date || 0).getTime() || 0 };
  })
  .sort((a, b) => { const sourceDate = new Date(source?.date || 0).getTime() || 0; return b.score - a.score || Math.abs(a.date - sourceDate) - Math.abs(b.date - sourceDate) || a.index - b.index; })
  .slice(0, limit)
  .map(({ item }) => item);

const selectRelatedBlogPosts = (source, items, limit = 3) => items
  .filter((item) => item?.slug && item?.title && item.slug !== source?.slug)
  .map((item, index) => {
    const sourceTitle = devotionalTokens(source?.title || "");
    const itemTitle = devotionalTokens(item.title);
    const sourceContent = devotionalTokens([source?.excerpt, source?.impact_line, source?.reflection || source?.content || ""].join(" "));
    const itemContent = devotionalTokens([item.title, item.excerpt, item.content || ""].join(" "));
    const titleOverlap = [...sourceTitle].filter((word) => itemTitle.has(word)).length;
    const contentOverlap = [...sourceContent].filter((word) => itemContent.has(word)).length;
    const sourceCategory = devotionalTokens(source?.category || "");
    const itemCategory = devotionalTokens(item?.category || "");
    const categoryOverlap = [...sourceCategory].filter((word) => itemCategory.has(word)).length;
    return { item, index, score: titleOverlap * 8 + contentOverlap + categoryOverlap * 3 };
  })
  .filter(({ score }) => score > 0)
  .sort((a, b) => b.score - a.score || a.index - b.index)
  .slice(0, limit)
  .map(({ item }) => item);

function getVideoWatchUrl(rawUrl = "") {
  const value = String(rawUrl || "").trim();
  if (!value) return "";

  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

    if (host === "youtu.be") {
      const videoId = parsed.pathname.split("/").filter(Boolean)[0];
      return videoId ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}` : value;
    }

    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      const segments = parsed.pathname.split("/").filter(Boolean);
      const videoId =
        parsed.searchParams.get("v") ||
        (["shorts", "embed", "live"].includes(segments[0]) ? segments[1] : "");

      return videoId
        ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
        : value;
    }
  } catch {
    return value;
  }

  return value;
}

function getTeluguScriptureReference(reference = "") {
  const value = String(reference || "").trim();
  const bookMap = [
    ["1 John", "1 యోహాను"],
    ["2 John", "2 యోహాను"],
    ["3 John", "3 యోహాను"],
    ["John", "యోహాను"],
    ["1 Peter", "1 పేతురు"],
    ["2 Peter", "2 పేతురు"],
    ["1 Corinthians", "1 కొరింథీయులకు"],
    ["2 Corinthians", "2 కొరింథీయులకు"],
    ["1 Thessalonians", "1 థెస్సలొనీకయులకు"],
    ["2 Thessalonians", "2 థెస్సలొనీకయులకు"],
    ["1 Timothy", "1 తిమోతికి"],
    ["2 Timothy", "2 తిమోతికి"],
    ["Psalms", "కీర్తనలు"],
    ["Proverbs", "సామెతలు"],
    ["Isaiah", "యెషయా"],
    ["Jeremiah", "యిర్మీయా"],
    ["Ezekiel", "యెహెజ్కేలు"],
    ["Matthew", "మత్తయి"],
    ["Mark", "మార్కు"],
    ["Luke", "లూకా"],
    ["Acts", "అపొస్తలుల కార్యములు"],
    ["Romans", "రోమీయులకు"],
    ["Galatians", "గలతీయులకు"],
    ["Ephesians", "ఎఫెసీయులకు"],
    ["Philippians", "ఫిలిప్పీయులకు"],
    ["Colossians", "కొలొస్సయులకు"],
    ["Hebrews", "హెబ్రీయులకు"],
    ["James", "యాకోబు"],
    ["Jude", "యూదా"],
    ["Revelation", "ప్రకటన గ్రంథము"],
  ];

  for (const [englishBook, teluguBook] of bookMap) {
    if (value.toLowerCase().startsWith(englishBook.toLowerCase())) {
      return teluguBook + value.slice(englishBook.length);
    }
  }

  return value;
}

function getCleanTeluguScriptureText(text = "", reference = "") {
  const value = String(text || "").trim();
  const teluguReference = getTeluguScriptureReference(reference);
  if (!value || !teluguReference) return value;

  const variants = [
    teluguReference,
    teluguReference.replace(/-/g, "–"),
    teluguReference.replace(/–/g, "-"),
  ];

  for (const variant of variants) {
    if (value.endsWith(variant)) {
      return value.slice(0, -variant.length).replace(/[\s“”"'‘’—–.,，。]+$/u, "").trim();
    }
  }

  return value;
}

async function shareEbook(ebook) {
  if (!ebook) return;

  // Share a designed FAS book card together with the library destination.
  // The link always leads to the eBook section, never directly to the PDF.
  const libraryUrl = new URL("/ebooks/#ebook-collection", window.location.origin);
  const bookTitle = String(ebook.title || "A FAS Christian eBook").replace(/\s+/g, " ").trim();
  const author = String(ebook.author || "Faith Alone Saves").replace(/\s+/g, " ").trim();
  const category = String(ebook.category || "Christian reading").replace(/[-_]+/g, " ").toUpperCase();

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  let shareCardFile = null;

  if (ctx) {
    try {
      if (document.fonts?.load) {
        await Promise.all([
          document.fonts.load('700 68px "Playfair Display"'),
          document.fonts.load('500 32px "DM Sans"'),
          document.fonts.load('700 20px "DM Sans"')
        ]);
      }
    } catch {
      // Use graceful serif and sans-serif fallbacks if web fonts are unavailable.
    }

    const W = canvas.width;
    const H = canvas.height;
    const margin = 86;
    const contentWidth = W - margin * 2;
    const roundedRect = (x, y, w, h, radius) => {
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, radius);
      else {
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.closePath();
      }
      ctx.closePath();
    };
    const wrapText = (value, font, maxWidth, maxLines = 4) => {
      ctx.font = font;
      const words = String(value || "").split(/\s+/).filter(Boolean);
      const lines = [];
      let line = "";
      for (const word of words) {
        const candidate = line ? line + " " + word : word;
        if (line && ctx.measureText(candidate).width > maxWidth) {
          lines.push(line);
          line = word;
        } else line = candidate;
      }
      if (line) lines.push(line);
      if (lines.length > maxLines) {
        lines.length = maxLines;
        let last = lines[maxLines - 1];
        while (last.length && ctx.measureText(last + "…").width > maxWidth) last = last.slice(0, -1);
        lines[maxLines - 1] = last.trimEnd() + "…";
      }
      return lines;
    };
    const tracked = (value, x, y, spacing) => {
      const previousAlign = ctx.textAlign;
      let cursor = x;

      // Draw each glyph from a consistent left edge. The caller supplies the
      // phrase's measured starting position, so the complete line stays centered.
      ctx.textAlign = "left";
      for (const character of String(value || "")) {
        ctx.fillText(character, cursor, y);
        cursor += ctx.measureText(character).width + spacing;
      }
      ctx.textAlign = previousAlign;
    };

    // Deep charcoal-green editorial background and a double champagne frame.
    ctx.fillStyle = "#080b0a";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#121713";
    roundedRect(28, 28, W - 56, H - 56, 26);
    ctx.fill();
    ctx.strokeStyle = "#b99758";
    ctx.lineWidth = 2;
    roundedRect(28, 28, W - 56, H - 56, 26);
    ctx.stroke();
    ctx.strokeStyle = "rgba(198,161,92,.28)";
    ctx.lineWidth = 1;
    roundedRect(46, 46, W - 92, H - 92, 19);
    ctx.stroke();

    // Restrained library masthead.
    ctx.fillStyle = "#c6a15c";
    roundedRect(margin, 112, 72, 6, 3);
    ctx.fill();
    ctx.fillStyle = "#e5d0a0";
    ctx.font = '700 20px "DM Sans", Arial, sans-serif';
    tracked("FAS  /  E-BOOK COLLECTION", margin, 166, 3.2);
    ctx.textAlign = "right";
    ctx.fillStyle = "#b5aa92";
    ctx.font = '500 17px "DM Sans", Arial, sans-serif';
    ctx.fillText("LOVE IN FELLOWSHIP & TRUTH", W - margin, 166);
    ctx.textAlign = "left";

    // A subtle framed book-cover panel makes the shared artwork feel like a publication.
    const panelX = margin;
    const panelY = 226;
    const panelW = contentWidth;
    const panelH = 590;
    ctx.fillStyle = "#1b211d";
    roundedRect(panelX, panelY, panelW, panelH, 20);
    ctx.fill();
    ctx.strokeStyle = "rgba(198,161,92,.62)";
    ctx.lineWidth = 1.5;
    roundedRect(panelX, panelY, panelW, panelH, 20);
    ctx.stroke();

    ctx.fillStyle = "#c6a15c";
    ctx.font = '700 17px "DM Sans", Arial, sans-serif';
    tracked(category.slice(0, 42), panelX + 58, panelY + 82, 2.5);

    ctx.fillStyle = "#f3eee3";
    ctx.font = '700 76px "Playfair Display", Georgia, serif';
    ctx.fillText("FAS", panelX + 58, panelY + 190);
    ctx.fillStyle = "#b99758";
    roundedRect(panelX + 58, panelY + 228, 100, 5, 3);
    ctx.fill();

    let titleSize = 62;
    let titleFont = "";
    let titleLines = [];
    while (titleSize >= 42) {
      titleFont = '700 ' + titleSize + 'px "Playfair Display", Georgia, serif';
      titleLines = wrapText(bookTitle, titleFont, panelW - 116, 4);
      if (titleLines.every(line => {
        ctx.font = titleFont;
        return ctx.measureText(line).width <= panelW - 116;
      })) break;
      titleSize -= 4;
    }
    const lineHeight = Math.round(titleSize * 1.15);
    const titleStartY = panelY + 340;
    ctx.font = titleFont;
    ctx.fillStyle = "#fffaf0";
    titleLines.forEach((line, index) => ctx.fillText(line, panelX + 58, titleStartY + index * lineHeight));

    ctx.fillStyle = "#b5aa92";
    ctx.font = '500 25px "DM Sans", Arial, sans-serif';
    ctx.fillText("BY  " + author.slice(0, 58), panelX + 58, panelY + panelH - 64);

    // Publisher signature and invitation.
    ctx.strokeStyle = "rgba(198,161,92,.52)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(margin, 884);
    ctx.lineTo(W - margin, 884);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#e5d0a0";
    ctx.font = '700 18px "DM Sans", Arial, sans-serif';
    const footerMotto = "FAITH  ·  FELLOWSHIP  ·  TRUTH";
    ctx.font = '700 18px "DM Sans", Arial, sans-serif';
    const footerMottoWidth = ctx.measureText(footerMotto).width + (footerMotto.length - 1) * 1.5;
    tracked(footerMotto, (W - footerMottoWidth) / 2, 934, 1.5);
    ctx.fillStyle = "#fffaf0";
    ctx.font = '600 25px "Playfair Display", Georgia, serif';
    ctx.fillText("Explore the FAS eBook Library", W / 2, 982);
    ctx.fillStyle = "#c6a15c";
    ctx.font = '500 18px "DM Sans", Arial, sans-serif';
    ctx.fillText("fas-fellowship.org", W / 2, 1020);
    ctx.textAlign = "left";

    try {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (blob) {
        shareCardFile = new File(
          [blob],
          "fas-ebook-" + String(ebook.id || "book") + ".png",
          { type: "image/png" }
        );
      }
    } catch {
      shareCardFile = null;
    }
  }

  const title = bookTitle + " | FAS eBook Library";
  const shareText = [
    "FAS E-BOOK LIBRARY",
    bookTitle,
    "By " + author,
    "Explore the book and read it in the FAS library:",
    libraryUrl.href
  ].join("\n");
  const shareData = {
    title,
    text: shareText,
    ...(shareCardFile ? { files: [shareCardFile] } : {})
  };

  if (typeof navigator.share === "function") {
    try {
      if (shareCardFile && navigator.canShare?.({ files: [shareCardFile] })) {
        await navigator.share(shareData);
      } else {
        await navigator.share({ title, text: shareText });
      }
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(libraryUrl.href);
      window.alert("FAS eBook library link copied. You can now paste and share it.");
      return;
    }
  } catch {
    // Use the manual copy fallback below when clipboard permission is denied.
  }

  window.prompt("Copy the FAS eBook library link to share it:", libraryUrl.href);
}

async function shareSermon(sermon) {
  if (!sermon) return;
  const libraryUrl = new URL("/study-resources/#study-pdfs", window.location.origin);
  const title = String(sermon.title || "FAS sermon resource").replace(/\\s+/g, " ").trim();
  const author = String(sermon.speaker || "Faith Alone Saves").replace(/\\s+/g, " ").trim();
  const shareTitle = title + " | FAS Study Resources";
  const shareText = ["FAS SERMON RESOURCE", title, "By " + author, "Explore this teaching resource in the FAS Study Resources library:", libraryUrl.href].join("\\n");
  if (typeof navigator.share === "function") {
    try { await navigator.share({ title: shareTitle, text: shareText }); return; }
    catch (error) { if (error?.name === "AbortError") return; }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(libraryUrl.href);
      window.alert("FAS Study Resources link copied. You can now paste and share it.");
      return;
    }
  } catch { /* Use the manual copy fallback below. */ }
  window.prompt("Copy the FAS Study Resources link to share it:", libraryUrl.href);
}

function scrollToSection(id) {
  const element = document.getElementById(id);
  if (!element) return false;

  const getTargetTop = () => {
    const header = document.querySelector(".navbar");
    const headerHeight = header?.getBoundingClientRect().height || 82;
    const extraOffset = window.innerWidth <= 850 ? 12 : 16;
    return Math.max(
      0,
      window.scrollY + element.getBoundingClientRect().top - headerHeight - extraOffset
    );
  };

  const scrollToTarget = (behavior = "smooth") => {
    window.scrollTo({ top: getTargetTop(), behavior });
  };

  // Scroll after the current layout pass and keep correcting briefly while
  // images/sliders above the target finish settling. This prevents the CTA
  // from stopping at the Highlights & Updates section on mobile.
  const correctionDelays = [0, 120, 300, 600, 1000, 1500];

  correctionDelays.forEach((delay) => {
    window.setTimeout(() => {
      if (document.getElementById(id) !== element) return;
      window.scrollTo({
        top: getTargetTop(),
        behavior: delay === 0 ? "smooth" : "auto",
      });
    }, delay);
  });

  return true;
}

function parseEventTimeRange(timeText = "") {
  const matches = [...String(timeText).matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/gi)];
  if (!matches.length) return null;

  const toMinutes = (match) => {
    let hour = Number(match[1]);
    const minute = Number(match[2] || 0);
    const meridiem = match[3].toLowerCase();
    if (hour === 12) hour = 0;
    if (meridiem === "pm") hour += 12;
    return hour * 60 + minute;
  };

  return {
    start: toMinutes(matches[0]),
    end: matches[1] ? toMinutes(matches[1]) : null
  };
}

function DevotionalNavigation({ previous, next, placement = "top" }) {
  const navItemStyle = {
    height: 44,
    minHeight: 44,
    maxHeight: 44,
    padding: "5px 8px",
    gap: 7,
    borderRadius: 10,
    boxSizing: "border-box",
    overflow: "hidden"
  };
  const arrowStyle = {
    width: 23,
    minWidth: 23,
    height: 23,
    minHeight: 23,
    flex: "0 0 23px",
    display: "grid",
    placeItems: "center",
    borderRadius: "50%"
  };
  const copyStyle = {
    display: "flex",
    flex: "1 1 auto",
    flexDirection: "column",
    justifyContent: "center",
    gap: 2,
    minWidth: 0,
    overflow: "hidden"
  };
  const labelStyle = {
    display: "block",
    fontSize: 7,
    lineHeight: 1.1,
    letterSpacing: ".1em",
    fontWeight: 800,
    whiteSpace: "nowrap"
  };
  const titleStyle = {
    display: "block",
    fontSize: 10,
    lineHeight: 1.2,
    fontWeight: 650,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap"
  };
  const disabledStyle = { ...navItemStyle, opacity: 0.42, cursor: "default" };

  return (
    <nav
      className={`devotionalNavigation devotionalNavigation--${placement}`}
      aria-label="Browse devotionals"
      style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 7, width: "100%", maxWidth: 680, margin: placement === "top" ? "14px auto 18px" : "22px auto 18px", padding: 0 }}
    >
      {previous ? (
        <a
          className="devotionalNavItem devotionalNavItem--previous"
          href={`/devotionals/${encodeURIComponent(previous.slug)}`}
          aria-label={`Read previous devotional: ${previous.title}`}
          title={previous.title}
          style={navItemStyle}
        >
          <span className="devotionalNavArrow" style={arrowStyle}><ArrowLeft size={14} strokeWidth={1.8} /></span>
          <span className="devotionalNavCopy" style={copyStyle}>
            <small style={labelStyle}>PREVIOUS</small>
            <strong style={titleStyle}>{previous.title}</strong>
          </span>
        </a>
      ) : (
        <span className="devotionalNavItem devotionalNavItem--previous isDisabled" aria-disabled="true" style={disabledStyle}>
          <span className="devotionalNavArrow" style={arrowStyle}><ArrowLeft size={14} strokeWidth={1.8} /></span>
          <span className="devotionalNavCopy" style={copyStyle}>
            <small style={labelStyle}>PREVIOUS</small>
            <strong style={titleStyle}>No older devotional</strong>
          </span>
        </span>
      )}

      {next ? (
        <a
          className="devotionalNavItem devotionalNavItem--next"
          href={`/devotionals/${encodeURIComponent(next.slug)}`}
          aria-label={`Read next devotional: ${next.title}`}
          title={next.title}
          style={{ ...navItemStyle, justifyContent: "flex-end", textAlign: "right" }}
        >
          <span className="devotionalNavCopy" style={copyStyle}>
            <small style={labelStyle}>NEXT</small>
            <strong style={titleStyle}>{next.title}</strong>
          </span>
          <span className="devotionalNavArrow" style={arrowStyle}><ArrowRight size={14} strokeWidth={1.8} /></span>
        </a>
      ) : (
        <span className="devotionalNavItem devotionalNavItem--next isDisabled" aria-disabled="true" style={{ ...disabledStyle, justifyContent: "flex-end", textAlign: "right" }}>
          <span className="devotionalNavCopy" style={copyStyle}>
            <small style={labelStyle}>NEXT</small>
            <strong style={titleStyle}>Latest available</strong>
          </span>
          <span className="devotionalNavArrow" style={arrowStyle}><ArrowRight size={14} strokeWidth={1.8} /></span>
        </span>
      )}
    </nav>
  );
}

function getEventSession(event) {
  const speaker = String(event?.speaker_name || "").trim();
  const isDiscussion = !speaker || /^(open\s+)?discussion$/i.test(speaker);
  return isDiscussion
    ? { isDiscussion: true, label: "SESSION FORMAT", value: "Discussion" }
    : { isDiscussion: false, label: "Speaker", value: speaker };
}

function EventSessionDisplay({ event, variant = "card" }) {
  const session = getEventSession(event);
  const Icon = session.isDiscussion ? MessageCircle : UserRound;

  if (variant === "hero") {
    return (
      <div className="heroNextSpeaker">
        <span className="heroNextSpeakerIcon"><Icon size={14} /></span>
        <span><small>{session.label}</small><strong>{session.value}</strong></span>
      </div>
    );
  }

  if (variant === "details") {
    return (
      <div className="eventDetailsSpeaker">
        <span className="eventDetailsSpeakerIcon"><Icon size={17} /></span>
        <span><small>{session.label}</small><strong>{session.value}</strong></span>
      </div>
    );
  }

  return (
    <div className="eventSpeaker">
      <span className="eventSpeakerIcon"><Icon size={14} /></span>
      <span><small>{session.label}</small><strong>{session.value}</strong></span>
    </div>
  );
}

function getNextEvent(events = [], now = new Date()) {
  return events.find((event) => getEventStatus(event, now).key !== "ended") || null;
}

function getEventStatus(event, now = new Date()) {
  if (!event?.date) {
    return { key: "upcoming", label: "UPCOMING", button: "View Event", detail: "" };
  }

  const eventDate = new Date(`${event.date}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate());
  const daysAway = Math.round((target - today) / 86400000);

  if (daysAway < 0) {
    return { key: "ended", label: "EVENT ENDED", button: "Event Ended", detail: "" };
  }

  if (daysAway > 0) {
    const label =
      daysAway === 1
        ? "TOMORROW"
        : daysAway <= 14
          ? `IN ${daysAway} DAYS`
          : target.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();

    return {
      key: "upcoming",
      label,
      button: event.meeting_url ? "Join Google Meet" : "View Event",
      detail: daysAway === 1 ? "Happening tomorrow" : `${daysAway} days to go`
    };
  }

  const range = parseEventTimeRange(event.time);
  if (!range) {
    return {
      key: "today",
      label: "TODAY",
      button: event.meeting_url ? "Join Today" : "View Today",
      detail: "Happening today"
    };
  }

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const endMinutes = range.end ?? range.start + 120;

  if (currentMinutes < range.start) {
    const minutesUntil = range.start - currentMinutes;
    const hours = Math.floor(minutesUntil / 60);
    const minutes = minutesUntil % 60;
    const detail =
      hours > 0
        ? `Starts in ${hours}h${minutes ? ` ${minutes}m` : ""}`
        : `Starts in ${minutes}m`;

    return {
      key: "today",
      label: "TODAY",
      button: event.meeting_url ? "Join Today" : "View Today",
      detail
    };
  }

  if (currentMinutes <= endMinutes) {
    return {
      key: "live",
      label: "LIVE NOW",
      button: event.meeting_url ? "Join Live Now" : "View Event",
      detail: "FAS gathering is live"
    };
  }

  return {
    key: "ended",
    label: "EVENT ENDED",
    button: "Event Ended",
    detail: "Today's gathering has ended"
  };
}


function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromDateKey(dateKey) {
  const [year, month, day] = String(dateKey).split("-").map(Number);
  return new Date(year, month - 1, day);
}

function getCalendarDays(monthDate) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) => {
    const dayNumber = index - startOffset + 1;
    return dayNumber >= 1 && dayNumber <= daysInMonth
      ? new Date(year, month, dayNumber)
      : null;
  });
}

function useAutoCarousel(selector, itemSelector, dependency, interval = 4500) {
  useEffect(() => {
    const carousel = document.querySelector(selector);
    if (!carousel) return;

    const reduceMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    if (reduceMotionQuery.matches) return;

    let timer = null;
    let paused = false;

    const getItems = () => Array.from(carousel.querySelectorAll(itemSelector));

    const slideNext = () => {
      if (paused) return;

      const items = getItems();
      if (items.length <= 1) return;

      const maxScroll = carousel.scrollWidth - carousel.clientWidth;
      if (maxScroll <= 2) return;

      const currentLeft = carousel.scrollLeft;
      const nextItem = items.find(
        (item) => item.offsetLeft > currentLeft + 8
      );

      if (!nextItem || currentLeft >= maxScroll - 10) {
        carousel.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        carousel.scrollTo({
          left: Math.min(nextItem.offsetLeft, maxScroll),
          behavior: "smooth"
        });
      }
    };

    const startTimer = () => {
      window.clearInterval(timer);
      timer = window.setInterval(slideNext, interval);
    };

    const pause = () => {
      paused = true;
      window.clearInterval(timer);
    };

    const resume = () => {
      paused = false;
      startTimer();
    };

    carousel.addEventListener("mouseenter", pause);
    carousel.addEventListener("mouseleave", resume);
    carousel.addEventListener("touchstart", pause, { passive: true });
    carousel.addEventListener("touchend", resume, { passive: true });
    carousel.addEventListener("focusin", pause);
    carousel.addEventListener("focusout", resume);

    startTimer();

    return () => {
      window.clearInterval(timer);
      carousel.removeEventListener("mouseenter", pause);
      carousel.removeEventListener("mouseleave", resume);
      carousel.removeEventListener("touchstart", pause);
      carousel.removeEventListener("touchend", resume);
      carousel.removeEventListener("focusin", pause);
      carousel.removeEventListener("focusout", resume);
    };
  }, [selector, itemSelector, dependency, interval]);
}


function EbookReader({ ebook, onClose }) {
  const readerRef = useRef(null);
  const canvasRef = useRef(null);
  const touchStartRef = useRef(null);
  const pinchStartRef = useRef(null);
  const pinchDistanceRef = useRef(0);
  const renderTaskRef = useRef(null);
  const loadingTaskRef = useRef(null);
  const pageWidthRef = useRef({ pdf: null, width: 0 });
  const [pdf, setPdf] = useState(null);
  const [currentPage, setCurrentPage] = useState(() => {
    try {
      const saved = Number(
        localStorage.getItem(`fas-ebook-page:${ebook.id}`) || 1
      );
      return Number.isFinite(saved) && saved > 0 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const [scale, setScale] = useState(1.05);
  const [fitPageMode, setFitPageMode] = useState(true);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenControlsVisible, setFullscreenControlsVisible] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    try {
      return localStorage.getItem("fas-ebook-reader-theme") === "dark";
    } catch {
      return false;
    }
  });

  // Use one width scale for the entire document. PDFs can mix page sizes;
  // fitting each page independently makes the reader visibly jump on turns.
  const getStableFitScale = async (availableWidth) => {
    if (!pdf) return scale;
    if (pageWidthRef.current.pdf !== pdf || !pageWidthRef.current.width) {
      let widestPage = 0;
      let tallestPage = 0;
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1 });
        widestPage = Math.max(widestPage, viewport.width);
        tallestPage = Math.max(tallestPage, viewport.height);
      }
      pageWidthRef.current = { pdf, width: widestPage, height: tallestPage };
    }
    return availableWidth / pageWidthRef.current.width;
  };

  // Immersive mobile reading prioritizes the full available screen height.
  // The page may extend beyond the phone width, where native horizontal
  // panning remains available, instead of leaving a large unused area below.
  const getFullscreenFitScale = async (availableHeight) => {
    if (!pdf) return scale;
    if (pageWidthRef.current.pdf !== pdf || !pageWidthRef.current.height) {
      await getStableFitScale(Math.max(240, readerRef.current?.querySelector(".ebookReaderStage")?.clientWidth || 240));
    }
    return availableHeight / pageWidthRef.current.height;
  };

  useEffect(() => {
    try {
      localStorage.setItem("fas-ebook-reader-theme", isDarkMode ? "dark" : "light");
    } catch {
      // Reader theme still works when storage is unavailable.
    }
  }, [isDarkMode]);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError("");

    (async () => {
      try {
        // Load PDF.js only when the eBook reader is opened so it does not
        // inflate the initial JavaScript bundle for normal visitors.
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url
        ).toString();

        if (cancelled) return;

        const loadingTask = pdfjsLib.getDocument({
          url: ebook.ebook_file_url,
          withCredentials: false,
        });
        loadingTaskRef.current = loadingTask;

        const documentProxy = await loadingTask.promise;

        if (cancelled) {
          await documentProxy.destroy();
          return;
        }

        setPdf(documentProxy);
        setCurrentPage((page) =>
          Math.min(Math.max(page, 1), documentProxy.numPages)
        );
        setLoading(false);
      } catch (loadError) {
        if (cancelled) return;
        console.error("FAS eBook reader error:", loadError);
        setError(
          "This PDF could not be loaded in the interactive reader (the file host may restrict embedded access). Use Open PDF below to read it directly."
        );
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      loadingTaskRef.current?.destroy();
      loadingTaskRef.current = null;
    };
  }, [ebook.id, ebook.ebook_file_url]);

  useEffect(() => {
    let cancelled = false;

    // Keep the same page scale while navigating mixed-size PDF documents.
    const keepPageInView = async () => {
      if (fitPageMode && pdf && !isFullscreen) {
        try {
          const stage = readerRef.current?.querySelector(".ebookReaderStage");
          if (!stage) return;
          const availableWidth = Math.max(240, stage.clientWidth - 24);
          const targetScale = await getStableFitScale(availableWidth);
          if (cancelled) return;
          setScale(Math.max(0.25, Math.min(3, Number(targetScale.toFixed(3)))));
        } catch (pageFitError) {
          console.error("FAS eBook page fit error:", pageFitError);
        }
      }

      // Always start each page at its left edge. Centering a page whose
      // rendered width exceeds the phone viewport clips both sides.
      requestAnimationFrame(() => {
        const scene = readerRef.current?.querySelector(".ebookReaderBookScene");
        if (scene) scene.scrollLeft = 0;
        const stage = readerRef.current?.querySelector(".ebookReaderStage");
        if (stage) stage.scrollLeft = 0;
      });
    };

    keepPageInView();
    return () => { cancelled = true; };
  }, [isFullscreen, fitPageMode, pdf]);

  useEffect(() => {
    if (!pdf || !canvasRef.current) return;

    let cancelled = false;
    setRendering(true);

    const renderPage = async () => {
      try {
        renderTaskRef.current?.cancel();

        const page = await pdf.getPage(currentPage);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        // Cap backing-store resolution on dense mobile screens. CSS dimensions
        // stay exact while this prevents oversized canvases and memory spikes.
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");
        canvas.style.transform = "scale(1)";
        canvas.style.transformOrigin = "center center";

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        // Preserve exact PDF.js CSS-pixel dimensions so fullscreen zoom can
        // grow beyond the viewport and use the stage scroll area.
        canvas.style.setProperty("width", `${Math.floor(viewport.width)}px`, "important");
        canvas.style.setProperty("height", `${Math.floor(viewport.height)}px`, "important");
        canvas.style.setProperty("max-width", "none", "important");
        canvas.style.setProperty("max-height", "none", "important");

        renderTaskRef.current = page.render({
          canvasContext: context,
          viewport,
          transform:
            outputScale !== 1
              ? [outputScale, 0, 0, outputScale, 0, 0]
              : null,
        });

        await renderTaskRef.current.promise;

        if (!cancelled) {
          // A newly rendered PDF page should always begin at the left edge in
          // immersive mode; otherwise the previous page's horizontal offset
          // can make the next page appear incorrectly cropped.
          if (isFullscreen) {
            const stage = readerRef.current?.querySelector(".ebookReaderStage");
            if (stage) stage.scrollLeft = 0;
          }
          try {
            localStorage.setItem(
              `fas-ebook-page:${ebook.id}`,
              String(currentPage)
            );
          } catch {
            // Ignore localStorage errors.
          }
        }
      } catch (renderError) {
        if (renderError?.name !== "RenderingCancelledException" && !cancelled) {
          console.error("FAS eBook page render error:", renderError);
          setError("We could not render this page. Please try another zoom level.");
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
    };
  }, [pdf, currentPage, scale, ebook.id]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (document.fullscreenElement) {
          document.exitFullscreen?.();
        } else {
          onClose();
        }
      }

      if (event.key === "ArrowLeft") {
        setCurrentPage((page) => Math.max(1, page - 1));
      }

      if (event.key === "ArrowRight") {
        setCurrentPage((page) => Math.min(pdf?.numPages || page, page + 1));
      }

      if (event.key === "+" || event.key === "=") {
        setScale((value) => Math.min(2, Number((value + 0.1).toFixed(2))));
      }

      if (event.key === "-") {
        setScale((value) => Math.max(0.65, Number((value - 0.1).toFixed(2))));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, pdf]);

  useEffect(() => {
    const handleFullscreen = () => {
      const active = document.fullscreenElement === readerRef.current;
      setIsFullscreen(active);
      setFullscreenControlsVisible(!active);
      if (!active) setFitPageMode(true);
      if (active) {
        // Re-measure after the browser has applied fullscreen dimensions.
        // A scale calculated in the smaller modal can otherwise leave the page
        // looking undersized in the much taller fullscreen viewport.
        requestAnimationFrame(() => {
          requestAnimationFrame(async () => {
            const stage = readerRef.current?.querySelector(".ebookReaderStage");
            const scene = readerRef.current?.querySelector(".ebookReaderBookScene");
            if (stage) {
              stage.scrollTop = 0;
              stage.scrollLeft = 0;
            }
            if (scene) {
              scene.scrollTop = 0;
              scene.scrollLeft = 0;
            }
            if (!pdf || !stage) return;
            try {
              const availableHeight = Math.max(320, stage.clientHeight - 32);
              // Fill the phone's usable height in immersive mode. On portrait
              // PDFs this can create horizontal overflow, which the stage
              // supports with native touch panning.
              const immersiveScale = await getFullscreenFitScale(availableHeight);
              setFitPageMode(false);
              setScale(Math.max(0.25, Math.min(3, Number(immersiveScale.toFixed(3)))));
            } catch (fullscreenFitError) {
              console.error("FAS eBook fullscreen fit error:", fullscreenFitError);
            }
          });
        });
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreen);
    return () => document.removeEventListener("fullscreenchange", handleFullscreen);
  }, [pdf, currentPage]);

  const changePage = (nextPage) => {
    if (!pdf) return;
    setCurrentPage(Math.min(Math.max(nextPage, 1), pdf.numPages));
  };

  const toggleFullscreen = async () => {
    if (!readerRef.current) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen?.();
      } else {
        setFullscreenControlsVisible(false);
        await readerRef.current.requestFullscreen?.();
      }
    } catch (fullscreenError) {
      console.error("FAS eBook fullscreen error:", fullscreenError);
    }
  };

  const applyZoom = (direction) => {
    // Manual zoom takes precedence over fit-page mode; the fullscreen stage
    // remains scrollable when the enlarged page exceeds the viewport.
    setFitPageMode(false);
    setScale((currentScale) => {
      const nextScale = currentScale + direction * 0.1;
      return Math.max(0.25, Math.min(3, Number(nextScale.toFixed(2))));
    });
  };
  const zoomOut = () => applyZoom(-1);
  const zoomIn = () => applyZoom(1);

  const fitPageToView = async () => {
    if (!pdf) return;
    try {
      const stage = readerRef.current?.querySelector(".ebookReaderStage");
      if (!stage) return;
      const availableWidth = Math.max(240, stage.clientWidth - 24);
      // Use the widest page as the shared fit reference, not the current page.
      const nextScale = await getStableFitScale(availableWidth);
      setFitPageMode(true);
      setScale(Math.max(0.25, Math.min(3, Number(nextScale.toFixed(2)))));
    } catch (fitError) {
      console.error("FAS eBook fit-page error:", fitError);
    }
  };

  return (
    <div
      className="ebookReaderOverlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Reading ${ebook.title}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`ebookReader${isDarkMode ? " readerDarkMode" : ""}${isFullscreen ? " isFullscreen" : ""}${fullscreenControlsVisible ? " fullscreenControlsVisible" : ""}`} data-reader-theme={isDarkMode ? "dark" : "light"} ref={readerRef}>
        <header className="ebookReaderHeader">
          <div className="ebookReaderTitle">
            <span className="ebookReaderEyebrow">FAS E-BOOK READER</span>
            <h2>{ebook.title}</h2>
            <span>{ebook.author}</span>
          </div>

          <div className="ebookReaderHeaderActions">
            <a
              href={ebook.ebook_file_url}
              target="_blank"
              rel="noopener noreferrer"
              className="ebookReaderIconButton"
              aria-label="Open original PDF"
              title="Open original PDF"
            >
              <ArrowRight size={18} />
            </a>
            <button
              type="button"
              className="ebookReaderIconButton"
              onClick={() => setIsDarkMode((enabled) => !enabled)}
              aria-label={isDarkMode ? "Switch to light reading mode" : "Switch to dark reading mode"}
              title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              type="button"
              className="ebookReaderIconButton"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? <X size={18} /> : <span aria-hidden="true" style={{ fontSize: 22, lineHeight: 1 }}>⛶</span>}
            </button>
            <button
              type="button"
              className="ebookReaderClose"
              onClick={onClose}
              aria-label="Close reader"
              title="Close reader"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="ebookReaderToolbar">
          <div className="ebookReaderPageControls">
            <button
              type="button"
              onClick={() => changePage(currentPage - 1)}
              disabled={!pdf || currentPage <= 1 || rendering}
              aria-label="Previous page"
            >
              <ArrowLeft size={17} />
            </button>

            <label>
              <span className="srOnly">Page number</span>
              <input
                type="number"
                min="1"
                max={pdf?.numPages || 1}
                value={currentPage}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value)) changePage(value);
                }}
              />
              <span>of {pdf?.numPages || "—"}</span>
            </label>

            <button
              type="button"
              onClick={() => changePage(currentPage + 1)}
              disabled={!pdf || currentPage >= (pdf?.numPages || 1) || rendering}
              aria-label="Next page"
            >
              <ArrowRight size={17} />
            </button>
          </div>

          <div className="ebookReaderZoomControls">
            <button
              type="button"
              onClick={zoomOut}
              disabled={scale <= 0.25}
              aria-label="Zoom out"
            >
              −
            </button>
            <span>{Math.round(scale * 100)}%</span>
            <button
              type="button"
              onClick={zoomIn}
              disabled={scale >= 3}
              aria-label="Zoom in"
            >
              +
            </button>
          </div>

          <div className="ebookReaderUtilityControls">
            <button type="button" className="ebookReaderDownload ebookReaderFitButton" onClick={fitPageToView} disabled={!pdf} aria-label="Fit entire page to screen">Fit page</button>
            <a
              href={ebook.ebook_file_url}
              download
              className="ebookReaderDownload"
              aria-label="Download book"
            >
              Download
            </a>
          </div>
        </div>

        <main
          className="ebookReaderStage"
          onClick={() => {
            // In immersive mode, any tap on the reading page toggles the
            // controls. This makes the hide gesture reliable on touch screens.
            if (isFullscreen) {
              setFullscreenControlsVisible((visible) => !visible);
            }
          }}
          onTouchStart={(event) => {
            if (event.touches.length >= 2) {
              const first = event.touches[0];
              const second = event.touches[1];
              const distance = Math.hypot(
                second.clientX - first.clientX,
                second.clientY - first.clientY
              );
              pinchStartRef.current = { distance, scale };
              pinchDistanceRef.current = distance;
              touchStartRef.current = null;
              return;
            }

            pinchStartRef.current = null;
            if (event.touches.length !== 1) {
              touchStartRef.current = null;
              return;
            }
            const touch = event.touches[0];
            const stage = readerRef.current?.querySelector(".ebookReaderStage");
            touchStartRef.current = {
              x: touch.clientX,
              y: touch.clientY,
              scrollLeft: stage?.scrollLeft || 0,
              scrollWidth: stage?.scrollWidth || 0,
            };
          }}
          onTouchMove={(event) => {
            if (event.touches.length < 2 || !pinchStartRef.current) return;
            event.preventDefault();
            const first = event.touches[0];
            const second = event.touches[1];
            const distance = Math.hypot(
              second.clientX - first.clientX,
              second.clientY - first.clientY
            );
            pinchDistanceRef.current = distance;
            const start = pinchStartRef.current;
            const factor = distance / Math.max(start.distance, 1);
            if (canvasRef.current) {
              const previewScale = Math.max(0.25 / start.scale, Math.min(3 / start.scale, factor));
              canvasRef.current.style.transform = "scale(" + previewScale + ")";
              canvasRef.current.style.transformOrigin = "center center";
            }
          }}
          onTouchEnd={(event) => {
            if (pinchStartRef.current) {
              const start = pinchStartRef.current;
              const distance = pinchDistanceRef.current || start.distance;
              pinchStartRef.current = null;
              pinchDistanceRef.current = 0;
              touchStartRef.current = null;
              if (pdf && !loading && !error) {
                setFitPageMode(false);
                const nextScale = Math.max(
                  0.25,
                  Math.min(3, Number((start.scale * distance / Math.max(start.distance, 1)).toFixed(2)))
                );
                setScale(nextScale);
              }
              return;
            }

            const start = touchStartRef.current;
            touchStartRef.current = null;
            if (!start || !pdf || loading || error) return;
            const touch = event.changedTouches[0];
            if (!touch) return;
            const deltaX = touch.clientX - start.x;
            const deltaY = touch.clientY - start.y;
            // On a zoomed page, swipes pan horizontally until the page edge.
            // A swipe outward from an edge turns the page and retains zoom.
            const stage = readerRef.current?.querySelector(".ebookReaderStage");
            const hasHorizontalOverflow = isFullscreen && stage &&
              Math.max(start.scrollWidth || 0, stage.scrollWidth) > stage.clientWidth + 4;
            if (Math.abs(deltaX) < 32 || Math.abs(deltaX) < Math.abs(deltaY) * 1.15) return;
            if (hasHorizontalOverflow) {
              const maxScrollLeft = Math.max(0, stage.scrollWidth - stage.clientWidth);
              const atLeftEdge = Math.min(start.scrollLeft || 0, stage.scrollLeft) <= 4;
              const atRightEdge = Math.max(start.scrollLeft || 0, stage.scrollLeft) >= maxScrollLeft - 8;
              if (deltaX < 0 && !atRightEdge) return;
              if (deltaX > 0 && !atLeftEdge) return;
            }
            changePage(currentPage + (deltaX < 0 ? 1 : -1));
          }}
        >
          {loading && (
            <div className="ebookReaderState">
              <div className="ebookReaderSpinner" />
              <strong>Preparing your book…</strong>
              <span>Loading the first page.</span>
            </div>
          )}

          {!loading && error && (
            <div className="ebookReaderState ebookReaderError">
              <strong>Reader unavailable</strong>
              <span>{error}</span>
              <a
                href={ebook.ebook_file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="primaryBtn"
              >
                Open PDF
              </a>
            </div>
          )}

          {!loading && !error && (
            <div className="ebookReaderBookScene">
              <div className={`ebookReaderPageSheet ${currentPage > 1 ? "isTurning" : ""}`} key={currentPage}>
                <span className="ebookReaderPageEdge" aria-hidden="true" />
                <div className="ebookReaderCanvasWrap">
                  <canvas
                    ref={canvasRef}
                    className="ebookReaderCanvas"
                    aria-label={`Page ${currentPage} of ${pdf?.numPages || 1}`}
                  />
                </div>
                <span className="ebookReaderPageNumber" aria-hidden="true">{currentPage}</span>
              </div>
            </div>
          )}
        </main>

        <footer className="ebookReaderFooter">
          <span>Use ← → to turn pages</span>
          <span>+ / − to zoom</span>
          {rendering && <span>Rendering page…</span>}
        </footer>
      </div>
    </div>
  );
}

function ImpactCounter({ value, suffix = "", label, index = 0 }) {
  const [count, setCount] = useState(0);
  const counterRef = useRef(null);
  const target = Number(value) || 0;

  useEffect(() => {
    const node = counterRef.current;
    if (!node) return undefined;

    let frameId = 0;
    let delayId = 0;
    let observer;
    let hasAnimated = false;

    const animate = () => {
      if (hasAnimated) return;
      hasAnimated = true;

      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      if (reduceMotion) {
        setCount(target);
        return;
      }

      // Stagger the cards slightly so the whole row feels intentional.
      delayId = window.setTimeout(() => {
        const duration = 2100;
        const startTime = performance.now();
        const tick = (now) => {
          const progress = Math.min((now - startTime) / duration, 1);
          // Smooth ease-out with a clear count-up from zero to the target.
          const eased = 1 - Math.pow(1 - progress, 3);
          setCount(Math.min(target, Math.round(target * eased)));
          if (progress < 1) {
            frameId = window.requestAnimationFrame(tick);
          } else {
            setCount(target);
          }
        };
        frameId = window.requestAnimationFrame(tick);
      }, index * 140);
    };

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.08)) {
          animate();
          observer?.disconnect();
        }
      }, {
        threshold: [0, 0.08, 0.2],
        rootMargin: "0px 0px -4% 0px"
      });
      observer.observe(node);
    } else {
      animate();
    }

    return () => {
      observer?.disconnect();
      window.clearTimeout(delayId);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [target, index]);

  return (
    <div
      className="fasImpactItem"
      ref={counterRef}
      style={{ "--impact-index": index }}
      aria-label={`${label}: ${target}${suffix}`}
    >
      <span className="fasImpactNumber" aria-hidden="true">{count}{suffix}</span>
      <span className="fasImpactLabel">{label}</span>
    </div>
  );
}

function ResourceLibraryPage({ kind, data, darkMode, toggleDarkMode }) {
  const [query, setQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState(null);
  const ebookTrackRef = useRef(null);
  const pdfTrackRef = useRef(null);
  const scrollBooks = (direction) => ebookTrackRef.current?.scrollBy({ left: direction * (ebookTrackRef.current.clientWidth * 0.82), behavior: "smooth" });
  const scrollPdfs = (direction) => pdfTrackRef.current?.scrollBy({ left: direction * (pdfTrackRef.current.clientWidth * 0.82), behavior: "smooth" });
  const title = kind === "ebooks" ? "The eBook Library" : kind === "study" ? "Study Resources" : "Sermons & Teachings";
  const eyebrow = kind === "ebooks" ? "READ · REFLECT · GROW" : kind === "study" ? "SCRIPTURE · STUDY · GROWTH" : "LISTEN · LEARN · LIVE THE WORD";
  const description = kind === "ebooks"
    ? "Explore Christian books and carefully curated reading resources to deepen your walk with Christ."
    : kind === "study"
      ? "Revisit biblical teaching with sermon notes and downloadable study material."
      : "Watch FAS video messages and teachings that encourage a life rooted in Scripture.";
  const matches = (item) => [item.title, item.speaker, item.author, item.category, item.description].join(" ").toLowerCase().includes(query.toLowerCase());
  const videos = (data.videos || []).filter(matches);
  const sermons = (data.sermons || []).filter(matches);
  const ebooks = (data.ebooks || []).filter(matches);
  const showVideos = kind === "sermons";
  const showPdfs = kind === "study";
  const showBooks = kind === "ebooks";
  return (
    <div className={`site resourceLibraryPage ${darkMode ? "resourceLibraryDark" : "resourceLibraryLight"}`}>
      <header className="navbar">
        <a href="/" className="brand" aria-label="Faith Alone Saves home"><img src="/branding/fas-logo.png" alt="Faith Alone Saves" width="1536" height="1024" /></a>
        <div className="navActions">
          <button type="button" className="themeToggle" onClick={toggleDarkMode} aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}>{darkMode ? <Sun size={18} /> : <Moon size={18} />}</button>
          <a href="/" className="textBtn"><ArrowLeft size={16} /> Back to FAS</a>
        </div>
      </header>
      <main className="resourceLibraryMain">
        <div className="resourceLibraryHero">
          <span className="sectionLabel">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
          <div className="resourceLibraryLinks" aria-label="FAS resource collections">
            <a className={kind === "sermons" ? "active" : ""} href="/sermons">Video Teachings</a>
            <a className={kind === "study" ? "active" : ""} href="/study-resources">Sermon notes</a>
            <a className={kind === "ebooks" ? "active" : ""} href="/ebooks">eBooks</a>
          </div>
        </div>
        <div className="resourceLibraryToolbar">
          <label className="resourceSearch"><span className="sr-only">Search resources</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title, speaker, author or topic..." /></label>

        </div>
        {showVideos && <section className="resourceCollection">
          <div className="resourceCollectionHeading"><span className="sectionLabel">WATCH & LISTEN</span><h2>Video teachings</h2><p className="resourceCopyrightNote">Sermon notes and downloadable PDFs are organised separately in <a href="/study-resources">Study Resources</a>.</p></div>
          {videos.length ? <div className="videoGrid">{videos.map((video) => <article className="videoCard" key={video.id}>
            <div className="videoThumbnail">{video.thumbnail_url ? <img src={video.thumbnail_url} alt={video.title} loading="lazy" /> : <div className="videoThumbnailPlaceholder"><span>FAS</span></div>}
              <a href={getVideoWatchUrl(video.video_url)} target="_blank" rel="noopener noreferrer" className="videoPlayButton" aria-label={`Watch ${video.title}`}><Play size={20} fill="currentColor" /></a>
              {video.is_featured && <span className="videoFeaturedLabel">FEATURED</span>}
            </div>
            <div className="videoCardBody"><div className="videoCardTop"><span className="videoCategory">{(video.category || "teaching").replace(/-/g, " ")}</span>{video.published_at && <time className="videoDate">{new Date(video.published_at).toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"})}</time>}</div>
              <h3>{video.title}</h3><div className="videoSpeaker"><span>Speaker</span><strong>{video.speaker || "FAS"}</strong></div>{video.description && <p>{video.description}</p>}
              <a href={getVideoWatchUrl(video.video_url)} target="_blank" rel="noopener noreferrer" className="videoWatchLink">Watch teaching <ArrowRight size={16} /></a>
            </div>
          </article>)}</div> : <div className="emptyState"><p>No video teachings match this search yet.</p></div>}
        </section>}
        {showPdfs && <section className="resourceCollection" id="study-pdfs">
          <div className="resourceCollectionHeading resourcePdfHeading"><div><span className="sectionLabel">READ & REFLECT</span><h2>Sermon notes</h2><p className="resourceCopyrightNote">Downloadable notes and study documents from FAS messages, gathered in one place.</p></div><div className="resourceCarouselControls"><button type="button" onClick={() => scrollPdfs(-1)} aria-label="Previous sermon PDFs"><ArrowLeft size={18} /></button><button type="button" onClick={() => scrollPdfs(1)} aria-label="Next sermon PDFs"><ArrowRight size={18} /></button></div></div>
          {sermons.length ? <div className="resourcePdfGrid resourcePdfCarousel" ref={pdfTrackRef} aria-label="Sermon PDF collection" tabIndex={0}>{sermons.map((sermon) => <article className="resourcePdfCard" key={sermon.id}>
            <div className="resourcePdfIcon"><span>PDF</span></div><div className="resourcePdfContent"><span className="resourcePdfCategory">{(sermon.category || "sermon").replace(/-/g, " ")}</span><h3>{sermon.title}</h3><p>{sermon.description || "A sermon resource from Faith Alone Saves."}</p><div className="resourcePdfMeta"><span>{sermon.speaker || "FAS"}</span>{sermon.published_at && <time>{new Date(sermon.published_at).toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"})}</time>}</div>
              {sermon.pdf_file_url && <div className="resourcePdfActions">
                <a href={sermon.pdf_file_url} target="_blank" rel="noopener noreferrer" className="primaryBtn">Open PDF <ExternalLink size={15} /></a>
                <button type="button" className="resourceShareIcon" onClick={() => shareSermon(sermon)} aria-label={`Share ${sermon.title}`} title={`Share ${sermon.title}`}><Share2 size={18} strokeWidth={2} /></button>
              </div>}
            </div>
          </article>)}</div> : <div className="emptyState"><p>No sermon PDFs match this search yet.</p></div>}
        </section>}
        {showBooks && <section className="resourceCollection" id="ebook-collection">
          <div className="resourceCollectionHeading resourceEbookHeading"><div><span className="sectionLabel">CURATED CHRISTIAN READING</span><h2>Books for the journey</h2><p className="resourceCopyrightNote">FAS shares works it owns, verified public-domain editions, or books distributed with permission or an appropriate licence.</p></div><div className="resourceCarouselControls"><button type="button" onClick={() => scrollBooks(-1)} aria-label="Previous books"><ArrowLeft size={18} /></button><button type="button" onClick={() => scrollBooks(1)} aria-label="Next books"><ArrowRight size={18} /></button></div></div>
          {ebooks.length ? <div className="ebookGrid resourceEbookGrid" ref={ebookTrackRef} aria-label="eBook collection" tabIndex={0}>{ebooks.map((ebook) => <article className="ebookCard" key={ebook.id}>
            <div className="ebookCover">{ebook.cover_image_url ? <img src={ebook.cover_image_url} alt={ebook.title} loading="lazy" /> : <div className="ebookCoverPlaceholder"><span className="ebookCoverKicker">FAITH · FELLOWSHIP · TRUTH</span><strong className="ebookCoverBrand">FAS</strong><small>CHRISTIAN READING</small></div>}</div>
            <div className="ebookCardBody"><span className="ebookCategory">{(ebook.category || "Christian reading").replace(/-/g," ")}</span><h3>{ebook.title}</h3><div className="ebookAuthor"><span>Author</span><strong>{ebook.author || "Unknown"}</strong></div>{ebook.description && <p>{ebook.description}</p>}
              <div className="ebookFormatActions" aria-label={`Actions for ${ebook.title}`}>
                {ebook.ebook_file_url && <button type="button" className="ebookReadLink" onClick={() => setSelectedBook(ebook)}>Read online <ArrowRight size={15} /></button>}
                {ebook.ebook_file_url && <a className="ebookReadLink" href={ebook.ebook_file_url} target="_blank" rel="noopener noreferrer">Read PDF <ExternalLink size={14} /></a>}
                {ebook.epub_file_url && <a className="ebookReadLink" href={ebook.epub_file_url} target="_blank" rel="noopener noreferrer">EPUB <ExternalLink size={14} /></a>}
                <button type="button" className="ebookReadLink ebookShareAction" onClick={() => shareEbook(ebook)} aria-label={`Share ${ebook.title}`} title={`Share ${ebook.title}`}><Share2 size={19} strokeWidth={2} /></button>
              </div>
            </div>
          </article>)}</div> : <div className="emptyState"><p>New eBooks will be added to the library soon.</p></div>}
        </section>}
        <div className="resourceLibraryFooter"><span>FAITH · FELLOWSHIP · TRUTH</span><a href="/">Return to the FAS homepage <ArrowRight size={15} /></a></div>
      </main>
      {selectedBook && <EbookReader ebook={selectedBook} onClose={() => setSelectedBook(null)} />}
    </div>
  );
}


function MediaPage({ data, darkMode, toggleDarkMode }) {
  const [query, setQuery] = useState("");
  const trackRef = useRef(null);
  const matchingVideos = (Array.isArray(data.videos) ? data.videos : [])
    .filter((video) => [video.title, video.speaker, video.category, video.description].join(" ").toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)) || new Date(b.published_at || 0) - new Date(a.published_at || 0));
  const featured = matchingVideos[0];
  // The featured item has its own large presentation above; never repeat it in the carousel.
  const videos = matchingVideos.filter((video) => video !== featured && (featured?.id == null || video.id !== featured.id));
  const moments = (Array.isArray(data.gallery) ? data.gallery : []).slice(0, 6);
  const scrollVideos = (direction) => trackRef.current?.scrollBy({ left: direction * Math.max(280, trackRef.current.clientWidth * 0.78), behavior: "smooth" });

  return (
    <div className={`site fasMediaPage ${darkMode ? "fasMediaDark" : "fasMediaLight"}`}>
      <style>{`
        .fasMediaPage{min-height:100vh;background:var(--media-bg);color:var(--media-text);--media-bg:#faf9f6;--media-text:#20251f;--media-muted:#73786f;--media-card:#fff;--media-line:rgba(34,42,34,.12);--media-accent:#a7864e}
        .fasMediaDark{--media-bg:#111512;--media-text:#f3f0e8;--media-muted:#b0b6ad;--media-card:#1a211c;--media-line:rgba(255,255,255,.13);--media-accent:#d1b477}
        .fasMediaMain{width:min(1180px,calc(100% - 44px));margin:0 auto;padding:70px 0 90px}
        .fasMediaHero{padding:24px 0 48px;max-width:850px}.fasMediaEyebrow{font-size:11px;letter-spacing:.2em;font-weight:800;color:var(--media-accent)}
        .fasMediaHero h1{font-family:Georgia,serif;font-size:clamp(46px,7vw,82px);line-height:1.02;letter-spacing:-.045em;margin:18px 0}
        .fasMediaHero p{max-width:650px;color:var(--media-muted);font-size:17px;line-height:1.8;margin:0}
        .fasMediaFeature{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(260px,.8fr);background:var(--media-card);border:1px solid var(--media-line);border-radius:22px;overflow:hidden;box-shadow:0 18px 55px rgba(0,0,0,.06)}
        .fasMediaFeatureVisual{position:relative;min-height:360px;background:#202720;overflow:hidden}.fasMediaFeatureVisual img{width:100%;height:100%;position:absolute;inset:0;object-fit:cover;transition:transform .7s}.fasMediaFeature:hover .fasMediaFeatureVisual img{transform:scale(1.035)}
        .fasMediaFeatureVisual:after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.55),transparent 55%);pointer-events:none}
        .fasMediaPlay{position:absolute;z-index:1;left:50%;top:50%;transform:translate(-50%,-50%);width:68px;height:68px;border-radius:50%;display:grid;place-items:center;background:#fff;color:#182019;text-decoration:none;font-size:24px;box-shadow:0 8px 30px #0004}
        .fasMediaFeatureCopy{padding:clamp(26px,4vw,48px);display:flex;flex-direction:column;justify-content:center;align-items:flex-start}.fasMediaFeatureCopy h2{font:clamp(28px,3vw,40px)/1.12 Georgia,serif;margin:15px 0}.fasMediaFeatureCopy p{color:var(--media-muted);line-height:1.75;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;line-clamp:4;overflow:hidden;margin:0 0 12px}.fasMediaMeta{font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:var(--media-accent);font-weight:800}
        .fasMediaWatch{display:inline-flex;align-items:center;gap:10px;margin-top:16px;padding:13px 18px;border-radius:30px;background:#202820;color:white;text-decoration:none;font-size:13px;font-weight:700}.fasMediaDark .fasMediaWatch{background:#e7dfce;color:#20251f}
        .fasMediaSection{margin-top:76px}.fasMediaSectionHead{display:flex;align-items:end;justify-content:space-between;gap:20px;margin-bottom:24px}.fasMediaSectionHead h2{font:clamp(30px,4vw,44px)/1.1 Georgia,serif;margin:9px 0 0}.fasMediaSectionHead p{color:var(--media-muted);margin:10px 0 0;line-height:1.6}
        .fasMediaControls{display:flex;gap:8px}.fasMediaControls button{width:42px;height:42px;border-radius:50%;border:1px solid var(--media-line);background:var(--media-card);color:var(--media-text);cursor:pointer;font-size:20px}
        .fasMediaSearch{width:min(360px,100%);margin:0 0 22px}.fasMediaSearch input{width:100%;padding:14px 17px;border-radius:30px;border:1px solid var(--media-line);background:var(--media-card);color:var(--media-text);font:inherit;outline-offset:3px}
        .fasMediaVideoTrack{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(260px,32%);gap:18px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:thin;padding:2px 2px 18px;overscroll-behavior-x:contain}
        .fasMediaVideoCard{scroll-snap-align:start;border:1px solid var(--media-line);border-radius:17px;overflow:hidden;background:var(--media-card);min-width:0}.fasMediaVideoThumb{height:190px;position:relative;background:#283129}.fasMediaVideoThumb img{width:100%;height:100%;object-fit:cover}.fasMediaVideoThumb span{position:absolute;inset:0;display:grid;place-items:center;color:white;font-size:30px;text-shadow:0 2px 10px #000}
        .fasMediaVideoBody{padding:19px}.fasMediaVideoBody h3{font:23px/1.2 Georgia,serif;margin:10px 0}.fasMediaVideoBody p{font-size:13px;line-height:1.65;color:var(--media-muted);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden;margin:9px 0 14px}.fasMediaVideoBody a{color:var(--media-accent);font-weight:800;text-decoration:none;font-size:13px}
        .fasMediaMoments{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.fasMediaMoment{position:relative;min-height:220px;border-radius:16px;overflow:hidden;background:#29332c}.fasMediaMoment img{width:100%;height:100%;min-height:220px;object-fit:cover;transition:transform .6s}.fasMediaMoment:hover img{transform:scale(1.04)}.fasMediaMoment span{position:absolute;left:0;right:0;bottom:0;padding:40px 17px 16px;color:white;font-weight:700;background:linear-gradient(transparent,rgba(0,0,0,.72))}
        .fasMediaEmpty{padding:36px;border:1px dashed var(--media-line);border-radius:16px;color:var(--media-muted);text-align:center}
        .fasMediaEnd{margin-top:72px;padding:34px;border-top:1px solid var(--media-line);display:flex;justify-content:space-between;gap:20px;align-items:center;color:var(--media-muted);font-size:12px;letter-spacing:.12em}.fasMediaEnd a{color:var(--media-text);text-decoration:none;font-weight:700;letter-spacing:0}
        @media(max-width:760px){.fasMediaMain{width:min(100% - 32px,600px);padding-top:36px}.fasMediaFeature{grid-template-columns:1fr}.fasMediaFeatureVisual{min-height:245px}.fasMediaFeatureCopy{padding:26px}.fasMediaSection{margin-top:54px}.fasMediaSectionHead{align-items:flex-start}.fasMediaVideoTrack{grid-auto-columns:minmax(245px,82%)}.fasMediaMoments{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.fasMediaMoment,.fasMediaMoment img{min-height:155px}.fasMediaEnd{align-items:flex-start;flex-direction:column}}
        @media(prefers-reduced-motion:reduce){.fasMediaPage *{scroll-behavior:auto!important;transition:none!important}}
      `}</style>
      <header className="navbar">
        <a href="/" className="brand" aria-label="Faith Alone Saves home"><img src="/branding/fas-logo.png" alt="Faith Alone Saves" width="1536" height="1024" /></a>
        <div className="navActions">
          <button type="button" className="themeToggle" onClick={toggleDarkMode} aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}>{darkMode ? <Sun size={18} /> : <Moon size={18} />}</button>
          <a href="/" className="textBtn"><ArrowLeft size={16} /> Back to FAS</a>
        </div>
      </header>
      <main className="fasMediaMain">
        <section className="fasMediaHero">
          <span className="fasMediaEyebrow">LIFE TOGETHER · MOMENTS THAT MATTER</span>
          <h1>Stories worth <em>remembering.</em></h1>
          <p>A glimpse into the life of FAS — worship, gatherings, shared moments and the memories God is writing through our fellowship.</p>
        </section>

        {featured ? (
          <section className="fasMediaFeature" aria-label="Featured FAS video">
            <a className="fasMediaFeatureVisual" href={getVideoWatchUrl(featured.video_url)} target="_blank" rel="noopener noreferrer" aria-label={`Watch ${featured.title}`}>
              {featured.thumbnail_url ? <img src={featured.thumbnail_url} alt={featured.title} /> : <span className="fasMediaPlay">▶</span>}
              {featured.thumbnail_url && <span className="fasMediaPlay">▶</span>}
            </a>
            <div className="fasMediaFeatureCopy">
              <span className="fasMediaMeta">FEATURED MOMENT · {String(featured.category || "FAS VIDEO").replace(/-/g," ").toUpperCase()}</span>
              <h2>{featured.title}</h2>
              <p>{featured.description || "A moment from the life and fellowship of Faith Alone Saves."}</p>
              <span className="fasMediaMeta">SHARED BY {featured.speaker || "FAITH ALONE SAVES"}</span>
              <a className="fasMediaWatch" href={getVideoWatchUrl(featured.video_url)} target="_blank" rel="noopener noreferrer">Watch the video <ArrowRight size={16} /></a>
            </div>
          </section>
        ) : <div className="fasMediaEmpty">FAS video moments will appear here as they are added.</div>}

        <section className="fasMediaSection" aria-labelledby="fas-media-video-title">
          <div className="fasMediaSectionHead">
            <div><span className="fasMediaEyebrow">WATCH · REVISIT · SHARE</span><h2 id="fas-media-video-title">From our fellowship</h2><p>Videos and highlights from gatherings, worship and life together.</p></div>
            <div className="fasMediaControls"><button type="button" onClick={() => scrollVideos(-1)} aria-label="Previous videos">‹</button><button type="button" onClick={() => scrollVideos(1)} aria-label="Next videos">›</button></div>
          </div>
          <label className="fasMediaSearch"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search FAS media..." aria-label="Search FAS media" /></label>
          {videos.length ? <div className="fasMediaVideoTrack" ref={trackRef}>
            {videos.map((video) => <article className="fasMediaVideoCard" key={video.id}>
              <div className="fasMediaVideoThumb">{video.thumbnail_url ? <img src={video.thumbnail_url} alt={video.title} loading="lazy" /> : <span>FAS</span>}</div>
              <div className="fasMediaVideoBody"><span className="fasMediaMeta">{String(video.category || "FAS MOMENT").replace(/-/g," ")}</span><h3>{video.title}</h3>{video.description && <p>{video.description}</p>}<a href={getVideoWatchUrl(video.video_url)} target="_blank" rel="noopener noreferrer">Watch video ↗</a></div>
            </article>)}
          </div> : <div className="fasMediaEmpty">No videos match this search. Try another title or topic.</div>}
        </section>

        {moments.length > 0 && <section className="fasMediaSection" aria-labelledby="fas-media-moments-title">
          <div className="fasMediaSectionHead"><div><span className="fasMediaEyebrow">FELLOWSHIP · WORSHIP · COMMUNITY</span><h2 id="fas-media-moments-title">A few moments in pictures</h2><p>Small glimpses of the people and moments that make FAS a fellowship.</p></div></div>
          <div className="fasMediaMoments">{moments.map((moment) => <a className="fasMediaMoment" href="/gallery" key={moment.id} aria-label={`Explore gallery: ${moment.title || "FAS moment"}`}>
            {moment.image && <img src={moment.image} alt={moment.title || "FAS fellowship moment"} loading="lazy" />}
            <span>{moment.title || "A FAS moment"}</span>
          </a>)}</div>
          <div style={{marginTop:22}}><a className="fasMediaWatch" href="/gallery">Explore the full photo gallery <ArrowRight size={16} /></a></div>
        </section>}

        <div className="fasMediaEnd"><span>FAITH · FELLOWSHIP · TRUTH</span><a href="/">Return to the FAS homepage <ArrowRight size={15} /></a></div>
      </main>
    </div>
  );
}

function App() {
  // Seasonal themes: Christmas (Nov 30–Dec 25), New Year (Dec 26–Jan 1),
  // then automatically restore the original FAS theme from Jan 2.
  useEffect(() => {
    const updateSeasonTheme = () => {
      const now = new Date();
      const year = now.getFullYear();
      const christmasStart = new Date(year, 10, 30);
      const christmasEnd = new Date(year, 11, 26);
      const newYearStart = new Date(year, 11, 26);
      const newYearEnd = new Date(year + 1, 0, 2);
      const isHomePage = (window.location.pathname.replace(/\/+$/, "") || "/") === "/";
      const isChristmas = isHomePage && now >= christmasStart && now < christmasEnd;
      const isNewYear = isHomePage && now >= newYearStart && now < newYearEnd;
      document.body.classList.toggle("fas-christmas-season", isChristmas);
      document.body.classList.toggle("fas-newyear-season", isNewYear);
    };
    updateSeasonTheme();
    const timer = window.setInterval(updateSeasonTheme, 60 * 1000);
    return () => {
      window.clearInterval(timer);
      document.body.classList.remove("fas-christmas-season", "fas-newyear-season");
    };
  }, []);
  const ebookCarouselRef = useRef(null);
  const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
  const isHomePage = currentPath === "/";
  const isBlogListingPage = currentPath === "/blog";
  const isBlogRoute = isBlogListingPage || currentPath.startsWith("/blog/");
  const isMediaRoute = currentPath === "/media";
  const isMediaPage = ["/media", "/sermons", "/study-resources", "/ebooks"].includes(currentPath);
  const isDevotionalPage = currentPath.startsWith("/devotionals");
  const needsHomeContent = !isBlogRoute && !isMediaPage && !isDevotionalPage;

  const cachedHome = readContentCache(isHomePage ? "home-preview" : "home");
  const cachedBlog = readContentCache("blog");
  const cachedSermons = readContentCache("sermons");
  const cachedVideos = readContentCache("videos");
  const cachedEbooks = readContentCache("ebooks");

  const [data, setData] = useState({
    settings: cachedHome?.settings || fallback,
    slides: cachedHome?.slides || [],
    upcoming_events: cachedHome?.upcoming_events || [],
    past_events: cachedHome?.past_events || [],
    gallery: cachedHome?.gallery || [],
    stories: cachedHome?.stories || [],
    blog: cachedBlog || [],
    sermons: cachedSermons || [],
    videos: cachedVideos || [],
    ebooks: cachedEbooks || [],
    devotional: cachedHome?.devotional || null,
    devotionals: cachedHome?.devotionals || []
  });

  const [loading, setLoading] = useState(needsHomeContent && !cachedHome);
  // Do not mount the homepage blog strip until async content above it has settled.
  // This prevents the blog card from being pushed down when devotional/slideshow
  // sections arrive from the home API on a cold visit.
  const [homeContentSettled, setHomeContentSettled] = useState(Boolean(cachedHome));
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [blogPost, setBlogPost] = useState(() => {
    const slug = window.location.pathname.replace(/^\\/blog\\//, "").replace(/\\/+$/, "");
    return window.location.pathname.startsWith("/blog/") && slug
      ? readContentCache(`blog:${slug}`)
      : null;
  });
  const [devotionalPost, setDevotionalPost] = useState(() => {
    const slug = window.location.pathname.replace(/^\\/devotionals\\//, "").replace(/\\/+$/, "");
    return window.location.pathname.startsWith("/devotionals/") && slug
      ? readContentCache(`devotional:${slug}`)
      : null;
  });
  const [devotionalArchive, setDevotionalArchive] = useState(() => readContentCache("devotionals") || []);
  const [devotionalLoading, setDevotionalLoading] = useState(() => {
    const slug = window.location.pathname.replace(/^\\/devotionals\\//, "").replace(/\\/+$/, "");
    return window.location.pathname.startsWith("/devotionals/") && slug
      ? !readContentCache(`devotional:${slug}`)
      : false;
  });
  const [devotionalShareStatus, setDevotionalShareStatus] = useState("");
  const [sermonShareStatus, setSermonShareStatus] = useState("");
  const [devotionMonth, setDevotionMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [blogLoading, setBlogLoading] = useState(() => {
    const slug = window.location.pathname.replace(/^\\/blog\\//, "").replace(/\\/+$/, "");
    return window.location.pathname.startsWith("/blog/") && slug
      ? !readContentCache(`blog:${slug}`)
      : false;
  });
  const [homeBlogLoading, setHomeBlogLoading] = useState(isHomePage && !(cachedBlog?.length));
  const [blogEngagement, setBlogEngagement] = useState({
    comments: [],
    reaction_counts: { like: 0, amen: 0, encouraged: 0 },
    total_reactions: 0,
    active_reaction: null
  });
  const [commentName, setCommentName] = useState("");
  const [commentEmail, setCommentEmail] = useState("");
  const [commentText, setCommentText] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentFeedback, setCommentFeedback] = useState("");
  const [reactionSubmitting, setReactionSubmitting] = useState(false);
  const [selectedStory, setSelectedStory] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [selectedEbook, setSelectedEbook] = useState(null);
  const [eventClock, setEventClock] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setEventClock(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  useAutoCarousel("#story .storyTimeline", ":scope > .storyMilestone", 0, 5600);
  const visibleUpcomingEvents = data.upcoming_events.filter(
    (event) => getEventStatus(event, eventClock).key !== "ended"
  );
  const endedTodayEvents = data.upcoming_events.filter(
    (event) => getEventStatus(event, eventClock).key === "ended"
  );
  const pastEvents = [
    ...endedTodayEvents,
    ...(Array.isArray(data.past_events) ? data.past_events : [])
  ].filter((event, index, all) => all.findIndex((item) => item.id === event.id) === index)
    .sort((a, b) => {
      const dateDiff = String(b.date || "").localeCompare(String(a.date || ""));
      return dateDiff !== 0 ? dateDiff : String(b.time || "").localeCompare(String(a.time || ""));
    });

  const devotionalNavigationItems = [
    ...(Array.isArray(data.devotionals) ? data.devotionals : []),
    ...(Array.isArray(devotionalArchive) ? devotionalArchive : []),
    ...(devotionalPost ? [devotionalPost] : [])
  ].filter((item) => item?.slug && item?.date)
    .reduce((unique, item) => {
      if (!unique.some((existing) => existing.slug === item.slug)) unique.push(item);
      return unique;
    }, [])
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.slug).localeCompare(String(b.slug)));

  const currentDevotionalSlug = devotionalPost?.slug ||
    (window.location.pathname.startsWith("/devotionals/")
      ? window.location.pathname.replace("/devotionals/", "").replace(/\/+$/, "")
      : "");
  const currentDevotionalIndex = devotionalNavigationItems.findIndex(
    (item) => item.slug === currentDevotionalSlug
  );
  const previousDevotional = currentDevotionalIndex > 0
    ? devotionalNavigationItems[currentDevotionalIndex - 1]
    : null;
  const nextDevotional = currentDevotionalIndex >= 0 &&
    currentDevotionalIndex < devotionalNavigationItems.length - 1
      ? devotionalNavigationItems[currentDevotionalIndex + 1]
      : null;

  useAutoCarousel("#events .eventGrid", ":scope > .eventCard", visibleUpcomingEvents.length, 4800);
  useAutoCarousel("#sermons .sermonGrid", ":scope > .sermonCard", data.sermons.length, 5000);
  useAutoCarousel("#ebooks .ebookGrid", ":scope > .ebookCard", data.ebooks.length, 5000);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem("fas-theme");
      if (saved === "dark" || saved === "light") {
        return saved === "dark";
      }
    } catch (error) {
      // Ignore storage access errors and use the system preference.
    }

    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;

    const timer = window.setTimeout(() => {
      scrollToSection(hash);
    }, 180);

    return () => window.clearTimeout(timer);
  }, []);

  // Automatically rotate Highlights & Updates on desktop, even while the
  // pointer rests over the banner. Pause only for direct touch/keyboard
  // interaction or when the browser tab is hidden.
  useEffect(() => {
    if (data.slides.length <= 1) return;

    const frame = document.querySelector(".slideshowFrame");
    if (!frame) return;

    const reduceMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    if (reduceMotionQuery.matches) return;

    let paused = document.hidden;
    let timer = null;

    const advance = () => {
      if (!paused && !document.hidden) {
        setCurrentSlide((current) =>
          (current + 1) % data.slides.length
        );
      }
    };

    const start = () => {
      window.clearInterval(timer);
      if (!paused && !document.hidden) {
        timer = window.setInterval(advance, 5200);
      }
    };

    const pause = () => {
      paused = true;
      window.clearInterval(timer);
    };

    const resume = () => {
      paused = false;
      start();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        window.clearInterval(timer);
      } else {
        start();
      }
    };

    frame.addEventListener("touchstart", pause, { passive: true });
    frame.addEventListener("touchend", resume, { passive: true });
    frame.addEventListener("focusin", pause);
    frame.addEventListener("focusout", resume);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    start();

    return () => {
      window.clearInterval(timer);
      frame.removeEventListener("touchstart", pause);
      frame.removeEventListener("touchend", resume);
      frame.removeEventListener("focusin", pause);
      frame.removeEventListener("focusout", resume);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [data.slides.length]);

  useEffect(() => {
    const theme = darkMode ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);

    // Keep the mobile browser chrome aligned with the selected website theme.
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      const isSeasonalHome =
        document.documentElement.getAttribute("data-fas-seasonal-home") === "true";
      themeColor.setAttribute(
        "content",
        isSeasonalHome ? "#003b2b" : darkMode ? "#111112" : "#FFFCF8"
      );
    }

    try {
      localStorage.setItem("fas-theme", theme);
    } catch (error) {
      // Theme still works for the current session if storage is unavailable.
    }
  }, [darkMode]);

  const toggleDarkMode = () => {
    setDarkMode((value) => {
      const nextThemeIsDark = !value;
      const root = document.documentElement;

      root.classList.remove(
        "theme-transitioning",
        "theme-transition-to-dark",
        "theme-transition-to-light"
      );
      root.classList.add(
        "theme-transitioning",
        nextThemeIsDark
          ? "theme-transition-to-dark"
          : "theme-transition-to-light"
      );

      window.setTimeout(() => {
        root.classList.remove(
          "theme-transitioning",
          "theme-transition-to-dark",
          "theme-transition-to-light"
        );
      }, 450);

      return nextThemeIsDark;
    });
  };
  useEffect(() => {
    const carousel = document.querySelector(".storiesGrid");

    if (!carousel) return;

    const reduceMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    let timer = null;
    let paused = false;

    const getStep = () => {
      const card = carousel.querySelector(".storyCard");

      if (!card) return carousel.clientWidth;

      const styles = window.getComputedStyle(carousel);
      const gap = parseFloat(styles.columnGap || styles.gap || "0");

      return card.getBoundingClientRect().width + gap;
    };

    const slideNext = () => {
      if (paused || reduceMotionQuery.matches) return;

      const step = getStep();
      const maxScroll = Math.max(0, carousel.scrollWidth - carousel.clientWidth);

      if (maxScroll <= 10) return;

      if (carousel.scrollLeft >= maxScroll - 10) {
        carousel.scrollTo({
          left: 0,
          behavior: "smooth"
        });
      } else {
        carousel.scrollBy({
          left: step,
          behavior: "smooth"
        });
      }
    };

    const startTimer = () => {
      window.clearInterval(timer);
      timer = null;
      if (paused || reduceMotionQuery.matches) return;
      timer = window.setInterval(slideNext, 4500);
    };

    const pause = () => {
      paused = true;
      window.clearInterval(timer);
      timer = null;
    };

    const resume = () => {
      if (reduceMotionQuery.matches) return;
      paused = false;
      startTimer();
    };

    const handleFocusOut = (event) => {
      if (!carousel.contains(event.relatedTarget)) resume();
    };

    const handleMotionPreferenceChange = (event) => {
      if (event.matches) {
        pause();
      } else {
        paused = false;
        startTimer();
      }
    };

    carousel.addEventListener("mouseenter", pause);
    carousel.addEventListener("mouseleave", resume);
    carousel.addEventListener("touchstart", pause, { passive: true });
    carousel.addEventListener("touchend", resume, { passive: true });
    carousel.addEventListener("focusin", pause);
    carousel.addEventListener("focusout", handleFocusOut);

    if (typeof reduceMotionQuery.addEventListener === "function") {
      reduceMotionQuery.addEventListener("change", handleMotionPreferenceChange);
    } else {
      reduceMotionQuery.addListener(handleMotionPreferenceChange);
    }

    startTimer();

    return () => {
      window.clearInterval(timer);
      carousel.removeEventListener("mouseenter", pause);
      carousel.removeEventListener("mouseleave", resume);
      carousel.removeEventListener("touchstart", pause);
      carousel.removeEventListener("touchend", resume);
      carousel.removeEventListener("focusin", pause);
      carousel.removeEventListener("focusout", handleFocusOut);

      if (typeof reduceMotionQuery.removeEventListener === "function") {
        reduceMotionQuery.removeEventListener("change", handleMotionPreferenceChange);
      } else {
        reduceMotionQuery.removeListener(handleMotionPreferenceChange);
      }
    };
  }, [data.stories]);

  useEffect(() => {
    const carousel = document.querySelector(".blogCarousel");

    if (!carousel || data.blog.length <= 1) return;

    const reduceMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    if (reduceMotionQuery.matches) return;

    let timer = null;
    let paused = false;

    const getStep = () => {
      const card = carousel.querySelector(".blogCard");
      if (!card) return carousel.clientWidth;

      const styles = window.getComputedStyle(carousel);
      const gap = parseFloat(styles.columnGap || styles.gap || "0");
      return card.getBoundingClientRect().width + gap;
    };

    const slideNext = () => {
      if (paused) return;

      const maxScroll = carousel.scrollWidth - carousel.clientWidth;
      if (carousel.scrollLeft >= maxScroll - 10) {
        carousel.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        carousel.scrollBy({ left: getStep(), behavior: "smooth" });
      }
    };

    const startTimer = () => {
      clearInterval(timer);
      timer = window.setInterval(slideNext, 5000);
    };

    const pause = () => {
      paused = true;
      clearInterval(timer);
    };

    const resume = () => {
      paused = false;
      startTimer();
    };

    carousel.addEventListener("mouseenter", pause);
    carousel.addEventListener("mouseleave", resume);
    carousel.addEventListener("touchstart", pause, { passive: true });
    carousel.addEventListener("touchend", resume, { passive: true });

    startTimer();

    return () => {
      clearInterval(timer);
      carousel.removeEventListener("mouseenter", pause);
      carousel.removeEventListener("mouseleave", resume);
      carousel.removeEventListener("touchstart", pause);
      carousel.removeEventListener("touchend", resume);
    };
  }, [data.blog]);

  useEffect(() => {
    if (!selectedStory) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setSelectedStory(null);
      }
    };

    document.addEventListener("keydown", handleEscape);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [selectedStory]);
  const [contactRequestType, setContactRequestType] = useState("prayer");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactEmailConsent, setContactEmailConsent] = useState(false);
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactFeedback, setContactFeedback] = useState(null);

  const handleContactSubmit = async (event) => {
    event.preventDefault();

    if (contactSubmitting) {
      return;
    }

    setContactSubmitting(true);
    setContactFeedback(null);

    try {
      const response = await fetch(`${API_BASE}/api/contact/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmail.trim(),
          phone: contactPhone.trim(),
          request_type: contactRequestType,
          message: contactMessage.trim(),
          email_consent: contactRequestType === "prayer" && contactEmailConsent,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const firstError = errorData
          ? Object.values(errorData).flat()?.[0]
          : null;
        throw new Error(
          firstError || "Unable to send your request right now."
        );
      }

      setContactFeedback({
        type: "success",
        message:
          contactRequestType === "prayer"
            ? "Your prayer request has been received. We will keep it in prayer."
            : "Your message has been received. Thank you for reaching out to FAS.",
      });

      setContactName("");
      setContactEmail("");
      setContactPhone("");
      setContactMessage("");
      setContactEmailConsent(false);
    } catch (error) {
      setContactFeedback({
        type: "error",
        message:
          error?.message ||
          "Something went wrong. Please try again.",
      });
    } finally {
      setContactSubmitting(false);
    }
  };

  const [galleryCategory, setGalleryCategory] = useState("all");
  const [galleryLightboxOpen, setGalleryLightboxOpen] = useState(false);
  const [galleryLightboxIndex, setGalleryLightboxIndex] = useState(0);


  const galleryCategories = [
    { value: "all", label: "All" },
    { value: "retreats", label: "Retreats" },
    { value: "events", label: "FAS Events" },
    { value: "camps-conferences", label: "Camps & Conferences" },
    { value: "cottage-prayer", label: "Cottage Prayer & Fellowship" },
    { value: "bible-study", label: "Bible Study" },
    { value: "worship-prayer", label: "Worship & Prayer" },
    { value: "outreach-mission", label: "Outreach & Mission" },
    { value: "fellowship-gatherings", label: "Fellowship & Gatherings" }
  ];

  const filteredGallery =
    galleryCategory === "all"
      ? data.gallery
      : data.gallery.filter(
          (image) => image.category === galleryCategory
        );

  useEffect(() => {
    const carousel = document.querySelector(".videoGrid");

    if (!carousel || data.videos.length <= 1) return;

    const reduceMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    if (reduceMotionQuery.matches) {
      return;
    }

    let timer = null;
    let paused = false;

    const getStep = () => {
      const card = carousel.querySelector(".videoCard");

      if (!card) return carousel.clientWidth;

      const styles = window.getComputedStyle(carousel);
      const gap = parseFloat(styles.columnGap || styles.gap || "0");

      return card.getBoundingClientRect().width + gap;
    };

    const slideNext = () => {
      if (paused) return;

      const step = getStep();
      const maxScroll = carousel.scrollWidth - carousel.clientWidth;

      if (carousel.scrollLeft >= maxScroll - 10) {
        carousel.scrollTo({
          left: 0,
          behavior: "smooth"
        });
      } else {
        carousel.scrollBy({
          left: step,
          behavior: "smooth"
        });
      }
    };

    const startTimer = () => {
      clearInterval(timer);
      timer = setInterval(slideNext, 4500);
    };

    const pause = () => {
      paused = true;
      clearInterval(timer);
    };

    const resume = () => {
      paused = false;
      startTimer();
    };

    carousel.addEventListener("mouseenter", pause);
    carousel.addEventListener("mouseleave", resume);
    carousel.addEventListener("touchstart", pause, { passive: true });
    carousel.addEventListener("touchend", resume, { passive: true });

    startTimer();

    return () => {
      clearInterval(timer);
      carousel.removeEventListener("mouseenter", pause);
      carousel.removeEventListener("mouseleave", resume);
      carousel.removeEventListener("touchstart", pause);
      carousel.removeEventListener("touchend", resume);
    };
  }, [data.videos.length]);

  useEffect(() => {
    const carousel = document.querySelector(".galleryGrid");

    if (!carousel || filteredGallery.length <= 1) return;

    const reduceMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    if (reduceMotionQuery.matches) {
      return;
    }

    let timer = null;
    let paused = false;

    const getStep = () => {
      const card = carousel.querySelector(".galleryCard");

      if (!card) return carousel.clientWidth;

      const styles = window.getComputedStyle(carousel);
      const gap = parseFloat(styles.columnGap || styles.gap || "0");

      return card.getBoundingClientRect().width + gap;
    };

    const slideNext = () => {
      if (paused) return;

      const step = getStep();
      const maxScroll = carousel.scrollWidth - carousel.clientWidth;

      if (carousel.scrollLeft >= maxScroll - 10) {
        carousel.scrollTo({
          left: 0,
          behavior: "smooth"
        });
      } else {
        carousel.scrollBy({
          left: step,
          behavior: "smooth"
        });
      }
    };

    const startTimer = () => {
      clearInterval(timer);
      timer = setInterval(slideNext, 4500);
    };

    const pause = () => {
      paused = true;
      clearInterval(timer);
    };

    const resume = () => {
      paused = false;
      startTimer();
    };

    carousel.addEventListener("mouseenter", pause);
    carousel.addEventListener("mouseleave", resume);
    carousel.addEventListener("touchstart", pause, {
      passive: true
    });
    carousel.addEventListener("touchend", resume, {
      passive: true
    });

    startTimer();

    return () => {
      clearInterval(timer);
      carousel.removeEventListener("mouseenter", pause);
      carousel.removeEventListener("mouseleave", resume);
      carousel.removeEventListener("touchstart", pause);
      carousel.removeEventListener("touchend", resume);
    };
  }, [filteredGallery.length, galleryCategory]);

  const openGalleryLightbox = (index) => {
    setGalleryLightboxIndex(index);
    setGalleryLightboxOpen(true);
  };

  const closeGalleryLightbox = () => {
    setGalleryLightboxOpen(false);
  };

  const showPreviousGalleryImage = () => {
    setGalleryLightboxIndex((current) =>
      filteredGallery.length
        ? (current - 1 + filteredGallery.length) % filteredGallery.length
        : 0
    );
  };

  const showNextGalleryImage = () => {
    setGalleryLightboxIndex((current) =>
      filteredGallery.length
        ? (current + 1) % filteredGallery.length
        : 0
    );
  };

  useEffect(() => {
    if (!galleryLightboxOpen) {
      return;
    }

    const handleGalleryKeyDown = (event) => {
      if (event.key === "Escape") {
        closeGalleryLightbox();
      } else if (event.key === "ArrowLeft") {
        showPreviousGalleryImage();
      } else if (event.key === "ArrowRight") {
        showNextGalleryImage();
      }
    };

    window.addEventListener("keydown", handleGalleryKeyDown);

    return () => {
      window.removeEventListener("keydown", handleGalleryKeyDown);
    };
  }, [galleryLightboxOpen, filteredGallery.length]);

  useEffect(() => {
    if (!needsHomeContent) return undefined;

    // Never let a slow/cold API keep desktop sections in a loading state indefinitely.
    // Cached content is rendered immediately; uncached visits fall back to the shell after 2.8s.
    const loadingFallbackTimer = window.setTimeout(() => {
      setLoading(false);
    }, 2800);

    const homeUrl = isHomePage
      ? `${API_BASE}/api/home/?gallery_preview=1`
      : `${API_BASE}/api/home/`;
    fetchJsonWithRetry(homeUrl, 2, isHomePage ? "home-preview" : "home")
      .then((result) => {
        setData((current) => ({
          settings: result.settings || fallback,
          slides: result.slides || [],
          upcoming_events: result.upcoming_events || [],
          past_events: result.past_events || [],
          gallery: result.gallery || [],
          stories: result.stories || [],
          blog: current.blog || [],
          sermons: current.sermons || [],
          videos: current.videos || [],
          ebooks: current.ebooks || [],
          devotional: result.devotional || current.devotional || null,
          devotionals: Array.isArray(result.devotionals) ? result.devotionals : (current.devotionals || []),
  next_devotional: result.next_devotional || current.next_devotional || null
        }));
      })
      .catch(() => {
        // Keep the existing homepage data if the API is temporarily unavailable.
        // This prevents valid content from disappearing during backend cold starts.
        setData((current) => ({
          ...current,
          settings: current.settings || fallback
        }));
      })
      .finally(() => {
        window.clearTimeout(loadingFallbackTimer);
        setLoading(false);
        setHomeContentSettled(true);
      });

    return () => window.clearTimeout(loadingFallbackTimer);
  }, []);

  useEffect(() => {
    if (!isHomePage && !isBlogRoute && !isDevotionalPage) return undefined;

    if (isHomePage && !(cachedBlog?.length)) setHomeBlogLoading(true);

    fetchJsonWithRetry(`${API_BASE}/api/blog/`, 3, "blog")
      .then((result) => {
        setData((current) => ({
          ...current,
          blog: result || []
        }));
      })
      .catch(() => {
        // Preserve previously loaded content when the API is temporarily unavailable.
      })
      .finally(() => {
        if (isHomePage) setHomeBlogLoading(false);
      });
  }, []);
  useEffect(() => {
    if (!isMediaRoute) return undefined;
    fetchJsonWithRetry(`${API_BASE}/api/home/`, 3, "home")
      .then((result) => {
        setData((current) => ({
          ...current,
          settings: result.settings || current.settings || fallback,
          gallery: Array.isArray(result.gallery) ? result.gallery : current.gallery
        }));
      })
      .catch(() => {
        // Media videos remain available even if the optional photo highlights cannot load.
      });
  }, []);

  useEffect(() => {
    if (!isMediaPage) return undefined;

    fetchJsonWithRetry(`${API_BASE}/api/sermons/`, 3, "sermons")
      .then((result) => {
        setData((current) => ({
          ...current,
          sermons: result || []
        }));
      })
      .catch(() => {
        // Preserve previously loaded content when the API is temporarily unavailable.
      });
  }, []);
  useEffect(() => {
    if (!isMediaPage) return undefined;

    fetchJsonWithRetry(`${API_BASE}/api/videos/`, 3, "videos")
      .then((result) => {
        setData((current) => ({
          ...current,
          videos: result || []
        }));
      })
      .catch(() => {
        // Preserve previously loaded content when the API is temporarily unavailable.
      });
  }, []);

  useEffect(() => {
    if (!isMediaPage) return undefined;

    fetchJsonWithRetry(`${API_BASE}/api/ebooks/`, 3, "ebooks")
      .then((result) => {
        setData((current) => ({
          ...current,
          ebooks: result
        }));
      })
      .catch(() => {
        // Preserve previously loaded content when the API is temporarily unavailable.
      });
  }, []);

  useEffect(() => {
    const pathName = window.location.pathname;
    const isDevotionalDetail = pathName.startsWith("/devotionals/");

    if (!isDevotionalDetail) return;

    const slug = pathName.replace("/devotionals/", "").replace(/\/+$/, "");
    if (!slug) return;

    const cachedDevotional = readContentCache(`devotional:${slug}`);
    if (!cachedDevotional) setDevotionalLoading(true);
    fetchJsonWithRetry(
      `${API_BASE}/api/devotionals/${encodeURIComponent(slug)}/`,
      2,
      `devotional:${slug}`
    )
      .then((result) => setDevotionalPost(result))
      .catch(() => {
        if (!cachedDevotional) setDevotionalPost(null);
      })
      .finally(() => setDevotionalLoading(false));
  }, []);

  useEffect(() => {
    if (!devotionalPost || !window.location.pathname.startsWith("/devotionals/")) {
      return;
    }

    const canonicalUrl = `https://fas-fellowship.org/devotionals/${encodeURIComponent(
      devotionalPost.slug || window.location.pathname.replace("/devotionals/", "").replace(/\/+$/, "")
    )}`;
    const plainText = (value) => String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const descriptionSource = plainText(devotionalPost.reflection || devotionalPost.scripture_text || "");
    const description = (descriptionSource || `A daily Bible devotional on ${devotionalPost.scripture_reference || "God's Word"} from Faith Alone Saves.`).slice(0, 158);
    const setMeta = (selector, attributes) => {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement("meta");
        document.head.appendChild(element);
      }
      Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    };
    const setLink = (selector, attributes) => {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement("link");
        document.head.appendChild(element);
      }
      Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    };

    document.title = `${devotionalPost.title} | FAS Daily Devotional`;
    setMeta('meta[name="description"]', { name: "description", content: description });
    setMeta('meta[name="robots"]', { name: "robots", content: "index, follow, max-image-preview:large" });
    setMeta('meta[property="og:type"]', { property: "og:type", content: "article" });
    setMeta('meta[property="og:site_name"]', { property: "og:site_name", content: "Faith Alone Saves" });
    setMeta('meta[property="og:title"]', { property: "og:title", content: `${devotionalPost.title} | FAS Daily Devotional` });
    setMeta('meta[property="og:description"]', { property: "og:description", content: description });
    setMeta('meta[property="og:url"]', { property: "og:url", content: canonicalUrl });
    setMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary" });
    setMeta('meta[name="twitter:title"]', { name: "twitter:title", content: `${devotionalPost.title} | FAS Daily Devotional` });
    setMeta('meta[name="twitter:description"]', { name: "twitter:description", content: description });
    setLink('link[rel="canonical"]', { rel: "canonical", href: canonicalUrl });

    const datePublished = devotionalPost.date ? new Date(`${devotionalPost.date}T00:00:00Z`).toISOString() : undefined;
    const schemaId = "fas-devotional-schema";
    let schema = document.getElementById(schemaId);
    if (!schema) {
      schema = document.createElement("script");
      schema.id = schemaId;
      schema.type = "application/ld+json";
      document.head.appendChild(schema);
    }
    schema.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Article",
          "@id": `${canonicalUrl}#article`,
          headline: devotionalPost.title,
          description,
          url: canonicalUrl,
          mainEntityOfPage: { "@type": "WebPage", "@id": canonicalUrl },
          ...(datePublished ? { datePublished } : {}),
          author: { "@type": "Person", name: devotionalPost.author || "FAS Fellowship" },
          publisher: {
            "@type": "Organization",
            name: "Faith Alone Saves",
            url: "https://fas-fellowship.org/"
          },
          articleSection: "Daily Devotionals",
          about: [
            { "@type": "Thing", name: devotionalPost.scripture_reference || "Bible study" },
            { "@type": "Thing", name: "Christian daily devotional" },
            { "@type": "Thing", name: "Prayer and Scripture reflection" }
          ]
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://fas-fellowship.org/" },
            { "@type": "ListItem", position: 2, name: "Daily Devotionals", item: "https://fas-fellowship.org/devotions" },
            { "@type": "ListItem", position: 3, name: devotionalPost.title, item: canonicalUrl }
          ]
        }
      ]
    });
  }, [devotionalPost]);

  useEffect(() => {
    const pathName = window.location.pathname;
    const needsDevotionalArchive =
      isHomePage ||
      pathName.startsWith("/devotionals/") ||
      pathName === "/devotions" ||
      pathName === "/devotions/" ||
      pathName === "/devotionals" ||
      pathName === "/devotionals/" ||
      pathName.startsWith("/blog/");

    if (!needsDevotionalArchive) return undefined;

    let isActive = true;
    let isRefreshing = false;

    const refreshDevotionals = async () => {
      if (isRefreshing || document.visibilityState === "hidden") return;
      isRefreshing = true;

      try {
        const result = await fetchJsonWithRetry(
          `${API_BASE}/api/devotionals/`,
          2,
          "devotionals"
        );
        if (isActive) {
          setDevotionalArchive(Array.isArray(result) ? result : []);
        }
      } catch {
        // Keep cached devotionals visible if the archive endpoint is unavailable.
      } finally {
        isRefreshing = false;
      }
    };

    // Load immediately, then refresh periodically while the page is open.
    refreshDevotionals();
    const refreshTimer = window.setInterval(refreshDevotionals, 30000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshDevotionals();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isActive = false;
      window.clearInterval(refreshTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const pathName = window.location.pathname;
    const isBlogArticle = pathName.startsWith("/blog/");

    if (!isBlogArticle) {
      return;
    }

    const slug = pathName
      .replace("/blog/", "")
      .replace(/\/+$/, "");

    if (!slug) {
      return;
    }

    const cachedBlogPost = readContentCache(`blog:${slug}`);
    if (!cachedBlogPost) setBlogLoading(true);
    loadBlogEngagement(slug);

    fetchJsonWithRetry(
      `${API_BASE}/api/blog/${slug}/`,
      2,
      `blog:${slug}`
    )
      .then((result) => {
        setBlogPost(result);
      })
      .catch(() => {
        if (!cachedBlogPost) setBlogPost(null);

        const robotsMeta = document.head.querySelector('meta[name="robots"]');
        if (robotsMeta) {
          robotsMeta.setAttribute(
            "content",
            "noindex, follow, max-image-preview:large"
          );
        }
      })
      .finally(() => {
        setBlogLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!blogPost || !window.location.pathname.startsWith("/blog/")) {
      return;
    }

    const canonicalUrl = `https://fas-fellowship.org/blog/${encodeURIComponent(
      blogPost.slug || window.location.pathname.replace("/blog/", "").replace(/\/+$/, "")
    )}`;
    const description =
      blogPost.excerpt ||
      blogPost.content?.replace(/\s+/g, " ").trim().slice(0, 160) ||
      "Read Christian teaching, encouragement, and fellowship resources from Faith Alone Saves.";

    document.title = `${blogPost.title} | Faith Alone Saves`;

    const setMeta = (selector, attributes) => {
      let element = document.head.querySelector(selector);

      if (!element) {
        element = document.createElement("meta");
        document.head.appendChild(element);
      }

      Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    };

    const setLink = (selector, attributes) => {
      let element = document.head.querySelector(selector);

      if (!element) {
        element = document.createElement("link");
        document.head.appendChild(element);
      }

      Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    };

    setMeta('meta[name="description"]', {
      name: "description",
      content: description
    });
    setMeta('meta[name="robots"]', {
      name: "robots",
      content: "index, follow, max-image-preview:large"
    });

    setMeta('meta[property="og:type"]', {
      property: "og:type",
      content: "article"
    });
    setMeta('meta[property="og:site_name"]', {
      property: "og:site_name",
      content: "Faith Alone Saves"
    });
    setMeta('meta[property="og:title"]', {
      property: "og:title",
      content: blogPost.title
    });
    setMeta('meta[property="og:description"]', {
      property: "og:description",
      content: description
    });
    setMeta('meta[property="og:url"]', {
      property: "og:url",
      content: canonicalUrl
    });

    if (blogPost.cover_image_url) {
      setMeta('meta[property="og:image"]', {
        property: "og:image",
        content: blogPost.cover_image_url
      });
      setMeta('meta[property="og:image:alt"]', {
        property: "og:image:alt",
        content: blogPost.title
      });
    }

    setMeta('meta[name="twitter:card"]', {
      name: "twitter:card",
      content: "summary_large_image"
    });
    setMeta('meta[name="twitter:title"]', {
      name: "twitter:title",
      content: blogPost.title
    });
    setMeta('meta[name="twitter:description"]', {
      name: "twitter:description",
      content: description
    });

    if (blogPost.cover_image_url) {
      setMeta('meta[name="twitter:image"]', {
        name: "twitter:image",
        content: blogPost.cover_image_url
      });
    }

    setLink('link[rel="canonical"]', {
      rel: "canonical",
      href: canonicalUrl
    });

    const schemaId = "fas-blog-article-schema";
    let schema = document.getElementById(schemaId);

    if (!schema) {
      schema = document.createElement("script");
      schema.id = schemaId;
      schema.type = "application/ld+json";
      document.head.appendChild(schema);
    }

    schema.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: blogPost.title,
      description,
      url: canonicalUrl,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonicalUrl
      },
      ...(blogPost.cover_image_url
        ? { image: [blogPost.cover_image_url] }
        : {}),
      ...(blogPost.author
        ? {
            author: {
              "@type": "Person",
              name: blogPost.author
            }
          }
        : {}),
      ...(blogPost.published_at
        ? { datePublished: blogPost.published_at }
        : {}),
      ...(blogPost.updated_at || blogPost.published_at
        ? {
            dateModified:
              blogPost.updated_at || blogPost.published_at
          }
        : {}),
      breadcrumb: {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Faith Alone Saves",
            item: "https://fas-fellowship.org/"
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "FAS Blog",
            item: "https://fas-fellowship.org/blog"
          },
          {
            "@type": "ListItem",
            position: 3,
            name: blogPost.title,
            item: canonicalUrl
          }
        ]
      },
      publisher: {
        "@type": "Organization",
        name: "Faith Alone Saves",
        url: "https://fas-fellowship.org/",
        logo: {
          "@type": "ImageObject",
          url: "https://fas-fellowship.org/branding/fas-logo.png"
        }
      }
    });
  }, [blogPost]);

  useEffect(() => {
    if (!devotionalPost || !window.location.pathname.startsWith("/devotionals/")) {
      return;
    }

    const canonicalUrl = `https://fas-fellowship.org/devotionals/${encodeURIComponent(
      devotionalPost.slug || window.location.pathname.replace("/devotionals/", "").replace(/\/+$/, "")
    )}`;
    const plainText = (value = "") =>
      String(value).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const title = plainText(devotionalPost.title);
    const scripture = plainText(devotionalPost.scripture_reference);
    const impact = plainText(devotionalPost.impact_line);
    const reflection = plainText(devotionalPost.reflection || devotionalPost.content || "");
    const firstReflectionSentence = reflection.match(/^.{1,220}?(?:[.!?](?:\s|$)|$)/)?.[0] || reflection;
    const descriptionParts = [
      title ? `${title}.` : "",
      scripture ? `A Bible devotional based on ${scripture}.` : "A Scripture-led Christian devotional.",
      impact && impact.length > 12 ? impact : "",
      firstReflectionSentence,
    ].filter(Boolean);
    const fullDescription = descriptionParts.join(" ").replace(/\s+/g, " ").trim();
    const description = fullDescription.length <= 160
      ? fullDescription
      : `${fullDescription.slice(0, 157).replace(/\s+\S*$/, "").replace(/[.,;:!?-]+$/, "")}…`;

    document.title = `${title} | FAS Devotional`;

    const setMeta = (selector, attributes) => {
      let element = document.head.querySelector(selector);

      if (!element) {
        element = document.createElement("meta");
        document.head.appendChild(element);
      }

      Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    };

    const setLink = (selector, attributes) => {
      let element = document.head.querySelector(selector);

      if (!element) {
        element = document.createElement("link");
        document.head.appendChild(element);
      }

      Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    };

    setMeta('meta[name="description"]', {
      name: "description",
      content: description
    });
    setMeta('meta[name="robots"]', {
      name: "robots",
      content: "index, follow, max-image-preview:large"
    });
    setMeta('meta[property="og:type"]', {
      property: "og:type",
      content: "article"
    });
    setMeta('meta[property="og:site_name"]', {
      property: "og:site_name",
      content: "Faith Alone Saves"
    });
    setMeta('meta[property="og:title"]', {
      property: "og:title",
      content: devotionalPost.title
    });
    setMeta('meta[property="og:description"]', {
      property: "og:description",
      content: description
    });
    setMeta('meta[property="og:url"]', {
      property: "og:url",
      content: canonicalUrl
    });
    setMeta('meta[property="og:image"]', {
      property: "og:image",
      content: "https://fas-fellowship.org/branding/fas-logo.png"
    });
    setMeta('meta[property="og:image:alt"]', {
      property: "og:image:alt",
      content: "Faith Alone Saves — FAS Fellowship"
    });
    setMeta('meta[name="twitter:card"]', {
      name: "twitter:card",
      content: "summary_large_image"
    });
    setMeta('meta[name="twitter:title"]', {
      name: "twitter:title",
      content: devotionalPost.title
    });
    setMeta('meta[name="twitter:description"]', {
      name: "twitter:description",
      content: description
    });
    setMeta('meta[name="twitter:image"]', {
      name: "twitter:image",
      content: "https://fas-fellowship.org/branding/fas-logo.png"
    });

    setLink('link[rel="canonical"]', {
      rel: "canonical",
      href: canonicalUrl
    });

    const schemaId = "fas-devotional-article-schema";
    let schema = document.getElementById(schemaId);

    if (!schema) {
      schema = document.createElement("script");
      schema.id = schemaId;
      schema.type = "application/ld+json";
      document.head.appendChild(schema);
    }

    schema.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: devotionalPost.title,
      description,
      url: canonicalUrl,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonicalUrl
      },
      ...(devotionalPost.date
        ? { datePublished: devotionalPost.date }
        : {}),
      ...(devotionalPost.updated_at || devotionalPost.date
        ? { dateModified: devotionalPost.updated_at || devotionalPost.date }
        : {}),
      ...(devotionalPost.author
        ? {
            author: {
              "@type": "Person",
              name: devotionalPost.author
            }
          }
        : {}),
      publisher: {
        "@type": "Organization",
        name: "Faith Alone Saves",
        url: "https://fas-fellowship.org/",
        logo: {
          "@type": "ImageObject",
          url: "https://fas-fellowship.org/branding/fas-logo.png"
        }
      },
      breadcrumb: {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Faith Alone Saves",
            item: "https://fas-fellowship.org/"
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "FAS Daily Devotional",
            item: "https://fas-fellowship.org/devotions"
          },
          {
            "@type": "ListItem",
            position: 3,
            name: devotionalPost.title,
            item: canonicalUrl
          }
        ]
      }
    });
  }, [devotionalPost]);

  useEffect(() => {
    const selector = ".reveal-section, .reveal-item";
    const root = document.getElementById("root") || document.body;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduceMotion) {
      const revealAll = (node) => {
        if (node.nodeType !== 1) return;
        if (node.matches?.(selector)) node.classList.add("is-visible");
        node.querySelectorAll?.(selector).forEach((element) => {
          element.classList.add("is-visible");
        });
      };

      revealAll(root);
      const contentObserver = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => mutation.addedNodes.forEach(revealAll));
      });
      contentObserver.observe(root, { childList: true, subtree: true });
      return () => contentObserver.disconnect();
    }

    const observer = new IntersectionObserver(
      (entries, activeObserver) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          // Reveal once and release the target from observation after it appears.
          entry.target.classList.add("is-visible");
          activeObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px 4% 0px" }
    );

    const observeRevealTargets = (node) => {
      if (node.nodeType !== 1) return;
      if (node.matches?.(selector) && !node.classList.contains("is-visible")) {
        observer.observe(node);
      }
      node.querySelectorAll?.(selector).forEach((element) => {
        if (!element.classList.contains("is-visible")) observer.observe(element);
      });
    };

    observeRevealTargets(root);
    const contentObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => mutation.addedNodes.forEach(observeRevealTargets));
    });
    contentObserver.observe(root, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      contentObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!data.stories.length) return;

    const openStoryFromHash = () => {
      const match = window.location.hash.match(/^#story-(.+)$/);
      if (!match) return;

      const story = data.stories.find(
        (item) => String(item.id) === String(match[1])
      );

      if (story) {
        setSelectedStory(story);
      }
    };

    openStoryFromHash();
    window.addEventListener("hashchange", openStoryFromHash);

    return () => {
      window.removeEventListener("hashchange", openStoryFromHash);
    };
  }, [data.stories]);
  useEffect(() => {
    const pathName = window.location.pathname.replace(/\/+$/, "") || "/";

    if (pathName.startsWith("/blog/") || pathName.startsWith("/devotionals/")) {
      return;
    }

    const pageMetaByPath = {
      "/": {
        title: "FAS Fellowship | Faith Alone Saves",
        description: "Faith Alone Saves (FAS) is a Christian student fellowship helping students grow in Christ through Bible study, prayer, worship, mentorship, and community.",
        canonical: "https://fas-fellowship.org/",
        schemaType: "WebPage"
      },
      "/about": {
        title: "About FAS | Our Mission, Vision & Christian Fellowship",
        description: "Discover the mission and vision of Faith Alone Saves, a Christian student fellowship helping students grow in God's Word, worship, mentorship, service, and community.",
        canonical: "https://fas-fellowship.org/about",
        schemaType: "AboutPage"
      },
      "/events": {
        title: "FAS Events | Christian Student Fellowship Gatherings",
        description: "Explore upcoming and past Faith Alone Saves fellowship gatherings, online Bible meetings, retreats, and student events.",
        canonical: "https://fas-fellowship.org/events",
        schemaType: "CollectionPage"
      },
      "/stories": {
        title: "Student Testimonies & Stories | Faith Alone Saves",
        description: "Read student testimonies and stories of faith, fellowship, spiritual growth, and God's work through Faith Alone Saves.",
        canonical: "https://fas-fellowship.org/stories",
        schemaType: "CollectionPage"
      },
      "/blog": {
        title: "FAS Journal | Christian Articles, Faith & Discipleship",
        description: "Explore articles, reflections, and biblical encouragement from the Faith Alone Saves student fellowship journal.",
        canonical: "https://fas-fellowship.org/blog",
        schemaType: "Blog"
      },
      "/devotions": {
        title: "Daily Bible Devotionals | Scripture & Prayer | FAS",
        description: "Read daily Bible devotionals from Faith Alone Saves with Scripture, reflection, prayer, and practical steps for Christian living.",
        canonical: "https://fas-fellowship.org/devotions",
        schemaType: "CollectionPage"
      },
      "/sermons": {
        title: "Christian Sermons & Video Teachings | FAS Fellowship",
        description: "Watch Christian sermons, Bible messages and video teachings from Faith Alone Saves. Explore biblical encouragement and teaching for everyday Christian living.",
        canonical: "https://fas-fellowship.org/sermons",
        schemaType: "CollectionPage"
      },
      "/study-resources": {
        title: "Bible Study Resources & Sermon Notes PDFs | FAS",
        description: "Explore Bible study resources, sermon notes and downloadable Christian study PDFs from Faith Alone Saves. Read, reflect and grow in Scripture.",
        canonical: "https://fas-fellowship.org/study-resources",
        schemaType: "CollectionPage"
      },
      "/ebooks": {
        title: "Christian eBooks & Books Online | Faith Alone Saves",
        description: "Discover Christian eBooks and curated books for faith, discipleship and spiritual growth. Read online or access available PDF editions from FAS.",
        canonical: "https://fas-fellowship.org/ebooks",
        schemaType: "CollectionPage"
      },
      "/media": {
        title: "FAS Media | Fellowship Moments, Worship & Highlights",
        description: "Explore worship, fellowship gatherings, event highlights, and shared moments from the Faith Alone Saves community.",
        canonical: "https://fas-fellowship.org/media",
        schemaType: "CollectionPage"
      },
      "/gallery": {
        title: "FAS Gallery | Fellowship Moments & Events",
        description: "Explore moments from Faith Alone Saves gatherings, student fellowship, events, and community life.",
        canonical: "https://fas-fellowship.org/gallery",
        schemaType: "CollectionPage"
      },
      "/connect": {
        title: "Connect with FAS | Prayer Requests & Contact",
        description: "Connect with Faith Alone Saves, ask a question, share a testimony, or send a prayer request to the fellowship.",
        canonical: "https://fas-fellowship.org/connect",
        schemaType: "ContactPage"
      }
    };
    const pageMeta = pageMetaByPath[pathName] || pageMetaByPath["/"];

    document.title = pageMeta.title;

    const setMeta = (selector, attributes) => {
      let element = document.head.querySelector(selector);

      if (!element) {
        element = document.createElement("meta");
        document.head.appendChild(element);
      }

      Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    };

    const setLink = (selector, attributes) => {
      let element = document.head.querySelector(selector);

      if (!element) {
        element = document.createElement("link");
        document.head.appendChild(element);
      }

      Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    };

    setMeta('meta[name="description"]', {
      name: "description",
      content: pageMeta.description
    });
    setMeta('meta[name="robots"]', {
      name: "robots",
      content: "index, follow, max-image-preview:large"
    });
    setMeta('meta[property="og:type"]', {
      property: "og:type",
      content: "website"
    });
    setMeta('meta[property="og:title"]', {
      property: "og:title",
      content: pageMeta.title
    });
    setMeta('meta[property="og:description"]', {
      property: "og:description",
      content: pageMeta.description
    });
    setMeta('meta[property="og:url"]', {
      property: "og:url",
      content: pageMeta.canonical
    });
    setMeta('meta[property="og:image"]', {
      property: "og:image",
      content: "https://fas-fellowship.org/branding/fas-logo.png"
    });
    setMeta('meta[property="og:image:alt"]', {
      property: "og:image:alt",
      content: "Faith Alone Saves — FAS Fellowship"
    });
    setMeta('meta[name="twitter:card"]', {
      name: "twitter:card",
      content: "summary_large_image"
    });
    setMeta('meta[name="twitter:title"]', {
      name: "twitter:title",
      content: pageMeta.title
    });
    setMeta('meta[name="twitter:description"]', {
      name: "twitter:description",
      content: pageMeta.description
    });
    setMeta('meta[name="twitter:image"]', {
      name: "twitter:image",
      content: "https://fas-fellowship.org/branding/fas-logo.png"
    });
    setLink('link[rel="canonical"]', {
      rel: "canonical",
      href: pageMeta.canonical
    });

    const schemaId = "fas-website-schema";
    let schema = document.getElementById(schemaId);

    if (!schema) {
      schema = document.createElement("script");
      schema.id = schemaId;
      schema.type = "application/ld+json";
      document.head.appendChild(schema);
    }

    const pageUrl = pageMeta.canonical;
    const breadcrumbItems = pathName === "/"
      ? []
      : [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://fas-fellowship.org/" },
          { "@type": "ListItem", position: 2, name: pageMeta.title.split("|")[0].trim(), item: pageUrl }
        ];
    schema.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          "@id": "https://fas-fellowship.org/#website",
          url: "https://fas-fellowship.org/",
          name: "Faith Alone Saves",
          alternateName: "FAS Fellowship",
          description: "Faith Alone Saves is a Christian student fellowship helping campus students grow in God's Word, worship, fellowship, mentorship, and service."
        },
        {
          "@type": "Organization",
          "@id": "https://fas-fellowship.org/#organization",
          name: "Faith Alone Saves",
          alternateName: "FAS Fellowship",
          url: "https://fas-fellowship.org/",
          logo: {
            "@type": "ImageObject",
            url: "https://fas-fellowship.org/branding/fas-logo.png"
          }
        },
        {
          "@type": pageMeta.schemaType,
          "@id": pageUrl + "#webpage",
          url: pageUrl,
          name: pageMeta.title,
          description: pageMeta.description,
          isPartOf: { "@id": "https://fas-fellowship.org/#website" },
          about: { "@id": "https://fas-fellowship.org/#organization" },
          inLanguage: "en-IN"
        },
        ...(breadcrumbItems.length ? [{
          "@type": "BreadcrumbList",
          itemListElement: breadcrumbItems
        }] : [])
      ]
    });
  }, []);

  const settings = {
    ...fallback,
    ...(data.settings || {})
  };

    const shareSermon = async (sermon) => {
    if (!sermon) return;

    const url = window.location.origin + "/sermons/";
    const title = sermon.title + " — FAS Sermon Library";
    const text = sermon.speaker
      ? sermon.title + " · " + sermon.speaker + " · Faith Alone Saves"
      : sermon.title + " · Faith Alone Saves Sermon Library";

    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        setSermonShareStatus("Shared");
        window.setTimeout(() => setSermonShareStatus(""), 2200);
        return;
      }

      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setSermonShareStatus("Link copied");
        window.setTimeout(() => setSermonShareStatus(""), 2200);
        return;
      }
    } catch (error) {
      if (error?.name === "AbortError") return;
    }

    window.prompt("Copy this sermon link:", url);
  };

  const shareDevotional = async () => {
    if (!devotionalPost) return;

    const url = new URL(window.location.href);
    const title = devotionalPost.title + " — FAS Daily Devotional";
    const impact = String(devotionalPost.impact_line || "").replace(/\s+/g, " ").trim();
    const verseReference = String(devotionalPost.scripture_reference || "").replace(/\s+/g, " ").trim();
    const verseText = String(devotionalPost.scripture_text || "").replace(/\s+/g, " ").trim();
    const chronologicalArchive = [...devotionalArchive].sort((a, b) =>
      String(a.date || "").localeCompare(String(b.date || ""))
    );
    const devotionalIndex = chronologicalArchive.findIndex((item) =>
      item.slug === devotionalPost.slug ||
      (item.id != null && item.id === devotionalPost.id)
    );
    const dayNumber = devotionalPost.day_number || (
      devotionalIndex >= 0 ? devotionalIndex + 1 : "—"
    );
    const shareText = [
      "FAS DAILY DEVOTIONAL",
      `Day #${dayNumber}: ${String(devotionalPost.title || "").replace(/\s+/g, " ").trim()}`,
      "Read the full devotional: " + url.href
    ].join("\n");

    // Original FAS editorial card: warm paper, forest-ink typography and restrained brass details.
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    let devotionalFile = null;

    if (ctx) {
      if (document.fonts?.load) {
        try {
          await Promise.all([
            document.fonts.load('700 72px "Playfair Display"'),
            document.fonts.load('500 38px "DM Sans"'),
            document.fonts.load('italic 26px "Playfair Display"')
          ]);
        } catch {
          // Keep the composition graceful with browser serif and sans-serif fallbacks.
        }
      }

      const W = canvas.width;
      const H = canvas.height;
      const margin = 92;
      const contentW = W - margin * 2;
      const c = {
        paper: "#080b0a",
        paperInner: "#111613",
        ink: "#f3eee3",
        forest: "#d4b477",
        forestSoft: "#211e17",
        brass: "#c6a15c",
        brassSoft: "#e5d0a0",
        muted: "#b5aa92",
        border: "#80683d",
        white: "#fffaf0"
      };

      const roundedRect = (x, y, w, h, r) => {
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
        else {
          ctx.moveTo(x + r, y);
          ctx.arcTo(x + w, y, x + w, y + h, r);
          ctx.arcTo(x + w, y + h, x, y + h, r);
          ctx.arcTo(x, y + h, x, y, r);
          ctx.closePath();
        }
        ctx.closePath();
      };

      const tracked = (text, x, y, spacing) => {
        let cursor = x;
        for (const ch of text) {
          ctx.fillText(ch, cursor, y);
          cursor += ctx.measureText(ch).width + spacing;
        }
      };

      const wrap = (text, font, maxWidth, maxLines = 5) => {
        ctx.font = font;
        const words = String(text || "").trim().split(/\s+/).filter(Boolean);
        const lines = [];
        let line = "";
        for (const word of words) {
          const candidate = line ? line + " " + word : word;
          if (line && ctx.measureText(candidate).width > maxWidth) {
            lines.push(line);
            line = word;
          } else line = candidate;
        }
        if (line) lines.push(line);
        if (lines.length > maxLines) {
          lines.length = maxLines;
          let last = lines[maxLines - 1];
          while (last && ctx.measureText(last + "…").width > maxWidth) last = last.slice(0, -1);
          lines[maxLines - 1] = last.trimEnd() + "…";
        }
        return lines;
      };

      // Deep midnight evergreen canvas with a restrained double champagne-gold frame.
      ctx.fillStyle = c.paper;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = c.paperInner;
      roundedRect(28, 28, W - 56, H - 56, 22);
      ctx.fill();
      ctx.strokeStyle = c.brass;
      ctx.lineWidth = 2.2;
      roundedRect(28, 28, W - 56, H - 56, 22);
      ctx.stroke();
      ctx.strokeStyle = "rgba(198,161,92,0.22)";
      ctx.lineWidth = 1;
      roundedRect(42, 42, W - 84, H - 84, 16);
      ctx.stroke();

      // Header: compact FAS signature in warm champagne gold.
      ctx.fillStyle = c.brass;
      roundedRect(margin, 104, 54, 5, 3);
      ctx.fill();
      ctx.fillStyle = c.brassSoft;
      ctx.font = "700 19px Arial, sans-serif";
      tracked("FAS  /  DAILY DEVOTIONAL", margin, 151, 3.2);
      ctx.fillStyle = c.muted;
      ctx.font = "italic 19px Georgia, serif";
      ctx.textAlign = "right";
      ctx.fillText("LOVE IN FELLOWSHIP & TRUTH", W - margin, 151);
      ctx.textAlign = "left";

      // Main headline: warm ivory editorial serif, left-aligned and clear of divider lines.
      const titleText = String(devotionalPost.title || "Daily Devotional").replace(/\s+/g, " ").trim();
      let titleSize = 64;
      let titleFont = "";
      let titleLines = [];
      while (titleSize >= 48) {
        titleFont = '700 ' + titleSize + 'px "Playfair Display", Georgia, "Times New Roman", serif';
        titleLines = wrap(titleText, titleFont, contentW, 3);
        if (titleLines.every(line => {
          ctx.font = titleFont;
          return ctx.measureText(line).width <= contentW;
        })) break;
        titleSize -= 4;
      }
      const titleLineHeight = Math.round(titleSize * 1.16);
      const titleBlockHeight = titleLines.length * titleLineHeight;
      const titleStartY = 352 - titleBlockHeight / 2;
      ctx.font = titleFont;
      ctx.fillStyle = c.white;
      titleLines.forEach((line, index) => ctx.fillText(line, margin, titleStartY + index * titleLineHeight));

      // Scripture as a quiet editorial quotation: no card, just type, gold hairlines and space.
      const titleBottom = titleStartY + titleBlockHeight;
      const verseExcerpt = verseText;
      const verseFont = 'italic 24px "Playfair Display", Georgia, "Times New Roman", serif';
      const verseLines = wrap(verseExcerpt, verseFont, contentW - 72, 4);
      const verseLineHeight = 31;
      const verseY = titleBottom + 48;
      const verseBlockHeight = verseLines.length ? 30 + verseLines.length * verseLineHeight + (verseReference ? 38 : 0) : 34;

      if (verseReference || verseLines.length) {
        // A delicate gold hairline and oversized opening quotation mark create a refined cue.
        ctx.strokeStyle = "rgba(198,161,92,0.72)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(margin, verseY - 20);
        ctx.lineTo(margin + 68, verseY - 20);
        ctx.stroke();

        ctx.fillStyle = c.brass;
        ctx.font = 'italic 76px "Playfair Display", Georgia, "Times New Roman", serif';
        ctx.fillText("“", margin + 2, verseY + 45);

        ctx.fillStyle = c.white;
        ctx.font = verseFont;
        verseLines.forEach((line, index) => {
          ctx.fillText(line, margin + 48, verseY + 28 + index * verseLineHeight);
        });

        if (verseReference) {
          ctx.fillStyle = c.brassSoft;
          ctx.font = 'italic 19px "Playfair Display", Georgia, "Times New Roman", serif';
          ctx.textAlign = "right";
          ctx.fillText(verseReference, W - margin, verseY + 28 + verseLines.length * verseLineHeight + 20);
          ctx.textAlign = "left";
        }
      }

      // Impact feature: a quiet inset paper panel with forest edge and brass label.
      const impactY = verseY + verseBlockHeight + 16;
      if (impact) {
        const impactFont = '500 38px "Playfair Display", Georgia, "Times New Roman", serif';
        const impactLines = wrap(impact, impactFont, contentW - 104, 3);
        const lineHeight = 49;
        const panelH = 112 + impactLines.length * lineHeight;
        ctx.fillStyle = "#1d1b15";
        roundedRect(margin, impactY, contentW, panelH, 18);
        ctx.fill();
        ctx.strokeStyle = "rgba(198,161,92,0.55)";
        ctx.lineWidth = 1.5;
        roundedRect(margin, impactY, contentW, panelH, 18);
        ctx.stroke();
        ctx.fillStyle = c.brass;
        roundedRect(margin, impactY + 22, 6, panelH - 44, 3);
        ctx.fill();

        ctx.fillStyle = c.brass;
        ctx.font = "700 17px Arial, sans-serif";
        tracked("THE IMPACT", margin + 42, impactY + 46, 3.4);
        ctx.fillStyle = c.white;
        ctx.font = impactFont;
        impactLines.forEach((line, index) => ctx.fillText(line, margin + 42, impactY + 98 + index * lineHeight));
      }

      // A restrained footer signature, smaller than the devotional message.
      const footerY = 902;
      ctx.strokeStyle = "rgba(198,161,92,0.52)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(margin, footerY);
      ctx.lineTo(W - margin, footerY);
      ctx.stroke();

      ctx.fillStyle = c.brass;
      ctx.font = "600 13px Arial, sans-serif";
      const motto = "FAITH  ·  FELLOWSHIP  ·  TRUTH";
      ctx.textAlign = "center";
      ctx.fillText(motto, W / 2, footerY + 42);
      ctx.fillStyle = c.white;
      ctx.font = '600 22px "Playfair Display", Georgia, "Times New Roman", serif';
      ctx.fillText("FAITH ALONE SAVES", W / 2, footerY + 78);
      ctx.fillStyle = c.brassSoft;
      ctx.font = 'italic 18px "Playfair Display", Georgia, "Times New Roman", serif';
      ctx.fillText("fas-fellowship.org", W / 2, footerY + 108);
      ctx.textAlign = "left";

      try {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
        if (blob) devotionalFile = new File(
          [blob],
          "fas-devotional-" + (devotionalPost.id || "daily") + ".png",
          { type: "image/png" }
        );
      } catch {
        devotionalFile = null;
      }
    }

    try {
      if (devotionalFile && navigator.canShare?.({ files: [devotionalFile] }) && navigator.share) {
        await navigator.share({ files: [devotionalFile], title, text: shareText });
        setDevotionalShareStatus("Shared");
        window.setTimeout(() => setDevotionalShareStatus(""), 2200);
        return;
      }

      if (navigator.share) {
        await navigator.share({ title, text: shareText, url: url.href });
        setDevotionalShareStatus("Shared");
        window.setTimeout(() => setDevotionalShareStatus(""), 2200);
        return;
      }

      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setDevotionalShareStatus("Link copied");
        window.setTimeout(() => setDevotionalShareStatus(""), 2200);
      }
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  };

  const shareStory = async (story) => {
    if (!story) return;

    const storyUrl = new URL("/#story-" + story.id, window.location.origin).href;
    const studentName = String(story.student_name || "FAS Student").trim();
    const college = String(story.college || "").trim();
    const title = studentName + " — FAS Student Testimony";
    const impact = String(story.impact_statement || "").replace(/\s+/g, " ").trim();
    const excerpt = String(story.testimony || "").replace(/\s+/g, " ").trim();
    const shortExcerpt = excerpt.length > 180 ? excerpt.slice(0, 177).trim() + "…" : excerpt;
    const shareText = [
      "A FAS student testimony: " + studentName,
      impact ? "“" + impact + "”" : "",
      "Read the full story: " + storyUrl,
      "Faith Alone Saves · Love in Fellowship & Truth"
    ].filter(Boolean).join("\n");

    // Match the live website story card's dark-mode colors, type hierarchy,
    // red accent, impact panel, quote preview and Read Full Story divider.
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    let storyFile = null;

    if (ctx) {
      const W = canvas.width;
      const H = canvas.height;
      const margin = 76;
      const colors = {
        background: "#0f1012",
        card: "#17191c",
        panel: "#20242A",
        border: "#34383D",
        photoBorder: "#41464D",
        red: "#B52A2A",
        premiumRed: "#E04444",
        rose: "#D9A3A0",
        white: "#F5F3EF",
        muted: "#B8B5B0",
        preview: "#F5F3EF"
      };
      const cardX = 30;
      const cardY = 30;
      const cardW = W - 60;
      const cardH = H - 60;
      const contentW = W - margin * 2;

      const roundedRect = (x, y, w, h, r) => {
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
        else {
          ctx.moveTo(x + r, y);
          ctx.arcTo(x + w, y, x + w, y + h, r);
          ctx.arcTo(x + w, y + h, x, y + h, r);
          ctx.arcTo(x, y + h, x + w, y, r);
          ctx.closePath();
        }
        ctx.closePath();
      };

      const wrapLines = (text, font, maxWidth, maxLines) => {
        ctx.font = font;
        const words = String(text || "").split(/\s+/).filter(Boolean);
        const lines = [];
        let line = "";
        for (const word of words) {
          const candidate = line ? line + " " + word : word;
          if (line && ctx.measureText(candidate).width > maxWidth) {
            lines.push(line);
            line = word;
          } else {
            line = candidate;
          }
        }
        if (line) lines.push(line);
        if (lines.length > maxLines) {
          lines.length = maxLines;
          let last = lines[maxLines - 1];
          while (last && ctx.measureText(last + "…").width > maxWidth) last = last.slice(0, -1);
          lines[maxLines - 1] = last.trimEnd() + "…";
        }
        return lines;
      };

      const drawLines = (lines, x, y, lineHeight, font, color) => {
        ctx.font = font;
        ctx.fillStyle = color;
        lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
      };

      const drawTrackedText = (text, x, y, tracking) => {
        let cursor = x;
        for (const character of text) {
          ctx.fillText(character, cursor, y);
          cursor += ctx.measureText(character).width + tracking;
        }
      };

      // Dark card shell and the same restrained red detail used on the website.
      ctx.fillStyle = colors.background;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = colors.card;
      roundedRect(cardX, cardY, cardW, cardH, 34);
      ctx.fill();
      ctx.strokeStyle = colors.border;
      ctx.lineWidth = 2;
      roundedRect(cardX, cardY, cardW, cardH, 34);
      ctx.stroke();

      ctx.fillStyle = colors.red;
      roundedRect(margin, 86, 78, 8, 4);
      ctx.fill();

      ctx.fillStyle = colors.premiumRed;
      ctx.font = "800 26px Arial, sans-serif";
      drawTrackedText("STUDENT TESTIMONY", margin, 142, 4);

      // Match the website's editorial "Stories of faith." lockup:
      // bold sans-serif in white, paired with italic Playfair Display in red.
      const headlineY = 204;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = colors.white;
      ctx.font = '700 46px "DM Sans", Arial, sans-serif';
      ctx.fillText("Stories of", margin, headlineY);
      const faithX = margin + ctx.measureText("Stories of ").width;
      ctx.fillStyle = colors.red;
      ctx.font = 'italic 600 46px "Playfair Display", Georgia, serif';
      ctx.fillText("faith.", faithX, headlineY);

      // Smaller, premium brand lockup: restrained uppercase name with a softer
      // serif tagline, matching the website's elegant editorial identity.
      const brandY = headlineY + 32;
      ctx.fillStyle = colors.white;
      ctx.font = '700 18px "DM Sans", Arial, sans-serif';
      ctx.fillText("FAITH ALONE SAVES", margin, brandY);
      const brandNameWidth = ctx.measureText("FAITH ALONE SAVES").width;
      ctx.fillStyle = colors.rose;
      ctx.font = 'italic 500 17px "Playfair Display", Georgia, serif';
      ctx.fillText("Love in Fellowship & Truth", margin + brandNameWidth + 12, brandY);

      // Preserve the portrait's lower edge so the identity and impact panel stay aligned.
      const photoY = brandY + 38;
      const photoBottom = 900;
      const photoBox = { x: margin, y: photoY, w: contentW, h: photoBottom - photoY };
      ctx.fillStyle = colors.photoBorder;
      roundedRect(photoBox.x - 4, photoBox.y - 4, photoBox.w + 8, photoBox.h + 8, 30);
      ctx.fill();
      ctx.save();
      roundedRect(photoBox.x, photoBox.y, photoBox.w, photoBox.h, 25);
      ctx.clip();

      let photoLoaded = false;
      if (story.photo) {
        try {
          const photo = new Image();
          photo.crossOrigin = "anonymous";
          photo.src = story.photo;
          await new Promise((resolve, reject) => {
            photo.onload = resolve;
            photo.onerror = reject;
          });
          // The site uses object-fit: contain; preserve the full original portrait.
          const scale = Math.min(photoBox.w / photo.width, photoBox.h / photo.height);
          const drawW = photo.width * scale;
          const drawH = photo.height * scale;
          ctx.fillStyle = "#171716";
          ctx.fillRect(photoBox.x, photoBox.y, photoBox.w, photoBox.h);
          ctx.drawImage(
            photo,
            photoBox.x + (photoBox.w - drawW) / 2,
            photoBox.y + (photoBox.h - drawH) / 2,
            drawW,
            drawH
          );
          photoLoaded = true;
        } catch {
          // Continue with the branded fallback if the image host blocks canvas access.
        }
      }
      if (!photoLoaded) {
        ctx.fillStyle = colors.panel;
        ctx.fillRect(photoBox.x, photoBox.y, photoBox.w, photoBox.h);
        ctx.fillStyle = colors.rose;
        ctx.font = "700 74px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText("FAS STORY", W / 2, photoBox.y + photoBox.h / 2);
        ctx.textAlign = "left";
      }
      ctx.restore();

      // Identity typography mirrors .storyEyebrow and .storyIdentity h3.
      let y = 957;
      ctx.fillStyle = colors.premiumRed;
      ctx.font = "900 22px Arial, sans-serif";
      drawTrackedText("STUDENT TESTIMONY", margin, y, 3);
      y += 55;

      ctx.fillStyle = colors.white;
      ctx.font = "800 47px Arial, sans-serif";
      const nameLines = wrapLines(studentName, "800 47px Arial, sans-serif", contentW, 2);
      drawLines(nameLines, margin, y, 54, "800 47px Arial, sans-serif", colors.white);
      y += nameLines.length * 54 + 4;

      if (college) {
        ctx.fillStyle = colors.muted;
        ctx.font = "500 25px Arial, sans-serif";
        const collegeLines = wrapLines(college, "500 25px Arial, sans-serif", contentW, 1);
        drawLines(collegeLines, margin, y, 34, "500 25px Arial, sans-serif", colors.muted);
        y += 40;
      }

      // Website .storyImpact: #20242A panel, red rail, muted label, bold italic Georgia.
      if (impact) {
        const impactFont = "italic 700 36px Georgia, 'Times New Roman', serif";
        const impactLines = wrapLines(impact, impactFont, contentW - 100, 4);
        const impactH = 66 + impactLines.length * 48 + 24;
        const impactY = y + 20;
        ctx.fillStyle = colors.panel;
        roundedRect(margin, impactY, contentW, impactH, 18);
        ctx.fill();
        ctx.fillStyle = colors.red;
        roundedRect(margin, impactY, 7, impactH, 3);
        ctx.fill();
        // Keep the original impact-panel label here, below the photo.
        ctx.fillStyle = colors.muted;
        ctx.font = "900 21px Arial, sans-serif";
        drawTrackedText("WHAT GOD DID", margin + 34, impactY + 43, 3);
        drawLines(impactLines, margin + 34, impactY + 94, 48, impactFont, colors.white);
        y = impactY + impactH + 34;
      } else {
        y += 24;
      }

      // Website .storyPreview: rose quote mark and Georgia excerpt.
      ctx.fillStyle = colors.premiumRed;
      ctx.font = "700 72px Georgia, 'Times New Roman', serif";
      ctx.fillText("“", margin, y + 20);
      y += 50;
      const previewLines = wrapLines(shortExcerpt || "Read the full testimony to discover the story.", "30px Georgia, 'Times New Roman', serif", contentW, 3);
      drawLines(previewLines, margin, y + 25, 48, "30px Georgia, 'Times New Roman', serif", colors.preview);
      y += 25 + previewLines.length * 48 + 28;

      // The Read Full Story row uses the site's divider, letter-spaced label and red arrow.
      ctx.strokeStyle = colors.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(margin, y);
      ctx.lineTo(W - margin, y);
      ctx.stroke();
      y += 58;
      ctx.fillStyle = colors.muted;
      ctx.font = "900 26px Arial, sans-serif";
      drawTrackedText("READ FULL STORY", margin, y, 4);
      ctx.fillStyle = colors.red;
      ctx.font = "bold 48px Arial, sans-serif";
      ctx.fillText("→", W - margin - 52, y + 5);

      ctx.fillStyle = colors.muted;
      ctx.font = "22px Arial, sans-serif";
      ctx.fillText("Open the shared link to read more", margin, y + 46);
      ctx.fillStyle = colors.rose;
      ctx.font = "700 21px Arial, sans-serif";
      drawTrackedText("FAS-FELLOWSHIP.ORG", margin, 1800, 3);

      try {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
        if (blob) storyFile = new File([blob], "fas-testimony-" + story.id + ".png", { type: "image/png" });
      } catch {
        storyFile = null;
      }
    }

    try {
      if (storyFile && navigator.canShare?.({ files: [storyFile] }) && navigator.share) {
        await navigator.share({ files: [storyFile], title, text: shareText });
        return;
      }

      if (navigator.share) {
        await navigator.share({ title, text: shareText, url: storyUrl });
        return;
      }
    } catch (error) {
      if (error?.name === "AbortError") return;
    }

    try {
      await navigator.clipboard.writeText(shareText);
      window.alert("Testimony message and Read More link copied. You can now paste it into WhatsApp or Instagram.");
    } catch {
      window.prompt("Copy this testimony message and Read More link:", shareText);
    }
  };
  const closeMenu = () => {
    setMenuOpen(false);
  };

  // Use the same measured scroll for every in-page navigation link.
  // On mobile, wait for the menu to close before measuring the target so
  // the browser cannot leave the page at the previous section.
  const handleSectionNavClick = (event, sectionId) => {
    event.preventDefault();
    closeMenu();

    const nextHash = `#${sectionId}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }

    window.setTimeout(() => {
      scrollToSection(sectionId);
    }, 80);
  };

  const getVisitorKey = () => {
    const storageKey = "fas-blog-visitor-key";
    try {
      let key = localStorage.getItem(storageKey);
      if (key) {
        key = key.replace(/[^a-zA-Z0-9]/g, "");
        if (key.length < 16) key = "";
      }

      if (!key) {
        key = typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID().replace(/-/g, "")
          : Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem(storageKey, key);
      }

      return key;
    } catch {
      return "guest" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
  };

  const loadBlogEngagement = async (slug) => {
    try {
      const visitorKey = getVisitorKey();
      const result = await fetchJsonWithRetry(
        `${API_BASE}/api/blog/${encodeURIComponent(slug)}/engagement/?visitor_key=${encodeURIComponent(visitorKey)}`
      );
      setBlogEngagement(result);
    } catch {
      setBlogEngagement({
        comments: [],
        reaction_counts: { like: 0, amen: 0, encouraged: 0 },
        total_reactions: 0,
        active_reaction: null
      });
    }
  };

  const submitBlogComment = async (event) => {
    event.preventDefault();
    if (commentSubmitting || !commentName.trim() || !commentText.trim()) return;

    setCommentSubmitting(true);
    setCommentFeedback("");

    try {
      const response = await fetch(
        `${API_BASE}/api/blog/${encodeURIComponent(blogPost.slug)}/engagement/`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: commentName.trim(),
            email: commentEmail.trim(),
            comment: commentText.trim()
          })
        }
      );

      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.comment?.[0] || "Unable to post your comment.");
      }

      setBlogEngagement((current) => ({
        ...current,
        comments: [result, ...(current.comments || [])]
      }));
      setCommentName("");
      setCommentEmail("");
      setCommentText("");
      setCommentFeedback("Your comment has been posted. Thank you for joining the conversation.");
    } catch (error) {
      setCommentFeedback(error?.message || "Unable to post your comment right now.");
    } finally {
      setCommentSubmitting(false);
    }
  };

  const reactToBlog = async (reaction) => {
    if (reactionSubmitting || !blogPost) return;
    setReactionSubmitting(true);

    try {
      const response = await fetch(
        `${API_BASE}/api/blog/${encodeURIComponent(blogPost.slug)}/react/`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reaction,
            visitor_key: getVisitorKey()
          })
        }
      );
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.detail || "Unable to save reaction.");
      setBlogEngagement((current) => ({ ...current, ...result }));
    } catch {
      // Keep the article usable if engagement is temporarily unavailable.
    } finally {
      setReactionSubmitting(false);
    }
  };




  const isEventsPage = window.location.pathname === "/events" || window.location.pathname === "/events/";
  const isDevotionsCalendarPage =
    window.location.pathname === "/devotions" ||
    window.location.pathname === "/devotions/" ||
    window.location.pathname === "/devotionals" ||
    window.location.pathname === "/devotionals/";
  const isBlogArticle = window.location.pathname.startsWith("/blog/");
  const coverWords = (blogPost?.title || "Faith Alone Saves").trim().split(/\s+/);
  const coverSplit = Math.max(1, Math.ceil(coverWords.length / 2));
  const coverLead = coverWords.slice(0, coverSplit).join(" ");
  const coverAccent = coverWords.slice(coverSplit).join(" ");


  if (isDevotionsCalendarPage) {
    const today = new Date();
    const todayKey = toDateKey(today);
    const devotionalStartDate = new Date(2026, 9, 7);
    const devotionalStartKey = toDateKey(devotionalStartDate);
    const devotionalHasStarted = todayKey >= devotionalStartKey;
    const calendarDevotionals = [
      ...(Array.isArray(data.devotionals) ? data.devotionals : []),
      ...(Array.isArray(devotionalArchive) ? devotionalArchive : [])
    ].filter((item, index, all) =>
      item?.slug && item?.date &&
      all.findIndex((candidate) => candidate.slug === item.slug) === index
    );
    const devotionByDate = calendarDevotionals.reduce((map, devotional) => {
      map[devotional.date] = devotional;
      return map;
    }, {});
    const todaysDevotional = devotionalHasStarted ? (devotionByDate[todayKey] || null) : null;
    const scheduledNextDevotional = data.next_devotional || null;
    const nextDevotionalIsLaunchDay =
      !devotionalHasStarted &&
      scheduledNextDevotional?.date === devotionalStartKey;
    const nextDevotionalDate = scheduledNextDevotional && !nextDevotionalIsLaunchDay
      ? fromDateKey(scheduledNextDevotional.date)
      : (!devotionalHasStarted
        ? new Date(
            devotionalStartDate.getFullYear(),
            devotionalStartDate.getMonth(),
            devotionalStartDate.getDate() + 1
          )
        : null);
    const nextDevotionalTime = scheduledNextDevotional && !nextDevotionalIsLaunchDay
      ? String(scheduledNextDevotional.release_time || "05:00:00").slice(0, 5)
      : "05:00";
    const upcomingDevotionals = calendarDevotionals
      .filter((devotional) => devotional.date > todayKey)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3);
    const calendarDays = getCalendarDays(devotionMonth);
    const monthLabel = devotionMonth.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric"
    });
    const isCurrentMonth =
      devotionMonth.getFullYear() === today.getFullYear() &&
      devotionMonth.getMonth() === today.getMonth();

    const shiftMonth = (amount) => {
      setDevotionMonth(
        (current) => new Date(current.getFullYear(), current.getMonth() + amount, 1)
      );
    };

    const jumpToToday = () => {
      setDevotionMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    };

    return (
      <div className={`site devotionsPage ${darkMode ? "devotionsPageDark" : "devotionsPageLight"}`}>
        <header className="navbar">
          <a href="/" className="brand" aria-label="Faith Alone Saves home">
            <img src="/branding/fas-logo.png" alt="Faith Alone Saves" width="1536" height="1024" />
          </a>
          <div className="navActions">
            <button
              type="button"
              className="themeToggle"
              onClick={toggleDarkMode}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <a href="/" className="textBtn">
              Back to FAS <ArrowRight size={16} />
            </a>
          </div>
        </header>

        <main className="devotionsPageMain">
          <section className="devotionsHero">
            <div className="devotionsHeroCopy">
              <span className="sectionLabel">FAS DAILY DEVOTIONAL</span>
              <h1>A daily walk with <em>God's Word.</em></h1>
              <p>
                Set aside a few quiet minutes each day for Scripture, reflection,
                prayer, and a practical step of faith.
              </p>
            </div>
            <div className="devotionsHeroBadge">
              <span className="devotionsHeroBadgeDot"></span>
              <span>{devotionalHasStarted ? "DAILY DEVOTIONAL" : "STARTING TOMORROW"}</span>
              <strong>{(devotionalHasStarted ? today : devotionalStartDate).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}</strong>
            </div>
          </section>

          <section className="devotionsTodayCard" aria-labelledby="today-devotional-title">
            <div className="devotionsTodayEyebrow">
              <span className="devotionsTodayMark"></span>
              {devotionalHasStarted ? "TODAY'S DEVOTIONAL" : "THE FIRST DEVOTIONAL"}
            </div>
            {loading ? (
              <div className="devotionsTodayLoading">
                <span className="devotionsLoadingOrb"></span>
                <p>Preparing today's devotional...</p>
              </div>
            ) : todaysDevotional ? (
              <div className="devotionsTodayContent">
                <div className="devotionsTodayDate">
                  <strong>{today.toLocaleDateString("en-US", { day: "2-digit" })}</strong>
                  <span>{today.toLocaleDateString("en-US", { month: "short" })}</span>
                </div>
                <div className="devotionsTodayMain">
                  <span className="devotionsTodayReference">{todaysDevotional.scripture_reference}</span>
                  <h2 id="today-devotional-title">{todaysDevotional.title}</h2>
                  <p className="devotionsTodayVerse">“{todaysDevotional.scripture_text}”</p>
                  <p className="devotionsTodayImpact">{todaysDevotional.impact_line}</p>
                  <a className="devotionsTodayLink" href={`/devotionals/${todaysDevotional.slug}`}>
                    Read today's devotional <ArrowRight size={17} />
                  </a>
                </div>
              </div>
            ) : (
              <div className="devotionsTodayEmpty">
                <div>
                  <span className="devotionsTodayReference">PREPARING THE NEXT WORD</span>
                  <h2 id="today-devotional-title">{devotionalHasStarted ? "Today's devotional is coming soon." : "FAS devotionals begin tomorrow."}</h2>
                  <p>{devotionalHasStarted ? "The FAS team is preparing a Scripture-led reflection for today. Please check back soon." : "Starting 7 October 2026, join us each day for Scripture, reflection, prayer, and a practical step of faith."}</p>
                </div>
              </div>
            )}
          </section>

          <section className="devotionsCalendarShell" aria-labelledby="devotions-calendar-title">
            <div className="devotionsCalendarHeader">
              <div>
                <span className="devotionsCalendarKicker">THE FAS READING CALENDAR</span>
                <h2 id="devotions-calendar-title">{monthLabel}</h2>
              </div>
              <div className="devotionsCalendarControls">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  disabled={devotionMonth.getFullYear() === 2026 && devotionMonth.getMonth() <= 9}
                  aria-label="Previous month"
                >
                  <ArrowRight size={18} style={{ transform: "rotate(180deg)" }} />
                </button>
                <button type="button" className="devotionsTodayBtn" onClick={jumpToToday}>
                  Today
                </button>
                <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month">
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>

            <div className="devotionsCalendarLegend">
              <span><i className="devotionLegendDot devotionLegendDot--published"></i> Devotional available</span>
              <span><i className="devotionLegendDot devotionLegendDot--today"></i> Today</span>
              <span><i className="devotionLegendDot devotionLegendDot--future"></i> Coming soon</span>
            </div>

            {loading ? (
              <div className="devotionsCalendarLoading">
                <span className="devotionsLoadingOrb"></span>
                <p>Preparing the FAS devotional calendar...</p>
              </div>
            ) : (
              <div className="devotionsCalendarGrid" role="grid" aria-label={`FAS devotionals for ${monthLabel}`}>
                {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((day) => (
                  <div className="devotionsWeekday" role="columnheader" key={day}>{day}</div>
                ))}

                {calendarDays.map((date, index) => {
                  if (!date) {
                    return <div className="devotionDay devotionDay--empty" key={`empty-${index}`} aria-hidden="true"></div>;
                  }

                  const dateKey = toDateKey(date);
                  const devotional = devotionByDate[dateKey];
                  const isToday = dateKey === todayKey;
                  const isBeforeStart = dateKey < devotionalStartKey;
                  const isPast = dateKey < todayKey;
                  const isFuture = dateKey >= devotionalStartKey && dateKey > todayKey;

                  const dayClass = [
                    "devotionDay",
                    isToday ? "devotionDay--today" : "",
                    devotional ? "devotionDay--published" : "",
                    isFuture && !devotional ? "devotionDay--future" : "",
                    (isPast || isBeforeStart) && !devotional ? "devotionDay--past" : ""
                  ].filter(Boolean).join(" ");

                  return (
                    <div
                      className={dayClass}
                      role="gridcell"
                      key={dateKey}
                      aria-label={`${date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}${devotional ? `: ${devotional.title}` : isFuture ? ": devotional coming soon" : isBeforeStart ? ": devotional series has not started" : ""}`}
                    >
                      <div className="devotionDayTop">
                        <span className="devotionDayNumber">{date.getDate()}</span>
                        {isToday && <span className="devotionTodayPill">TODAY</span>}
                      </div>

                      {devotional ? (
                        <a
                          href={`/devotionals/${devotional.slug}`}
                          className="devotionDayLink"
                          aria-label={`${devotional.title} — ${date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`}
                        >
                          <span className="devotionDayTitle">{devotional.title}</span>
                          <span className="devotionDayArrow"><ArrowRight size={13} /></span>
                        </a>
                      ) : isFuture ? (
                        <span className="devotionDayPlaceholder" aria-label="Devotional coming soon">•</span>
                      ) : (
                        <span className="devotionDayPlaceholder devotionDayPlaceholder--past">—</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="devotionsUpcoming" aria-labelledby="devotions-upcoming-title">
            <div className="devotionsUpcomingHeader">
              <div>
                <span className="sectionLabel">KEEP WALKING</span>
                <h2 id="devotions-upcoming-title">Coming next</h2>
              </div>
              <p>New Scripture-led reflections will appear here as the journey grows.</p>
            </div>
            {upcomingDevotionals.length > 0 ? (
              <div className="devotionsUpcomingList">
                {upcomingDevotionals.map((devotional) => (
                  <a
                    key={devotional.slug}
                    href={`/devotionals/${devotional.slug}`}
                    className="devotionsUpcomingItem"
                  >
                    <div className="devotionsUpcomingDate">
                      <strong>{fromDateKey(devotional.date).toLocaleDateString("en-US", { day: "2-digit" })}</strong>
                      <span>{fromDateKey(devotional.date).toLocaleDateString("en-US", { month: "short" })}</span>
                    </div>
                    <div className="devotionsUpcomingCopy">
                      <span>{devotional.scripture_reference}</span>
                      <h3>{devotional.title}</h3>
                    </div>
                    <ArrowRight size={18} />
                  </a>
                ))}
              </div>
            ) : (
              <div className="devotionsUpcomingEmpty">
                <span>•</span>
                <p>
                  {nextDevotionalDate
                    ? <>
                        The next devotional will appear on{" "}
                        <strong>
                          {nextDevotionalDate.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric"
                          })}
                        </strong>{" "}
                        at <strong>{nextDevotionalTime} AM IST</strong>.
                      </>
                    : "The next devotional will appear here when it is scheduled."}
                </p>
              </div>
            )}
          </section>

          <section className="devotionsCalendarFooter">
            <div>
              <span className="sectionLabel">A JOURNEY, NOT A CHECKLIST</span>
              <h2>One day. One Scripture. One step closer.</h2>
            </div>
            <p>
              New devotionals can be published day by day from the FAS admin,
              while this calendar remains available for the months and years ahead.
            </p>
          </section>
        </main>
      </div>
    );
  }

  if (isDevotionalPage) {
    return (
      <div className={`site devotionalPage ${darkMode ? "devotionalPageDark" : "devotionalPageLight"}`}>
        <header className="navbar">
          <a href="/" className="brand" aria-label="Faith Alone Saves home">
            <img src="/branding/fas-logo.png" alt="Faith Alone Saves" width="1536" height="1024" />
          </a>
          <div className="navActions">
            <button type="button" className="themeToggle" onClick={toggleDarkMode}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}>
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <a href="/devotions" className="textBtn">Devotion Calendar <ArrowRight size={16} /></a>
          </div>
        </header>
        <main className="devotionalPageMain">
          {devotionalLoading ? (
            <div className="devotionalState"><span className="sectionLabel">FAS DAILY DEVOTIONAL</span><p>Preparing today's devotional...</p></div>
          ) : !devotionalPost ? (
            <div className="devotionalState"><span className="sectionLabel">FAS DAILY DEVOTIONAL</span><h1>Devotional not found</h1><p>This devotional is no longer published or could not be loaded.</p><a href="/" className="primaryBtn">Back to FAS <ArrowRight size={17} /></a></div>
          ) : (
            <article className="devotionalArticle">
              <nav aria-label="Breadcrumb" style={{ maxWidth: 680, margin: "0 auto 22px", fontSize: 13, color: darkMode ? "#c8c0b2" : "#71685c" }}>
                <ol style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, listStyle: "none", margin: 0, padding: 0 }}>
                  <li><a href="/" style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>Home</a></li>
                  <li aria-hidden="true">/</li>
                  <li><a href="/devotions" style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>Daily Devotionals</a></li>
                  <li aria-hidden="true">/</li>
                  <li aria-current="page" style={{ fontWeight: 700 }}>{devotionalPost.title}</li>
                </ol>
              </nav>
              <div className="devotionalArticleEyebrow">FAS DAILY DEVOTIONAL</div>
              <div className="devotionalArticleDate">
                {new Date(devotionalPost.date + "T00:00:00").toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}
                <span>·</span><span>3 min read</span>
              </div>
              <h1>{devotionalPost.title}</h1>
              <div className="devotionalByline">By <strong>{devotionalPost.author}</strong></div>
              <button
                type="button"
                className="devotionalShareButton"
                onClick={shareDevotional}
                aria-label="Share this devotional"
                title="Share this devotional"
              >
                <Share2 size={16} />
                <span>{devotionalShareStatus || "Share devotional"}</span>
              </button>
              <DevotionalNavigation previous={previousDevotional} next={nextDevotional} placement="top" />
              <div className="devotionalScripture">
                <span>“</span>
                <p>{devotionalPost.scripture_text}</p>
                <strong className="devotionalReference devotionalReferenceEnglish">
                  {devotionalPost.scripture_reference}
                </strong>
                {devotionalPost.scripture_text_telugu && (
                  <div className="devotionalTeluguVerse">
                    <span className="devotionalTeluguLabel">తెలుగు వాక్యము</span>
                    <p>
                      {getCleanTeluguScriptureText(
                        devotionalPost.scripture_text_telugu,
                        devotionalPost.scripture_reference_telugu ||
                          getTeluguScriptureReference(devotionalPost.scripture_reference)
                      )}
                    </p>
                    <strong className="devotionalReference devotionalReferenceTelugu">
                      {devotionalPost.scripture_reference_telugu ||
                        getTeluguScriptureReference(devotionalPost.scripture_reference)}
                    </strong>
                  </div>
                )}
              </div>
              <div className="devotionalImpact"><span>THE IMPACT</span><strong>{devotionalPost.impact_line}</strong></div>
              <div className="devotionalBody">
                <span className="devotionalBodyLabel">REFLECTION</span>
                {devotionalPost.reflection.split(/\r?\n\s*\r?\n/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph.trim()}</p>)}
                <div className="devotionalPrayer">
                  <div className="devotionalPanelHeading">
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11Z" /><path d="M8 12h8M12 8v8" /></svg>
                    <span>PRAYER</span>
                  </div>
                  {devotionalPost.prayer.split(/\r?\n\s*\r?\n/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph.trim()}</p>)}
                </div>
                {devotionalPost.application && <div className="devotionalApplication">
                  <div className="devotionalPanelHeading">
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 17.5 9 11l4 4 8-9" /><path d="M15 6h6v6" /><path d="M4 21h16" /></svg>
                    <span>LIVE IT OUT</span>
                  </div>
                  <p>{devotionalPost.application}</p>
                </div>}
              </div>
              <DevotionalNavigation previous={previousDevotional} next={nextDevotional} placement="bottom" />
              {devotionalNavigationItems.filter((item) => item.slug !== currentDevotionalSlug).length > 0 && (
                <nav
                  className="devotionalRelated"
                  aria-label="Related devotionals"
                  style={{ maxWidth: 680, margin: "28px auto 20px", padding: "22px 24px", borderRadius: 16, background: darkMode ? "rgba(255,255,255,.06)" : "#f5f1e9", border: darkMode ? "1px solid rgba(255,255,255,.1)" : "1px solid #e9e1d4" }}
                >
                  <span style={{ display: "block", fontSize: 10, fontWeight: 800, letterSpacing: ".16em", color: darkMode ? "#d8b978" : "#98702d", marginBottom: 8 }}>CONTINUE YOUR JOURNEY</span>
                  <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, margin: "0 0 14px", color: "inherit" }}>Explore more devotionals</h2>
                  <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 9 }}>
                    {selectRelatedDevotionals(devotionalPost, devotionalNavigationItems, 6)
                      .map((item) => (
                        <li key={item.slug}>
                          <a href={`/devotionals/${encodeURIComponent(item.slug)}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 0", color: "inherit", textDecoration: "none", borderBottom: darkMode ? "1px solid rgba(255,255,255,.1)" : "1px solid #e5ded2" }}>
                            <span>{item.title}</span>
                            <span aria-hidden="true" style={{ color: darkMode ? "#d8b978" : "#98702d" }}>→</span>
                          </a>
                        </li>
                      ))}
                  </ul>
                  <a href="/devotions" style={{ display: "inline-block", marginTop: 14, fontWeight: 750, color: darkMode ? "#e4c98e" : "#8d2929", textDecoration: "underline", textUnderlineOffset: 4 }}>Browse the full devotional calendar</a>
                </nav>
              )}
              {selectRelatedBlogPosts(devotionalPost, data.blog, 3).length > 0 && (
                <nav className="devotionalRelated" aria-label="Related FAS journal articles" style={{ maxWidth: 680, margin: "20px auto 28px", padding: "22px 24px", borderRadius: 16, background: darkMode ? "rgba(255,255,255,.06)" : "#f5f1e9", border: darkMode ? "1px solid rgba(255,255,255,.1)" : "1px solid #e9e1d4" }}>
                  <span style={{ display: "block", fontSize: 10, fontWeight: 800, letterSpacing: ".16em", color: darkMode ? "#d8b978" : "#98702d", marginBottom: 8 }}>FROM THE FAS JOURNAL</span>
                  <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, margin: "0 0 14px", color: "inherit" }}>Read further on this theme</h2>
                  <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 9 }}>
                    {selectRelatedBlogPosts(devotionalPost, data.blog, 3).map((post) => (
                      <li key={post.slug}>
                        <a href={`/blog/${encodeURIComponent(post.slug)}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 0", color: "inherit", textDecoration: "none", borderBottom: darkMode ? "1px solid rgba(255,255,255,.1)" : "1px solid #e5ded2" }}>
                          <span>{post.title}</span>
                          <span aria-hidden="true" style={{ color: darkMode ? "#d8b978" : "#98702d" }}>→</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                  <a href="/blog" style={{ display: "inline-block", marginTop: 14, fontWeight: 750, color: darkMode ? "#e4c98e" : "#8d2929", textDecoration: "underline", textUnderlineOffset: 4 }}>Explore the FAS Journal</a>
                </nav>
              )}
              <div className="devotionalFooter">FAITH · FELLOWSHIP · TRUTH <span>FAS</span></div>
            </article>
          )}
        </main>
      </div>
    );
  }

  if (currentPath === "/media") {
    return <MediaPage data={data} darkMode={darkMode} toggleDarkMode={toggleDarkMode} />;
  }

  const resourceKind = currentPath === "/ebooks" ? "ebooks" : currentPath === "/study-resources" ? "study" : currentPath === "/sermons" ? "sermons" : null;
  if (resourceKind) {
    return <ResourceLibraryPage kind={resourceKind} data={data} darkMode={darkMode} toggleDarkMode={toggleDarkMode} />;
  }

  if (isEventsPage) {
    return (
      <div className={`site eventsPage ${darkMode ? "eventsPageDark" : "eventsPageLight"}`}>
        <header className="navbar">
          <a href="/" className="brand" aria-label="Faith Alone Saves home">
            <img src="/branding/fas-logo.png" alt="Faith Alone Saves" width="1536" height="1024" />
          </a>
          <div className="navActions">
            <button type="button" className="themeToggle" onClick={toggleDarkMode}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}>
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <a href="/#events" className="textBtn">Back to FAS <ArrowRight size={16} /></a>
          </div>
        </header>
        <main className="eventsPageMain">
          <div className="eventsPageHero">
            <span className="sectionLabel">WHAT'S NEXT</span>
            <h1>Upcoming <em>Events</em></h1>
            <p>Gather with FAS for Scripture, worship, fellowship and conversations that point us back to Christ.</p>
          </div>
          {loading ? (
            <div className="emptyState"><CalendarDays size={24} /><p>Loading upcoming events...</p></div>
          ) : visibleUpcomingEvents.length === 0 ? (
            <div className="emptyState"><CalendarDays size={24} /><p>No upcoming FAS events are currently scheduled.</p></div>
          ) : (
            <div className="eventGrid eventsPageGrid">
              {visibleUpcomingEvents.map((event) => {
                const eventStatus = getEventStatus(event, eventClock);
                const canJoinEvent = Boolean(event.meeting_url) && eventStatus.key !== "ended";

                return (
                <article className="eventCard eventCardPremium reveal-item" key={event.id}>
                  <div className="eventDate">
                    <span className="eventDateMonth">{new Date(event.date + "T00:00:00").toLocaleDateString("en-US", { month: "short" })}</span>
                    <strong>{new Date(event.date + "T00:00:00").toLocaleDateString("en-US", { day: "2-digit" })}</strong>
                    <span className="eventDateDay">{new Date(event.date + "T00:00:00").toLocaleDateString("en-US", { weekday: "short" })}</span>
                  </div>
                  <div className="eventCardMain">
                    <div className="eventCardTopline">
                      <span className="eventType">{(event.event_type || "event").replace(/-/g, " ")}</span>
                      {event.mode && <span className="eventModeBadge">{event.mode}</span>}
                      {event.meeting_url && <span className="eventLiveBadge"><span className="eventLiveDot"></span>Google Meet</span>}
                    </div>
                    <div className={`eventPageStatus eventPageStatus--${eventStatus.key}`}>
                      <span className="eventPageStatusDot"></span>
                      <strong>{eventStatus.label}</strong>
                      {eventStatus.detail && <span>{eventStatus.detail}</span>}
                    </div>
                    <h2>{event.title}</h2>
                    <div className="eventMetaRow eventMetaPremium">
                      {event.time && <span className="eventTimeChip"><Clock3 size={14} /><span><small>TIME</small><strong>{event.time}</strong></span></span>}
                      {event.location && <span className="eventLocationChip"><MapPin size={14} /><span>{event.location}</span></span>}
                    </div>
                    <EventSessionDisplay event={event} />
                    {event.description && <p className="muted">{event.description}</p>}
                  </div>
                  <div className="eventCardAction">
                    <div className="eventActionStack">
                      <span className="eventActionHint">EVENT DETAILS</span>
                      <button type="button" className="eventDetailsBtn" onClick={() => setSelectedEvent(event)}>More Details <ArrowRight size={16} /></button>
                      {canJoinEvent ? (
                        <a className={`eventJoinBtn eventJoinBtn--${eventStatus.key}`} href={event.meeting_url} target="_blank" rel="noopener noreferrer">
                          {eventStatus.button}
                          <ArrowRight size={16} />
                        </a>
                      ) : eventStatus.key === "ended" ? (
                        <span className="eventJoinBtn eventJoinBtn--ended" aria-disabled="true">
                          Event Ended
                          <span className="eventEndedCheck">✓</span>
                        </span>
                      ) : !event.meeting_url && event.registration_url ? (
                        <a className="eventJoinBtn eventRegisterBtn" href={event.registration_url} target="_blank" rel="noopener noreferrer">Register / View <ArrowRight size={16} /></a>
                      ) : null}
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          )}

          {pastEvents.length > 0 && (
            <section className="pastEventsSection" aria-labelledby="past-events-title">
              <div className="pastEventsHeader">
                <div>
                  <span className="sectionLabel">LOOKING BACK</span>
                  <h2 id="past-events-title">Past <em>Events</em></h2>
                </div>
                <p>Previous FAS gatherings remain here as a record of our fellowship, teaching, and shared journey.</p>
              </div>
              <div className="pastEventsList">
                {pastEvents.map((event) => (
                  <article className="pastEventCard" key={event.id}>
                    <div className="pastEventDate">
                      <strong>{new Date(event.date + "T00:00:00").toLocaleDateString("en-US", { day: "2-digit" })}</strong>
                      <span>{new Date(event.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", year: "numeric" })}</span>
                    </div>
                    <div className="pastEventCopy">
                      <span>{(event.event_type || "event").replace(/-/g, " ")}</span>
                      <h3>{event.title}</h3>
                      <p>{String(event.speaker_name || "").trim() ? "With " + event.speaker_name : "Discussion"}</p>
                    </div>
                    <button type="button" className="pastEventDetailsBtn" onClick={() => setSelectedEvent(event)}>
                      View details <ArrowRight size={15} />
                    </button>
                  </article>
                ))}
              </div>
            </section>
          )}
        </main>
        {selectedEvent && (
          <div className="eventDetailsModalOverlay" role="dialog" aria-modal="true" aria-label={`Event details for ${selectedEvent.title}`} onClick={() => setSelectedEvent(null)}>
            <div className="eventDetailsModal" onClick={(event) => event.stopPropagation()}>
              <button type="button" className="eventDetailsModalClose" onClick={() => setSelectedEvent(null)} aria-label="Close event details"><X size={22} /></button>
              <div className="eventDetailsModalMedia">
                {selectedEvent.image_url ? <><img className="eventDetailsModalMediaBackdrop" src={selectedEvent.image_url} aria-hidden="true" loading="eager" decoding="async" alt="" /><img className="eventDetailsModalMediaImage" src={selectedEvent.image_url} loading="eager" decoding="async" alt={selectedEvent.title} /></> : <div className="eventDetailsPosterFallback"><span>FAS</span><small>EVENT POSTER</small></div>}
                <div className="eventDetailsModalMediaOverlay"><span>{(selectedEvent.event_type || "event").replace(/-/g, " ")}</span>{selectedEvent.mode && <strong>{selectedEvent.mode}</strong>}</div>
              </div>
              <div className="eventDetailsModalBody">
                <div className="eventDetailsModalEyebrow">FAS GATHERING</div><h2>{selectedEvent.title}</h2>
                <div className="eventDetailsModalMeta">
                  <div><CalendarDays size={17} /><span>{new Date(selectedEvent.date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span></div>
                  {selectedEvent.time && <div><span className="eventMetaBullet">TIME</span><span>{selectedEvent.time}</span></div>}
                  {selectedEvent.location && <div><span className="eventMetaBullet">LOCATION</span><span>{selectedEvent.location}</span></div>}
                </div>
                <EventSessionDisplay event={selectedEvent} variant="details" />
                {selectedEvent.description && <div className="eventDetailsDescription"><span className="eventDetailsLabel">ABOUT THIS GATHERING</span><p>{selectedEvent.description}</p></div>}
                <div className="eventDetailsActions">
                  {selectedEvent.meeting_url && <a className="eventDetailsPrimary" href={selectedEvent.meeting_url} target="_blank" rel="noopener noreferrer">Join Google Meet <ArrowRight size={17} /></a>}
                  {selectedEvent.registration_url && <a className="eventDetailsSecondary" href={selectedEvent.registration_url} target="_blank" rel="noopener noreferrer">Register / More Information <ArrowRight size={17} /></a>}
                </div>
                <div className="eventDetailsFooter"><span>FAITH · FELLOWSHIP · TRUTH</span><span>FAS</span></div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (isBlogArticle) {
    return (
      <div className={`site blogArticlePage ${darkMode ? "blogArticleDark" : "blogArticleLight"}`}>
        <header className="navbar">
          <a href="/" className="brand">
            <img
              src="/branding/fas-logo.png"
              alt="Faith Alone Saves"
              width="1536"
              height="1024"
            />
          </a>

          <div className="navActions">
            <button
              type="button"
              className="themeToggle"
              onClick={toggleDarkMode}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <a href="/" className="textBtn">
              Back to FAS <ArrowRight size={16} />
            </a>
          </div>
        </header>

        <main className="blogArticle">
          {blogLoading ? (
            <div className="blogArticleState">
              <p>Loading article...</p>
            </div>
          ) : !blogPost ? (
            <div className="blogArticleState">
              <span className="sectionLabel">FAS BLOG</span>
              <h1>Article not found</h1>
              <p>
                This blog article could not be found or is no longer published.
              </p>
              <a href="/" className="primaryBtn">
                Back to FAS <ArrowRight size={17} />
              </a>
            </div>
          ) : (
            <article className="blogArticleContent">
              <nav className="blogBreadcrumbs" aria-label="Breadcrumb">
                <a href="/">Faith Alone Saves</a>
                <span aria-hidden="true">/</span>
                <a href="/blog">FAS Blog</a>
                <span aria-hidden="true">/</span>
                <span>{blogPost.title}</span>
              </nav>

              <div className="blogArticleHeader">
                <div className="blogArticleTopCover">
                  {blogPost.cover_image_url ? (
                    <figure className="blogArticleCover blogArticleCoverPhoto">
                      <img
                        src={blogPost.cover_image_url}
                        loading="eager"
                        fetchPriority="high"
                        decoding="async"
                        alt={blogPost.title + " — Faith Alone Saves"}
                      />
                      <figcaption>Faith Alone Saves · FAS Journal</figcaption>
                    </figure>
                  ) : (
                    <div className="blogArticleCover blogArticleCoverFallback" aria-label={blogPost.title}>
                      <div className="blogArticleCoverGlow"></div>
                      <div className="blogArticleCoverOrnament">
                        <span></span>
                        <i></i>
                        <span></span>
                      </div>
                      <div className="blogArticleCoverEdition">
                        FAS JOURNAL · {(blogPost.category || "REFLECTION").replace("-", " ").toUpperCase()}
                      </div>
                      <div className="blogArticleCoverTitle">
                        <span>{coverLead}</span>
                        {coverAccent && <em>{coverAccent}</em>}
                      </div>
                      <div className="blogArticleCoverVerse">FAITH · FELLOWSHIP · TRUTH</div>
                      <div className="blogArticleCoverLine"></div>
                    </div>
                  )}
                </div>

                <div className="blogArticleMeta">
                  <span className="blogArticleAuthor">
                    <span className="blogArticleAuthorLabel">BY</span>
                    <strong>{blogPost.author}</strong>
                  </span>
                  {blogPost.published_at && (
                    <span>
                      {new Date(blogPost.published_at).toLocaleDateString(
                        "en-US",
                        {
                          day: "numeric",
                          month: "long",
                          year: "numeric"
                        }
                      )}
                    </span>
                  )}
                </div>

                <div className="blogArticleHeaderRule" aria-hidden="true">
                  <span></span>
                </div>
              </div>

              <div className="blogArticleBody">
                <div className="articleIntro" aria-label="Article summary">
                  <span className="articleIntroEyebrow">IN THIS ARTICLE</span>
                  <p>
                    {blogPost.excerpt ||
                      "A reflection from Faith Alone Saves on faith, Scripture, and Christian life."}
                  </p>
                </div>

                {blogPost.content
                  ?.split(/\r?\n\s*\r?\n/)
                  .filter((paragraph) => paragraph.trim())
                  .map((paragraph, index) => {
                    const cleanParagraph = paragraph.trim();

                    if (cleanParagraph.startsWith("### ")) {
                      return (
                        <h3 key={index}>
                          {cleanParagraph.replace(/^### /, "")}
                        </h3>
                      );
                    }

                    if (cleanParagraph.startsWith("## ")) {
                      return (
                        <h2 key={index}>
                          {cleanParagraph.replace(/^## /, "")}
                        </h2>
                      );
                    }

                    return (
                      <p key={index}>
                        {paragraph
                          .split(/\r?\n/)
                          .map((line, lineIndex, lines) => (
                            <Fragment key={lineIndex}>
                              {line}
                              {lineIndex < lines.length - 1 && <br />}
                            </Fragment>
                          ))}
                      </p>
                    );
                  })}
              </div>

              <section className="blogEngagement" aria-labelledby="blog-engagement-title">
                <div className="blogEngagementHeader">
                  <div>
                    <span className="blogEngagementEyebrow">JOIN THE CONVERSATION</span>
                    <h2 id="blog-engagement-title">What did this reflection stir in you?</h2>
                    <p>Share a thought, encouragement, or a Scripture that spoke to you.</p>
                  </div>
                  <div className="blogEngagementCount">
                    <strong>{blogEngagement.comments.length}</strong>
                    <span>COMMENTS</span>
                  </div>
                </div>

                <div className="blogReactionBar">
                  <span className="blogReactionPrompt">Respond with a little love</span>
                  <div className="blogReactionActions">
                    {[
                      ["like", "Like", Heart],
                      ["amen", "Amen", Sparkles],
                      ["encouraged", "Encouraged", MessageCircle]
                    ].map(([key, label, Icon]) => (
                      <button
                        key={key}
                        type="button"
                        className={`blogReactionBtn ${blogEngagement.active_reaction === key ? "active" : ""}`}
                        onClick={() => reactToBlog(key)}
                        disabled={reactionSubmitting}
                        aria-pressed={blogEngagement.active_reaction === key}
                      >
                        <Icon size={17} />
                        <span>{label}</span>
                        <strong>{blogEngagement.reaction_counts?.[key] || 0}</strong>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="blogCommentsLayout">
                  <form className="blogCommentForm" onSubmit={submitBlogComment}>
                    <div className="blogCommentFormTop">
                      <div>
                        <span className="blogFormKicker">LEAVE A THOUGHT</span>
                        <h3>Join the FAS community</h3>
                      </div>
                      <MessageCircle size={23} />
                    </div>
                    <div className="blogFormGrid">
                      <label>
                        <span>Name</span>
                        <input
                          value={commentName}
                          onChange={(event) => setCommentName(event.target.value)}
                          maxLength={80}
                          required
                          placeholder="Your name"
                        />
                      </label>
                      <label>
                        <span>Email <small>(optional)</small></span>
                        <input
                          type="email"
                          value={commentEmail}
                          onChange={(event) => setCommentEmail(event.target.value)}
                          placeholder="you@example.com"
                        />
                      </label>
                    </div>
                    <label>
                      <span>Your comment</span>
                      <textarea
                        value={commentText}
                        onChange={(event) => setCommentText(event.target.value)}
                        maxLength={2000}
                        required
                        rows={5}
                        placeholder="Share your reflection, encouragement, or Scripture..."
                      />
                    </label>
                    <div className="blogCommentSubmitRow">
                      <small>Your email stays private and is never displayed publicly.</small>
                      <button className="primaryBtn" type="submit" disabled={commentSubmitting}>
                        {commentSubmitting ? "Posting..." : "Post Comment"}
                        <Send size={16} />
                      </button>
                    </div>
                    {commentFeedback && <p className="blogCommentFeedback" role="status">{commentFeedback}</p>}
                  </form>

                  <div className="blogCommentsList">
                    {blogEngagement.comments.length === 0 ? (
                      <div className="blogCommentsEmpty">
                        <Quote size={20} />
                        <p>Be the first to share a thought on this article.</p>
                      </div>
                    ) : (
                      blogEngagement.comments.map((comment) => (
                        <article className="blogCommentCard" key={comment.id}>
                          <div className="blogCommentAvatar">{comment.name.charAt(0).toUpperCase()}</div>
                          <div>
                            <div className="blogCommentMeta">
                              <strong>{comment.name}</strong>
                              <time dateTime={comment.created_at}>
                                {new Date(comment.created_at).toLocaleDateString("en-US", {
                                  day: "numeric", month: "short", year: "numeric"
                                })}
                              </time>
                            </div>
                            <p>{comment.comment}</p>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </div>
              </section>

              {(data.blog || []).filter((post) => String(post.slug) !== String(blogPost.slug)).length > 0 && (
                <section className="relatedArticles" aria-labelledby="related-articles-title">
                  <div className="sectionLabel">KEEP READING</div>
                  <h2 id="related-articles-title">More from the FAS Blog</h2>
                  <div className="relatedArticlesGrid">
                    {(data.blog || [])
                      .filter((post) => String(post.slug) !== String(blogPost.slug))
                      .slice(0, 3)
                      .map((post) => (
                        <article className="relatedArticleCard" key={post.id}>
                          <span className="blogCategory">
                            {(post.category || "other").replace("-", " ")}
                          </span>
                          <h3>{post.title}</h3>
                          {post.excerpt && <p>{post.excerpt}</p>}
                          <a href={`/blog/${post.slug}`} className="textBtn">
                            Read related article <ArrowRight size={16} />
                          </a>
                        </article>
                      ))}
                  </div>
                </section>
              )}

              {selectRelatedDevotionals(blogPost, devotionalArchive, 3).length > 0 && (
                <section className="relatedArticles" aria-labelledby="related-devotionals-title">
                  <div className="sectionLabel">SCRIPTURE & REFLECTION</div>
                  <h2 id="related-devotionals-title">Continue with a daily devotional</h2>
                  <div className="relatedArticlesGrid">
                    {selectRelatedDevotionals(blogPost, devotionalArchive, 3).map((item) => (
                      <article className="relatedArticleCard" key={item.slug}>
                        <span className="blogCategory">{item.scripture_reference || "FAS DAILY DEVOTIONAL"}</span>
                        <h3>{item.title}</h3>
                        {item.impact_line && <p>{item.impact_line}</p>}
                        <a href={`/devotionals/${encodeURIComponent(item.slug)}`} className="textBtn">
                          Read devotional <ArrowRight size={16} />
                        </a>
                      </article>
                    ))}
                  </div>
                  <a href="/devotions" className="textBtn">Browse all devotionals <ArrowRight size={16} /></a>
                </section>
              )}
              <div className="blogArticleFooter">
                <div className="blogShare">
                  <div className="blogShareLabel">
                    Share this article
                  </div>

                  <div className="blogShareActions">
                    <button
                      type="button"
                      className="blogShareBtn"
                      onClick={() => {
                        const url = window.location.href;
                        const text = `${blogPost.title} — ${url}`;
                        window.open(
                          `https://wa.me/?text=${encodeURIComponent(text)}`,
                          "_blank",
                          "noopener,noreferrer"
                        );
                      }}
                    >
                      WhatsApp
                    </button>

                    <button
                      type="button"
                      className="blogShareBtn"
                      onClick={() => {
                        const url = window.location.href;
                        window.open(
                          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
                          "_blank",
                          "noopener,noreferrer"
                        );
                      }}
                    >
                      Facebook
                    </button>

                    <button
                      type="button"
                      className="blogShareBtn"
                      onClick={() => {
                        const url = window.location.href;
                        window.open(
                          `https://twitter.com/intent/tweet?text=${encodeURIComponent(blogPost.title)}&url=${encodeURIComponent(url)}`,
                          "_blank",
                          "noopener,noreferrer"
                        );
                      }}
                    >
                      X
                    </button>

                    <button
                      type="button"
                      className="blogShareBtn"
                      onClick={() => {
                        const url = window.location.href;
                        window.open(
                          `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(blogPost.title)}`,
                          "_blank",
                          "noopener,noreferrer"
                        );
                      }}
                    >
                      Telegram
                    </button>

                    <button
                      type="button"
                      className="blogShareBtn"
                      onClick={() => {
                        const url = window.location.href;
                        window.open(
                          `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
                          "_blank",
                          "noopener,noreferrer"
                        );
                      }}
                    >
                      LinkedIn
                    </button>

                    <button
                      type="button"
                      className="blogShareBtn"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            window.location.href
                          );
                          window.alert("Article link copied.");
                        } catch {
                          window.prompt(
                            "Copy this article link:",
                            window.location.href
                          );
                        }
                      }}
                    >
                      Copy Link
                    </button>

                    {typeof navigator !== "undefined" &&
                      navigator.share && (
                        <button
                          type="button"
                          className="blogShareBtn blogNativeShare"
                          onClick={async () => {
                            try {
                              await navigator.share({
                                title: blogPost.title,
                                text: blogPost.excerpt || blogPost.title,
                                url: window.location.href
                              });
                            } catch {
                              // User cancelled the native share sheet.
                            }
                          }}
                        >
                          <Share2 size={15} />
                          Share
                        </button>
                      )}
                  </div>
                </div>

                <a href="/blog" className="primaryBtn">
                  <ArrowRight
                    size={17}
                    style={{ transform: "rotate(180deg)" }}
                  />
                  Back to FAS Blog
                </a>
              </div>
            </article>
          )}


        </main>
      </div>
    );
  }



  return (
    <div className="site" data-page={(() => {
      const path = window.location.pathname.replace(/\/$/, "") || "/";
      const routes = { "/about": "about", "/events": "events", "/stories": "stories", "/blog": "blog", "/media": "media", "/gallery": "gallery", "/connect": "connect" };
      return routes[path] || "home";
    })()}>
      <header className="navbar">
        <a
          href="/"
          className="brand"
          onClick={closeMenu}
        >
          <img
            src="/branding/fas-logo.png"
            alt="Faith Alone Saves"
            width="1536"
            height="1024"
            fetchPriority="high"
            loading="eager"
            decoding="async"
          />
        </a>

        <nav id="main-navigation" className={menuOpen ? "mobileOpen" : ""} aria-label="Main navigation">
          <a href="/" onClick={closeMenu} aria-label="Go to FAS homepage">Home</a>
          <a href="/about" onClick={closeMenu}>About</a>
          <a href="/events" onClick={closeMenu}>Events</a>
          <a href="/stories" onClick={closeMenu}>Stories</a>
          <a href="/blog" onClick={closeMenu}>Blog</a>
          <a href="/devotions" onClick={closeMenu}>Devotions</a>
          <a href="/sermons" onClick={closeMenu}>Resources</a>
          <a href="/gallery" onClick={closeMenu}>Gallery</a>
          <a href="/connect" className="mobileConnectLink" onClick={closeMenu}>
            <span>Connect with FAS</span><ArrowRight size={16} />
          </a>
        </nav>

        <div className="navActions">
          <button
            type="button"
            className="themeToggle"
            onClick={toggleDarkMode}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <a
            className="navCta"
            href="/connect"
            onClick={closeMenu}
          >
            Connect
            <ArrowRight size={16} />
          </a>
        </div>

        <button
          className="menuBtn"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => setMenuOpen((value) => !value)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      <main id="top">
        <section className="hero reveal-section">
          <div className="fasChristmasSky" aria-hidden="true">
            <span className="fasChristmasStarField"></span>
            <span className="fasBethlehemStar"><i></i></span>
            <span className="fasFallingStar"></span>
            <span className="fasChristmasHorizon"></span>
          </div>
          <div className="fasChristmasSanta" aria-hidden="true">
            <svg viewBox="0 0 440 190" role="presentation">
              <defs>
                <linearGradient id="sleighRuby" x1="0" y1="0" x2="0.9" y2="1">
                  <stop offset="0" stopColor="#E85A55"/><stop offset=".48" stopColor="#A91F32"/><stop offset="1" stopColor="#641522"/>
                </linearGradient>
                <linearGradient id="sleighGold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#FFF0B8"/><stop offset=".5" stopColor="#D6AD58"/><stop offset="1" stopColor="#9A6A2D"/>
                </linearGradient>
                <linearGradient id="sleighFur" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#FFFFFF"/><stop offset="1" stopColor="#D9D5CA"/>
                </linearGradient>
                <linearGradient id="sleighWood" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#8A4B2A"/><stop offset="1" stopColor="#422319"/>
                </linearGradient>
                <filter id="sleighShadow" x="-20%" y="-30%" width="140%" height="170%">
                  <feGaussianBlur stdDeviation="4"/>
                </filter>
              </defs>
              <ellipse cx="217" cy="166" rx="190" ry="10" fill="#001B13" opacity=".3" filter="url(#sleighShadow)"/>
              {/* Reindeer pair leading the sleigh */}
              <g transform="translate(278 35)" stroke="#68452D" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <g fill="#9A6844">
                  <path d="M25 57c7-18 25-24 43-16l17 13-9 17-35 2-18-7Z"/>
                  <path d="M69 48 84 32l18 5 8 14-12 8-21-3Z"/>
                  <path d="m96 38 7-12 5 2-4 15Z"/>
                  <path d="M38 67 34 98l-5 17 8 2 10-18 8-24m22-11 3 28 9 17 7-3-5-21 1-22" fill="none"/>
                  <path d="M89 33 85 15m0 8-12-9m13 13 12-11m-9 8 2-14m12 19 9-9m-9 9 13 1" fill="none" stroke="#8D633E" strokeWidth="4"/>
                  <path d="M21 53 7 43 4 48l15 15" fill="none"/>
                </g>
                <path d="M88 53c8 3 14 2 20-2" fill="none" stroke="#3B2920" strokeWidth="2"/>
                <circle cx="96" cy="45" r="2.5" fill="#211812" stroke="none"/>
                <path d="M82 54 95 59 92 69 78 64Z" fill="#A51F31" stroke="#D9B15E" strokeWidth="2"/>
                <path d="M88 59 102 64" fill="none" stroke="#D9B15E" strokeWidth="2"/>
                <path d="M26 59 4 55" fill="none" stroke="#D9B15E" strokeWidth="2"/>
              </g>
              <g transform="translate(342 65) scale(.72)" stroke="#68452D" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M25 57c7-18 25-24 43-16l17 13-9 17-35 2-18-7Z" fill="#B17A4E"/>
                <path d="M69 48 84 32l18 5 8 14-12 8-21-3Z" fill="#B17A4E"/>
                <path d="m96 38 7-12 5 2-4 15Z" fill="#B17A4E"/>
                <path d="M38 67 34 98l-5 17 8 2 10-18 8-24m22-11 3 28 9 17 7-3-5-21 1-22" fill="none"/>
                <path d="M89 33 85 15m0 8-12-9m13 13 12-11m-9 8 2-14m12 19 9-9m-9 9 13 1" fill="none" stroke="#8D633E" strokeWidth="4"/>
                <path d="M82 54 95 59 92 69 78 64Z" fill="#A51F31" stroke="#D9B15E" strokeWidth="2"/>
                <circle cx="96" cy="45" r="2.5" fill="#211812" stroke="none"/>
              </g>
              {/* Gold reins from reindeer to sleigh */}
              <path d="M292 91c-35 8-44 24-72 31M353 104c-46 2-61 12-89 20" fill="none" stroke="#D8B15F" strokeWidth="2.2" strokeDasharray="4 3"/>
              {/* Sleigh runners and curled front */}
              <path d="M28 143c-8 16 3 27 30 28h157c34 0 52-9 59-22 3-6-1-11-7-10-8 2-12 10-25 12H58c-16 0-22-5-18-12 3-5-7-8-12 4Z" fill="none" stroke="url(#sleighGold)" strokeWidth="6" strokeLinecap="round"/>
              <path d="M30 140c-10-13-8-28 6-35 7-4 15-3 21 2-11 1-17 8-15 16 2 7 8 10 18 10" fill="none" stroke="url(#sleighGold)" strokeWidth="5" strokeLinecap="round"/>
              {/* Sleigh body */}
              <path d="M42 88c36 11 85 14 139 10 30-2 55-12 73-26l13 10c-11 37-38 54-83 57H87c-35 0-53-17-45-51Z" fill="url(#sleighRuby)" stroke="url(#sleighGold)" strokeWidth="4"/>
              <path d="M48 101c48 12 125 13 183-2" fill="none" stroke="#F5D88E" strokeWidth="3" opacity=".9"/>
              <path d="M60 120c50 11 120 10 166-3" fill="none" stroke="#681827" strokeWidth="3" opacity=".8"/>
              <path d="M75 85c-1-16 10-27 25-29h77c18 0 33 11 40 29-42 14-99 15-142 0Z" fill="#7E1B2A" stroke="url(#sleighGold)" strokeWidth="3"/>
              {/* Gift parcels */}
              <g stroke="#E7C77B" strokeWidth="2">
                <rect x="58" y="70" width="34" height="25" rx="4" fill="#1E654B"/>
                <path d="M75 70v25m-17-13h34" fill="none"/>
                <rect x="91" y="62" width="38" height="32" rx="4" fill="#D8A64E"/>
                <path d="M110 62v32m-19-16h38" fill="none"/>
                <path d="M105 62c-13-12-1-18 5-8 7-10 18-4 5 8" fill="none"/>
              </g>
              {/* Santa body seated in sleigh */}
              <path d="M122 80c1-23 13-36 35-37 23-1 37 16 38 40l-8 17h-58Z" fill="url(#sleighRuby)" stroke="#D5AD60" strokeWidth="2"/>
              <path d="M130 84c9-8 42-8 57 0l-1 10h-56Z" fill="url(#sleighFur)"/>
              <path d="M143 49c-3-15 7-28 23-29 16-1 27 10 26 26l-6 17-36 2Z" fill="#E9B995"/>
              <path d="M137 47c-7-17 1-34 17-39 19-6 37 5 39 25-15-6-27-6-37 2-8 6-12 10-19 12Z" fill="url(#sleighRuby)"/>
              <path d="M134 35c-2-9 7-15 15-13 8-9 23-8 29 2 11-1 17 8 13 16-17-6-39-8-57-5Z" fill="url(#sleighFur)" stroke="#D4D0C7" strokeWidth="1.5"/>
              <circle cx="199" cy="18" r="8" fill="url(#sleighFur)"/>
              <path d="M143 58c9 19 31 25 48 8-2 20-14 30-27 28-16-2-26-17-21-36Z" fill="url(#sleighFur)" stroke="#D4D0C7" strokeWidth="1.3"/>
              <ellipse cx="158" cy="48" rx="2.5" ry="3.5" fill="#38271F"/><ellipse cx="178" cy="48" rx="2.5" ry="3.5" fill="#38271F"/>
              <path d="M163 59c4 3 8 3 12 0" fill="none" stroke="#9B5549" strokeWidth="2" strokeLinecap="round"/>
              {/* Raised waving arm */}
              <g className="fasSantaWave">
                <path d="M187 71c10-11 15-20 18-31l12 4c-1 21-10 34-23 44Z" fill="url(#sleighRuby)" stroke="#D6AD58" strokeWidth="2"/>
                <path d="M203 43c-5-5-4-12 0-16l6 8 1-17c0-4 5-4 6 0l1 13 5-12c2-4 7-1 5 3l-4 14 8-8c4-3 8 2 5 6l-11 14c-5 7-15 7-21-5Z" fill="#E9B995" stroke="#C98E73" strokeWidth="1.5" strokeLinejoin="round"/>
              </g>
              <path d="M119 93h84" stroke="#F3D990" strokeWidth="2" opacity=".8"/>
              <g fill="#F5D88E"><circle cx="47" cy="56" r="3"/><path d="m242 25 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/></g>
            </svg>
          </div>
          <div className="heroCopy reveal-item reveal-left">
            <div className="fasChristmasMessage">
              <span>THE LIGHT HAS COME</span>
              <strong>“For unto us a Child is born.”</strong>
              <small>ISAIAH 9:6</small>
            </div>
            <span className="eyebrow">
              FAITH - FELLOWSHIP - TRUTH
            </span>

            <h1>{settings.hero_title}</h1>

            <p>{settings.hero_intro}</p>

            <div className="heroActions">
              <a
                className="primaryBtn"
                href="/events"
                onClick={closeMenu}
              >
                Explore Events
                <ArrowRight size={17} />
              </a>

              <a
                className="textBtn"
                href="/about"
                onClick={closeMenu}
              >
                Discover FAS
              </a>
            </div>

            <div className="heroMeta">
              <span className="goldDot"></span>
              {settings.tuesday_time}
            </div>
          </div>

          <div className="heroNext reveal-item reveal-right">
            <div className="heroNextTop">
              <span className="heroNextLabel">{getNextEvent(data.upcoming_events, eventClock) ? "NEXT GATHERING" : "UPCOMING GATHERING"}</span>
              <span className="heroNextDot"></span>
            </div>

            {getNextEvent(data.upcoming_events, eventClock) ? (() => {
              const featuredEvent = getNextEvent(data.upcoming_events, eventClock);
              const eventStatus = getEventStatus(featuredEvent, eventClock);
              const canJoin = Boolean(featuredEvent.meeting_url) && eventStatus.key !== "ended";
              const isGlowEvent = String(featuredEvent.event_type || "").trim().toLowerCase() === "glow";

              return (
                <>
                  <div className="heroNextDate">
                    <span className="heroNextWeekday">
                      {new Date(
                        featuredEvent.date + "T00:00:00"
                      ).toLocaleDateString("en-US", {
                        weekday: "long",
                      })}
                    </span>
                    <strong>
                      {new Date(
                        featuredEvent.date + "T00:00:00"
                      ).toLocaleDateString("en-US", {
                        day: "2-digit",
                      })}
                    </strong>

                    <span>
                      {new Date(
                        featuredEvent.date + "T00:00:00"
                      ).toLocaleDateString("en-US", {
                        month: "short",
                      })}
                    </span>
                  </div>

                  <div className={`heroEventStatus heroEventStatus--${eventStatus.key}`}>
                    <span className="heroEventStatusDot"></span>
                    <span className="heroEventStatusLabel">{eventStatus.label}</span>
                    {eventStatus.detail && (
                      <span className="heroEventStatusDetail">{eventStatus.detail}</span>
                    )}
                  </div>

                  <div className="heroNextContent">
                    <div className="heroNextTypeRow">
                      <span className="heroNextType">
                        {featuredEvent.mode || "FAS GATHERING"}
                      </span>
                      {featuredEvent.meeting_url && eventStatus.key !== "ended" && (
                        <span className={`heroNextLiveBadge ${eventStatus.key === "live" ? "isLiveNow" : ""}`}>
                          <span className="eventLiveDot"></span>
                          {eventStatus.key === "live" ? "LIVE NOW" : "LIVE LINK"}
                        </span>
                      )}
                    </div>

                    {isGlowEvent && (
                      <div className="heroGlowExclusiveBadge" role="note" aria-label="GLOW event exclusively for girls">
                        <Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />
                        <span className="heroGlowExclusiveName">GLOW</span>
                        <span className="heroGlowExclusiveDivider" aria-hidden="true"></span>
                        <strong>EXCLUSIVELY FOR GIRLS</strong>
                      </div>
                    )}

                    <h2>{featuredEvent.title}</h2>

                    <p className="heroNextTime">
                      {featuredEvent.time || "Time to be announced"}
                    </p>

                    <EventSessionDisplay event={featuredEvent} variant="hero" />
                  </div>

                  {canJoin ? (
                    <a
                      className={`heroNextLink heroNextLink--${eventStatus.key}`}
                      href={featuredEvent.meeting_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {eventStatus.button}
                      <ArrowRight size={16} />
                    </a>
                  ) : eventStatus.key === "ended" ? (
                    <div className="heroNextLink heroNextLink--ended" aria-disabled="true">
                      Event Ended
                      <span className="heroEndedCheck">✓</span>
                    </div>
                  ) : (
                    <a
                      className="heroNextLink"
                      href="#events"
                    >
                      {eventStatus.button}
                      <ArrowRight size={16} />
                    </a>
                  )}
                </>
              );
            })() : (
              <div className="heroNextEmpty">
                <span className="heroNextType">STAY CONNECTED</span>
                <h2>Our next gathering is coming soon.</h2>

                <p>
                  Thank you for being part of FAS. We will update you here
                  as soon as the details of our next gathering are announced.
                </p>

              </div>
            )}

            <div className="heroNextWatermark">FAS</div>
          </div>
        </section>



        {data.devotional && (
          <section className="devotionalHomeSection reveal-section" aria-labelledby="daily-devotional-title">
            <div className="devotionalHomeCard">
              <div className="devotionalHomeTop">
                <div>
                  <span className="sectionLabel">FAS DAILY DEVOTIONAL</span>
                  <span className="devotionalHomeDate">{new Date(data.devotional.date + "T00:00:00").toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" })}</span>
                </div>
                <span className="devotionalHomeMark">✦</span>
              </div>
              <div className="devotionalHomeScripture">
                <p id="daily-devotional-title">“{data.devotional.scripture_text}”</p>
                <span>{data.devotional.scripture_reference}</span>
              </div>
              <div className="devotionalHomeImpact">
                <span>THE IMPACT</span>
                <strong>{data.devotional.impact_line}</strong>
              </div>
              <div className="devotionalHomePrayer">
                <span>PRAYER</span>
                <p>{data.devotional.prayer}</p>
              </div>
              <div className="devotionalHomeBottom">
                <span>By {data.devotional.author}</span>
                <a
                  href={`/devotionals/${data.devotional.slug}`}
                  className="devotionalReadMore"
                  aria-label={`Read the ${data.devotional.slug.split("-").join(" ")} devotional`}
                >
                  Read: {data.devotional.slug.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ")}
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              </div>
            </div>
          </section>
        )}

        {data.devotional && (
          <section className="homeDevotionalLibrary reveal-section" aria-labelledby="home-devotional-library-title">
            <div className="homeDevotionalLibraryHeader">
              <div>
                <span className="sectionLabel">GROW IN THE WORD</span>
                <h2 id="home-devotional-library-title">Continue your <em>daily walk.</em></h2>
                <p>Explore Scripture-led reflections, practical applications and prayers from the FAS Daily Devotional series.</p>
              </div>
              <a href="/devotions" className="homeDevotionalArchiveLink">
                Explore all daily devotionals <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
            {devotionalArchive.length > 0 && (
              <div className="homeDevotionalLinks" aria-label="Recent FAS daily devotionals">
                {[...devotionalArchive]
                  .filter((item) => item.slug !== data.devotional.slug)
                  .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
                  .slice(0, 3)
                  .map((item) => (
                    <a className="homeDevotionalLink" href={`/devotionals/${encodeURIComponent(item.slug)}`} key={item.slug}>
                      <span className="homeDevotionalLinkDate">{new Date(`${item.date}T00:00:00`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}</span>
                      <strong>{item.title}</strong>
                      <span className="homeDevotionalLinkReference">{item.scripture_reference}</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </a>
                  ))}
              </div>
            )}
          </section>
        )}

        {data.slides.length > 0 && (
          <section className="homepageSlideshow reveal-section" aria-labelledby="homepage-highlights-title">
          <div className="slideshowHeader">
            <div>
              <div className="sectionLabel">
                FAS UPDATES
              </div>

              <h2>
                Highlights & <em>Updates</em>
              </h2>
            </div>
            {data.slides.length > 1 && (
              <div className="slideshowCounter">
                {currentSlide + 1} / {data.slides.length}
              </div>
            )}
          </div>

            <div
              className="slideshowFrame"
              onMouseEnter={(event) => {
                event.currentTarget.classList.add("isPaused");
              }}
              onMouseLeave={(event) => {
                event.currentTarget.classList.remove("isPaused");
              }}
            >
              {data.slides.map((slide, index) => (
                <article
                  className={`slide ${
                    index === currentSlide ? "active" : ""
                  }`}
                  key={slide.id}
                >
                  <img
                    src={slide.image_url}
                    srcSet={
                      slide.image_url?.includes("res.cloudinary.com") &&
                      slide.image_url.includes("w_1200")
                        ? `${slide.image_url.replace("w_1200", "w_800")} 800w, ${slide.image_url} 1200w`
                        : undefined
                    }
                    sizes="(max-width: 850px) 100vw, 778px"
                    width="1200"
                    height="676"
                    alt={slide.title || "FAS update"}
                    loading={index === 0 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? "high" : "auto"}
                    decoding="async"
                  />

                  <div className="slideOverlay">
                    <span className="slideCategory">
                      {slide.category || "Update"}
                    </span>

                    {slide.title && (
                      <h3>{slide.title}</h3>
                    )}

                    {slide.description && (
                      <p>{slide.description}</p>
                    )}

                    {slide.button_url && (
                      <a
                        className="primaryBtn slideButton"
                        href={slide.button_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {slide.button_text || "Learn More"}
                        <ArrowRight size={16} />
                      </a>
                    )}
                  </div>
                </article>
              ))}

              {data.slides.length > 1 && (
                <>
                  <button
                    className="slideArrow slidePrevious"
                    type="button"
                    aria-label="Previous slide"
                    onClick={() =>
                      setCurrentSlide(
                        (currentSlide - 1 + data.slides.length) %
                          data.slides.length
                      )
                    }
                  >
                    <ArrowRight size={20} />
                  </button>

                  <button
                    className="slideArrow slideNext"
                    type="button"
                    aria-label="Next slide"
                    onClick={() =>
                      setCurrentSlide(
                        (currentSlide + 1) % data.slides.length
                      )
                    }
                  >
                    <ArrowRight size={20} />
                  </button>

                  <div className="slideDots">
                    {data.slides.map((slide, index) => (
                      <button
                        key={slide.id}
                        type="button"
                        className={
                          index === currentSlide
                            ? "active"
                            : ""
                        }
                        aria-label={`Go to slide ${index + 1}`}
                        onClick={() => setCurrentSlide(index)}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {(!isHomePage || homeContentSettled) &&
          (data.blog.length > 0 || (isHomePage && homeBlogLoading)) && (
          <section className="latestBlogStrip reveal-section">
            {data.blog.length > 0 ? (
            <div className="latestBlogInner">
              <div className="latestBlogLabel">
                <span className="latestBlogPulse"></span>
                LATEST FROM FAS BLOG
              </div>

              <div className="latestBlogContent">
                <div className="latestBlogCopy">
                  <span className="latestBlogCategory">
                    {(data.blog[0].category || "FAS BLOG").replace("-", " ")}
                  </span>

                  <h2>{data.blog[0].title}</h2>

                  {data.blog[0].excerpt && (
                    <p>{data.blog[0].excerpt}</p>
                  )}
                </div>

                <a
                  href={`/blog/${data.blog[0].slug}`}
                  className="latestBlogButton"
                >
                  Read article
                  <ArrowRight size={16} />
                </a>
              </div>
            </div>
            ) : (
              <div className="latestBlogInner latestBlogSkeleton" aria-hidden="true" />
            )}
          </section>
        )}

        <section
          id="about"
          className="section introSection reveal-section"
        >
          <div className="sectionLabel">
            WHY FAS
          </div>

          <div className="introGrid">
            <h2>
              A fellowship for students who want to{" "}
              <em>know, grow and serve.</em>
            </h2>

            <p>
              Faith Alone Saves (FAS Fellowship) is a Christ-centered
              student community where God's Word shapes faith,
              worship, leadership and everyday campus life.
            </p>
          </div>

          <div className="pillars stagger-group">
            <article className="reveal-item">
              <span>01</span>
              <h3>Enlighten</h3>
              <p>
                Ground students in God's Word and truth.
              </p>
            </article>

            <article className="reveal-item">
              <span>02</span>
              <h3>Nourish</h3>
              <p>
                Nurture students through Scripture,
                mentorship and fellowship.
              </p>
            </article>

            <article className="reveal-item">
              <span>03</span>
              <h3>Encourage</h3>
              <p>
                Help students exercise spiritual gifts
                and selflessly serve.
              </p>
            </article>
          </div>
        </section>

                <section
          id="vision"
          className="darkSection reveal-section"
        >
          <div className="sectionLabel light">
            OUR VISION
          </div>

          <div className="quoteLayout reveal-item reveal-up">
            <Quote
              className="quoteIcon"
              size={42}
            />

            <div>
              <h2>
                Equipping campus students to{" "}
                <em>know, grow and impact.</em>
              </h2>

              <p>{settings.vision}</p>
            </div>
          </div>

          <div className="visionGrid stagger-group">
            <div className="reveal-item">
              <span>01</span>
              <h3>Grounded in God's Word</h3>
              <p>
                Helping students understand biblical truth,
                develop spiritual discernment, and allow
                Scripture to shape their beliefs, decisions,
                character and everyday lives.
              </p>
            </div>

            <div className="reveal-item">
              <span>02</span>
              <h3>Growing in Worship</h3>
              <p>
                Encouraging students to worship God not only
                through songs and gatherings, but through
                their studies, relationships, choices,
                service and daily walk with Christ.
              </p>
            </div>

            <div className="reveal-item">
              <span>03</span>
              <h3>Exercising Spiritual Gifts</h3>
              <p>
                Creating opportunities for students to
                discover, develop and use their God-given
                gifts through teaching, worship, leadership,
                testimony, service and fellowship.
              </p>
            </div>

            <div className="reveal-item">
              <span>04</span>
              <h3>Impacting the Campus</h3>
              <p>
                Equipping students to carry their faith
                beyond fellowship meetings into their
                campuses, workplaces, families, churches
                and communities, serving others and
                expanding God's Kingdom.
              </p>
            </div>
          </div>
        </section>

        <section
          id="mission"
          className="section missionSection reveal-section"
        >
          <div className="sectionLabel">
            OUR MISSION
          </div>

          <h2>
            Connect. Nurture. Equip.{" "}
            <em>Impact.</em>
          </h2>

          <p className="lead">
            {settings.mission}
          </p>

          <div className="missionGrid stagger-group">
            <div className="reveal-item">
              <Users size={20} />
              <h3>Connect</h3>
              <p>
                Building meaningful Christ-centered
                fellowship through online Bible studies,
                in-person gatherings, worship, retreats
                and opportunities for students to grow
                together.
              </p>
            </div>

            <div className="reveal-item">
              <Play size={20} />
              <h3>Nurture</h3>
              <p>
                Helping students grow through God's Word,
                prayer, mentorship, meaningful discussion
                and authentic fellowship, developing
                biblical understanding and spiritual
                discernment.
              </p>
            </div>

            <div className="reveal-item">
              <ArrowRight size={20} />
              <h3>Equip</h3>
              <p>
                Preparing students to participate, lead
                and serve by discovering and developing
                their abilities and spiritual gifts through
                Bible discussions, worship, testimony,
                leadership and practical service.
              </p>
            </div>

            <div className="reveal-item">
              <CalendarDays size={20} />
              <h3>Impact</h3>
              <p>
                Encouraging students to live out their
                faith beyond FAS by serving selflessly,
                sharing the hope of Christ and applying
                biblical truth in their campuses,
                workplaces, families and communities.
              </p>
            </div>
          </div>
        </section>
                <section
          id="story"
          className="storySection reveal-section"
        >
          <div className="sectionLabel">
            THE STORY OF FAS
          </div>

          <div className="storyIntro reveal-item reveal-up">
            <h2>
              From four students to a growing fellowship —
              <em> a story written by God's grace.</em>
            </h2>

            <p>
              What began in October 2023 as a simple desire to
              pray, share God's Word and encourage one another
              became the beginning of a growing student fellowship.
            </p>
          </div>

          <div className="storyTimeline compactStoryTimeline">

            <article className="storyMilestone reveal-item">
              <div className="storyMarker">
                <span>01</span>
              </div>

              <div className="storyContent">
                <div className="storyDate">
                  OCTOBER 2023
                </div>

                <h3>The Beginning</h3>

                <p>
                  A few struggling students longed for friends
                  with whom they could share God's Word, pray
                  and encourage one another in their walk with Christ.
                </p>
              </div>
            </article>

            <article className="storyMilestone reveal-item">
              <div className="storyMarker">
                <span>02</span>
              </div>

              <div className="storyContent">
                <div className="storyDate">
                  OCTOBER 9, 2023
                </div>

                <h3>A Simple Thought</h3>

                <blockquote>
                  “Why don't we gather, even if it is only online,
                  and pray for one another?”
                </blockquote>
              </div>
            </article>

            <article className="storyMilestone reveal-item">
              <div className="storyMarker">
                <span>03</span>
              </div>

              <div className="storyContent">
                <div className="storyDate">
                  OCTOBER 13, 2023 · 6-7 PM
                </div>

                <h3>The First Fellowship</h3>

                <p>
                  Victor Paul, Anjali, Sushanth Paul, and Joy Susan
                  gathered on Google Meet for the first FAS fellowship.
                </p>

                <div className="storyHighlight">
                  What is True Worship?
                </div>
              </div>
            </article>

            <article className="storyMilestone reveal-item">
              <div className="storyMarker">
                <span>04</span>
              </div>

              <div className="storyContent">
                <div className="storyDate">
                  OCTOBER-NOVEMBER 2023
                </div>

                <h3>The Fellowship Grows</h3>

                <p>
                  With the encouragement and help of elders,
                  Tuesday online fellowships and Friday gatherings
                  began. More students joined, and the little
                  gathering began to grow.
                </p>

                <div className="storyRhythm">
                  <div>
                    <strong>TUESDAYS</strong>
                    <span>Online Fellowships</span>
                  </div>

                  <div>
                    <strong>FRIDAYS</strong>
                    <span>Offline Fellowships</span>
                  </div>
                </div>
              </div>
            </article>

            <article className="storyMilestone reveal-item">
              <div className="storyMarker">
                <span>05</span>
              </div>

              <div className="storyContent">
                <div className="storyDate">
                  NOVEMBER 4, 2023
                </div>

                <h3>The First Retreat</h3>

                <div className="storyRetreatCard">
                  <span>WHO AM I?</span>
                  <strong>You Are Not Your Own</strong>
                  <small>13 members</small>
                </div>

                <p>
                  Just a few weeks after the first fellowship,
                  FAS held its first one-day retreat.
                </p>
              </div>
            </article>

          </div>

          <div className="storyFinalCompact reveal-item reveal-up">
            <strong>FAS began with four students.</strong>
            <span>But it was never their story.</span>
            <em>It was, and always will be, God's story.</em>
          </div>
        </section>
<section
          id="stories"
          className="section storiesSection reveal-section"
        >
          <div className="sectionTop">
            <div>
              <div className="sectionLabel">STUDENT STORIES</div>
              <h2>Stories of <em>faith.</em></h2>
              <p className="storiesIntro">
                Real experiences from students growing in faith, fellowship, and life with Christ.
              </p>
            </div>
          </div>

          {data.stories.length === 0 ? (
            <div className="emptyState">
              <p>Student stories will appear here as FAS students share their experiences.</p>
            </div>
          ) : (
            <><div className="storiesGrid">
              {data.stories.map((story) => {
                const preview = story.testimony
                  ?.replace(/\s+/g, " ")
                  .trim();

                return (
                  <article
                    className="storyCard reveal-item"
                    key={story.id}
                  >
                    <div className="storyPhoto">
                      {story.photo ? (
                        <img
                          src={story.photo}
                          alt={`${story.student_name} — FAS student story`}
                          loading="lazy"
                          decoding="async"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="storyPhotoFallback">
                          <Quote size={34} />
                        </div>
                      )}

                      <div className="storyPhotoBadge">
                        FAS STORY
                      </div>
                    </div>

                    <div className="storyCardBody">
                      <div className="storyIdentity">
                        <div className="storyEyebrow">
                          STUDENT TESTIMONY
                        </div>

                        <h3>{story.student_name}</h3>

                        {story.college && (
                          <span>{story.college}</span>
                        )}
                      </div>

                      {story.impact_statement && (
                        <div className="storyImpact">
                          <span>WHAT GOD DID</span>
                          <strong>{story.impact_statement}</strong>
                        </div>
                      )}

                      <div className="storyPreview">
                        <div className="storyQuoteMark">“</div>

                        <p>
                          {preview?.length > 220
                            ? `${preview.slice(0, 220).trim()}…`
                            : preview}
                        </p>
                      </div>

                      <button
                        type="button"
                        className="storyReadButton"
                        onClick={() => setSelectedStory(story)}
                      >
                        <span>READ FULL STORY</span>
                        <ArrowRight size={16} />
                      </button>
                      <button
                        type="button"
                        className="storyShareButton"
                        onClick={() => shareStory(story)}
                        aria-label={`Share ${story.student_name}'s testimony`}
                        title={`Share ${story.student_name}'s testimony`}
                      >
                        <Share2 size={17} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          {data.stories.length > 1 && (
            <div className="storiesCarouselControls">
              <button
                type="button"
                className="storiesCarouselArrow"
                aria-label="Previous student story"
                onClick={() => {
                  const carousel = document.querySelector(".storiesGrid");
                  if (!carousel) return;

                  const card = carousel.querySelector(".storyCard");
                  if (!card) return;

                  const styles = window.getComputedStyle(carousel);
                  const gap = parseFloat(
                    styles.columnGap || styles.gap || "0"
                  );

                  carousel.scrollBy({
                    left: -(card.getBoundingClientRect().width + gap),
                    behavior: "smooth"
                  });
                }}
              >
                ←
              </button>

              <div
                className="storiesCarouselDots"
                aria-label="Student story navigation"
              >
                {data.stories.map((story, index) => (
                  <button
                    key={story.id}
                    type="button"
                    className={`storiesCarouselDot ${
                      index === 0 ? "active" : ""
                    }`}
                    aria-label={`Go to student story ${index + 1}`}
                    onClick={() => {
                      const carousel =
                        document.querySelector(".storiesGrid");

                      const cards =
                        carousel?.querySelectorAll(".storyCard");

                      if (!carousel || !cards?.[index]) return;

                      carousel.scrollTo({
                        left: cards[index].offsetLeft,
                        behavior: "smooth"
                      });
                    }}
                  />
                ))}
              </div>

              <button
                type="button"
                className="storiesCarouselArrow"
                aria-label="Next student story"
                onClick={() => {
                  const carousel = document.querySelector(".storiesGrid");
                  if (!carousel) return;

                  const card = carousel.querySelector(".storyCard");
                  if (!card) return;

                  const styles = window.getComputedStyle(carousel);
                  const gap = parseFloat(
                    styles.columnGap || styles.gap || "0"
                  );

                  const step =
                    card.getBoundingClientRect().width + gap;

                  const maxScroll =
                    carousel.scrollWidth - carousel.clientWidth;

                  if (carousel.scrollLeft >= maxScroll - 10) {
                    carousel.scrollTo({
                      left: 0,
                      behavior: "smooth"
                    });
                  } else {
                    carousel.scrollBy({
                      left: step,
                      behavior: "smooth"
                    });
                  }
                }}
              >
                →
              </button>
            </div>
          )}
          </>
          )}
        </section>



        <section
          id="events"
          className="section eventsSection reveal-section"
        >
          <div className="sectionTop">
            <div className="eventsSectionHeading">
              <div className="sectionLabel">
                WHAT'S NEXT
              </div>

              <h2>
                Upcoming <em>Events</em>
              </h2>

              <p className="eventsSectionLead">
                Gather with FAS for Scripture, worship, fellowship and conversations that point us back to Christ.
              </p>
            </div>

            <div className="eventsSectionAside">
              <span className="eventsSectionAsideLabel">
                WEEKLY RHYTHM
              </span>
              <strong>{settings.tuesday_time}</strong>
              <span>Online and in-person gatherings</span>
              <a
                className="textBtn"
                href="/events"
              >
                View all events
                <ArrowRight size={16} />
              </a>
            </div>
          </div>

          {loading ? (
            <div className="emptyState">
              <CalendarDays size={24} />
              <p>Loading upcoming events...</p>
            </div>
           ) : visibleUpcomingEvents.length === 0 ? (
            <div className="emptyState">
              <CalendarDays size={24} />
              <p>
                Upcoming FAS events will appear here.
              </p>
            </div>
          ) : (
            <div className="eventGrid">
              {visibleUpcomingEvents.map((event) => (
                <article
                  className="eventCard eventCardPremium reveal-item"
                  key={event.id}
                >
                  <div className="eventDate">
                    <span className="eventDateMonth">
                      {new Date(
                        event.date + "T00:00:00"
                      ).toLocaleDateString("en-US", {
                        month: "short"
                      })}
                    </span>
                    <strong>
                      {new Date(
                        event.date + "T00:00:00"
                      ).toLocaleDateString("en-US", {
                        day: "2-digit"
                      })}
                    </strong>
                    <span className="eventDateDay">
                      {new Date(
                        event.date + "T00:00:00"
                      ).toLocaleDateString("en-US", {
                        weekday: "short"
                      })}
                    </span>
                  </div>

                  <div className="eventCardMain">
                    <div className="eventCardTopline">
                      <span className="eventType">
                        {(event.event_type || "event").replace(/-/g, " ")}
                      </span>
                      {event.mode && (
                        <span className="eventModeBadge">{event.mode}</span>
                      )}
                      {event.meeting_url && (
                        <span className="eventLiveBadge">
                          <span className="eventLiveDot"></span>
                          Google Meet
                        </span>
                      )}
                    </div>

                    <h3>{event.title}</h3>

                    <div className="eventMetaRow eventMetaPremium">
                      {event.time && (
                        <span className="eventTimeChip">
                          <Clock3 size={14} />
                          <span>
                            <small>TIME</small>
                            <strong>{event.time}</strong>
                          </span>
                        </span>
                      )}
                      {event.location && (
                        <span className="eventLocationChip">
                          <MapPin size={14} />
                          <span>{event.location}</span>
                        </span>
                      )}
                    </div>

                    <EventSessionDisplay event={event} />

                    {event.description && (
                      <p className="muted">{event.description}</p>
                    )}
                  </div>

                  <div className="eventCardAction">
                    <div className="eventActionStack">
                      <span className="eventActionHint">EVENT DETAILS</span>
                      <button
                        type="button"
                        className="eventDetailsBtn"
                        onClick={() => setSelectedEvent(event)}
                        aria-label={`View details for ${event.title}`}
                      >
                        More Details
                        <ArrowRight size={16} />
                      </button>

                      {event.meeting_url && (
                        <a
                          className="eventJoinBtn"
                          href={event.meeting_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Join Google Meet for ${event.title}`}
                        >
                          Join Google Meet
                          <ArrowRight size={16} />
                        </a>
                      )}

                      {!event.meeting_url && event.registration_url && (
                        <a
                          className="eventJoinBtn eventRegisterBtn"
                          href={event.registration_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Register / View
                          <ArrowRight size={16} />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

                <section
          id="blog"
          className="section blogSection reveal-section"
        >
          <div className="blogSectionHeader">
            <div className="blogSectionHeading">
              <div className="blogSectionEyebrow">
                <span className="blogSectionEyebrowLine"></span>
                FAS JOURNAL
              </div>

              <h2>
                Reflections on <em>faith and life.</em>
              </h2>

              <p>
                Thoughtful reflections, biblical encouragement, and stories
                from the FAS journey — written to help us know Christ,
                grow in truth, and live faithfully.
              </p>
            </div>

            <div className="blogSectionSeal" aria-hidden="true">
              <span>FAITH</span>
              <strong>&amp;</strong>
              <span>TRUTH</span>
            </div>
          </div>

          {data.blog.length === 0 ? (
            <div className="emptyState">
              <p>FAS blog posts will appear here.</p>
            </div>
          ) : (
            <div className="blogGrid blogCarousel">
              {data.blog.map((post, index) => (
                <article
                  className={`blogCard blogCardFeatured reveal-item${index === 0 ? " isFeatured" : ""}${!post.cover_image_url ? " isFallback" : ""}`}
                  key={post.id}
                >
                  <a
                    href={`/blog/${post.slug}`}
                    className="blogCardMedia"
                    aria-label={`Read ${post.title}`}
                  >
                    {post.cover_image_url ? (
                      <img
                        src={post.cover_image_url}
                        alt=""
                        loading={index === 0 ? "eager" : "lazy"}
                        decoding="async"
                      />
                    ) : (
                      <div className="blogCardMediaFallback" aria-hidden="true">
                        <div className="blogFallbackArtwork">
                          <span className="blogFallbackKicker">
                            {(post.category || "FAS JOURNAL").replace(/-/g, " ")}
                          </span>
                          <span className="blogFallbackQuote">“</span>
                          <strong>{post.title}</strong>
                          <span className="blogFallbackRule"></span>
                          <span className="blogFallbackFooter">
                            FAITH · FELLOWSHIP · TRUTH
                          </span>
                        </div>
                      </div>
                    )}
                    <span className="blogCardReadBadge">
                      Read article <ArrowRight size={15} />
                    </span>
                  </a>

                  {post.cover_image_url && (
                    <div className="blogCardContent">
                      <div className="blogCardTopline">
                        <div className="blogCategory">
                          {(post.category || "other").replace(/-/g, " ")}
                        </div>
                        {post.published_at && (
                          <time dateTime={post.published_at}>
                            {new Date(post.published_at).toLocaleDateString("en-US", {
                              day: "numeric",
                              month: "short",
                              year: "numeric"
                            })}
                          </time>
                        )}
                      </div>

                      <h3>
                        <a href={`/blog/${post.slug}`}>{post.title}</a>
                      </h3>

                      {post.excerpt && <p>{post.excerpt}</p>}

                      <div className="blogMeta">
                        <span className="blogAuthor">
                          {post.author || "FAS"}
                        </span>
                        <a href={`/blog/${post.slug}`} className="blogReadLink">
                          Continue reading <ArrowRight size={16} />
                        </a>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>


        <section
          id="sermons"
          className="section sermonSection reveal-section"
        >
          <div className="sectionTop">
            <div>
              <div className="sectionLabel">
                SERMON LIBRARY
              </div>
              <h2>
                Messages for{" "}
                <em>faith and life.</em>
              </h2>
            </div>
          </div>

          {data.sermons.length === 0 ? (
            <div className="emptyState">
              <p>Sermons will appear here.</p>
            </div>
          ) : (
            <>
              <div className="sermonSliderWrap">
                <div className="sermonGrid">
                  {data.sermons.map((sermon) => (
                <article className="sermonCard reveal-item" key={sermon.id}>
                  <div className="sermonCardTop">
                    <span className="sermonCategory">
                      {(sermon.category || "sermon").replace("-", " ")}
                    </span>
                    {sermon.is_featured && (
                      <span className="sermonFeaturedLabel">FEATURED</span>
                    )}
                  </div>

                  <h3>{sermon.title}</h3>

                  <div className="sermonSpeaker">
                    <span>Speaker</span>
                    <strong>{sermon.speaker}</strong>
                  </div>

                  {sermon.description && <p>{sermon.description}</p>}

                  <div className="sermonCardFooter">
                    {sermon.published_at && (
                      <span>
                        {new Date(sermon.published_at).toLocaleDateString("en-US", {
                          day: "numeric",
                          month: "short",
                          year: "numeric"
                        })}
                      </span>
                    )}

                    <div className="sermonCardActions">
                      <button
                        type="button"
                        className="sermonShareBtn"
                        onClick={() => shareSermon(sermon)}
                        aria-label={"Share " + sermon.title}
                        title="Share sermon"
                      >
                        <Share2 size={15} />
                        <span>{sermonShareStatus || "Share"}</span>
                      </button>
                      {sermon.pdf_file_url && (
                        <a
                          href={sermon.pdf_file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="primaryBtn sermonOpenBtn"
                        >
                          Open PDF
                          <ArrowRight size={16} />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
                  ))}
                </div>
                <div className="sermonSliderControls" aria-label="Sermon navigation">
                  <button type="button" className="sermonSliderArrow" aria-label="Previous sermon" onClick={() => {
                    const grid = document.querySelector("#sermons .sermonGrid");
                    if (grid) grid.scrollBy({ left: -grid.clientWidth, behavior: "smooth" });
                  }}>
                    <ArrowLeft size={19} />
                  </button>
                  <span className="sermonSliderHint">SWIPE OR USE ARROWS</span>
                  <button type="button" className="sermonSliderArrow" aria-label="Next sermon" onClick={() => {
                    const grid = document.querySelector("#sermons .sermonGrid");
                    if (grid) grid.scrollBy({ left: grid.clientWidth, behavior: "smooth" });
                  }}>
                    <ArrowRight size={19} />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        <section
          id="videos"
          className="section videoSection reveal-section"
        >
          <div className="sectionTop">
            <div>
              <div className="sectionLabel">
                VIDEO LIBRARY
              </div>
              <h2>
                Watch, learn, and <em>grow.</em>
              </h2>
            </div>
          </div>

          {data.videos.length === 0 ? (
            <div className="emptyState">
              <p>Videos will appear here.</p>
            </div>
          ) : (
            <div className="videoGrid">
              {data.videos.map((video) => (
                <article
                  className="videoCard reveal-item"
                  key={video.id}
                >
                  <div className="videoThumbnail">
                    {video.thumbnail_url ? (
                      <img
                        src={video.thumbnail_url}
                        alt={video.title}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="videoThumbnailPlaceholder">
                        <span>FAS</span>
                      </div>
                    )}

                    <a
                      href={getVideoWatchUrl(video.video_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="videoPlayButton"
                      aria-label={`Watch ${video.title}`}
                    >
                      <Play size={20} fill="currentColor" />
                    </a>

                    {video.is_featured && (
                      <span className="videoFeaturedLabel">
                        FEATURED
                      </span>
                    )}
                  </div>

                  <div className="videoCardBody">
                    <div className="videoCardTop">
                      <span className="videoCategory">
                        {(video.category || "other").replace("-", " ")}
                      </span>

                      {video.published_at && (
                        <span className="videoDate">
                          {new Date(
                            video.published_at
                          ).toLocaleDateString("en-US", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      )}
                    </div>

                    <h3>{video.title}</h3>

                    <div className="videoSpeaker">
                      <span>Speaker</span>
                      <strong>{video.speaker}</strong>
                    </div>

                    {video.description && (
                      <p>{video.description}</p>
                    )}

                    <a
                        href={getVideoWatchUrl(video.video_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="videoWatchLink"
                      >
                        Watch on YouTube
                        <ArrowRight size={16} />
                      </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section
          id="ebooks"
          className="section ebookSection reveal-section"
        >
          <div className="sectionTop">
            <div>
              <div className="sectionLabel">E-BOOK LIBRARY</div>
              <h2>Read, reflect, and <em>grow.</em></h2>
              <p className="ebookLibraryNotice">
                A carefully curated collection of Christian resources. FAS publishes only works it owns,
                verified public-domain editions, or books shared with permission or a licence that allows redistribution.
                Copyright concern? Please contact us through the <a href="#connect">contact section</a>.
              </p>
            </div>
          </div>

          {data.ebooks.length === 0 ? (
            <div className="emptyState">
              <p>E-books will appear here.</p>
            </div>
          ) : (
            <div className="ebookGrid ebookCarouselTrack" ref={ebookCarouselRef} aria-label="E-book collection" tabIndex={0}>
              {data.ebooks.map((ebook, index) => (
                <article
                  className={`ebookCard ebookCardFeatured reveal-item${index === 0 ? " isFeatured" : ""}${!ebook.cover_image_url ? " isFallback" : ""}`}
                  key={ebook.id}
                >
                  <div className="ebookCover">
                    {ebook.cover_image_url ? (
                      <img
                        src={ebook.cover_image_url}
                        alt={ebook.title}
                        loading={index === 0 ? "eager" : "lazy"}
                        decoding="async"
                      />
                    ) : (
                      <div className="ebookCoverPlaceholder" aria-hidden="true">
                        <span className="ebookCoverKicker">FAITH · FELLOWSHIP · TRUTH</span>
                        <strong className="ebookCoverBrand">FAS</strong>
                        <small>CHRISTIAN CLASSICS</small>
                        <span className="ebookCoverRule" />
                        <span className="ebookCoverFooter">A CURATED E-BOOK COLLECTION</span>
                      </div>
                    )}

                    {ebook.is_featured && (
                      <span className="ebookFeaturedLabel">
                        FEATURED
                      </span>
                    )}
                  </div>

                  <div className="ebookCardBody">
                    <div className="ebookCardTop">
                      <span className="ebookCategory">
                        {(ebook.category || "other").replace("-", " ")}
                      </span>

                      {ebook.published_at && (
                        <span className="ebookDate">
                          {new Date(ebook.published_at).toLocaleDateString(
                            "en-US",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric"
                            }
                          )}
                        </span>
                      )}
                    </div>

                    <h3>{ebook.title}</h3>

                    <div className="ebookAuthor">
                      <span>Author</span>
                      <strong>{ebook.author}</strong>
                    </div>

                    {ebook.description && (
                      <p>{ebook.description}</p>
                    )}

                    <div className="ebookFormatActions" aria-label={`Available formats for ${ebook.title}`}>
                      {ebook.ebook_file_url && (
                        <>
                          <button
                            type="button"
                            className="ebookReadLink"
                            onClick={() => setSelectedEbook(ebook)}
                            aria-label={`Read ${ebook.title} in the FAS book reader`}
                          >
                            Read in reader <ArrowRight size={16} />
                          </button>
                          <a
                            className="ebookReadLink"
                            href={ebook.ebook_file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${ebook.title} PDF directly`}
                          >
                            Open PDF <ArrowRight size={16} />
                          </a>
                        </>
                      )}
                      {ebook.epub_file_url && (
                        <a
                          className="ebookReadLink"
                          href={ebook.epub_file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                        >
                          Download EPUB <ArrowRight size={16} />
                        </a>
                      )}
                      {(ebook.ebook_file_url || ebook.epub_file_url) && (
                        <button
                          type="button"
                          className="ebookShareButton"
                          aria-label={`Share ${ebook.title}`}
                          title={`Share ${ebook.title}`}
                          onClick={() => shareEbook(ebook)}
                        >
                          <Share2 size={22} strokeWidth={2} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        
        {selectedEvent && (
          <div
            className="eventDetailsModalOverlay"
            role="dialog"
            aria-modal="true"
            aria-label={`Event details for ${selectedEvent.title}`}
            onClick={() => setSelectedEvent(null)}
          >
            <div
              className="eventDetailsModal"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="eventDetailsModalClose"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event details"
              >
                <X size={22} />
              </button>

              <div className="eventDetailsModalMedia">
                {selectedEvent.image_url ? (
                  <>
                    <img
                      className="eventDetailsModalMediaBackdrop"
                      src={selectedEvent.image_url}
                      aria-hidden="true"
                      loading="eager"
                      decoding="async"
                      alt=""
                    />
                    <img
                      className="eventDetailsModalMediaImage"
                      src={selectedEvent.image_url}
                      loading="eager"
                      decoding="async"
                      alt={selectedEvent.title}
                    />
                  </>
                ) : (
                  <div className="eventDetailsPosterFallback">
                    <span>FAS</span>
                    <small>EVENT POSTER</small>
                  </div>
                )}
                <div className="eventDetailsModalMediaOverlay">
                  <span>{(selectedEvent.event_type || "event").replace(/-/g, " ")}</span>
                  {selectedEvent.mode && <strong>{selectedEvent.mode}</strong>}
                </div>
              </div>

              <div className="eventDetailsModalBody">
                <div className="eventDetailsModalEyebrow">FAS GATHERING</div>
                <h2>{selectedEvent.title}</h2>

                <div className="eventDetailsModalMeta">
                  <div>
                    <CalendarDays size={17} />
                    <span>
                      {new Date(selectedEvent.date + "T00:00:00").toLocaleDateString("en-US", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric"
                      })}
                    </span>
                  </div>

                  {selectedEvent.time && (
                    <div>
                      <span className="eventMetaBullet">TIME</span>
                      <span>{selectedEvent.time}</span>
                    </div>
                  )}

                  {selectedEvent.location && (
                    <div>
                      <span className="eventMetaBullet">LOCATION</span>
                      <span>{selectedEvent.location}</span>
                    </div>
                  )}
                </div>

                <EventSessionDisplay event={selectedEvent} variant="details" />

                {selectedEvent.description && (
                  <div className="eventDetailsDescription">
                    <span className="eventDetailsLabel">ABOUT THIS GATHERING</span>
                    <p>{selectedEvent.description}</p>
                  </div>
                )}

                <div className="eventDetailsActions">
                  {selectedEvent.meeting_url && (
                    <a
                      className="eventDetailsPrimary"
                      href={selectedEvent.meeting_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Join Google Meet
                      <ArrowRight size={17} />
                    </a>
                  )}

                  {selectedEvent.registration_url && (
                    <a
                      className="eventDetailsSecondary"
                      href={selectedEvent.registration_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Register / More Information
                      <ArrowRight size={17} />
                    </a>
                  )}
                </div>

                <div className="eventDetailsFooter">
                  <span>FAITH · FELLOWSHIP · TRUTH</span>
                  <span>FAS</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {selectedStory && (
          <div
            className="storyModalOverlay"
            role="dialog"
            aria-modal="true"
            aria-label={`Student story from ${selectedStory.student_name}`}
            onClick={() => setSelectedStory(null)}
          >
            <div
              className="storyModal"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="storyModalClose"
                onClick={() => setSelectedStory(null)}
                aria-label="Close student story"
              >
                <X size={22} />
              </button>

              <div className="storyModalMedia">
                {selectedStory.photo ? (
                  <img
                    src={selectedStory.photo}
                    loading="lazy"
                    decoding="async"
                    alt={`${selectedStory.student_name} — FAS student story`}
                  />
                ) : (
                  <div className="storyModalFallback">
                    <Quote size={52} />
                  </div>
                )}
              </div>

              <div className="storyModalContent">
                <div className="storyEyebrow">
                  STUDENT TESTIMONY
                </div>

                <h2>{selectedStory.student_name}</h2>

                {selectedStory.college && (
                  <div className="storyModalCollege">
                    {selectedStory.college}
                  </div>
                )}

                {selectedStory.impact_statement && (
                  <div className="storyModalImpact">
                    <span>WHAT GOD DID</span>
                    <strong>{selectedStory.impact_statement}</strong>
                  </div>
                )}

                <div className="storyModalDivider" />

                <div className="storyFullText">
                  {selectedStory.testimony}
                </div>

                <div className="storyModalFooter">
                  <span>FAS · STUDENT STORY</span>
                  <span>TO GOD BE THE GLORY</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <section
          id="gallery"
          className="section gallerySection reveal-section"
        >
          <div className="sectionTop">
            <div>
              <div className="sectionLabel">
                FAS MOMENTS
              </div>

              <h2>
                Fellowship in{" "}
                <em>action.</em>
              </h2>

              <p className="galleryIntro">
                Moments of fellowship, worship, learning,
                service, and life together.
              </p>
            </div>
          </div>

          {data.gallery.length === 0 ? (
            <div className="emptyState">
              <p>
                FAS gallery moments will appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="galleryFilters" role="tablist" aria-label="Gallery categories">
                {galleryCategories.map((category) => (
                  <button
                    key={category.value}
                    type="button"
                    className={`galleryFilter ${
                      galleryCategory === category.value
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setGalleryCategory(category.value);
                      setGalleryLightboxIndex(0);
                    }}
                    role="tab"
                    aria-selected={
                      galleryCategory === category.value
                    }
                  >
                    {category.label}
                  </button>
                ))}
              </div>

              {filteredGallery.length === 0 ? (
                <div className="emptyState galleryEmptyState">
                  <p>
                    No photos have been added to this category yet.
                  </p>
                </div>
              ) : (
                <div className="galleryGrid">
                  {filteredGallery.map((image, index) => (
                    <button
                      type="button"
                      className="galleryCard reveal-item"
                      key={image.id}
                      onClick={() => openGalleryLightbox(index)}
                      aria-label={`Open ${image.title || "FAS fellowship moment"}`}
                    >
                      <div className="galleryImageWrap">
                        {image.image ? (
                          <img
                            src={image.image}
                            loading="lazy"
                            decoding="async"
                            alt={
                              image.title ||
                              "FAS fellowship moment"
                            }
                          />
                        ) : (
                          <div className="galleryImagePlaceholder">
                            <span>FAS</span>
                          </div>
                        )}

                        <div className="galleryCardOverlay">
                          <span className="galleryCardCategory">
                            {galleryCategories.find(
                              (category) =>
                                category.value === image.category
                            )?.label || "FAS Moment"}
                          </span>

                          <strong>
                            {image.title ||
                              "FAS fellowship moment"}
                          </strong>

                          {image.caption && (
                            <span className="galleryCardCaption">
                              {image.caption}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {galleryLightboxOpen &&
            filteredGallery.length > 0 && (
              <div
                className="galleryLightbox"
                role="dialog"
                aria-modal="true"
                aria-label="FAS gallery slideshow"
                onClick={closeGalleryLightbox}
              >
                <button
                  type="button"
                  className="galleryLightboxClose"
                  onClick={closeGalleryLightbox}
                  aria-label="Close gallery"
                >
                  <X size={24} />
                </button>

                <button
                  type="button"
                  className="galleryLightboxArrow galleryLightboxPrev"
                  onClick={(event) => {
                    event.stopPropagation();
                    showPreviousGalleryImage();
                  }}
                  aria-label="Previous image"
                >
                  <ArrowRight
                    size={28}
                    style={{ transform: "rotate(180deg)" }}
                  />
                </button>

                <div
                  className="galleryLightboxContent"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="galleryLightboxImageWrap">
                    <img
                      src={
                        filteredGallery[
                          galleryLightboxIndex
                        ]?.image
                      }
                      loading="lazy"
                      decoding="async"
                      alt={
                        filteredGallery[
                          galleryLightboxIndex
                        ]?.title ||
                        "FAS fellowship moment"
                      }
                    />
                  </div>

                  <div className="galleryLightboxInfo">
                    <div>
                      <span className="galleryLightboxCategory">
                        {galleryCategories.find(
                          (category) =>
                            category.value ===
                            filteredGallery[
                              galleryLightboxIndex
                            ]?.category
                        )?.label || "FAS Moment"}
                      </span>

                      <h3>
                        {filteredGallery[
                          galleryLightboxIndex
                        ]?.title ||
                          "FAS fellowship moment"}
                      </h3>

                      {filteredGallery[
                        galleryLightboxIndex
                      ]?.caption && (
                        <p>
                          {
                            filteredGallery[
                              galleryLightboxIndex
                            ].caption
                          }
                        </p>
                      )}
                    </div>

                    <span className="galleryLightboxCounter">
                      {galleryLightboxIndex + 1} /{" "}
                      {filteredGallery.length}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="galleryLightboxArrow galleryLightboxNext"
                  onClick={(event) => {
                    event.stopPropagation();
                    showNextGalleryImage();
                  }}
                  aria-label="Next image"
                >
                  <ArrowRight size={28} />
                </button>
              </div>
            )}
        </section>

        <section
          id="connect"
          className="section supportSection reveal-section"
        >
          <div className="supportCard">
            <div className="supportIntro">
              <div className="sectionLabel">
                CONNECT WITH FAS
              </div>

              <h2>
                Come grow with us.
              </h2>

              <p>
                Whether you have a prayer request, a question,
                a testimony, or simply want to know more about FAS,
                we would love to hear from you.
              </p>
            </div>

            <div className="contactFormWrap">
              <div className="contactFormHeader">
                <div>
                  <div className="sectionLabel">
                    REACH OUT
                  </div>
                  <h3>
                    How can we hear from you?
                  </h3>
                </div>

                {contactRequestType === "prayer" && (
                  <span className="contactPrivacyNote">
                    Prayer requests are handled privately.
                  </span>
                )}
              </div>

              <div className="contactTypeSwitch" role="tablist" aria-label="Contact type">
                <button
                  type="button"
                  className={`contactTypeBtn ${
                    contactRequestType === "prayer" ? "active" : ""
                  }`}
                  onClick={() => {
                    setContactRequestType("prayer");
                    setContactFeedback(null);
                  }}
                  aria-selected={contactRequestType === "prayer"}
                  role="tab"
                >
                  Prayer Request
                </button>

                <button
                  type="button"
                  className={`contactTypeBtn ${
                    contactRequestType === "message" ? "active" : ""
                  }`}
                  onClick={() => {
                    setContactRequestType("message");
                    setContactFeedback(null);
                  }}
                  aria-selected={contactRequestType === "message"}
                  role="tab"
                >
                  Send a Message
                </button>
              </div>

              <form
                className="contactForm"
                onSubmit={handleContactSubmit}
              >
                <div className="contactFormGrid">
                  <label>
            <span>Phone Number</span>
            <input
              type="tel"
              value={contactPhone}
              onChange={(event) =>
                setContactPhone(event.target.value)
              }
              placeholder="+91 98765 43210"
              maxLength={30}
              autoComplete="tel"
            />
          </label>

          <label>
                    <span>Name</span>
                    <input
                      type="text"
                      id="contact-name"
                      name="name"
                      autoComplete="name"
                      value={contactName}
                      onChange={(event) =>
                        setContactName(event.target.value)
                      }
                      placeholder="Your name"
                      maxLength={120}
                      required
                    />
                  </label>

                  <label>
                    <span>Email</span>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(event) =>
                        setContactEmail(event.target.value)
                      }
                      placeholder="you@example.com"
                      required
                    />
                  </label>
                </div>

                <label>
                  <span>
                    {contactRequestType === "prayer"
                      ? "Prayer Request"
                      : "Message"}
                  </span>
                  <textarea
                    value={contactMessage}
                    onChange={(event) =>
                      setContactMessage(event.target.value)
                    }
                    placeholder={
                      contactRequestType === "prayer"
                        ? "Share what you would like us to pray for..."
                        : "Write your message to FAS..."
                    }
                    maxLength={5000}
                    rows={6}
                    required
                  />
                </label>

                {contactRequestType === "prayer" && (
                  <label style={{ display: "flex", alignItems: "flex-start", gap: 10, lineHeight: 1.5 }}>
                    <input type="checkbox" checked={contactEmailConsent} onChange={(event) => setContactEmailConsent(event.target.checked)} required style={{ marginTop: 4, width: 17, height: 17, flex: "0 0 auto" }} />
                    <span>I agree to receive an acknowledgment email and one follow-up email from FAS about this prayer request. No marketing emails.</span>
                  </label>
                )}

                {contactFeedback && (
                  <div
                    className={`contactFeedback ${
                      contactFeedback.type === "success"
                        ? "success"
                        : "error"
                    }`}
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {contactFeedback.message}
                  </div>
                )}

                <button
                  type="submit"
                  className="primaryBtn contactSubmitBtn"
                  disabled={contactSubmitting || (contactRequestType === "prayer" && !contactEmailConsent)}
                >
                  <span className="contactSubmitLabel">
                    {contactSubmitting
                      ? "Sending..."
                      : contactRequestType === "prayer"
                        ? "Submit Prayer Request"
                        : "Send Message"}
                  </span>
                  <ArrowRight size={17} />
                </button>
              </form>
            </div>

            <div className="supportLinksHeader">
              <span className="supportLinksEyebrow">STAY CONNECTED</span>
              <h3>Find us online.</h3>
              <p>Follow FAS and stay connected with our fellowship.</p>
            </div>

            <div className="supportLinks">
              {settings.whatsapp_url && (
                <a
                  href={settings.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Users size={18} />
                  WhatsApp
                </a>
              )}

              {settings.instagram_url && (
                <a
                  href={settings.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Instagram size={18} />
                  Instagram
                </a>
              )}

              {settings.youtube_url && (
                <a
                  href={settings.youtube_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Youtube size={18} />
                  YouTube
                </a>
              )}

              {settings.email && (
                <a
                  href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(settings.email)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Mail size={18} />
                  Email
                </a>
              )}

              {!settings.whatsapp_url &&
                !settings.instagram_url &&
                !settings.youtube_url &&
                !settings.email && (
                  <p className="muted">
                    Contact details will appear here once configured
                    in the FAS admin panel.
                  </p>
                )}
            </div>
          </div>
        </section>
        <section className="fasImpactSection reveal-section" aria-labelledby="fas-impact-title">
          <div className="fasImpactInner">
            <div className="fasImpactHeading">
              <span className="sectionLabel">THREE YEARS OF FELLOWSHIP</span>
              <h2 id="fas-impact-title">A little glimpse of what God has done.</h2>
              <p>Every gathering, prayer and connection is part of a story God continues to write through FAS.</p>
            </div>
            <div className="fasImpactGrid">
              <ImpactCounter value={6} label="One-day retreats" index={0} />
              <ImpactCounter value={2} label="Christmas celebrations" index={1} />
              <ImpactCounter value={10} suffix="+" label="Cottage prayers" index={2} />
              <ImpactCounter value={130} suffix="+" label="Fellowship members" index={3} />
              <ImpactCounter value={2} label="Colleges reached" index={4} />
            </div>
          </div>
        </section>

      </main>

      {selectedEbook && (
        <EbookReader
          ebook={selectedEbook}
          onClose={() => setSelectedEbook(null)}
        />
      )}

      <footer>
        <div>
          <img
            src="/branding/fas-logo.png"
            alt="FAS"
            width="1536"
            height="1024"
          />

          <p>{settings.tagline}</p>
        </div>

        <div>
          <strong>
            Faith Alone Saves
          </strong>

          <span>
            Copyright {new Date().getFullYear()} FAS.
            All rights reserved.
          </span>
        </div>
      </footer>
    </div>
  );
}


export default App;