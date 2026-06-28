import React, { useState } from "react";
import { Plus, Clock, HelpCircle, Eye, Volume2, Pill, MessageSquare, AlertCircle } from "lucide-react";
import { speakText } from "../utils";

interface AddMedicineFormProps {
  onSuccess: () => void;
  voiceAssist: boolean;
}

export default function AddMedicineForm({ onSuccess, voiceAssist }: AddMedicineFormProps) {
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("1 Tablet");
  const [time, setTime] = useState("08:00");
  const [days, setDays] = useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  const [instructions, setInstructions] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const dosagePresets = [
    "1 Tablet",
    "2 Tablets",
    "1 Capsule",
    "2 Capsules",
    "1 Spoon (5ml)",
    "2 Spoons (10ml)",
    "1 Injection",
  ];

  const instructionPresets = [
    "Take with a glass of water after breakfast. 🌅",
    "Take with meals. 🍱",
    "Take on an empty stomach. 🥛",
    "Take 30 minutes before going to bed. 🌙",
    "Take only if you feel pain. ⚠️",
  ];

  const toggleDay = (day: string) => {
    if (days.includes(day)) {
      if (days.length > 1) {
        setDays(days.filter((d) => d !== day));
      } else {
        speakText("Please select at least one day for the reminder.");
      }
    } else {
      setDays([...days, day]);
    }
  };

  const handleFieldHover = (label: string, helper: string) => {
    if (voiceAssist) {
      speakText(`${label}. ${helper}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please write the name of your medicine.");
      speakText("Please write the name of your medicine.");
      return;
    }

    setSubmitting(true);
    try {
      // Get local timezone
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kuala_Lumpur";

      const response = await fetch("/api/reminders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          dosage,
          time,
          days,
          instructions: instructions.trim(),
          timezone,
        }),
      });

      if (response.ok) {
        speakText(`Success! Scheduled ${name} for ${time} every ${days.length === 7 ? "day" : "scheduled week day"}.`);
        setName("");
        setInstructions("");
        onSuccess();
      } else {
        const data = await response.json();
        setError(data.error || "Failed to add reminder.");
      }
    } catch (err) {
      setError("Failed to connect to the server. Please check your internet connection.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form id="add-medicine-form" onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div id="form-error" className="bg-red-100 text-black border-4 border-black p-4 rounded-2xl flex items-center gap-2 font-black text-lg shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <AlertCircle className="w-7 h-7 text-red-600 shrink-0 stroke-[3]" />
          <span>{error}</span>
        </div>
      )}

      {/* Medicine Name Section */}
      <div className="space-y-3 bg-white p-6 rounded-3xl border-4 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <label
          onMouseEnter={() => handleFieldHover("Medicine Name", "Write or say the name of your medicine.")}
          className="font-black text-2xl text-black flex items-center gap-2 cursor-pointer uppercase tracking-tight"
        >
          <Pill className="w-6 h-6 text-blue-600 stroke-[2.5]" />
          <span>What is the medicine called?</span>
        </label>
        <p className="text-slate-500 font-bold uppercase tracking-wider text-xs">Example: Aspirin, Panadol, Vitamin C</p>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Type name here..."
          className="w-full p-4 rounded-2xl bg-slate-50 border-2 border-black focus:bg-white focus:border-blue-600 outline-none text-xl font-black transition-colors"
        />
      </div>

      {/* Dosage Selection */}
      <div className="space-y-3 bg-white p-6 rounded-3xl border-4 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <label
          onMouseEnter={() => handleFieldHover("Dosage", "Select how much medicine you need to eat.")}
          className="font-black text-2xl text-black flex items-center gap-2 uppercase tracking-tight"
        >
          <HelpCircle className="w-6 h-6 text-blue-600 stroke-[2.5]" />
          <span>How much do you need to take?</span>
        </label>
        
        {/* Presets List */}
        <div className="flex flex-wrap gap-2">
          {dosagePresets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setDosage(preset);
                if (voiceAssist) speakText(`Selected ${preset}`);
              }}
              className={`py-2.5 px-4 rounded-xl text-base font-black border-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                dosage === preset
                  ? "bg-black text-white border-black"
                  : "bg-white text-black border-black hover:bg-slate-50"
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        {/* Custom Input */}
        <input
          type="text"
          value={dosage}
          onChange={(e) => setDosage(e.target.value)}
          placeholder="Or write custom dosage..."
          className="w-full p-4 rounded-2xl bg-slate-50 border-2 border-black focus:bg-white focus:border-blue-600 outline-none text-lg font-black transition-colors mt-2"
        />
      </div>

      {/* Time Selector */}
      <div className="space-y-3 bg-white p-6 rounded-3xl border-4 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <label
          onMouseEnter={() => handleFieldHover("Time", "Set the alarm time. Use the hour and minute selector.")}
          className="font-black text-2xl text-black flex items-center gap-2 cursor-pointer uppercase tracking-tight"
        >
          <Clock className="w-6 h-6 text-blue-600 stroke-[2.5]" />
          <span>What time should the alarm ring?</span>
        </label>
        <p className="text-slate-500 font-bold uppercase tracking-wider text-xs">Pick the exact hours and minutes:</p>
        
        <div className="flex items-center gap-2">
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="p-4 rounded-2xl bg-slate-50 border-2 border-black focus:bg-white focus:border-blue-600 outline-none text-3xl font-black transition-colors flex-1 text-center"
          />
        </div>
      </div>

      {/* Repeat Days Selection */}
      <div className="space-y-3 bg-white p-6 rounded-3xl border-4 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <label
          onMouseEnter={() => handleFieldHover("Days", "Select which days of the week to take this medicine.")}
          className="font-black text-2xl text-black flex items-center gap-2 uppercase tracking-tight"
        >
          <Eye className="w-6 h-6 text-blue-600 stroke-[2.5]" />
          <span>Which days should the alarm ring?</span>
        </label>
        
        <div className="flex flex-col gap-3">
          {/* Quick Select Days */}
          <div className="flex gap-2 justify-between">
            <button
              type="button"
              onClick={() => {
                setDays(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
                if (voiceAssist) speakText("Set to every day");
              }}
              className="flex-1 bg-white hover:bg-slate-50 border-2 border-black py-2.5 rounded-xl font-black text-xs uppercase tracking-wider text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              Every Day 🗓️
            </button>
            <button
              type="button"
              onClick={() => {
                setDays(["Mon", "Tue", "Wed", "Thu", "Fri"]);
                if (voiceAssist) speakText("Set to weekdays only");
              }}
              className="flex-1 bg-white hover:bg-slate-50 border-2 border-black py-2.5 rounded-xl font-black text-xs uppercase tracking-wider text-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              Weekdays only 👔
            </button>
          </div>

          {/* Individual Week Days */}
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 mt-1">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => {
              const selected = days.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`p-3 rounded-xl font-black text-center text-base border-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                    selected
                      ? "bg-blue-600 text-white border-black"
                      : "bg-white text-black border-black hover:bg-slate-50"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Instructions / Special Guidelines */}
      <div className="space-y-3 bg-white p-6 rounded-3xl border-4 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
        <label
          onMouseEnter={() => handleFieldHover("Instructions", "Provide extra advice, like eating before or after medicine.")}
          className="font-black text-2xl text-black flex items-center gap-2 cursor-pointer uppercase tracking-tight"
        >
          <MessageSquare className="w-6 h-6 text-blue-600 stroke-[2.5]" />
          <span>Any instructions? (Optional)</span>
        </label>
        
        {/* Presets */}
        <div className="flex flex-col gap-2">
          {instructionPresets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setInstructions(preset);
                if (voiceAssist) speakText(`Selected ${preset}`);
              }}
              className={`text-left p-3.5 rounded-xl text-base font-black border-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                instructions === preset
                  ? "bg-amber-400 text-black border-black"
                  : "bg-white text-black border-black hover:bg-slate-50"
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Type custom advice here..."
          rows={3}
          className="w-full p-4 rounded-2xl bg-slate-50 border-2 border-black focus:bg-white focus:border-blue-600 outline-none text-lg font-black transition-colors"
        />
      </div>

      {/* Submit Button */}
      <button
        id="btn-add-medicine-submit"
        type="submit"
        disabled={submitting}
        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black text-2xl py-5 px-6 rounded-3xl shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:scale-95 transition-all flex items-center justify-center gap-2 border-4 border-black disabled:opacity-55 uppercase tracking-wider"
      >
        <Plus className="w-7 h-7 stroke-[3]" />
        {submitting ? "Scheduling Alarm..." : "Save Medicine Reminder"}
      </button>
    </form>
  );
}
