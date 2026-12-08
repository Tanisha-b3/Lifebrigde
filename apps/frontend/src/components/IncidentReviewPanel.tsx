import { useState } from "react";
import type { IncidentRecord } from "../types/incident";
import { approveIncidentApi, respondToIncidentApi } from "../services/api";

export function IncidentReviewPanel({ incident, isResponder, onUpdated }: {
  incident: IncidentRecord;
  isResponder: boolean;
  onUpdated: (incident: IncidentRecord) => void;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const responses = incident.responses ?? [];
  const status = incident.reviewStatus ?? "pending";

  async function submit(approve: boolean) {
    setBusy(true);
    setError(null);
    try {
      const updated = approve
        ? await approveIncidentApi(incident.id)
        : await respondToIncidentApi(incident.id, message.trim());
      onUpdated(updated);
      if (!approve) setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="incident-review-title" className="lb-card mb-5 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="incident-review-title" className="font-bold">Responder review</h2>
        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
          {incident.isLocalOnly ? "Not submitted" : status === "approved" ? "Approved" : status === "responded" ? "Responder replied" : "Awaiting responder"}
        </span>
      </div>
      {incident.isLocalOnly ? (
        <p className="text-sm text-[var(--lb-muted)]">This incident is only on this device. Sign in and submit again when connected so a responder can review it.</p>
      ) : (
        <>
          {responses.length === 0 && <p className="text-sm text-[var(--lb-muted)]">{isResponder ? "Read the incident, send a response, then approve it." : "Your incident has been submitted. A responder will reply and review it here."}</p>}
          <ol className="space-y-3" aria-label="Responder replies">
            {responses.map((response) => (
              <li key={response.id} className="rounded-xl border border-[var(--lb-border)] p-3">
                <p className="text-xs text-[var(--lb-muted)]">Responder {response.responderId} · {new Date(response.createdAt).toLocaleString()}</p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">{response.message}</p>
              </li>
            ))}
          </ol>
          {status === "approved" && <p className="text-sm text-teal-700">Approved by {incident.approvedBy}{incident.approvedAt ? ` on ${new Date(incident.approvedAt).toLocaleString()}` : ""}. This records the review; it does not dispatch emergency services.</p>}
          {isResponder && (
            <form onSubmit={(event) => { event.preventDefault(); void submit(false); }} className="space-y-3">
              <label htmlFor="responder-message" className="block text-sm font-semibold">Response to the user</label>
              <textarea id="responder-message" required maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} disabled={busy} rows={3} className="w-full rounded-xl border border-[var(--lb-border)] bg-[var(--lb-bg)] p-3 text-sm" placeholder="Share your assessment and next steps…" />
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={busy || !message.trim()} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Send response"}</button>
                {status !== "approved" && <button type="button" disabled={busy || responses.length === 0} onClick={() => void submit(true)} className="rounded-xl border border-brand px-4 py-2 text-sm font-semibold text-brand disabled:opacity-50">Approve incident</button>}
              </div>
              {status !== "approved" && responses.length === 0 && <p className="text-xs text-[var(--lb-muted)]">Send a response before approving.</p>}
            </form>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-critical">{error}</p>}
    </section>
  );
}
