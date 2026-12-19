import { useRef, useState } from "react";
import { ArrowRight, Mic, MicOff, Send, Sparkles, Volume2, X } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { apiRequest } from "../api";
import { useApp } from "../context/AppContext";

const QUICK_PROMPTS = {
  en: [
    "Find O+ donors in Bengaluru",
    "Open Emergency Request",
    "Explore 3D Virtual City",
    "Explain AB- compatibility",
  ],
  ta: [
    "சென்னையில் O+ நன்கொடையாளர் தேடு",
    "அவசர கோரிக்கை",
    "3D நகரம்",
    "விழிப்புணர்வு மையம்",
  ],
};

export default function VoiceAssistantWidget() {
  const { assistantOpen, setAssistantOpen, language, setLanguage } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === "/";
  const [input, setInput] = useState("");
  const [voiceLang, setVoiceLang] = useState(language === "ta" ? "ta-IN" : "en-IN");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(true);
  const [messages, setMessages] = useState([
    {
      sender: "ai",
      text: "Hello! I am LifeLink 3D AI Assistant. Speak or type in English or Tamil to find donors, check blood compatibility, or navigate the 3D Virtual Medical City.",
    },
  ]);
  const recognitionRef = useRef(null);

  function speakText(text, langCode) {
    if (!speakReplies || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langCode === "ta" ? "ta-IN" : "en-IN";
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore synthesis failure
    }
  }

  async function sendQuery(queryText) {
    const clean = (queryText || input).trim();
    if (!clean) return;
    setInput("");
    setMessages((prev) => [...prev, { sender: "user", text: clean }]);
    setBusy(true);
    try {
      const langKey = voiceLang.startsWith("ta") ? "ta" : "en";
      const data = await apiRequest("/api/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ message: clean, language: langKey }),
      });
      setMessages((prev) => [
        ...prev,
        { sender: "ai", text: data.reply, action: data.action || null },
      ]);
      speakText(data.speech || data.reply, data.language || langKey);
    } catch (err) {
      setMessages((prev) => [...prev, { sender: "ai", text: err.message }]);
    } finally {
      setBusy(false);
    }
  }

  function toggleVoiceInput() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: "Browser microphone speech recognition is unavailable here; please type your query in English or Tamil below.",
        },
      ]);
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        sendQuery(transcript);
      }
    };
    recognitionRef.current = rec;
    rec.start();
  }

  if (!assistantOpen && isHome) {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!assistantOpen ? (
        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          className="ai-orb-pulse flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-rose-600 via-rose-700 to-teal-600 text-white font-semibold shadow-2xl border border-white/20 hover:scale-105 transition-transform"
        >
          <Sparkles size={18} />
          <span className="text-sm">AI Voice (EN / தமிழ்)</span>
        </button>
      ) : (
        <div className="w-[360px] max-w-[92vw] glass-panel border border-teal-400/35 overflow-hidden shadow-2xl">
          <div className="p-3.5 bg-gradient-to-r from-navy-900 to-navy-800 border-b border-slate-700/70 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-rose-500 to-teal-500 flex items-center justify-center">
                <Sparkles size={15} className="text-white" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">LifeLink 3D AI Voice</div>
                <div className="text-[11px] text-teal-300">English &amp; Tamil Assistant</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={voiceLang}
                onChange={(e) => {
                  setVoiceLang(e.target.value);
                  setLanguage(e.target.value.startsWith("ta") ? "ta" : "en");
                }}
                className="bg-slate-900 text-xs text-slate-200 border border-slate-700 rounded-lg px-2 py-1"
              >
                <option value="en-IN">English</option>
                <option value="ta-IN">தமிழ் (Tamil)</option>
              </select>
              <button
                type="button"
                onClick={() => setSpeakReplies(!speakReplies)}
                className={`p-1.5 rounded-lg border text-xs ${
                  speakReplies ? "border-teal-400/50 text-teal-300" : "border-slate-700 text-slate-500"
                }`}
                title="Toggle Spoken Replies"
              >
                <Volume2 size={14} />
              </button>
              <button
                type="button"
                onClick={() => setAssistantOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="p-3 h-64 overflow-y-auto space-y-2.5 bg-[#050914]/85">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    m.sender === "user"
                      ? "bg-rose-600/85 text-white"
                      : "bg-navy-800/90 border border-slate-700 text-slate-200"
                  }`}
                >
                  {m.text}
                </div>
                {m.action?.type === "navigate" && (
                  <button
                    type="button"
                    onClick={() => {
                      navigate(m.action.to);
                      setAssistantOpen(false);
                    }}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300 hover:text-teal-200"
                  >
                    Open Page <ArrowRight size={12} />
                  </button>
                )}
              </div>
            ))}
            {busy && <div className="text-xs text-teal-300">Thinking...</div>}
          </div>

          <div className="px-3 py-2 bg-navy-950/90 border-t border-slate-800 flex flex-wrap gap-1.5">
            {(voiceLang.startsWith("ta") ? QUICK_PROMPTS.ta : QUICK_PROMPTS.en).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendQuery(q)}
                className="text-[11px] px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-slate-700/70"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="p-2.5 bg-navy-900 border-t border-slate-800 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-2 rounded-xl border ${
                listening
                  ? "bg-rose-600 border-rose-400 text-white animate-pulse"
                  : "bg-white/5 border-slate-700 text-teal-300 hover:border-teal-400"
              }`}
              title="Voice Input (English / Tamil)"
            >
              {listening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
            <input
              className="input-dark text-xs py-2"
              placeholder={voiceLang.startsWith("ta") ? "தமிழில் கேளுங்கள்..." : "Ask in English or Tamil..."}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="btn btn-primary p-2 rounded-xl" aria-label="Send">
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
