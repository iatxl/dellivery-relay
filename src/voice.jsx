import React, { useState, useEffect, useRef } from "react";
import {
  Phone,
  PhoneOff,
  AudioLines,
  Volume2,
  MessageCircle,
} from "lucide-react";
import { api, ErrorNote } from "./shared";
import { copy, pick } from "../lib/copy";

export function Voice({ c, customer, onChange }) {
  const [answer, choose] = useState(""),
    [playing, play] = useState(false),
    [err, error] = useState(""),
    [fallback, notice] = useState(false);
  const synth = window.speechSynthesis;
  const utterance = useRef(null);
  const p = (...a) => pick(c.lang, ...a);
  const ringing = c.call === "ringing" && !answer;
  const visible = c.status === "waiting" && !c.closed;
  const active =
    visible &&
    (ringing || answer === "answered") &&
    (!c.call || ["ringing", "answered"].includes(c.call));
  function stop() {
    if (utterance.current) {
      utterance.current.onend = null;
      utterance.current.onerror = null;
      synth?.cancel();
      utterance.current = null;
    }
    play(false);
  }
  useEffect(() => {
    if (!active) stop();
    return () => {
      if (utterance.current) synth?.cancel();
    };
  }, [active]);
  function speak() {
    stop();
    if (!synth || !window.SpeechSynthesisUtterance) {
      notice(true);
      return;
    }
    const lang = c.lang === "hinglish" ? "hi" : c.lang;
    const sentence = copy({ lang, n: { brand: "" } }, "remind");
    const speech = new SpeechSynthesisUtterance(sentence);
    speech.lang = { ta: "ta-IN", hi: "hi-IN", en: "en-IN" }[lang];
    const voices = synth.getVoices();
    const voice =
      voices.find((v) => v.lang === speech.lang) ||
      voices.find((v) => v.lang.startsWith(lang + "-"));
    if (voices.length && !voice) {
      notice(true);
      return;
    }
    if (voice) speech.voice = voice;
    speech.onend = () => play(false);
    speech.onerror = () => {
      play(false);
      notice(true);
    };
    utterance.current = speech;
    play(true);
    notice(false);
    synth.speak(speech);
  }
  async function accept(choice) {
    choose(choice);
    if (choice === "answered") speak();
    try {
      const current = await api("call", { awb: c.awb, choice });
      onChange(current);
    } catch (e) {
      stop();
      error(e.message);
      choose("");
    }
  }
  if (!visible || !c.voice) return null;
  if (!c.call)
    return (
      <div className="callNotice">
        <AudioLines size={15} />{" "}
        {p(
          "Voice reminder after 20 seconds of silence",
          "20 second baad voice reminder",
          "20 सेकंड बाद वॉइस रिमाइंडर",
          "20 விநாடிகளுக்குப் பிறகு குரல் நினைவூட்டல்",
        )}
      </div>
    );
  if (!active)
    return customer ? null : (
      <div className="callNotice">
        <Phone size={15} /> Voice reminder{" "}
        {c.call === "ringing" ? answer : c.call}
      </div>
    );
  return (
    <div className="voice">
      <div className="flex spread">
        <div className="flex voiceLabel">
          <span className={"voiceGlyph " + (ringing ? "ringing" : "")}>
            <Phone size={17} />
          </span>
          <div>
            <b>
              {p(
                "Delivery reminder",
                "Delivery reminder",
                "डिलीवरी का रिमाइंडर",
                "டெலிவரி நினைவூட்டல்",
              )}
            </b>
            <small>
              {ringing
                ? p(
                    "Incoming in-app call",
                    "App mein call",
                    "ऐप में कॉल",
                    "செயலியில் அழைப்பு",
                  )
                : fallback
                  ? p(
                      "Audio unavailable. Reply below.",
                      "Audio nahi hai. Neeche reply karein.",
                      "ऑडियो उपलब्ध नहीं है। नीचे जवाब दें।",
                      "ஆடியோ இல்லை. கீழே பதிலளிக்கவும்.",
                    )
                  : p(
                      "Reply in chat",
                      "Chat mein reply karein",
                      "चैट में जवाब दें",
                      "அரட்டையில் பதிலளிக்கவும்",
                    )}
            </small>
          </div>
        </div>
        <div className="flex voiceBtns">
          {ringing ? (
            <>
              <button
                className="hang"
                aria-label="Decline call"
                onClick={() => accept("declined")}
              >
                <PhoneOff />
              </button>
              <button
                className="pick"
                aria-label="Answer call"
                onClick={() => accept("answered")}
              >
                <Phone />
              </button>
            </>
          ) : (
            <>
              <button
                className="pick"
                aria-label={playing ? "Stop playback" : "Replay reminder"}
                onClick={playing ? stop : speak}
              >
                {playing ? <AudioLines /> : <Volume2 />}
              </button>
              <button
                aria-label="End call"
                className="hang"
                onClick={() => {
                  stop();
                  choose("ended");
                }}
              >
                <PhoneOff />
              </button>
            </>
          )}
        </div>
      </div>
      {playing && (
        <div className="wave" aria-hidden="true">
          {Array.from({ length: 32 }, (_, i) => (
            <i key={i} style={{ "--delay": -(i % 9) * 0.17 + "s" }} />
          ))}
        </div>
      )}
      <ErrorNote text={err} />
    </div>
  );
}
