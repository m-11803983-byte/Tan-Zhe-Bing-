import React from "react";
import { Trash2, AlertCircle, ToggleLeft, ToggleRight, CalendarRange, Clock, Info } from "lucide-react";
import { Reminder } from "../types";
import { speakText } from "../utils";

interface MedicinesListProps {
  reminders: Reminder[];
  onRefresh: () => void;
  voiceAssist: boolean;
}

export default function MedicinesList({ reminders, onRefresh, voiceAssist }: MedicinesListProps) {
  
  const handleToggleActive = async (reminder: Reminder) => {
    const nextState = !reminder.active;
    try {
      const response = await fetch(`/api/reminders/${reminder.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ active: nextState }),
      });

      if (response.ok) {
        if (voiceAssist) {
          speakText(nextState ? `Alarm for ${reminder.name} turned on.` : `Alarm for ${reminder.name} turned off.`);
        }
        onRefresh();
      }
    } catch (err) {
      console.error("Failed to toggle reminder status", err);
    }
  };

  const handleDelete = async (reminder: Reminder) => {
    const confirmation = window.confirm(`Are you sure you want to delete the reminder for ${reminder.name}?`);
    if (!confirmation) return;

    try {
      const response = await fetch(`/api/reminders/${reminder.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        if (voiceAssist) {
          speakText(`Deleted ${reminder.name} reminder successfully.`);
        }
        onRefresh();
      }
    } catch (err) {
      console.error("Failed to delete reminder", err);
    }
  };

  if (reminders.length === 0) {
    return (
      <div id="medicines-empty-state" className="text-center p-8 bg-white rounded-3xl border-4 border-dashed border-black space-y-4 max-w-md mx-auto my-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
        <div className="text-6xl text-slate-300 animate-bounce">💊</div>
        <h3 className="font-black text-2xl text-black uppercase tracking-tight">No Medicine Alarms Added Yet</h3>
        <p className="text-slate-600 font-bold text-lg leading-relaxed">
          You don't have any medicine alarms active. Switch to the <strong className="text-blue-600 uppercase">"Add Pill"</strong> tab at the bottom to configure your first one!
        </p>
      </div>
    );
  }

  return (
    <div id="medicines-list" className="space-y-4">
      <div id="medicines-list-intro" className="bg-white p-5 rounded-3xl border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
        <h3 className="font-black text-xl text-black flex items-center gap-2 uppercase tracking-tight">
          <Info className="w-5 h-5 text-blue-600 stroke-[2.5]" />
          <span>Active Medicine Plan</span>
        </h3>
        <p className="text-slate-600 font-bold text-base mt-1">
          Here is your full medication schedule. You can temporarily turn off any alarm or permanently delete it below.
        </p>
      </div>

      <div className="grid gap-4">
        {reminders.map((reminder) => (
          <div
            key={reminder.id}
            id={`medicine-mgmt-card-${reminder.id}`}
            className={`p-5 rounded-3xl border-4 transition-all flex flex-col justify-between gap-4 ${
              reminder.active
                ? "bg-white border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
                : "bg-slate-50 border-slate-300 opacity-60 shadow-none"
            }`}
          >
            {/* Left Portion: Information */}
            <div className="space-y-3 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-2xl text-black uppercase tracking-tight">
                  {reminder.name}
                </span>
                {!reminder.active && (
                  <span className="bg-red-100 text-black text-xs font-black px-2.5 py-1 rounded-full uppercase border-2 border-black">
                    ALARM OFF
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-y-1.5 text-slate-700 font-bold text-base">
                <p className="flex items-center gap-1.5">
                  <span className="font-black text-xs uppercase tracking-wider text-slate-500 w-16">Dosage:</span>
                  <span className="text-black text-lg font-black">{reminder.dosage}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <span className="font-black text-xs uppercase tracking-wider text-slate-500 w-16">Time:</span>
                  <span className="text-black text-lg font-black">{reminder.time}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <span className="font-black text-xs uppercase tracking-wider text-slate-500 w-16">Days:</span>
                  <span className="text-black text-base font-black">
                    {reminder.days.length === 7 ? "Every Single Day" : reminder.days.join(", ")}
                  </span>
                </p>
              </div>

              {reminder.instructions && (
                <div className="bg-amber-100 border-2 border-black rounded-xl p-3 text-sm text-black font-semibold mt-1">
                  <span className="font-black text-amber-800 uppercase block text-xs tracking-wider mb-0.5">Instructions:</span>
                  {reminder.instructions}
                </div>
              )}
            </div>

            {/* Right Portion: Action Controls */}
            <div className="flex items-center gap-3 w-full shrink-0 justify-end pt-3 border-t-2 border-dashed border-slate-200">
              {/* Toggle switch for Active status */}
              <button
                onClick={() => handleToggleActive(reminder)}
                className={`py-2 px-3.5 rounded-2xl flex items-center gap-1.5 font-black uppercase text-xs tracking-wider transition-all border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:scale-95 ${
                  reminder.active
                    ? "bg-emerald-400 text-black"
                    : "bg-white text-slate-600"
                }`}
              >
                {reminder.active ? (
                  <>
                    <ToggleRight className="w-8 h-8 text-black shrink-0" />
                    <span>Alarm is ON</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="w-8 h-8 text-slate-400 shrink-0" />
                    <span>Alarm is OFF</span>
                  </>
                )}
              </button>

              {/* Delete Button */}
              <button
                onClick={() => handleDelete(reminder)}
                title="Delete Reminder"
                className="p-3 bg-red-100 hover:bg-red-200 text-black border-2 border-black rounded-2xl transition-all active:scale-95 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
              >
                <Trash2 className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
