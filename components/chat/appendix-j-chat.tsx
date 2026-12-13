"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calculator, CalendarCheck, Download, FileSignature, Play, Sparkles } from "lucide-react";
import { BotMessage } from "@/components/chat/bot-message";
import { ChatShell } from "@/components/chat/chat-shell";
import { ChatPage } from "@/components/chat/chat-page";
import { ChatText } from "@/components/chat/chat-text";
import { CHAT_ERRORS, newId, readChat, useBrowserReady, useChatSession, type ChatMessage } from "@/components/chat/use-chat-session";
import { DecisionNotice } from "@/components/tools/decision-notice";
import { LoadingBlock } from "@/components/tools/loading-block";
import { checklistFor, QUESTIONS, questionsFor, type Answer, type Answers, type FlagId } from "@/lib/appendix-j/checklist";
import { corpsForGrade, dateFromEas, effectiveDate, formDate, gradeForRank, monthWords, nearBoard, parseIsoDay, requestKind, type Corps, type RequestKind } from "@/lib/appendix-j/rules";
import { appendixJSuggestions, type AppendixJChatContext } from "@/lib/chat/appendix-j";
import {
  appendixJContext,
  appendixJTranscript,
  dateCards,
  KIND_LABEL,
  KIND_PHRASE,
  KIND_SHORT,
  serviceWords,
  shownDate,
  STATUS_LABEL,
  unitDiaryWords,
  windowWords,
  type AppendixJResult,
  type DateCard,
} from "@/lib/chat/appendix-j-view";
import { PAY_GRADES } from "@/lib/retirement/pay";

// The Appendix J Request tool as a chat (docs/AI_TOOLS_PRD.md, Phase 8). The
// page works out every date in code, at once and free: the date asked for, a
// later date at each pay step within reach, and when each can be submitted.
// A few quick questions flag the parts of the form that apply, the reason can
// be written by one run, and the official PDF is filled here in the browser.
// The member types their EDIPI and signs it themselves: MilVector never asks
// for it. The Pay Entry Base Date stays on this page: never kept, never sent.
// The chat is kept only in this tab.

type Run = { quiz?: FlagId };
type Msg = ChatMessage<AppendixJResult, Run>;
type DatesResult = Extract<AppendixJResult, { type: "dates" }>;
type FormResult = Extract<AppendixJResult, { type: "form" }>;

type Inputs = { grade: string; kind: RequestKind; month: string; year: string };
type Extra = { inputs: Inputs; collapsed: boolean; name: string; answers: Answers; quiz: FlagId | null; chosen: string | null; board: string; reason: string; options: string[] };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ANSWERS: { value: Answer; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unsure", label: "Not sure" },
];
const ANSWER_WORDS: Record<Answer, string> = { yes: "Yes", no: "No", unsure: "Not sure" };
const RUN_STOPPED = "Stopped. If it had already started on our end, it may still count as one of today's runs.";
const FILE_NAME = "Appendix_J_Retirement_Preapplication_Checklist.pdf";

function todayDay(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

const isDates = (m: Msg): m is Extract<Msg, { kind: "result" }> & { result: DatesResult } => m.role === "assistant" && m.kind === "result" && m.result.type === "dates";
const isForm = (m: Msg): m is Extract<Msg, { kind: "result" }> & { result: FormResult } => m.role === "assistant" && m.kind === "result" && m.result.type === "form";

export type AppendixJProfile = { rank: string | null; fullName: string | null; eas: string | null; yearsAtEas: number | null };

// forOthers: the profile is not a Marine retiring, so the page says who it is for.
type Props = { userId: string; profile: AppendixJProfile; forOthers?: boolean };

const TITLE = "Appendix J Request";
const LINE = "Your retirement request form, filled in and ready to sign.";

function Notice({ forOthers }: { forOthers?: boolean }) {
  return (
    <>
      {forOthers && (
        <div className="tool-alert" role="note">
          <p className="text-sm">This tool is for Marines retiring or transferring to the Fleet Marine Corps Reserve. Appendix J is a Marine Corps form (MCO 1900.16).</p>
        </div>
      )}
      <DecisionNotice tool="appendix_j" />
    </>
  );
}

// The chat is kept in the browser tab, so it renders once the browser is
// ready; until then, the page frame holds its place.
export function AppendixJChat(props: Props) {
  const ready = useBrowserReady();
  if (!ready) {
    return (
      <ChatPage title={TITLE} line={LINE} notice={<Notice forOthers={props.forOthers} />}>
        <section className="chat-inputs min-h-24" aria-hidden="true" />
      </ChatPage>
    );
  }
  return <AppendixJChatSession {...props} />;
}

function startInputs(profile: AppendixJProfile): Inputs {
  const grade = gradeForRank(profile.rank) ?? "";
  const kind = requestKind(corpsForGrade(grade || null) ?? "enlisted", profile.yearsAtEas);
  const eas = parseIsoDay(profile.eas);
  const date = eas ? dateFromEas(kind, eas) : null;
  return { grade, kind, month: date ? String(date.getUTCMonth() + 1) : "", year: date ? String(date.getUTCFullYear()) : "" };
}

function AppendixJChatSession({ userId, profile, forOthers }: Props) {
  const [stored] = useState(() => readChat<AppendixJResult, Run, Extra>("appendix_j", userId, "session"));
  const [inputs, setInputs] = useState<Inputs>(() => stored?.extra.inputs ?? startInputs(profile));
  const [collapsed, setCollapsed] = useState(() => !!stored?.extra.collapsed);
  const [name, setName] = useState(() => stored?.extra.name ?? [profile.rank?.trim(), profile.fullName?.trim()].filter(Boolean).join(" "));
  const [answers, setAnswers] = useState<Answers>(() => stored?.extra.answers ?? {});
  const [quiz, setQuiz] = useState<FlagId | null>(() => stored?.extra.quiz ?? null);
  const [chosen, setChosen] = useState<string | null>(() => stored?.extra.chosen ?? null);
  const [board, setBoard] = useState(() => stored?.extra.board ?? "");
  const [reason, setReason] = useState(() => stored?.extra.reason ?? "");
  const [options, setOptions] = useState<string[]>(() => stored?.extra.options ?? []);
  // Never kept: not in the stored chat, not in a follow-up, not on the form.
  const [pebd, setPebd] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"download" | "save" | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  // The last reason checked against the form box. Until a new one is checked, it counts as fitting.
  const [fitCheck, setFitCheck] = useState<{ text: string; ok: boolean }>({ text: "", ok: true });
  const [pdfState, setPdfState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });

  const extra = useMemo<Extra>(() => ({ inputs, collapsed, name, answers, quiz, chosen, board, reason, options }), [inputs, collapsed, name, answers, quiz, chosen, board, reason, options]);
  const latestDates = useCallback((messages: Msg[]) => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (isDates(m)) return m;
    }
    return null;
  }, []);

  const chat = useChatSession<AppendixJResult, Run, Extra>({
    tool: "appendix_j",
    userId,
    extra,
    initial: stored,
    storage: "session",
    context: (): AppendixJChatContext => appendixJContext({ result: latestDates(chat.messages)?.result ?? null, chosen, answers, board: board || null, reason }),
  });
  const { messages, busy } = chat;
  const working = !!busy;
  const datesMsg = latestDates(messages);
  const formMsg = [...messages].reverse().find(isForm) ?? null;

  // Whether the reason fits the form's box, checked with the form's own font.
  useEffect(() => {
    let live = true;
    const text = reason.trim();
    if (!text) return;
    const timer = setTimeout(() => {
      void import("@/lib/appendix-j/pdf")
        .then((m) => m.reasonFits(text))
        .then((ok) => live && setFitCheck({ text, ok }))
        .catch(() => live && setFitCheck({ text, ok: true }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [reason]);

  const fits = !reason.trim() || fitCheck.text !== reason.trim() || fitCheck.ok;
  const gradeCorps: Corps = corpsForGrade(inputs.grade || null) ?? "enlisted";

  function showDates(e?: FormEvent) {
    e?.preventDefault();
    if (working) return;
    const month = Number(inputs.month);
    const year = Number(inputs.year);
    if (!month || !year) {
      setCollapsed(false);
      setInputError("Pick the month and year you want, then tap Show my dates.");
      return;
    }
    const pebdDate = pebd ? parseIsoDay(pebd) : null;
    if (pebd && !pebdDate) {
      setInputError("Check your Pay Entry Base Date, or leave it empty.");
      return;
    }
    setInputError(null);
    const requested = effectiveDate(inputs.kind, year, month);
    const grade = inputs.grade || null;
    const dates = dateCards({ kind: inputs.kind, requested, pebd: pebdDate, grade, today: todayDay() });
    chat.push({ id: newId(), role: "user", text: `Show my dates: ${KIND_SHORT[inputs.kind]}, ${monthWords(requested)}`, action: true });
    chat.push({
      id: newId(),
      role: "assistant",
      kind: "result",
      result: { type: "dates", kind: inputs.kind, corps: gradeCorps, grade, requested: dates[0].date, dates },
      inputs: {},
    });
    setChosen(null);
    setQuiz(null);
    setCollapsed(true);
    setFocusKey((k) => k + 1);
  }

  function askQuestion(flag: FlagId) {
    const q = QUESTIONS.find((x) => x.flag === flag)!;
    setQuiz(flag);
    chat.push({ id: newId(), role: "assistant", kind: "text", local: true, text: q.ask, run: { quiz: flag } });
  }

  function pushForm(corps: Corps, kind: RequestKind, date: string) {
    chat.push({ id: newId(), role: "assistant", kind: "result", result: { type: "form", kind, corps, date }, inputs: {} });
  }

  function pickDate(result: DatesResult, card: DateCard) {
    if (working) return;
    setChosen(card.date);
    chat.push({ id: newId(), role: "user", text: `Use ${shownDate(card.date)}`, action: true });
    const next = questionsFor(result.corps, answers).find((q) => answers[q.flag] === undefined);
    if (next) askQuestion(next.flag);
    else pushForm(result.corps, result.kind, card.date);
    setFocusKey((k) => k + 1);
  }

  function answer(flag: FlagId, value: Answer) {
    const result = datesMsg?.result;
    if (!result || !chosen) return;
    const nextAnswers = { ...answers, [flag]: value };
    setAnswers(nextAnswers);
    chat.push({ id: newId(), role: "user", text: ANSWER_WORDS[value], action: true });
    const next = questionsFor(result.corps, nextAnswers).find((q) => nextAnswers[q.flag] === undefined);
    if (next) askQuestion(next.flag);
    else {
      setQuiz(null);
      pushForm(result.corps, result.kind, chosen);
    }
    setFocusKey((k) => k + 1);
  }

  function redoQuestions() {
    const result = datesMsg?.result;
    if (!result || working) return;
    setAnswers({});
    chat.push({ id: newId(), role: "user", text: "Change my answers", action: true });
    askQuestion(questionsFor(result.corps, {})[0].flag);
  }

  async function writeReason(form: FormResult) {
    if (working) return;
    const card = datesMsg?.result.dates.find((d) => d.date === form.date);
    chat.setBusy({ kind: "run", label: "Writing your reason", detail: "Three short versions for the form's reason box. Usually 10 to 20 seconds." });
    const signal = chat.begin();
    try {
      const res = await fetch("/api/tools/appendix-j", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: form.kind, corps: form.corps, date: form.date, years: card?.years ?? null, months: card?.months ?? null, words: reason.trim() || null }),
        signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        chat.push({ id: newId(), role: "assistant", kind: "notice", tone: "error", text: typeof data.error === "string" ? data.error : `${CHAT_ERRORS.friendly} Your form is still here.` });
        return;
      }
      const list = Array.isArray(data.options) ? data.options.filter((o: unknown): o is string => typeof o === "string" && !!o.trim()) : [];
      setOptions(list);
    } catch {
      chat.push({ id: newId(), role: "assistant", kind: "notice", tone: signal.aborted ? "info" : "error", text: signal.aborted ? RUN_STOPPED : `${CHAT_ERRORS.offline} Your form is still here.` });
    } finally {
      chat.setBusy(null);
    }
  }

  async function downloadPdf(form: FormResult) {
    const date = parseIsoDay(form.date);
    if (!date || pdfState.busy) return;
    setPdfState({ busy: true, error: null });
    try {
      const pdf = await import("@/lib/appendix-j/pdf");
      const res = await fetch(pdf.APPENDIX_J_PATH);
      if (!res.ok) throw new Error("form");
      const bytes = await pdf.fillAppendixJ(await res.arrayBuffer(), { name: name.trim(), date: formDate(date), reason: reason.trim() });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = FILE_NAME;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setPdfState({ busy: false, error: null });
    } catch (err) {
      const tooLong = err instanceof Error && /too long/i.test(err.message);
      setPdfState({ busy: false, error: tooLong ? "The reason is too long for the form's box. Shorten it, then try again." : "The form did not download. Check your connection and try again." });
    }
  }

  async function exportChat(mode: "download" | "save") {
    setExporting(mode);
    const result = await chat.exportChat(mode, appendixJTranscript(messages, { answers, reason }));
    setExporting(null);
    if (!result.ok) chat.push({ id: newId(), role: "assistant", kind: "notice", tone: "error", text: result.error });
  }

  function newChat() {
    if (messages.length > 0 && !window.confirm("Start a new chat? This one is cleared from this tab. Download the form or the chat first if you want to keep them.")) return;
    chat.reset();
    setCollapsed(false);
    setAnswers({});
    setQuiz(null);
    setChosen(null);
    setBoard("");
    setReason("");
    setOptions([]);
    setPebd("");
    setInputError(null);
  }

  const asked = messages.flatMap((m) => (m.role === "user" ? [m.text] : []));
  const last = [...messages].reverse().find((m) => !(m.role === "assistant" && m.kind === "notice" && m.tone !== "error"));
  const lastLocalId = [...messages].reverse().find((m) => m.role === "assistant" && m.kind === "text" && m.local)?.id ?? null;
  const suggestions =
    !datesMsg || working || quiz !== null || !last || last.role === "user" || (last.role === "assistant" && (last.kind === "notice" || (last.kind === "text" && (!!last.error || !!last.local))))
      ? []
      : appendixJSuggestions({ fromModel: last.role === "assistant" && last.kind === "text" ? (last.suggestions ?? []) : [], asked, hasDates: datesMsg.result.dates.length > 1 });
  const canExport = messages.some((m) => m.role === "user" || (m.role === "assistant" && m.kind !== "notice"));
  const ask = (q: string) => void chat.ask(q);

  function datesView(result: DatesResult, live: boolean) {
    const today = todayDay();
    return (
      <>
        <p>
          {result.dates.length > 1
            ? `Here is the date you asked for, and ${result.dates.length === 2 ? "a later date" : "later dates"} where your basic pay steps up. Tap Use this date on the one you want.`
            : "Here is your date and when you can submit it. Tap Use this date to go on."}
        </p>
        <div className="grid gap-2.5">
          {result.dates.map((card, i) => {
            const service = serviceWords(card.years, card.months);
            const diary = unitDiaryWords(card, today);
            const badge = card.status === "open" ? "tool-badge-success" : card.status === "late" ? "tool-badge-error" : "tool-badge-warn";
            return (
              <article key={card.date} className="chat-card" data-picked={chosen === card.date ? "true" : undefined}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--muted)]">{i === 0 ? "The date you asked for" : `Over-${card.step} pay`}</p>
                    <h3 className="text-base font-bold leading-snug">{shownDate(card.date)}</h3>
                  </div>
                  <span className={`tool-badge shrink-0 ${badge}`} style={{ fontSize: "0.62rem" }}>
                    {STATUS_LABEL[card.status]}
                  </span>
                </div>
                <p className="text-sm text-[var(--muted)]">
                  {KIND_LABEL[result.kind]}
                  {service ? `, with ${service} of service` : ""}.
                </p>
                <p className="text-sm">{windowWords(card)}</p>
                {diary && <p className="text-xs text-[var(--muted)]">{diary}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" className="btn btn-primary !min-h-9 !px-3 !py-1 text-xs" disabled={working || !live || quiz !== null} onClick={() => pickDate(result, card)}>
                    <CalendarCheck size={14} aria-hidden="true" />
                    {chosen === card.date && live ? "Using this date" : "Use this date"}
                  </button>
                  {card.calculatorHref && (
                    <Link href={card.calculatorHref} className="btn btn-secondary !min-h-9 !px-3 !py-1 text-xs">
                      <Calculator size={14} aria-hidden="true" />
                      See it in the calculator
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {!result.grade && <p className="text-xs text-[var(--muted)]">Add your pay grade above to see pay step dates and open the calculator.</p>}
        {result.grade && result.dates.length === 1 && result.dates[0].years === null && (
          <p className="text-xs text-[var(--muted)]">Add your Pay Entry Base Date above to see your years of service and any pay step dates.</p>
        )}
      </>
    );
  }

  function formView(form: FormResult, live: boolean) {
    if (!live) return <p className="text-sm text-[var(--muted)]">Your form for {shownDate(form.date)}. It was replaced by the newer one below.</p>;
    const items = checklistFor(form.corps, answers);
    const flagged = items.filter((i) => i.flagged);
    const rest = items.filter((i) => !i.flagged);
    const boardDate = parseIsoDay(board);
    const date = parseIsoDay(form.date);
    const close = form.corps === "officer" && answers.promotion === "yes" && !!date && nearBoard(date, boardDate);
    const pdfReady = !!name.trim() && fits && !pdfState.busy;
    return (
      <>
        <p>
          Your Appendix J for <strong>{KIND_PHRASE[form.kind]}</strong> on <strong>{shownDate(form.date)}</strong>. Check the name, read what you sign, add your reason, then download the form.
        </p>

        <div className="chat-card">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Name on the form</span>
            <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="GySgt First Last" />
            <span className="block text-xs text-[var(--muted)]">Rank, first and last name, as the form shows it.</span>
          </label>
          {form.corps === "officer" && answers.promotion === "yes" && (
            <label className="block space-y-1">
              <span className="text-sm font-medium">
                Board date <span className="font-normal text-[var(--muted)]">(optional)</span>
              </span>
              <input className="input" type="date" value={board} onChange={(e) => setBoard(e.target.value)} />
              {close && <span className="block text-sm font-medium tool-text-error">Your date is within 90 days of this board. Read 2b closely and talk to MMPR before you submit.</span>}
            </label>
          )}
        </div>

        <div className="chat-card">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
            <FileSignature size={14} aria-hidden="true" />
            What you sign
          </p>
          {flagged.length > 0 ? (
            <>
              <p className="text-sm">Your answers point to these parts. Read them closely:</p>
              <ul className="!list-none space-y-2 !pl-0">
                {flagged.map((item) => (
                  <li key={item.ref} className="rounded-lg border border-[color-mix(in_oklab,var(--warn,#b45309)_45%,var(--line)_55%)] p-2.5 text-sm">
                    <span className="font-semibold">
                      {item.ref}. {item.heading}:
                    </span>{" "}
                    {item.plain}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm">None of your answers flag a part of the form. Read it all once before you sign.</p>
          )}
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-[var(--accent)]">{flagged.length > 0 ? `The rest of the form (${rest.length} parts)` : `Every part of the form (${rest.length})`}</summary>
            <ul className="mt-2 !list-none space-y-2 !pl-0">
              {rest.map((item) => (
                <li key={item.ref} className="border-t border-[var(--line)] pt-2 text-sm first:border-t-0 first:pt-0">
                  <span className="font-semibold">
                    {item.ref}. {item.heading}:
                  </span>{" "}
                  {item.plain}
                </li>
              ))}
            </ul>
          </details>
          <button type="button" className="text-left text-xs font-semibold text-[var(--accent)] underline" disabled={working} onClick={redoQuestions}>
            Change my answers
          </button>
        </div>

        <div className="chat-card">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Reason to request retirement</span>
            <textarea className="input min-h-24" value={reason} maxLength={600} onChange={(e) => setReason(e.target.value)} placeholder="In your own words, or leave it for the form's line: Requesting to retire." />
            <span className={`block text-xs ${fits ? "text-[var(--muted)]" : "font-medium tool-text-error"}`}>
              {fits ? "Fits the form's box." : "Too long for the form's box. Shorten it."} No names, EDIPI or personal details.
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-secondary !min-h-9 !px-3 !py-1 text-xs" disabled={working} onClick={() => void writeReason(form)}>
              <Sparkles size={14} aria-hidden="true" />
              {reason.trim() ? "Polish my reason" : "Write my reason"}
            </button>
            <span className="text-xs text-[var(--muted)]">Uses 1 of today&apos;s runs.</span>
          </div>
          {options.length > 0 && (
            <ul className="!list-none space-y-2 !pl-0">
              {options.map((option) => (
                <li key={option} className="rounded-lg border border-[var(--line)] p-2.5 text-sm">
                  <p>{option}</p>
                  <button type="button" className="mt-1.5 text-xs font-semibold text-[var(--accent)] underline" onClick={() => setReason(option)}>
                    {reason.trim() === option ? "In the box" : "Use this one"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="chat-card">
          <button type="button" className="btn btn-primary" disabled={!pdfReady} onClick={() => void downloadPdf(form)}>
            <Download size={15} aria-hidden="true" />
            {pdfState.busy ? "Filling in the form" : "Download Appendix J (PDF)"}
          </button>
          {!name.trim() && <p className="text-xs tool-text-error">Add your name first.</p>}
          {pdfState.error && (
            <p className="text-sm tool-text-error" role="alert">
              {pdfState.error}
            </p>
          )}
          <p className="text-sm font-semibold">Then, in a PDF app (Adobe Acrobat Reader works):</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Type your EDIPI in its box. MilVector never asks for it.</li>
            <li>Check the name, date and reason. You can change any of them.</li>
            <li>Sign the Marine Signature box with your CAC and date it.</li>
            <li>Send it to your CO to sign, then to your IPAC to submit.</li>
          </ol>
        </div>
      </>
    );
  }

  function questionView(m: Extract<Msg, { kind: "text" }>) {
    const flag = m.run!.quiz!;
    const corps = datesMsg?.result.corps ?? "enlisted";
    const list = questionsFor(corps, answers);
    const index = Math.max(0, list.findIndex((q) => q.flag === flag));
    const open = m.id === lastLocalId && quiz === flag;
    return (
      <BotMessage key={m.id}>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--accent)]">
          Question {index + 1} of {list.length}
        </p>
        <p>{m.text}</p>
        {open && (
          <div className="flex flex-wrap gap-2">
            {ANSWERS.map((a) => (
              <button key={a.value} type="button" className="btn btn-secondary !min-h-9 !px-3 !py-1 text-xs" disabled={working} onClick={() => answer(flag, a.value)}>
                {a.label}
              </button>
            ))}
          </div>
        )}
      </BotMessage>
    );
  }

  const thisYear = todayDay().getUTCFullYear();
  const years = [thisYear, thisYear + 1, thisYear + 2];

  return (
    <ChatPage
      title={TITLE}
      line={LINE}
      notice={<Notice forOthers={forOthers} />}
      actions={{ canExport, canSave: false, exporting, onDownload: () => void exportChat("download"), onSave: () => void exportChat("save"), onNew: newChat }}
    >
      {/* ── Inputs ─────────────────────────────────────────────── */}
      <section className="chat-inputs" aria-label="Your request">
        {collapsed && datesMsg ? (
          <div className="chat-inputs-summary">
            <p className="min-w-0 flex-1 truncate text-sm">
              <span className="font-semibold">Your request:</span>{" "}
              <span className="text-[var(--muted)]">
                {KIND_SHORT[datesMsg.result.kind]}, {shownDate(datesMsg.result.requested)}
              </span>
            </p>
            <button type="button" className="btn btn-secondary !min-h-9 shrink-0 !px-3 !py-1 text-xs" onClick={() => setCollapsed(false)}>
              Edit
            </button>
          </div>
        ) : (
          <form className="flex flex-col gap-3" onSubmit={showDates}>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-sm font-medium">Pay grade</span>
                <select
                  className="input"
                  value={inputs.grade}
                  onChange={(e) => {
                    const grade = e.target.value;
                    const corps = corpsForGrade(grade || null) ?? "enlisted";
                    setInputs({ ...inputs, grade, kind: corps === "officer" ? "retire" : inputs.kind });
                  }}
                >
                  <option value="">Pick one</option>
                  {PAY_GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-medium">Request</span>
                <select className="input" value={inputs.kind} onChange={(e) => setInputs({ ...inputs, kind: e.target.value as RequestKind })}>
                  {gradeCorps === "enlisted" && <option value="fmcr">FMCR transfer</option>}
                  <option value="retire">Retirement</option>
                </select>
              </label>
            </div>
            <p className="-mt-1 text-xs text-[var(--muted)]">
              {inputs.kind === "fmcr" ? "Under 30 years, enlisted Marines transfer to the FMCR, on the last day of a month." : "Retirement takes effect on the first day of a month."}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-sm font-medium">Month</span>
                <select className="input" value={inputs.month} onChange={(e) => setInputs({ ...inputs, month: e.target.value })}>
                  <option value="">Month</option>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={String(i + 1)}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-medium">Year</span>
                <select className="input" value={inputs.year} onChange={(e) => setInputs({ ...inputs, year: e.target.value })}>
                  <option value="">Year</option>
                  {[...new Set([...years, ...(inputs.year ? [Number(inputs.year)] : [])])]
                    .sort()
                    .map((y) => (
                      <option key={y} value={String(y)}>
                        {y}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-sm font-medium">
                Pay Entry Base Date <span className="font-normal text-[var(--muted)]">(optional)</span>
              </span>
              <input className="input" type="date" value={pebd} onChange={(e) => setPebd(e.target.value)} />
              <span className="block text-xs text-[var(--muted)]">From your LES. Used on this page only to count your service: never saved, never sent.</span>
            </label>
            {inputError && <p className="tool-text-error text-sm font-medium">{inputError}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn btn-primary" type="submit" disabled={working}>
                <Play size={14} aria-hidden="true" />
                {datesMsg ? "Show my dates again" : "Show my dates"}
              </button>
              {datesMsg && (
                <button type="button" className="btn btn-secondary" onClick={() => setCollapsed(true)}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}
      </section>

      {/* ── Chat ───────────────────────────────────────────────── */}
      <ChatShell
        title="Conversation"
        working={working}
        onStop={chat.stop}
        onSend={ask}
        suggestions={suggestions}
        onSuggestion={ask}
        placeholder={datesMsg ? "Ask about your request..." : "Ask about requesting your retirement..."}
        focusKey={focusKey}
        startAtEnd={messages.length > 0}
      >
        <BotMessage>
          <p>
            I fill in your Appendix J, the Retirement Preapplication Checklist. Pick your date above and tap <strong>Show my dates</strong>. I show when you can submit it, and with your Pay Entry Base Date, any later date where your pay steps up.
          </p>
          <p className="text-[var(--muted)]">Then a few quick questions, what you sign in plain words, your reason, and the official form to download. You type your EDIPI and sign it yourself.</p>
        </BotMessage>

        {messages.map((m) => {
          if (m.role === "user") {
            return (
              <p key={m.id} className="chat-msg-user">
                {m.text}
              </p>
            );
          }
          if (m.kind === "notice") {
            return (
              <p key={m.id} className="chat-notice" data-tone={m.tone} role={m.tone === "error" ? "alert" : undefined}>
                {m.text}
              </p>
            );
          }
          if (m.kind === "result") {
            return (
              <BotMessage key={m.id}>
                {m.result.type === "dates" ? datesView(m.result, m.id === datesMsg?.id) : formView(m.result, m.id === formMsg?.id)}
              </BotMessage>
            );
          }
          if (m.local && m.run?.quiz) return questionView(m);
          return (
            <BotMessage key={m.id}>
              {m.text ? <ChatText text={m.text} streaming={m.streaming} /> : m.streaming ? <span className="chat-typing" aria-label="Writing"><span /><span /><span /></span> : null}
              {m.stopped && <p className="text-xs text-[var(--muted)]">Stopped.</p>}
              {m.error && (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="tool-text-error text-sm">{m.error}</p>
                  {m.question && (
                    <button type="button" className="btn btn-secondary !min-h-9 !px-3 !py-1 text-xs" disabled={working} onClick={() => void chat.ask(m.question!, m.id)}>
                      Try again
                    </button>
                  )}
                </div>
              )}
            </BotMessage>
          );
        })}

        {busy?.kind === "run" && <LoadingBlock task={busy.label} detail={busy.detail} />}
      </ChatShell>
    </ChatPage>
  );
}

