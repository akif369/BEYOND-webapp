"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type ReleaseManifest = { release: number; minimumSupportedRelease: number };

const currentRelease = Number(process.env.NEXT_PUBLIC_APP_RELEASE || 0);
const checkInterval = 5 * 60 * 1000;
const updateParameter = "__app_update";
const updateToast = "app-update";
const UpdateCheck = createContext<(interactive?: boolean) => Promise<void>>(async () => {});

async function fetchRelease(): Promise<ReleaseManifest> {
  const response = await fetch("/app-version.json", {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Version check failed");
  const manifest = await response.json() as Partial<ReleaseManifest> | null;
  const release = manifest?.release;
  const minimumSupportedRelease = manifest?.minimumSupportedRelease;
  if (typeof release !== "number" || !Number.isSafeInteger(release) || release <= 0 ||
      typeof minimumSupportedRelease !== "number" || !Number.isSafeInteger(minimumSupportedRelease) ||
      minimumSupportedRelease < 0 || minimumSupportedRelease > release) {
    throw new Error("Invalid version manifest");
  }
  return { release, minimumSupportedRelease };
}

function reloadForUpdate(release: number) {
  const url = new URL(window.location.href);
  url.searchParams.set(updateParameter, `${release}-${Date.now()}`);
  window.location.replace(url);
}

export function AppUpdates({ children }: { children: ReactNode }) {
  const pending = useRef<Promise<ReleaseManifest> | null>(null);
  const latestSeen = useRef(currentRelease);
  const offered = useRef(0);
  const [requiredRelease, setRequiredRelease] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);

  const check = useCallback(async (interactive = false) => {
    if (!currentRelease) {
      if (interactive) toast.info("Update checks are available in production builds.");
      return;
    }

    try {
      pending.current ??= fetchRelease().finally(() => { pending.current = null; });
      const manifest = await pending.current;
      if (manifest.release < latestSeen.current && latestSeen.current > currentRelease) {
        if (interactive) toast.info("The latest release is temporarily unavailable. Try again shortly.");
        return;
      }
      latestSeen.current = Math.max(latestSeen.current, manifest.release);
      if (manifest.release <= currentRelease) {
        if (interactive) toast.success("Your app is up to date.");
        return;
      }

      const required = currentRelease < manifest.minimumSupportedRelease;
      setRequiredRelease(required ? manifest.release : 0);
      if (required) {
        toast.dismiss(updateToast);
      } else if (interactive || offered.current < manifest.release) {
        offered.current = manifest.release;
        toast.info("Update available", {
          id: updateToast,
          description: "Refresh to load the latest version of the app.",
          duration: Infinity,
          action: { label: "Update now", onClick: () => reloadForUpdate(manifest.release) },
          cancel: { label: "Later", onClick: () => {} },
        });
      }
    } catch {
      if (interactive) toast.error("Couldn’t check for updates. Try again shortly.");
    }
  }, []);

  useEffect(() => {
    if (!currentRelease) return;
    const url = new URL(window.location.href);
    const targetRelease = Number(url.searchParams.get(updateParameter)?.split("-")[0]);
    if (targetRelease > 0 && targetRelease <= currentRelease) {
      url.searchParams.delete(updateParameter);
      window.history.replaceState(window.history.state, "", url);
    }

    const checkWhileVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    checkWhileVisible();
    const timer = window.setInterval(checkWhileVisible, checkInterval);
    document.addEventListener("visibilitychange", checkWhileVisible);
    window.addEventListener("online", checkWhileVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", checkWhileVisible);
      window.removeEventListener("online", checkWhileVisible);
    };
  }, [check]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (requiredRelease && !element.open) element.showModal();
    if (!requiredRelease && element.open) element.close();
  }, [requiredRelease]);

  return (
    <UpdateCheck.Provider value={check}>
      {children}
      <dialog ref={dialog} className="app-update-dialog" aria-labelledby="app-update-title" aria-describedby="app-update-body" onCancel={(event) => event.preventDefault()}>
        <h2 id="app-update-title">Update required</h2>
        <p id="app-update-body">Update BeyondMatrix to continue. Your saved activity and routines stay on this device.</p>
        <Button type="button" className="full-button" onClick={() => reloadForUpdate(requiredRelease)}>Update now</Button>
      </dialog>
    </UpdateCheck.Provider>
  );
}

export function CheckForUpdatesButton() {
  const check = useContext(UpdateCheck);
  const [checking, setChecking] = useState(false);

  return (
    <Button type="button" variant="outline" disabled={checking} onClick={async () => {
      setChecking(true);
      await check(true);
      setChecking(false);
    }}>
      <RefreshCw size={16} aria-hidden="true" /> {checking ? "Checking for updates…" : "Check for updates"}
    </Button>
  );
}
