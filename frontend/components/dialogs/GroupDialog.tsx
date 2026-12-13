"use client";
import { useEffect, useState } from "react";
import { apiCall } from "../../lib/api";

type M = { name: string; cms: string };
/** Pre-filled in the first-run Welcome window; edit them to your own. (Names must not start with "Member ", that marks a placeholder.) */
export const DEFAULT_MEMBERS: M[] = [{ name: "Asjid Siddique", cms: "511847" }, { name: "Ibrahim Masood", cms: "511880" }];
/** Edit / add / remove the group members (full name + CMS ID). Saved to the backend, the stamp and every output follow at once. */
export default function GroupDialog({ onClose, onSaved, welcome = false }: { onClose: () => void; onSaved: () => void; welcome?: boolean }) {
  const [members, setMembers] = useState<M[]>([]); const [info, setInfo] = useState<any>(null); const [errs, setErrs] = useState<string[]>([]); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const [regen, setRegen] = useState(true); const [persist, setPersist] = useState(true); const [token, setToken] = useState(() => (typeof sessionStorage !== "undefined" ? sessionStorage.getItem("oel-admin") || "" : ""));
  useEffect(() => { apiCall("GET", "/api/group").then((r) => { if (r.ok) { setInfo(r.data); setMembers(welcome && !r.data.configured ? DEFAULT_MEMBERS : r.data.members);} }); }, [welcome]);
  const check = (ms: M[]) => { const e: string[] = [], seen = new Set<string>(); if (ms.length < 1 || ms.length > 4) e.push(`1 to 4 members are allowed (you have ${ms.length})`); ms.forEach((m, k) => { if (m.name.trim().length < 3 || !/[A-Za-z]/.test(m.name)) e.push(`member ${k + 1}: enter the full name`); if (!/^[0-9]{4,12}$/.test(m.cms.trim())) e.push(`member ${k + 1}: CMS ID must be 4-12 digits`); if (m.cms.trim() && seen.has(m.cms.trim())) e.push(`member ${k + 1}: duplicate CMS ID`); if (m.cms.trim()) seen.add(m.cms.trim()); }); return e; };
  const live = check(members);
  const edit = (k: number, f: Partial<M>) => setMembers(members.map((m, i) => (i === k ? { ...m, ...f } : m)));
  const hdr = () => (token ? { "x-admin-token": token } : {});
  async function save() {
    setBusy(true); setErrs([]); setMsg(""); try { sessionStorage.setItem("oel-admin", token); } catch {}
    const r = await apiCall("PUT", "/api/group", { members, regenerate: regen, persist }, hdr());
    setBusy(false); if (!r.ok) { setErrs(r.status === 401 ? ["Admin token required or wrong"] : Array.isArray(r.data?.detail) ? r.data.detail : ["Could not save"]); return; }
    setInfo(r.data); setMembers(r.data.members); setMsg("Saved. Every stamp, table and the UI now use these names and CMS IDs."); onSaved(); if (welcome) setTimeout(onClose, 900);
  }
  async function reset() { setBusy(true); const r = await apiCall("DELETE", "/api/group", undefined, hdr()); setBusy(false); if (r.ok) { setInfo(r.data); setMembers(r.data.members); setMsg("Back to the names stored in the instance file."); onSaved(); } else setErrs(["Admin token required or wrong"]); }
  return (
    <div className="modal" onClick={welcome ? undefined : onClose}>
      <div className="card appear" role="dialog" aria-label="group" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: "space-between" }}><h3 style={{ margin: 0 }}>{welcome ? "Welcome. Enter your group" : "Group members"}</h3>{info && <span className="badge ok" title="Where the current names come from">source: {info.source}</span>}</div>
        <p className="mu" style={{ margin: "6px 0" }}>{welcome ? "Check your name and CMS ID, or press “Add new member” to add more people. You can change them later with the Group button. " : ""}Full name and CMS ID of every member. They are printed on every plot, table, log and screen.</p>
        {members.map((m, k) => (
          <div className="row" key={k} style={{ gap: 8, marginBottom: 6 }}>
            <input aria-label={`member ${k + 1} name`} placeholder="Full name" value={m.name} onChange={(e) => edit(k, { name: e.target.value })} style={{ flex: 2, minWidth: 150 }} />
            <input aria-label={`member ${k + 1} cms`} placeholder="CMS ID" inputMode="numeric" value={m.cms} onChange={(e) => edit(k, { cms: e.target.value })} style={{ flex: 1, minWidth: 90 }} />
            <button aria-label={`remove member ${k + 1}`} onClick={() => setMembers(members.filter((_, i) => i !== k))} disabled={members.length <= 1} title="Remove this member">✕ </button>
          </div>
        ))}
        <div className="row"><button aria-label="add member" onClick={() => setMembers([...members, { name: "", cms: "" }])} disabled={members.length >= 4}>＋ Add new member</button></div>
        <div className="chips" style={{ marginTop: 8 }}>
          <label className="inl"><input type="checkbox" checked={regen} onChange={(e) => setRegen(e.target.checked)} /> Regenerate the instance from these CMS IDs</label>
          <label className="inl"><input type="checkbox" checked={persist} onChange={(e) => setPersist(e.target.checked)} /> Save to backend/data/group.json (committed with your repo)</label>
          {info?.needs_token && <label className="inl">Admin token <input type="password" aria-label="admin token" value={token} onChange={(e) => setToken(e.target.value)} style={{ width: 130 }} /></label>}
        </div>
        {[...(live.length ? live : []), ...errs].length > 0 && <ul className="bad" style={{ margin: "8px 0 0 18px" }}>{[...new Set([...live, ...errs])].map((e) => <li key={e}>{e}</li>)}</ul>}
        {msg && <div className="ok" role="status" style={{ marginTop: 8 }}>{msg}</div>}
        {info && !info.persistent && <div className="mu" style={{ marginTop: 6 }}>Not persistent yet: on a server set the <code>OEL_GROUP</code> variable so a redeploy keeps it.</div>}
        <div className="row" style={{ marginTop: 12 }}><button className="p" onClick={save} disabled={busy || live.length > 0}>{busy ? "Saving…" : welcome ? "Next: choose the LLM" : "Save"}</button>{!welcome && <button onClick={onClose}>Close</button>}<button onClick={reset} disabled={busy} title="Remove the saved group and use the names inside the instance file">Reset</button></div>
      </div>
    </div>
  );
}
