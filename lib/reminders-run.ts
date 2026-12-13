import type { SupabaseClient } from "@supabase/supabase-js";
import { readSignoffs } from "@/lib/content-signoff";
import { isMissingColumn } from "@/lib/db-errors";
import { emailAppUrl, emailReady, sendReminderEmail } from "@/lib/email";
import { reportWordFor } from "@/lib/eval-schedule";
import { planContextFor, planVisibility, visiblePlanTasks } from "@/lib/plan";
import { autoChecked, effectiveCompleted } from "@/lib/plan-auto";
import { loadDismissals, loadToolSignals } from "@/lib/plan-signals";
import {
  activeLanes,
  composeReminder,
  coversFrom,
  fitrepNoteDue,
  isDue,
  openedSince,
  pickContent,
  type ContentItem,
  type Frequency,
  type ReminderTask,
} from "@/lib/reminders";
import { getLibraryLinkFallbacks, getTransitionTaskFallbacks, mergeDashboardTasks, mergeLibraryLinks } from "@/lib/transition-data";
import type { DashboardTask } from "@/components/dashboard/types";

// The daily reminder job (app/api/cron/reminders): for each member whose
// email is due, builds it (lib/reminders.ts), sends it, and records what went
// out. Members whose period had nothing new get nothing, and stay due.

type ReminderProfile = {
  id: string;
  full_name?: string | null;
  eas_date?: string | null;
  separation_date?: string | null;
  terminal_leave_start?: string | null;
  ptad_start?: string | null;
  retirement_ceremony_date?: string | null;
  created_at?: string | null;
  career_stage?: string | null;
  separation_type?: string | null;
  branch?: string | null;
  rank?: string | null;
  reminder_frequency: Frequency;
  reminders_last_sent_at: string | null;
  reminders_fitrep_note_at: string | null;
  reminders_token: string;
};

export type ReminderRun = { ok: true; due: number; sent: number; skipped: number; notSent: string[] } | { ok: false; notReady: boolean; error: string };

export async function sendDueReminders(admin: SupabaseClient, now: Date = new Date()): Promise<ReminderRun> {
  const profilesRes = await admin.from("profiles").select("*").in("reminder_frequency", ["weekly", "monthly"]);
  if (profilesRes.error) {
    const notReady = isMissingColumn(profilesRes.error, "reminder_frequency");
    return { ok: false, notReady, error: notReady ? "Migration 0049 has not run." : profilesRes.error.message };
  }
  const due = ((profilesRes.data ?? []) as ReminderProfile[]).filter((p) => isDue(p.reminder_frequency, p.reminders_last_sent_at, now));
  if (!due.length) return { ok: true, due: 0, sent: 0, skipped: 0, notSent: [] };
  if (!emailReady()) return { ok: false, notReady: true, error: "Email is not set up (RESEND_API_KEY and RESEND_FROM_EMAIL)." };

  // What every member's plan is built from, loaded once.
  const [tasksRes, fallbacks, signoffs, articlesRes, linksRes, curatedLinks] = await Promise.all([
    admin
      .from("transition_tasks")
      .select("id,external_id,title,description,category,phase_month,days_before_event,tool_link,knowledge_article,assistance_type,assistance_ref,assistance_notes")
      .eq("task_type", "milestone"),
    getTransitionTaskFallbacks(),
    readSignoffs(),
    admin.from("knowledge_articles").select("id,title,category"),
    admin.from("library_links").select("id,external_id,title,description,category,url"),
    getLibraryLinkFallbacks(),
  ]);
  const allTasks = mergeDashboardTasks((tasksRes.data ?? []) as DashboardTask[], fallbacks);
  const wys = signoffs?.find((row) => row.content_key === "while_you_serve");
  const appUrl = emailAppUrl();
  const pool: ContentItem[] = [
    ...((articlesRes.data ?? []) as { id: string; title: string; category: string }[]).map((a) => ({
      key: `article:${a.id}`,
      title: a.title,
      category: a.category,
      url: `${appUrl}/knowledge-base#article-${a.id}`,
      kind: "article" as const,
    })),
    // The curated file wins, as on the Library page: fixed addresses, no removed links.
    ...mergeLibraryLinks((linksRes.data ?? []) as { id: string; external_id: string | null; title: string; description: string | null; category: string; url: string }[], curatedLinks)
      .filter((l) => /^https?:\/\//.test(l.url))
      .map((l) => ({ key: `link:${l.id}`, title: l.title, category: l.category, url: l.url, kind: "link" as const })),
  ];

  let sent = 0;
  let skipped = 0;
  const notSent: string[] = [];

  for (const profile of due) {
    const frequency = profile.reminder_frequency as Exclude<Frequency, "off">;
    try {
      const userRes = await admin.auth.admin.getUserById(profile.id);
      const email = userRes.data.user?.email;
      if (!email) {
        skipped++;
        continue;
      }
      const easDate = profile.eas_date ?? profile.separation_date ?? null;
      const visibility = planVisibility({
        isAdmin: false,
        wysLive: wys?.live === true,
        wysSignedOffAt: wys?.signed_off_at,
        joinedAt: profile.created_at ?? userRes.data.user?.created_at,
        easDate,
        now,
      });
      const tasks = visiblePlanTasks(allTasks, { showWhileYouServe: visibility.showWhileYouServe, separationType: profile.separation_type }).filter((t) => !t.id.startsWith("fallback:")) as unknown as ReminderTask[];
      const ctx = planContextFor(profile, visibility.planStart);

      const [doneRes, reportRes, sentRes, signals, dismissed] = await Promise.all([
        admin.from("transition_task_completions").select("task_id").eq("user_id", profile.id),
        admin.from("documents").select("created_at").eq("user_id", profile.id).in("doc_type", ["FITREP", "EVAL"]).order("created_at", { ascending: false }).limit(1),
        admin.from("reminder_sent_items").select("item_key").eq("user_id", profile.id),
        loadToolSignals(admin, profile.id),
        loadDismissals(admin, profile.id),
      ]);
      // What the tools did counts as done here too, so the email never asks for it.
      const completed = effectiveCompleted(
        ((doneRes.data ?? []) as { task_id: string }[]).map((r) => r.task_id),
        autoChecked(tasks, signals, dismissed)
      );
      const sentKeys = new Set(((sentRes.data ?? []) as { item_key: string }[]).map((r) => r.item_key));

      const opened = openedSince(tasks, completed, ctx, coversFrom(frequency, profile.reminders_last_sent_at, now), now);
      const content = pickContent(pool, sentKeys, activeLanes(tasks, completed, ctx, now));
      const eas = easDate ? new Date(`${easDate}T00:00:00Z`) : null;
      const inService = profile.career_stage !== "out" && (!eas || eas.getTime() > now.getTime());
      const fitrepNote = fitrepNoteDue({
        inService,
        lastReportAt: ((reportRes.data ?? []) as { created_at: string }[])[0]?.created_at ?? null,
        lastNoteAt: profile.reminders_fitrep_note_at,
        now,
      });

      const unsubscribeUrl = `${appUrl}/api/reminders/unsubscribe?token=${encodeURIComponent(profile.reminders_token)}`;
      const mail = composeReminder({
        name: profile.full_name ?? null,
        frequency,
        opened,
        content,
        fitrepNote,
        reportWord: reportWordFor(profile.branch ?? null, profile.rank ?? null),
        appUrl,
        unsubscribeUrl,
      });
      if (!mail) {
        skipped++;
        continue;
      }

      const delivered = await sendReminderEmail(email, mail, unsubscribeUrl);
      if (!delivered) {
        notSent.push(`${profile.id}: email is not set up`);
        continue;
      }
      sent++;
      const update: Record<string, string> = { reminders_last_sent_at: now.toISOString() };
      if (fitrepNote) update.reminders_fitrep_note_at = now.toISOString();
      const [u, s] = await Promise.all([
        admin.from("profiles").update(update).eq("id", profile.id),
        content.length
          ? admin.from("reminder_sent_items").upsert(content.map((c) => ({ user_id: profile.id, item_key: c.key })), { onConflict: "user_id,item_key", ignoreDuplicates: true })
          : Promise.resolve({ error: null }),
      ]);
      if (u.error || s.error) notSent.push(`${profile.id}: sent, but not recorded (${(u.error ?? s.error)?.message})`);
    } catch (error) {
      notSent.push(`${profile.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return { ok: true, due: due.length, sent, skipped, notSent };
}
