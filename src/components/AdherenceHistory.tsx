import React from "react";
import { Check, Clock, Calendar, Trophy, RotateCcw, AlertCircle, History } from "lucide-react";
import { MedicineLog, Reminder } from "../types";

interface AdherenceHistoryProps {
  logs: MedicineLog[];
  reminders: Reminder[];
  onClearHistory: () => void;
}

export default function AdherenceHistory({ logs, reminders, onClearHistory }: AdherenceHistoryProps) {
  
  // Calculate stats
  const totalTaken = logs.filter((log) => log.status === "taken").length;
  const totalSnoozed = logs.filter((log) => log.status === "snoozed").length;

  // Simple streak calculator: consecutive days where at least 1 medicine was marked as "taken"
  const calculateStreak = () => {
    if (logs.length === 0) return 0;
    
    // Extract unique days with 'taken' status
    const takenDates = logs
      .filter((l) => l.status === "taken")
      .map((l) => {
        const d = new Date(l.actionAt);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      });

    const uniqueDates = Array.from(new Set(takenDates));
    
    // Sort descending
    uniqueDates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    let streak = 0;
    let checkDate = new Date(); // Start checking from today
    
    while (true) {
      const dateStr = `${checkDate.getFullYear()}-${checkDate.getMonth()}-${checkDate.getDate()}`;
      if (uniqueDates.includes(dateStr)) {
        streak++;
        // Go to previous day
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        // If today is not in, check if yesterday was in (to allow keeping streak on new day start before any pills)
        if (streak === 0) {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = `${yesterday.getFullYear()}-${yesterday.getMonth()}-${yesterday.getDate()}`;
          if (uniqueDates.includes(yesterdayStr)) {
            checkDate = yesterday;
            continue;
          }
        }
        break;
      }
    }
    return streak;
  };

  const streakCount = calculateStreak();

  // Sort logs by newest first
  const sortedLogs = [...logs].sort((a, b) => b.actionAt - a.actionAt);

  return (
    <div id="adherence-history" className="space-y-6">
      {/* Stats Board */}
      <div className="grid grid-cols-1 gap-4">
        {/* Streak card */}
        <div className="bg-white border-4 border-black rounded-3xl p-5 flex items-center gap-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <div className="bg-amber-400 text-black p-3.5 rounded-2xl border-2 border-black shrink-0">
            <Trophy className="w-8 h-8" />
          </div>
          <div>
            <span className="text-slate-500 text-xs font-black block uppercase tracking-wider">Daily Streak</span>
            <strong className="text-black text-3xl font-black tracking-tight">{streakCount} Days!</strong>
          </div>
        </div>

        {/* Total taken card */}
        <div className="bg-white border-4 border-black rounded-3xl p-5 flex items-center gap-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <div className="bg-emerald-400 text-black p-3.5 rounded-2xl border-2 border-black shrink-0">
            <Check className="w-8 h-8 stroke-[3]" />
          </div>
          <div>
            <span className="text-slate-500 text-xs font-black block uppercase tracking-wider">Total Doses Taken</span>
            <strong className="text-black text-3xl font-black tracking-tight">{totalTaken}</strong>
          </div>
        </div>

        {/* Total snoozed card */}
        <div className="bg-white border-4 border-black rounded-3xl p-5 flex items-center gap-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
          <div className="bg-blue-400 text-black p-3.5 rounded-2xl border-2 border-black shrink-0">
            <Clock className="w-8 h-8" />
          </div>
          <div>
            <span className="text-slate-500 text-xs font-black block uppercase tracking-wider">Times Snoozed</span>
            <strong className="text-black text-3xl font-black tracking-tight">{totalSnoozed}</strong>
          </div>
        </div>
      </div>

      {/* History Log List */}
      <div className="space-y-4">
        <div className="flex justify-between items-center gap-2">
          <h3 className="font-black text-2xl text-black flex items-center gap-2 uppercase tracking-tight">
            <History className="w-6 h-6 text-black stroke-[2.5]" />
            <span>Compliance Log</span>
          </h3>
          
          {logs.length > 0 && (
            <button
              onClick={() => {
                if (window.confirm("Are you sure you want to clear your medicine logs history?")) {
                  onClearHistory();
                }
              }}
              className="text-black hover:bg-slate-50 font-black text-xs uppercase tracking-wider bg-white py-2.5 px-4 rounded-xl border-2 border-black transition-all flex items-center gap-1.5 active:scale-95 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] shrink-0"
            >
              <RotateCcw className="w-4 h-4 stroke-[2.5]" />
              Clear Logs
            </button>
          )}
        </div>

        {sortedLogs.length === 0 ? (
          <div className="text-center p-8 bg-white rounded-3xl border-4 border-dashed border-black space-y-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <p className="text-slate-300 text-6xl">📝</p>
            <h4 className="font-black text-xl text-black uppercase tracking-tight">No Logs Recorded</h4>
            <p className="text-slate-600 text-base font-bold">
              Once you start marking your medications as taken, your compliance logs and streaks will appear here!
            </p>
          </div>
        ) : (
          <div className="max-h-[500px] overflow-y-auto space-y-3 pr-1">
            {sortedLogs.map((log) => {
              const formattedDateTime = new Date(log.actionAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
                hour12: true,
              });

              return (
                <div
                  key={log.id}
                  id={`log-item-${log.id}`}
                  className="p-4 rounded-2xl border-4 border-black bg-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <h5 className="font-black text-lg text-black uppercase tracking-tight leading-tight">
                      {log.name}
                    </h5>
                    <p className="text-slate-600 text-sm font-bold flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-slate-500" />
                      <span>{formattedDateTime}</span>
                    </p>
                    <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">
                      Planned Dose: {log.dosage} at {log.time}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {log.status === "taken" ? (
                      <span className="bg-emerald-400 text-black font-black text-xs py-1.5 px-3 rounded-full uppercase border-2 border-black flex items-center gap-1">
                        <Check className="w-4 h-4 stroke-[3]" /> TAKEN
                      </span>
                    ) : (
                      <span className="bg-amber-400 text-black font-black text-xs py-1.5 px-3 rounded-full uppercase border-2 border-black flex items-center gap-1">
                        <Clock className="w-4 h-4 stroke-[2.5]" /> SNOOZED
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
