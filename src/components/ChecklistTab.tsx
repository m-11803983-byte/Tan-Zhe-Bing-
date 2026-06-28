import React from "react";
import { CheckCircle2, Circle, Volume2, Info, Check, Calendar } from "lucide-react";
import { Reminder, MedicineLog } from "../types";
import { getGreeting, getTimeOfDayGroup, speakText } from "../utils";

interface ChecklistTabProps {
  reminders: Reminder[];
  logs: MedicineLog[];
  onRefresh: () => void;
  voiceAssist: boolean;
}

export default function ChecklistTab({ reminders, logs, onRefresh, voiceAssist }: ChecklistTabProps) {
  const greeting = getGreeting();
  
  // Format current date clearly for elderly
  const todayStr = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Check if a reminder has been taken today in user's local day
  const isTakenToday = (reminderId: string) => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    return logs.some(
      (log) =>
        log.reminderId === reminderId &&
        log.status === "taken" &&
        log.actionAt >= todayStart.getTime() &&
        log.actionAt <= todayEnd.getTime()
    );
  };

  const activeReminders = reminders.filter((r) => r.active);

  // Group reminders
  const groups = {
    morning: activeReminders.filter((r) => getTimeOfDayGroup(r.time) === "morning"),
    afternoon: activeReminders.filter((r) => getTimeOfDayGroup(r.time) === "afternoon"),
    evening: activeReminders.filter((r) => getTimeOfDayGroup(r.time) === "evening"),
    night: activeReminders.filter((r) => getTimeOfDayGroup(r.time) === "night"),
  };

  const handleMarkTaken = async (reminder: Reminder) => {
    try {
      const response = await fetch(`/api/reminders/${reminder.id}/taken`, {
        method: "POST",
      });
      if (response.ok) {
        if (voiceAssist) {
          speakText(`Success! Marked ${reminder.name} as taken.`);
        }
        onRefresh();
      }
    } catch (err) {
      console.error("Failed to mark taken", err);
    }
  };

  const handleReadPill = (reminder: Reminder, taken: boolean) => {
    const statusText = taken ? "which is already taken today" : "which needs to be taken";
    const text = `${reminder.name}. Take ${reminder.dosage} at ${reminder.time}. ${reminder.instructions ? "Instructions: " + reminder.instructions : ""}. Status: ${statusText}.`;
    speakText(text);
  };

  const renderGroup = (
    title: string,
    icon: string,
    bgColor: string,
    textColor: string,
    borderColor: string,
    items: Reminder[]
  ) => {
    return (
      <div id={`group-${title.toLowerCase()}`} className="space-y-4">
        {/* Group Header */}
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-white border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <span className="text-3xl shrink-0">{icon}</span>
          <h3 className="font-black text-2xl tracking-tighter uppercase italic text-black">{title}</h3>
          <span className="ml-auto bg-black text-white text-xs font-black px-3.5 py-1.5 rounded-full uppercase tracking-wider">
            {items.length} {items.length === 1 ? "Pill" : "Pills"}
          </span>
        </div>

        {/* Group Items */}
        {items.length === 0 ? (
          <p className="text-slate-400 font-bold uppercase text-xs tracking-wider pl-4 py-2">No medications scheduled for this time.</p>
        ) : (
          <div className="grid gap-4">
            {items.map((item) => {
              const taken = isTakenToday(item.id);
              return (
                <div
                  key={item.id}
                  id={`reminder-card-${item.id}`}
                  className={`relative p-5 rounded-3xl border-4 transition-all flex flex-col justify-between gap-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] ${
                    taken
                      ? "bg-slate-50 border-slate-300 opacity-70 shadow-none"
                      : "bg-white border-black"
                  }`}
                >
                  {/* Left Column: Pill details */}
                  <div className="space-y-3 flex-1 w-full">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-black text-2xl tracking-tighter px-3 py-1 rounded-xl border-2 ${
                        taken ? "bg-slate-100 text-slate-400 border-slate-300" : "bg-black text-white border-black"
                      }`}>
                        {item.time}
                      </span>
                      {taken ? (
                        <span className="bg-emerald-100 text-emerald-800 font-black text-xs py-1.5 px-3 rounded-full flex items-center gap-1 border-2 border-emerald-300 uppercase tracking-wider">
                          <Check className="w-4 h-4 stroke-[3]" /> TAKEN TODAY
                        </span>
                      ) : (
                        <span className="bg-amber-400 text-black font-black text-xs py-1.5 px-3 rounded-full border-2 border-black uppercase tracking-wider">
                          TO TAKE
                        </span>
                      )}
                    </div>
                    
                    <h4 className={`font-black text-3xl tracking-tight leading-none ${taken ? "text-slate-400 line-through" : "text-black"}`}>
                      {item.name}
                    </h4>
                    
                    <p className={`text-lg font-black uppercase tracking-wider ${taken ? "text-slate-400" : "text-blue-600"}`}>
                      Dosage: <span className="font-black text-xl">{item.dosage}</span>
                    </p>

                    {item.instructions && (
                      <div className={`text-base font-bold flex items-start gap-2 p-3.5 rounded-xl border-2 ${
                        taken 
                          ? "text-slate-400 bg-slate-100 border-slate-200" 
                          : "text-black bg-amber-100 border-black"
                      }`}>
                        <Info className={`w-5 h-5 shrink-0 mt-0.5 ${taken ? "text-slate-400" : "text-amber-600"}`} />
                        <span>{item.instructions}</span>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Interactive Buttons */}
                  <div className="flex items-center gap-3 w-full shrink-0 justify-end pt-3 border-t-2 border-dashed border-slate-200">
                    {/* Voice Read Out Button */}
                    <button
                      onClick={() => handleReadPill(item, taken)}
                      title="Speak medication info"
                      className="p-3.5 rounded-2xl bg-white hover:bg-slate-50 text-black border-2 border-black flex items-center justify-center transition-colors active:scale-95 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] shrink-0"
                    >
                      <Volume2 className="w-6 h-6 stroke-[2.5]" />
                    </button>

                    {/* Action Button */}
                    {taken ? (
                      <div className="flex items-center gap-1.5 py-3 px-5 text-slate-500 bg-slate-100 rounded-2xl border-2 border-slate-300 font-black text-base uppercase tracking-wider">
                        <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
                        <span>Completed</span>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleMarkTaken(item)}
                        className="w-full sm:w-auto bg-emerald-400 hover:bg-emerald-350 text-black font-black text-lg py-3 px-6 rounded-2xl border-2 border-black flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] uppercase tracking-wider"
                      >
                        <Circle className="w-5 h-5 shrink-0 stroke-[2.5]" />
                        <span>Mark Taken</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const totalPills = activeReminders.length;
  const takenCount = activeReminders.filter((r) => isTakenToday(r.id)).length;
  const progressPercent = totalPills > 0 ? Math.round((takenCount / totalPills) * 100) : 0;

  return (
    <div id="checklist-tab" className="space-y-6">
      {/* Banner / Header */}
      <div id="checklist-greeting-card" className="bg-blue-600 rounded-3xl p-6 text-white border-4 border-black shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] relative overflow-hidden">
        <div className="absolute right-0 bottom-0 translate-y-1/4 translate-x-1/6 opacity-10 font-black text-9xl pointer-events-none select-none">
          💊
        </div>
        
        <div className="flex items-center gap-2 mb-2 bg-white/20 w-fit px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider border-2 border-white">
          <Calendar className="w-4 h-4" />
          <span>{todayStr}</span>
        </div>

        <h2 className="text-3xl sm:text-4xl font-black tracking-tight uppercase">
          {greeting.text}, {greeting.icon}
        </h2>
        <p className="text-blue-100 text-lg mt-1 font-bold">
          Let's keep track of your daily medicine and stay healthy!
        </p>

        {/* Progress Bar */}
        {totalPills > 0 && (
          <div className="mt-5 space-y-2 bg-black/20 p-4 rounded-2xl border-2 border-white">
            <div className="flex justify-between items-center text-xs font-black uppercase tracking-widest">
              <span className="text-blue-50">Today's Progress</span>
              <span className="text-white text-base font-black">
                {takenCount} / {totalPills} TAKEN ({progressPercent}%)
              </span>
            </div>
            <div className="w-full bg-white/20 rounded-full h-5 overflow-hidden p-0.5 border-2 border-white">
              <div
                className="bg-amber-400 h-full rounded-full border-r-2 border-black transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </div>
        )}
      </div>

      {/* Main Checklist */}
      <div className="space-y-8">
        {renderGroup("Morning", "🌅", "bg-amber-50", "text-amber-900", "border-amber-200", groups.morning)}
        {renderGroup("Afternoon", "☀️", "bg-blue-50", "text-blue-900", "border-blue-200", groups.afternoon)}
        {renderGroup("Evening", "🌇", "bg-orange-50", "text-orange-900", "border-orange-200", groups.evening)}
        {renderGroup("Night", "🌙", "bg-slate-100", "text-slate-900", "border-slate-300", groups.night)}
      </div>
    </div>
  );
}
