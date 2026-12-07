"use client";

import { Save } from "lucide-react";
import { useState, type FormEvent } from "react";
import PageContainer from "@/components/layout/page-container";
import { useAppDatabase } from "@/providers/app-provider";

export default function SettingsPage() {
  const { database, updateDatabase, canWrite } = useAppDatabase();
  const [notice, setNotice] = useState("");

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const organizationName = String(values.get("organizationName")).trim();
    const defaultPointsToWin = Number(values.get("defaultPointsToWin"));
    const defaultCourtCount = Number(values.get("defaultCourtCount"));
    if (!organizationName || defaultPointsToWin < 1 || defaultCourtCount < 1) {
      setNotice("Enter an organization name and positive defaults.");
      return;
    }
    updateDatabase((current) => ({ ...current, settings: { organizationName, defaultPointsToWin, defaultCourtCount } }));
    setNotice("Organizer settings saved.");
  }

  return <PageContainer>
    <section className="page-heading"><div><p className="eyebrow">ORGANIZER WORKSPACE</p><h1>Settings<span className="heading-period">.</span></h1><p className="heading-subtitle">Set defaults used for new tournaments and divisions.</p></div></section>
    {notice && <p className="inline-success" role="status">{notice}</p>}
    <section className="data-section settings-section"><div className="section-title-row table-heading"><div><p className="section-kicker">CLUB PREFERENCES</p><h2>Organization defaults</h2></div></div><form className="settings-form" onSubmit={saveSettings}><label>Organization name<input defaultValue={database.settings.organizationName} maxLength={70} name="organizationName" required /></label><label>Default points to win<input defaultValue={database.settings.defaultPointsToWin} max="99" min="1" name="defaultPointsToWin" required type="number" /></label><label>Default court count<input defaultValue={database.settings.defaultCourtCount} max="64" min="1" name="defaultCourtCount" required type="number" /></label><button className="primary-button" disabled={!canWrite} type="submit"><Save size={15} /> Save settings</button></form></section>
  </PageContainer>;
}