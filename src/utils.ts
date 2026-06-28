/**
 * Web Audio API synthesizer that generates a gentle but audible medical chime
 * designed to be attention-grabbing yet pleasant for elderly users.
 */
let audioCtx: AudioContext | null = null;

export function playAlarmSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    
    if (!audioCtx || audioCtx.state === "closed") {
      audioCtx = new AudioContextClass();
    }
    
    // Create double oscillator for a warm clinical chime
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
    osc1.frequency.exponentialRampToValueAtTime(659.25, audioCtx.currentTime + 0.15); // E5
    osc1.frequency.exponentialRampToValueAtTime(783.99, audioCtx.currentTime + 0.3); // G5
    
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(261.63, audioCtx.currentTime); // C4
    osc2.frequency.setValueAtTime(329.63, audioCtx.currentTime + 0.15); // E4
    osc2.frequency.setValueAtTime(392.00, audioCtx.currentTime + 0.3); // G4

    gainNode.gain.setValueAtTime(0.25, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.7);
    
    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc1.start();
    osc2.start();
    
    osc1.stop(audioCtx.currentTime + 0.7);
    osc2.stop(audioCtx.currentTime + 0.7);
  } catch (err) {
    console.error("Failed to play synthesized alarm sound:", err);
  }
}

/**
 * Speech Synthesis helper that reads reminders and action items out loud.
 * Uses a slightly slower rate (0.85) to ensure high intelligibility for seniors.
 */
export function speakText(text: string) {
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel(); // Interrupt any active speaking
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = 0.8; // Calmed, slow speed
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.error("Speech synthesis error:", err);
    }
  }
}

/**
 * Standard utility to convert standard URL-safe Base64 VAPID public key
 * into a Uint8Array required by pushManager.subscribe()
 */
export function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Get human friendly greeting based on local time
 */
export function getGreeting(): { text: string; icon: string } {
  const hr = new Date().getHours();
  if (hr < 12) return { text: "Good Morning", icon: "🌅" };
  if (hr < 17) return { text: "Good Afternoon", icon: "☀️" };
  if (hr < 21) return { text: "Good Evening", icon: "🌇" };
  return { text: "Good Night", icon: "🌙" };
}

/**
 * Group reminders by time of day for intuitive checklist representation
 */
export function getTimeOfDayGroup(timeString: string): "morning" | "afternoon" | "evening" | "night" {
  const [hour] = timeString.split(":").map(Number);
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}
