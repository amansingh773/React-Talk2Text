import { useState, useRef } from "react";

const pulseKeyframes = `
@keyframes pulse-ring {
  0% { transform: scale(0.8); opacity: 1; }
  100% { transform: scale(2.2); opacity: 0; }
}
@keyframes fade-in {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes cursor-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
}
@keyframes grain {
  0%, 100% { transform: translate(0, 0); }
  10% { transform: translate(-2%, -3%); }
  30% { transform: translate(3%, 2%); }
  50% { transform: translate(-1%, 4%); }
  70% { transform: translate(2%, -2%); }
  90% { transform: translate(-3%, 1%); }
}
`;

const BARS = 12;

const LANGUAGES = [
  { code: "hi-IN", label: "हिंदी", name: "Hindi" },
  { code: "en-US", label: "English", name: "English" },
  { code: "en-IN", label: "Hinglish", name: "Hinglish (Roman Hindi)" },
];

export default function MicToTextUI() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimText, setInterimText] = useState("");
  const [savedTexts, setSavedTexts] = useState([]);
  const [supported, setSupported] = useState(true);
  const [barHeights, setBarHeights] = useState(Array(BARS).fill(6));
  const [activeLang, setActiveLang] = useState("hi-IN");
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatingTo, setTranslatingTo] = useState(null);
  const [copied, setCopied] = useState(false);
  const recognitionRef = useRef(null);
  const animFrameRef = useRef(null);

  const animateBars = () => {
    setBarHeights(Array(BARS).fill(0).map(() => Math.random() * 28 + 4));
    animFrameRef.current = setTimeout(animateBars, 120);
  };

  const stopBars = () => {
    clearTimeout(animFrameRef.current);
    setBarHeights(Array(BARS).fill(6));
  };

  const translateText = async (text, targetLang) => {
    const langObj = LANGUAGES.find(l => l.code === targetLang);
    setIsTranslating(true);
    setTranslatingTo(langObj?.name);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{ role: "user", content: `Translate the following text to ${langObj?.name}. ${targetLang === "en-IN" ? "Hinglish means Roman script Hindi mixed with English, write naturally as Indians text each other." : ""} Return ONLY the translated text, nothing else.\n\nText: ${text}` }]
        })
      });
      const data = await res.json();
      const translated = data.content?.map(i => i.text || "").join("") || text;
      setTranscript(translated.trim() + " ");
    } catch (e) { console.error(e); }
    setIsTranslating(false);
    setTranslatingTo(null);
  };

  const handleLangSwitch = (code) => {
    const prev = activeLang;
    setActiveLang(code);
    if (recognitionRef.current) recognitionRef.current.lang = code;
    if (transcript.trim() && code !== prev) translateText(transcript.trim(), code);
  };

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setSupported(false); return; }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = activeLang;
    recognition.onresult = (e) => {
      let interim = "", final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else interim += t;
      }
      if (final) setTranscript((prev) => prev + final + " ");
      setInterimText(interim);
    };
    recognition.onerror = () => stopListening();
    recognition.onend = () => { if (recognitionRef.current) recognition.start(); };
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
    animateBars();
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
    setInterimText("");
    stopBars();
  };

  const toggleListening = () => isListening ? stopListening() : startListening();

  const handleSave = () => {
    const text = (transcript + interimText).trim();
    if (!text) return;
    setSavedTexts(prev => [{ text, id: Date.now(), time: new Date().toLocaleTimeString("hi-IN") }, ...prev]);
    setTranscript("");
    setInterimText("");
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(transcript + interimText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fullText = transcript + interimText;

  return (
    <>
      <style>{pulseKeyframes}</style>
      {/* Full screen, no window scroll */}
      <div style={{
        height: "100vh", overflow: "hidden",
        background: "#0a0a0f", display: "flex", flexDirection: "column",
        alignItems: "center", padding: "32px 20px 20px",
        fontFamily: "'Georgia', serif", color: "#e8e0d4", position: "relative",
      }}>

        {/* Grain overlay */}
        <div style={{
          position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.04'/%3E%3C/svg%3E\")",
          opacity: 0.5, animation: "grain 0.5s steps(1) infinite",
        }} />

        {/* Ambient glow */}
        <div style={{
          position: "fixed", top: "-20%", left: "50%", transform: "translateX(-50%)",
          width: "600px", height: "400px", borderRadius: "50%", pointerEvents: "none", zIndex: 0,
          background: isListening
            ? "radial-gradient(ellipse, rgba(220,60,60,0.12) 0%, transparent 70%)"
            : "radial-gradient(ellipse, rgba(80,120,220,0.08) 0%, transparent 70%)",
          transition: "background 0.8s ease",
        }} />

        {/* ── FIXED TOP SECTION ── */}
        <div style={{ width: "100%", maxWidth: "640px", position: "relative", zIndex: 1, flexShrink: 0 }}>

          {/* Header */}
          <div style={{ textAlign: "center", marginBottom: "28px" }}>
            <div style={{ fontSize: "11px", letterSpacing: "5px", textTransform: "uppercase", color: "#6b6560", marginBottom: "8px" }}>
              Voice Recognition System
            </div>
            <h1 style={{ fontSize: "clamp(24px, 5vw, 36px)", fontWeight: "400", margin: 0, color: "#f0e8e0", letterSpacing: "-0.5px", fontStyle: "italic" }}>
              Mic <span style={{ color: "#c47a4a", fontStyle: "normal" }}>→</span> Text
            </h1>
          </div>

          {/* Mic Button Area */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: "24px" }}>
            {isListening && [1, 2].map(i => (
              <div key={i} style={{
                position: "absolute", width: "80px", height: "80px", borderRadius: "50%",
                border: `1px solid rgba(220,60,60,${0.4 - i * 0.15})`,
                animation: `pulse-ring 1.6s ease-out ${i * 0.4}s infinite`, pointerEvents: "none",
              }} />
            ))}
            <button onClick={supported ? toggleListening : undefined} style={{
              width: "80px", height: "80px", borderRadius: "50%", border: "none",
              cursor: supported ? "pointer" : "not-allowed",
              background: isListening
                ? "linear-gradient(135deg, #c0392b, #e74c3c)"
                : "linear-gradient(135deg, #1e1e2e, #2a2a3e)",
              boxShadow: isListening
                ? "0 0 40px rgba(220,60,60,0.4), inset 0 1px 0 rgba(255,255,255,0.1)"
                : "0 4px 24px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)",
              display: "flex", alignItems: "center", justifyContent: "center",
              transition: "all 0.3s ease", position: "relative", zIndex: 2,
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <rect x="9" y="2" width="6" height="12" rx="3" fill={isListening ? "white" : "#8080a0"} />
                <path d="M5 11c0 3.87 3.13 7 7 7s7-3.13 7-7" stroke={isListening ? "white" : "#8080a0"} strokeWidth="1.8" strokeLinecap="round" fill="none" />
                <line x1="12" y1="18" x2="12" y2="22" stroke={isListening ? "white" : "#8080a0"} strokeWidth="1.8" strokeLinecap="round" />
                <line x1="9" y1="22" x2="15" y2="22" stroke={isListening ? "white" : "#8080a0"} strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <div style={{ marginTop: "12px", fontSize: "12px", letterSpacing: "3px", textTransform: "uppercase", color: isListening ? "#e74c3c" : "#4a4a5a", transition: "color 0.3s ease" }}>
              {!supported ? "Not Supported" : isListening ? "● Listening..." : "Tap to speak"}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "3px", height: "36px", marginTop: "12px", opacity: isListening ? 1 : 0.2, transition: "opacity 0.4s ease" }}>
              {barHeights.map((h, i) => (
                <div key={i} style={{
                  width: "3px", height: `${h}px`, borderRadius: "2px",
                  background: `hsl(${10 + i * 8}, 70%, ${isListening ? 55 : 35}%)`,
                  transition: isListening ? "height 0.1s ease" : "height 0.4s ease",
                }} />
              ))}
            </div>
          </div>

          {/* Language Selector */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: "16px", gap: "10px" }}>
            <div style={{ display: "flex", gap: "8px" }}>
              {LANGUAGES.map(({ code, label }) => {
                const isActive = activeLang === code;
                return (
                  <button key={code} onClick={() => handleLangSwitch(code)} disabled={isTranslating} style={{
                    padding: "7px 16px", borderRadius: "20px", fontSize: "11px", letterSpacing: "1px",
                    border: isActive ? "1px solid #c47a4a" : "1px solid #2a2a3a",
                    background: isActive ? "rgba(196,122,74,0.12)" : "transparent",
                    color: isActive ? "#c47a4a" : "#7070a0",
                    cursor: isTranslating ? "wait" : "pointer",
                    transition: "all 0.2s", fontWeight: isActive ? "600" : "400",
                  }}>{label}</button>
                );
              })}
            </div>
            {isTranslating && (
              <div style={{ fontSize: "11px", letterSpacing: "2px", color: "#c47a4a", animation: "fade-in 0.2s ease" }}>
                ✦ {translatingTo} mein translate ho raha hai...
              </div>
            )}
          </div>

          {/* Transcript Box */}
          <div style={{
            background: "rgba(255,255,255,0.02)", border: `1px solid ${isListening ? "#2a2a4a" : "#1e1e2e"}`,
            borderRadius: "12px", padding: "20px", minHeight: "90px", position: "relative", marginBottom: "14px",
            transition: "border-color 0.3s",
          }}>
            <div style={{ fontSize: "11px", letterSpacing: "3px", textTransform: "uppercase", color: "#3a3a4a", marginBottom: "10px" }}>Transcript</div>
            <div style={{ fontSize: "15px", lineHeight: "1.7", color: "#d0c8c0", minHeight: "40px" }}>
              {transcript && <span>{transcript}</span>}
              {interimText && <span style={{ color: "#7070a0", fontStyle: "italic" }}>{interimText}</span>}
              {isListening && !fullText && <span style={{ color: "#3a3a4a" }}>Bol rahe hain...</span>}
              {!isListening && !fullText && <span style={{ color: "#2a2a3a" }}>Yahan text dikhega...</span>}
              {isListening && <span style={{ display: "inline-block", width: "2px", height: "14px", background: "#e74c3c", marginLeft: "2px", verticalAlign: "middle", animation: "cursor-blink 1s infinite" }} />}
            </div>
            {fullText && (
              <div style={{ position: "absolute", bottom: "10px", right: "14px", fontSize: "10px", color: "#3a3a4a", letterSpacing: "1px" }}>
                {fullText.trim().split(/\s+/).filter(Boolean).length} words
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "10px" }}>
            {[
              { label: "💾 Save", onClick: handleSave, disabled: !fullText.trim(), color: "#22c55e", dimColor: "#1a3a1a" },
              { label: copied ? "✅ Copied" : "📋 Copy", onClick: handleCopy, disabled: !fullText.trim(), color: "#7070b0", dimColor: "#1a1a2a" },
              { label: "🗑️ Clear", onClick: () => { setTranscript(""); setInterimText(""); }, disabled: !fullText.trim(), color: "#6a3030", dimColor: "#1a1010" },
            ].map(({ label, onClick, disabled, color, dimColor }) => (
              <button key={label} onClick={onClick} disabled={disabled} style={{
                flex: 1, padding: "11px", borderRadius: "8px", border: `1px solid ${disabled ? "#1a1a2a" : color}`,
                background: "transparent", color: disabled ? "#2a2a3a" : color,
                fontSize: "12px", letterSpacing: "1.5px", textTransform: "uppercase",
                cursor: disabled ? "not-allowed" : "pointer", transition: "all 0.2s",
              }}>{label}</button>
            ))}
          </div>
        </div>

        {/* ── SCROLLABLE SAVED SECTION ── */}
        {savedTexts.length > 0 && (
          <div style={{
            width: "100%", maxWidth: "640px", marginTop: "16px",
            position: "relative", zIndex: 1,
            display: "flex", flexDirection: "column",
            flex: 1, minHeight: 0, // key: allows flex child to shrink and scroll
          }}>
            {/* Header fixed */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", flexShrink: 0 }}>
              <div style={{ fontSize: "11px", letterSpacing: "3px", textTransform: "uppercase", color: "#3a3a4a" }}>
                Saved ({savedTexts.length})
              </div>
              <button onClick={() => setSavedTexts([])} style={{ background: "none", border: "none", color: "#3a2a2a", fontSize: "10px", letterSpacing: "2px", cursor: "pointer", textTransform: "uppercase" }}>
                Clear All
              </button>
            </div>

            {/* Only this scrolls */}
            <div style={{ overflowY: "auto", flex: 1, minHeight: 0, paddingRight: "4px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {savedTexts.map((item) => (
                  <div key={item.id} style={{
                    background: "rgba(255,255,255,0.015)", border: "1px solid #181828",
                    borderLeft: "3px solid #c47a4a", borderRadius: "8px", padding: "14px 16px",
                    animation: "fade-in 0.3s ease",
                  }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
                      <div style={{ fontSize: "14px", color: "#b0a8a0", lineHeight: "1.6", flex: 1 }}>{item.text}</div>
                      <button onClick={() => setSavedTexts(prev => prev.filter(i => i.id !== item.id))} style={{
                        background: "rgba(100,30,30,0.3)", border: "none", borderRadius: "4px",
                        color: "#6a3030", fontSize: "11px", cursor: "pointer", padding: "3px 7px", flexShrink: 0,
                      }}>✕</button>
                    </div>
                    <div style={{ fontSize: "9px", color: "#3a3a4a", letterSpacing: "2px", marginTop: "6px" }}>🕐 {item.time}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </div>
    </>
  );
}