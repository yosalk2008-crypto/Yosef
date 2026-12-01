"use client";

/** /spielstand: link this device with others (show a code here, or enter the code from the other device). */
import { useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import { useLang, useT } from "@/lib/i18n";
import { isIOS, isStandalone } from "@/lib/push";
import { createCode, disconnect, joinWithCode, syncMeta, syncNow, SYNC_EVENT } from "@/lib/sync";

export function SyncPanel() {
  const t = useT();
  const lang = useLang();
  const [ready, setReady] = useState(false);
  const [linked, setLinked] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<"code" | "join" | "sync" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const read = () => {
      const m = syncMeta();
      setLinked(!!m?.key);
      setAt(m?.at ?? null);
    };
    read();
    setStandalone(isStandalone());
    setIos(isIOS());
    setReady(true);
    window.addEventListener(SYNC_EVENT, read);
    return () => window.removeEventListener(SYNC_EVENT, read);
  }, []);

  useEffect(() => {
    if (!code) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [code]);
  const left = Math.max(0, Math.round((until - now) / 1000));
  useEffect(() => {
    if (code && left === 0) setCode(null);
  }, [code, left]);

  const fail = () => setMsg({ ok: false, text: t("Das hat nicht geklappt – ist das Internet an? Versuch es bitte noch einmal.", "That didn’t work – are you online? Please try again.") });

  const showCode = async () => {
    setBusy("code");
    setMsg(null);
    try {
      const c = await createCode();
      setCode(c);
      setUntil(Date.now() + 15 * 60 * 1000);
      setNow(Date.now());
    } catch {
      fail();
    }
    setBusy(null);
  };

  const join = async () => {
    const c = input.replace(/[^a-z0-9]/gi, "").toUpperCase();
    if (c.length !== 6) {
      setMsg({ ok: false, text: t("Der Code hat 6 Zeichen.", "The code has 6 characters.") });
      inputRef.current?.focus();
      return;
    }
    setBusy("join");
    setMsg(null);
    try {
      const ok = await joinWithCode(c);
      if (!ok) setMsg({ ok: false, text: t("Dieser Code passt nicht oder ist abgelaufen. Lass dir auf dem anderen Gerät einen neuen anzeigen.", "This code is wrong or has expired. Show a new one on the other device.") });
      else {
        setInput("");
        setMsg({ ok: true, text: t("Verbunden! Dein Spielstand ist jetzt auf beiden Geräten gleich.", "Linked! Your progress is now the same on both devices.") });
      }
    } catch {
      fail();
    }
    setBusy(null);
  };

  const syncAgain = async () => {
    setBusy("sync");
    setMsg(null);
    try {
      await syncNow();
      setMsg({ ok: true, text: t("Abgeglichen.", "Up to date.") });
    } catch {
      fail();
    }
    setBusy(null);
  };

  const time = at ? new Date(at).toLocaleTimeString(lang === "en" ? "en-GB" : "de-DE", { hour: "2-digit", minute: "2-digit" }) : null;
  const otherDevice = ios
    ? standalone
      ? t("in Safari", "in Safari")
      : t("in der App auf dem Home-Bildschirm", "in the app on your home screen")
    : t("auf dem anderen Gerät", "on the other device");

  return (
    <section className="mx-auto max-w-2xl px-4 pb-20 pt-8 sm:pt-12">
      <h1 className="text-[34px] font-semibold leading-tight sm:text-[42px]">{t("Spielstand auf allen Geräten", "Your progress on every device")}</h1>
      <p className="mt-3 text-lg font-semibold text-ink/75">
        {t(
          "Auf iPhone und iPad hat die App vom Home-Bildschirm einen eigenen Speicher – Serie und Ergebnisse aus Safari sind dort nicht zu sehen. Verbinde beide einmal mit einem Code, dann bleiben sie von selbst gleich. Das geht auch mit Handy und Computer.",
          "On iPhone and iPad the home-screen app has its own storage – your streak and results from Safari don’t show up there. Link both once with a code and they stay in step by themselves. Works between phone and computer too.",
        )}
      </p>

      {ready && linked && (
        <div className="mt-7 rounded-2xl border-[3px] border-ink bg-[#e9f6dc] p-5 shadow-[0_5px_0_#2c2a35]">
          <p className="font-display text-2xl font-semibold">✓ {t("Dieses Gerät ist verbunden", "This device is linked")}</p>
          <p className="mt-1 font-semibold text-ink/75">
            {time ? t(`Zuletzt abgeglichen um ${time} Uhr.`, `Last synced at ${time}.`) : t("Wird gerade abgeglichen …", "Syncing …")}{" "}
            {t("Neue Ergebnisse gehen automatisch an deine anderen Geräte.", "New results go to your other devices automatically.")}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button type="button" className="btn-ghost px-5" onClick={syncAgain} disabled={busy != null}>
              {busy === "sync" ? t("Gleiche ab …", "Syncing …") : t("Jetzt abgleichen", "Sync now")}
            </button>
            <button
              type="button"
              className="btn-ghost px-5 text-[#b03a3a]"
              onClick={() => {
                disconnect();
                setCode(null);
                setMsg({ ok: true, text: t("Getrennt. Der Spielstand auf diesem Gerät bleibt erhalten.", "Unlinked. The progress on this device stays as it is.") })
              }}
            >
              {t("Dieses Gerät trennen", "Unlink this device")}
            </button>
          </div>
        </div>
      )}

      {msg && (
        <p className={`mt-5 rounded-xl px-4 py-3 font-bold ${msg.ok ? "bg-[#e9f6dc] text-[#2f6b1f]" : "bg-[#fde3e1] text-[#a1322b]"}`} role="status">
          {msg.text}
        </p>
      )}

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-xl font-semibold">{linked ? t("Weiteres Gerät hinzufügen", "Add another device") : t("Hier ist mein Spielstand", "My progress is here")}</h2>
          <p className="mt-1 text-[15px] font-semibold text-muted">
            {t(`Code anzeigen und ihn ${otherDevice} eingeben.`, `Show a code and enter it ${otherDevice}.`)}
          </p>
          {code ? (
            <div className="mt-4 text-center">
              <p className="font-display text-[44px] font-semibold tracking-[0.18em] tabular-nums" aria-label={code.split("").join(" ")}>
                {code.slice(0, 3)} {code.slice(3)}
              </p>
              <p className="text-sm font-bold text-muted">
                {t(`Gültig noch ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} Minuten`, `Valid for ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} more minutes`)}
              </p>
            </div>
          ) : (
            <button type="button" className="btn-primary mt-4 w-full" onClick={showCode} disabled={busy != null}>
              {busy === "code" ? t("Einen Moment …", "One moment …") : t("Code anzeigen", "Show code")}
            </button>
          )}
        </div>

        <div className="card p-5">
          <h2 className="text-xl font-semibold">{t("Ich habe einen Code", "I have a code")}</h2>
          <p className="mt-1 text-[15px] font-semibold text-muted">
            {t("Übernimmt Serie, Name und Ergebnisse vom anderen Gerät. Was du hier schon gespielt hast, bleibt dabei.", "Takes over streak, name and results from the other device. What you already played here is kept.")}
          </p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              join();
            }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value.toUpperCase())}
              placeholder="ABC 123"
              className="input min-w-0 flex-1 text-center font-display text-xl tracking-[0.15em]"
              aria-label={t("Code vom anderen Gerät", "Code from the other device")}
              autoComplete="one-time-code"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={8}
            />
            <button type="submit" className="btn-primary px-5" disabled={busy != null}>
              {busy === "join" ? "…" : t("Verbinden", "Link")}
            </button>
          </form>
        </div>
      </div>

      <p className="mt-8 text-sm font-semibold text-muted">
        {t("Gespeichert wird nur dein Spielstand (Ergebnisse, Serie, Name, Fortschritt), ohne E-Mail oder Konto. Mehr in der", "Only your game progress is stored (results, streak, name, progress) – no email, no account. More in the")}{" "}
        <Link href="/datenschutz" className="underline">
          {t("Datenschutzerklärung", "privacy policy")}
        </Link>
        .
      </p>
    </section>
  );
}
