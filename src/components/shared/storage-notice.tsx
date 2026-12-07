"use client";

import { useState } from "react";
import { Download, ShieldAlert } from "lucide-react";
import ConfirmDialog from "@/components/shared/confirm-dialog";
import { exportStoredDatabase } from "@/lib/storage/storage.service";
import { useAppDatabase } from "@/providers/app-provider";

export default function StorageNotice() {
  const { storageError, startFreshDatabase } = useAppDatabase();
  const [confirmOpen, setConfirmOpen] = useState(false);
  if (!storageError) return null;

  function downloadBackup() {
    const saved = exportStoredDatabase();
    if (!saved) return;
    const url = URL.createObjectURL(new Blob([saved], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "courtside-recovery-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return <><div className="storage-notice" role="alert"><ShieldAlert size={18} /><div><strong>Saved data needs attention</strong><span>{storageError} Editing is paused until you start a fresh database.</span></div><button className="secondary-button" onClick={downloadBackup} type="button"><Download size={15} /> Backup</button><button className="primary-button" onClick={() => setConfirmOpen(true)} type="button">Start fresh</button></div><ConfirmDialog open={confirmOpen} title="Start a fresh database?" description="The unreadable database will be archived in browser storage before the demo data is loaded." confirmLabel="Archive and start fresh" onCancel={() => setConfirmOpen(false)} onConfirm={() => { startFreshDatabase(); setConfirmOpen(false); }} /></>;
}