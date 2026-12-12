"use client";

import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { getRecognition, stopSpeaking, type Recognition } from "@/components/chat/voice";

// The microphone beside the send button: the browser turns speech into text
// on the device, and the words land in the reply box to check before sending.
export function MicButton({ append }: { append: (text: string) => void }) {
  const [listening, setListening] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  useEffect(() => () => recognition.current?.stop(), []);
  function toggle() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Ctor = getRecognition();
    if (!Ctor) return;
    stopSpeaking();
    const r = new Ctor();
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (event) => {
      let heard = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) if (event.results[i].isFinal) heard += event.results[i][0].transcript;
      if (heard) append(heard);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recognition.current = r;
    r.start();
    setListening(true);
  }
  return (
    <button type="button" className="chat-mic" data-on={listening ? "true" : undefined} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Answer out loud"} title={listening ? "Stop listening" : "Answer out loud"} onClick={toggle}>
      <Mic size={18} aria-hidden="true" />
    </button>
  );
}
