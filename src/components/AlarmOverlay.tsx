import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Bell, Check, Clock, Volume2 } from "lucide-react";
import { Reminder } from "../types";
import { playAlarmSound, speakText } from "../utils";

interface AlarmOverlayProps {
  ringingReminders: Reminder[];
  onActionComplete: () => void;
}

export default function AlarmOverlay({ ringingReminders, onActionComplete }: AlarmOverlayProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadingAction, setLoadingAction] = useState(false);
  const currentReminder = ringingReminders[currentIndex];

  useEffect(() => {
    if (!currentReminder) return;

    // Trigger initial audible reading
    const textToSpeak = `Reminder! It is time to take your ${currentReminder.name}. Dosage is ${currentReminder.dosage}. ${currentReminder.instructions ? "Instructions: " + currentReminder.instructions : ""}`;
    speakText(textToSpeak);

    // Play periodic audio chime
    playAlarmSound();
    const interval = setInterval(() => {
      playAlarmSound();
    }, 2500);

    return () => {
      clearInterval(interval);
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [currentReminder, currentIndex]);

  if (!currentReminder) return null;

  const handleAction = async (action: "taken" | "snooze") => {
    setLoadingAction(true);
    try {
      const response = await fetch(`/api/reminders/${currentReminder.id}/${action}`, {
        method: "POST",
      });
      if (response.ok) {
        speakText(action === "taken" ? "Thank you! Good job taking your medicine." : "Okay, I will remind you again in five minutes.");
        
        // Move to next reminder or close
        if (currentIndex < ringingReminders.length - 1) {
          setCurrentIndex((prev) => prev + 1);
        } else {
          onActionComplete();
        }
      }
    } catch (err) {
      console.error("Failed to post action", err);
    } finally {
      setLoadingAction(false);
    }
  };

  return (
    <div id="alarm-overlay-container" className="fixed inset-0 z-50 bg-blue-600 flex flex-col justify-between p-6 overflow-y-auto">
      {/* Top Banner */}
      <div id="alarm-header" className="flex flex-col items-center pt-8 text-center">
        <motion.div
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
          className="bg-amber-400 text-black p-6 rounded-full border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] mb-4"
        >
          <Bell className="w-14 h-14 animate-bounce" />
        </motion.div>
        
        <h2 className="text-white font-black text-3xl tracking-tighter uppercase italic">
          MEDICINE TIME! 🔔
        </h2>
        <p className="text-blue-100 text-lg mt-1 font-black uppercase tracking-wider">
          Reminder {currentIndex + 1} of {ringingReminders.length}
        </p>
      </div>

      {/* Main Focus Card */}
      <div id="alarm-body-card" className="my-auto max-w-md w-full mx-auto bg-white border-4 border-black rounded-3xl p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] text-center space-y-6">
        <div className="space-y-2">
          <span className="text-slate-500 text-xs font-black tracking-widest uppercase block">MEDICINE NAME</span>
          <h1 className="text-black font-black text-4xl sm:text-5xl leading-none tracking-tight uppercase">
            {currentReminder.name}
          </h1>
        </div>

        <div className="bg-slate-100 rounded-2xl p-4 border-2 border-black">
          <span className="text-slate-500 text-xs font-black tracking-widest uppercase block mb-1">DOSAGE TO TAKE</span>
          <p className="text-blue-600 font-black text-3xl sm:text-4xl">
            {currentReminder.dosage}
          </p>
        </div>

        {currentReminder.instructions && (
          <div className="bg-amber-100 rounded-2xl p-4 border-2 border-black text-left">
            <span className="text-amber-800 text-xs font-black uppercase block mb-1">💡 SPECIAL INSTRUCTIONS:</span>
            <p className="text-black text-lg font-bold leading-snug">
              {currentReminder.instructions}
            </p>
          </div>
        )}

        <button
          onClick={() => {
            const text = `Reminder! Medicine is ${currentReminder.name}. Dosage is ${currentReminder.dosage}. ${currentReminder.instructions ? "Instructions: " + currentReminder.instructions : ""}`;
            speakText(text);
          }}
          className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-black py-3 px-6 rounded-2xl text-sm font-black uppercase tracking-wider transition-all border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]"
        >
          <Volume2 className="w-5 h-5 stroke-[2.5]" />
          <span>Hear instructions again</span>
        </button>
      </div>

      {/* Action Buttons at Bottom */}
      <div id="alarm-actions" className="flex flex-col gap-4 max-w-md w-full mx-auto pb-8">
        <button
          id="btn-confirm-taken"
          onClick={() => handleAction("taken")}
          disabled={loadingAction}
          className="w-full bg-emerald-400 hover:bg-emerald-350 text-black font-black text-2xl py-6 px-4 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:scale-95 transition-all flex items-center justify-center gap-3 border-4 border-black uppercase tracking-wider"
        >
          <Check className="w-8 h-8 stroke-[3]" />
          I took it now ✅
        </button>

        <button
          id="btn-snooze"
          onClick={() => handleAction("snooze")}
          disabled={loadingAction}
          className="w-full bg-amber-400 hover:bg-amber-350 text-black font-black text-xl py-4.5 px-4 rounded-3xl active:scale-95 transition-all flex items-center justify-center gap-2 border-4 border-black uppercase tracking-wider shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
        >
          <Clock className="w-6 h-6 stroke-[2.5]" />
          Snooze 5 Minutes ⏰
        </button>
      </div>
    </div>
  );
}
