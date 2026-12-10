import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Mic, Send, Square } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCart } from "@/hooks/use-cart";
import { useMe } from "@/hooks/use-me";
import { translate, useI18n, type TKey } from "@/lib/i18n";
import { ordersQuery, productsQuery } from "@/lib/queries";
import { parseVoiceCommand, searchTerms } from "@/lib/voice";
import { cn } from "@/lib/utils";

type VoiceLang = "te" | "en";

// The browser's speech recogniser, described only as far as this screen uses it.
interface Recognizer {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getRecognizer(): (new () => Recognizer) | null {
  const w = window as unknown as Record<string, unknown>;
  const ctor = w["SpeechRecognition"] ?? w["webkitSpeechRecognition"];
  return typeof ctor === "function" ? (ctor as new () => Recognizer) : null;
}

export function VoiceAssistant() {
  const { t, lang } = useI18n();
  const { userId, role } = useMe();
  const cart = useCart();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en");
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [problem, setProblem] = useState<TKey | null>(null);
  const [typed, setTyped] = useState("");
  const [supported, setSupported] = useState(true);
  const [canSpeak, setCanSpeak] = useState(true);
  const recRef = useRef<Recognizer | null>(null);

  useEffect(() => {
    setVoiceLang(lang === "te" ? "te" : "en");
  }, [lang]);

  useEffect(() => {
    if (!open) return;
    setSupported(getRecognizer() !== null);
    return () => {
      recRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, [open]);

  // Says the reply aloud only when this device has a voice for the language.
  function speak(text: string) {
    const synth = window.speechSynthesis;
    if (!synth) {
      setCanSpeak(false);
      return;
    }
    const prefix = voiceLang === "te" ? "te" : "en";
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (!voice) {
      setCanSpeak(false);
      return;
    }
    setCanSpeak(true);
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    synth.cancel();
    synth.speak(u);
  }

  function say(key: TKey, vars?: Record<string, string | number>) {
    const text = translate(voiceLang, key, vars);
    setReply(text);
    speak(text);
  }

  async function run(text: string) {
    setHeard(text);
    setProblem(null);
    const intent = parseVoiceCommand(text);
    switch (intent.type) {
      case "sell": {
        if (role !== "farmer") return say("v_farmerOnly");
        if (intent.product) say("v_sell", { p: intent.product });
        else say("v_sellAny");
        void navigate({
          to: "/my-products",
          search: intent.product ? { add: true, name: intent.product } : { add: true },
        });
        return;
      }
      case "orders": {
        const orders = await qc.fetchQuery(ordersQuery(userId, role));
        const latest = orders[0];
        if (!latest) say("v_noOrders");
        else {
          say("v_orderStatus", {
            code: latest.code,
            status: translate(voiceLang, `status_${latest.status}` as TKey),
          });
        }
        void navigate({ to: "/orders" });
        return;
      }
      case "add": {
        if (role !== "consumer") return say("v_consumerOnly");
        const products = await qc.fetchQuery(productsQuery());
        const match = products.find((p) => p.stock > 0 && p.name.toLowerCase().includes(intent.product));
        if (!match) return say("v_notFound", { q: intent.product });
        const ok = await cart.add(match);
        if (ok) say("v_added", { p: match.name });
        return;
      }
      case "cart": {
        if (role !== "consumer") return say("v_consumerOnly");
        say("v_cart");
        void navigate({ to: "/cart" });
        return;
      }
      case "browse": {
        say("v_browse", { q: translate(voiceLang, `cat_${intent.category}` as TKey) });
        void navigate({ to: "/market", search: { cat: intent.category } });
        return;
      }
      case "search": {
        const products = await qc.fetchQuery(productsQuery());
        const terms = searchTerms(intent.query);
        const found = products.some((p) => terms.some((term) => p.name.toLowerCase().includes(term)));
        if (found) say("v_searching", { q: intent.query });
        else say("v_notFound", { q: intent.query });
        void navigate({ to: "/market", search: { q: intent.query } });
        return;
      }
      default:
        say("v_notUnderstood");
    }
  }

  function toggleListening() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Ctor = getRecognizer();
    if (!Ctor) {
      setSupported(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = voiceLang === "te" ? "te-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript ?? "";
      if (text) void run(text);
    };
    rec.onerror = (e) => {
      setProblem(e.error === "not-allowed" || e.error === "service-not-allowed" ? "voiceDenied" : "voiceError");
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setProblem(null);
    setReply("");
    setHeard("");
    try {
      rec.start(); // the browser asks for microphone permission here
      setListening(true);
    } catch {
      setProblem("voiceError");
    }
  }

  function onTyped(e: FormEvent) {
    e.preventDefault();
    const text = typed.trim();
    if (!text) return;
    setTyped("");
    void run(text);
  }

  const examples: TKey[] = role === "farmer" ? ["ex4", "ex3"] : ["ex1", "ex2", "ex3"];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={t("voiceTitle")}
          className="fixed right-4 bottom-24 z-40 inline-flex size-16 items-center justify-center rounded-full bg-gold text-gold-foreground shadow-lift transition-transform hover:scale-105 md:bottom-6"
        >
          <Mic className="size-8" aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl text-primary-deep">{t("voiceTitle")}</DialogTitle>
          <DialogDescription className="text-base">{t("voiceLangNote")}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-2" role="radiogroup" aria-label={t("speakIn")}>
          {(["te", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={voiceLang === l}
              onClick={() => setVoiceLang(l)}
              className={cn(
                "rounded-full border-2 px-4 py-1.5 text-base font-semibold",
                voiceLang === l ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground",
              )}
            >
              {l === "te" ? "తెలుగు" : "English"}
            </button>
          ))}
        </div>

        {supported ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <button
              type="button"
              onClick={toggleListening}
              aria-label={listening ? t("stopListening") : t("tapToSpeak")}
              className={cn(
                "inline-flex size-24 items-center justify-center rounded-full text-primary-foreground transition-colors",
                listening ? "mic-pulse bg-destructive" : "bg-primary hover:bg-primary/90",
              )}
            >
              {listening ? <Square className="size-10" aria-hidden="true" /> : <Mic className="size-12" aria-hidden="true" />}
            </button>
            <p className="text-lg font-medium text-foreground">{listening ? t("listening") : t("tapToSpeak")}</p>
          </div>
        ) : (
          <p role="alert" className="rounded-xl bg-muted p-3 text-base text-foreground">
            {t("voiceUnsupported")}
          </p>
        )}

        {problem && (
          <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-base text-destructive">
            {t(problem)}
          </p>
        )}
        {heard && <p className="rounded-xl bg-muted p-3 text-base text-foreground">“{heard}”</p>}
        {reply && (
          <p aria-live="polite" className="rounded-xl bg-accent p-3 text-lg font-medium text-accent-foreground">
            {reply}
          </p>
        )}
        {reply && !canSpeak && <p className="text-sm text-muted-foreground">{t("noSpokenReply")}</p>}

        <form onSubmit={onTyped} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={t("typeInstead")}
            aria-label={t("typeInstead")}
            className="h-12 rounded-xl text-base md:text-base"
          />
          <Button type="submit" size="big" aria-label={t("send")}>
            <Send aria-hidden="true" />
          </Button>
        </form>

        <div>
          <p className="text-sm font-semibold text-muted-foreground">{t("tryThese")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {examples.map((k) => {
              const text = translate(voiceLang, k);
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => void run(text)}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-base text-foreground hover:bg-accent"
                >
                  {text}
                </button>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
