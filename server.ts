import express from "express";
import path from "path";
import fs from "fs";
import webpush from "web-push";
import { createServer as createViteServer } from "vite";

// Add global error catching to help diagnose server startup crashes
const ERROR_LOG = path.join(process.cwd(), "server-errors.log");
function logGlobalError(type: string, error: any) {
  try {
    const message = `[${new Date().toISOString()}] ${type}: ${error?.message || error}\nStack: ${error?.stack || "N/A"}\n\n`;
    fs.appendFileSync(ERROR_LOG, message, "utf-8");
  } catch (e) {
    console.error("Failed to write to error log file", e);
  }
}
process.on("uncaughtException", (err) => {
  logGlobalError("Uncaught Exception", err);
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  logGlobalError("Unhandled Rejection", reason);
});

// Log server start attempt
logGlobalError("INFO", new Error("Server process started"));


// Define the database structures
interface Reminder {
  id: string;
  name: string;
  dosage: string;
  time: string; // HH:MM
  days: string[]; // ["Mon", "Tue", ...]
  instructions: string;
  active: boolean;
  timezone: string;
  lastNotifiedDate: string | null; // YYYY-MM-DD in local user timezone
  snoozedUntil: number | null; // timestamp in ms
  lastSnoozeNotifiedTime?: number | null; // timestamp in ms of last snooze we notified
}

interface PushSubscription {
  subscription: webpush.PushSubscription;
  timezone: string;
  registeredAt: number;
}

interface MedicineLog {
  id: string;
  reminderId: string;
  name: string;
  dosage: string;
  time: string; // HH:MM of reminder
  actionAt: number; // timestamp of actual action
  status: "taken" | "snoozed" | "missed";
}

interface Database {
  vapidKeys: {
    publicKey: string;
    privateKey: string;
  } | null;
  reminders: Reminder[];
  subscriptions: PushSubscription[];
  logs: MedicineLog[];
}

const DB_FILE = path.join(process.cwd(), "db.json");

// Ensure database file exists
function readDb(): Database {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, "utf-8");
      return JSON.parse(content);
    }
  } catch (error) {
    console.error("Error reading database file, using empty default", error);
  }
  
  // Default Database Setup
  const defaultDb: Database = {
    vapidKeys: null,
    reminders: [
      {
        id: "default-aspirin",
        name: "Aspirin",
        dosage: "1 Tablet (81mg)",
        time: "08:00",
        days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        instructions: "Take with water right after eating breakfast.",
        active: true,
        timezone: "Asia/Kuala_Lumpur",
        lastNotifiedDate: null,
        snoozedUntil: null
      },
      {
        id: "default-multivitamin",
        name: "Daily Multivitamin",
        dosage: "1 Capsule",
        time: "12:30",
        days: ["Mon", "Wed", "Fri"],
        instructions: "Take with lunch for energy support.",
        active: true,
        timezone: "Asia/Kuala_Lumpur",
        lastNotifiedDate: null,
        snoozedUntil: null
      },
      {
        id: "default-calcium",
        name: "Calcium + D3",
        dosage: "2 Gummies",
        time: "19:00",
        days: ["Tue", "Thu", "Sat"],
        instructions: "Chew thoroughly before swallowing. Evening dose.",
        active: true,
        timezone: "Asia/Kuala_Lumpur",
        lastNotifiedDate: null,
        snoozedUntil: null
      }
    ],
    subscriptions: [],
    logs: []
  };
  writeDb(defaultDb);
  return defaultDb;
}

function writeDb(db: Database) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
  } catch (error) {
    console.error("Error writing to database file", error);
  }
}

// Ensure VAPID keys are generated and configured
const dbData = readDb();
if (!dbData.vapidKeys) {
  console.log("Generating fresh VAPID keys...");
  const keys = webpush.generateVAPIDKeys();
  dbData.vapidKeys = {
    publicKey: keys.publicKey,
    privateKey: keys.privateKey
  };
  writeDb(dbData);
}

const vapidDetails = dbData.vapidKeys;
webpush.setVapidDetails(
  "mailto:elderly-reminder-app@example.com",
  vapidDetails.publicKey,
  vapidDetails.privateKey
);

function getTzParts(tz: string): { year: string; month: string; day: string; hour: string; minute: string; weekday: string } {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short"
  });
  const parts = formatter.formatToParts(new Date());
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour,
    minute: map.minute,
    weekday: map.weekday
  };
}

function getTzPartsSafe(tz: string) {
  try {
    return getTzParts(tz);
  } catch (err) {
    console.error(`Error formatting for timezone ${tz}, falling back to UTC`, err);
    try {
      return getTzParts("UTC");
    } catch (err2) {
      const now = new Date();
      return {
        year: String(now.getUTCFullYear()),
        month: String(now.getUTCMonth() + 1).padStart(2, "0"),
        day: String(now.getUTCDate()).padStart(2, "0"),
        hour: String(now.getUTCHours()).padStart(2, "0"),
        minute: String(now.getUTCMinutes()).padStart(2, "0"),
        weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][now.getUTCDay()]
      };
    }
  }
}

function isReminderRinging(rem: Reminder, nowMs: number, logs: MedicineLog[]): { ringing: boolean; currentDateString: string; isSnooze: boolean } {
  if (!rem.active) return { ringing: false, currentDateString: "", isSnooze: false };

  const tz = rem.timezone || "Asia/Kuala_Lumpur";
  const { year, month, day, hour, minute, weekday } = getTzPartsSafe(tz);
  const currentDateString = `${year}-${month}-${day}`; // YYYY-MM-DD

  // 1. Check if scheduled for today
  if (!rem.days.includes(weekday)) {
    return { ringing: false, currentDateString, isSnooze: false };
  }

  // 2. Check if already taken today
  const hasTakenToday = logs.some((log) => {
    if (log.reminderId !== rem.id || log.status !== "taken") return false;
    
    try {
      const logFormatter = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      });
      const parts = logFormatter.formatToParts(new Date(log.actionAt));
      const map: Record<string, string> = {};
      for (const p of parts) {
        map[p.type] = p.value;
      }
      const logDateString = `${map.year}-${map.month}-${map.day}`;
      return logDateString === currentDateString;
    } catch (e) {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      return log.actionAt >= todayStart.getTime();
    }
  });

  if (hasTakenToday) {
    return { ringing: false, currentDateString, isSnooze: false };
  }

  // 3. Check snooze state
  if (rem.snoozedUntil) {
    // If snoozed, it is ringing if we have reached the snooze time
    // Let's keep it ringing for up to 30 minutes unless action is taken
    const isSnoozeRinging = nowMs >= rem.snoozedUntil && nowMs < rem.snoozedUntil + 30 * 60 * 1000;
    return { ringing: isSnoozeRinging, currentDateString, isSnooze: true };
  }

  // 4. Check standard scheduled timing
  const [targetHour, targetMin] = rem.time.split(":").map(Number);
  const currHour = Number(hour);
  const currMin = Number(minute);

  const targetMinutes = targetHour * 60 + targetMin;
  const currentMinutes = currHour * 60 + currMin;

  const differenceMinutes = currentMinutes - targetMinutes;

  // It rings if we are past target time but within 30 minutes
  const isTimeDue = differenceMinutes >= 0 && differenceMinutes < 30;

  return { ringing: isTimeDue, currentDateString, isSnooze: false };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route - Get VAPID Public Key
  app.get("/api/vapid-public-key", (req, res) => {
    res.json({ publicKey: vapidDetails.publicKey });
  });

  // API Route - Send Test Notification to Phone
  app.post("/api/test-push", async (req, res) => {
    const db = readDb();
    const activeSubs = db.subscriptions;
    if (activeSubs.length === 0) {
      return res.status(400).json({ error: "No registered phone subscription found. Please click 'Connect Phone' first." });
    }

    console.log(`Sending TEST push to ${activeSubs.length} device subscriptions...`);
    const payload = JSON.stringify({
      title: "🌸 PillCare Test Alert!",
      body: "Awesome! Your phone receives medicine alarms even when the app is closed or locked.",
      reminderId: "test-id",
      vibrate: [500, 110, 500, 110, 450, 110, 200, 110]
    });

    let successes = 0;
    let failures = 0;
    let changed = false;

    for (const sub of activeSubs) {
      try {
        await webpush.sendNotification(sub.subscription, payload);
        successes++;
      } catch (err: any) {
        console.error("Test push failed for endpoint:", err.endpoint || err);
        failures++;
        if (err.statusCode === 410 || err.statusCode === 404) {
          db.subscriptions = db.subscriptions.filter(s => s.subscription.endpoint !== sub.subscription.endpoint);
          changed = true;
        }
      }
    }

    if (changed) {
      writeDb(db);
    }

    res.json({ message: `Sent test notification. Successes: ${successes}, Failures: ${failures}` });
  });

  // API Route - Subscribe to push notifications
  app.post("/api/subscribe", (req, res) => {
    const { subscription, timezone } = req.body;
    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ error: "Invalid subscription details." });
    }

    const db = readDb();
    // Remove duplicate subscriptions for the same endpoint
    db.subscriptions = db.subscriptions.filter(
      (sub) => sub.subscription.endpoint !== subscription.endpoint
    );

    db.subscriptions.push({
      subscription,
      timezone: timezone || "Asia/Kuala_Lumpur",
      registeredAt: Date.now()
    });

    // Automatically synchronize all pre-seeded reminders to the user's active local timezone
    const activeTz = timezone || "Asia/Kuala_Lumpur";
    db.reminders = db.reminders.map((rem) => {
      if (rem.timezone !== activeTz) {
        rem.timezone = activeTz;
        // Reset notification state since timezone updated
        rem.lastNotifiedDate = null;
        rem.snoozedUntil = null;
        rem.lastSnoozeNotifiedTime = null;
      }
      return rem;
    });

    writeDb(db);
    console.log(`Successfully registered client subscription and normalized all reminders to timezone: ${timezone}`);
    
    // Send a welcome push notification to confirm it's working!
    webpush.sendNotification(
      subscription,
      JSON.stringify({
        title: "Reminder Active! 🌸",
        body: "Your elderly medicine reminders and alarms are now successfully active on this device.",
        vibrate: [200, 100, 200]
      })
    ).catch(err => {
      console.error("Failed to send welcome push notification", err);
    });

    res.status(201).json({ message: "Subscription registered successfully." });
  });

  // API Route - Get reminders
  app.get("/api/reminders", (req, res) => {
    const db = readDb();
    const tz = req.query.tz as string;
    let changed = false;

    // Normalize existing reminders to the user's real browser/phone timezone if provided
    if (tz) {
      db.reminders = db.reminders.map((rem) => {
        if (rem.timezone !== tz) {
          console.log(`Normalizing reminder "${rem.name}" timezone from ${rem.timezone} to user timezone ${tz}`);
          rem.timezone = tz;
          rem.lastNotifiedDate = null;
          rem.snoozedUntil = null;
          rem.lastSnoozeNotifiedTime = null;
          changed = true;
        }
        return rem;
      });
    }

    if (changed) {
      writeDb(db);
    }
    res.json(db.reminders);
  });

  // API Route - Add reminder
  app.post("/api/reminders", (req, res) => {
    const { name, dosage, time, days, instructions, timezone } = req.body;
    if (!name || !dosage || !time) {
      return res.status(400).json({ error: "Name, dosage, and time are required." });
    }

    const db = readDb();
    const newReminder: Reminder = {
      id: "rem_" + Math.random().toString(36).substr(2, 9),
      name,
      dosage,
      time,
      days: days || ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      instructions: instructions || "",
      active: true,
      timezone: timezone || "Asia/Kuala_Lumpur",
      lastNotifiedDate: null,
      snoozedUntil: null
    };

    db.reminders.push(newReminder);
    writeDb(db);
    res.status(201).json(newReminder);
  });

  // API Route - Toggle/Update reminder
  app.put("/api/reminders/:id", (req, res) => {
    const { id } = req.params;
    const updates = req.body;

    const db = readDb();
    const index = db.reminders.findIndex((rem) => rem.id === id);
    if (index === -1) {
      return res.status(404).json({ error: "Reminder not found." });
    }

    const existing = db.reminders[index];
    
    // Clear notification state if critical trigger settings are updated to allow instant testing
    let resetNotif = false;
    if (updates.time !== undefined && updates.time !== existing.time) resetNotif = true;
    if (updates.days !== undefined && JSON.stringify(updates.days) !== JSON.stringify(existing.days)) resetNotif = true;
    if (updates.active === true && existing.active !== true) resetNotif = true;
    if (updates.timezone !== undefined && updates.timezone !== existing.timezone) resetNotif = true;

    db.reminders[index] = {
      ...existing,
      ...updates,
      lastNotifiedDate: resetNotif ? null : existing.lastNotifiedDate,
      snoozedUntil: resetNotif ? null : existing.snoozedUntil,
      lastSnoozeNotifiedTime: resetNotif ? null : existing.lastSnoozeNotifiedTime
    };
    writeDb(db);
    res.json(db.reminders[index]);
  });

  // API Route - Delete reminder
  app.delete("/api/reminders/:id", (req, res) => {
    const { id } = req.params;
    const db = readDb();
    db.reminders = db.reminders.filter((rem) => rem.id !== id);
    db.logs = db.logs.filter((log) => log.reminderId !== id);
    writeDb(db);
    res.json({ message: "Reminder deleted successfully." });
  });

  // API Route - Mark medicine as Taken
  app.post("/api/reminders/:id/taken", (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const reminder = db.reminders.find((rem) => rem.id === id);
    
    if (!reminder) {
      return res.status(404).json({ error: "Reminder not found." });
    }

    // Clear active snooze
    reminder.snoozedUntil = null;
    
    // Add log
    const newLog: MedicineLog = {
      id: "log_" + Math.random().toString(36).substr(2, 9),
      reminderId: reminder.id,
      name: reminder.name,
      dosage: reminder.dosage,
      time: reminder.time,
      actionAt: Date.now(),
      status: "taken"
    };

    db.logs.push(newLog);
    writeDb(db);
    res.json({ message: "Medicine marked as taken.", log: newLog, reminder });
  });

  // API Route - Snooze reminder
  app.post("/api/reminders/:id/snooze", (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const reminder = db.reminders.find((rem) => rem.id === id);

    if (!reminder) {
      return res.status(404).json({ error: "Reminder not found." });
    }

    // Set snooze to 5 minutes from now
    const snoozeTime = Date.now() + 5 * 60 * 1000;
    reminder.snoozedUntil = snoozeTime;

    const newLog: MedicineLog = {
      id: "log_" + Math.random().toString(36).substr(2, 9),
      reminderId: reminder.id,
      name: reminder.name,
      dosage: reminder.dosage,
      time: reminder.time,
      actionAt: Date.now(),
      status: "snoozed"
    };

    db.logs.push(newLog);
    writeDb(db);
    res.json({ message: "Medicine reminder snoozed for 5 minutes.", reminder });
  });

  // API Route - Get logs
  app.get("/api/logs", (req, res) => {
    const db = readDb();
    res.json(db.logs);
  });

  // API Route - Active alarms query
  // This tells the client if there is any reminder that is currently overdue and ringing.
  app.get("/api/active-alarms", (req, res) => {
    const db = readDb();
    const now = Date.now();
    
    const ringing = db.reminders.filter((rem) => {
      const check = isReminderRinging(rem, now, db.logs);
      return check.ringing;
    });

    res.json(ringing);
  });

  // Serve app icon for notifications
  app.get("/assets/icon.png", (req, res) => {
    const iconPath = path.join(process.cwd(), "src/assets/images/icon_1782635295263.jpg");
    if (fs.existsSync(iconPath)) {
      res.sendFile(iconPath);
    } else {
      res.status(404).send("Not found");
    }
  });

  // Serve Service Worker file directly with correct content type and cache headers
  app.get("/sw.js", (req, res) => {
    res.setHeader("Content-Type", "application/javascript");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.send(`
      self.addEventListener('install', function(event) {
        self.skipWaiting();
      });

      self.addEventListener('activate', function(event) {
        event.waitUntil(self.clients.claim());
      });

      self.addEventListener('push', function(event) {
        console.log('[Service Worker] Push Received.');
        let data = { title: "Medicine Reminder", body: "It is time to take your medicine." };
        if (event.data) {
          try {
            data = event.data.json();
          } catch (e) {
            data = { title: "Medicine Reminder", body: event.data.text() };
          }
        }

        const options = {
          body: data.body,
          icon: '/assets/icon.png',
          badge: '/assets/icon.png',
          vibrate: data.vibrate || [500, 110, 500, 110, 450, 110, 200, 110, 170, 40, 450, 110, 200, 110, 170, 40],
          sound: 'default',
          requireInteraction: true,
          tag: 'medicine-alert-' + (data.reminderId || 'default'),
          renotify: true,
          silent: false,
          data: data
        };

        event.waitUntil(
          self.registration.showNotification(data.title, options)
        );
      });

      self.addEventListener('notificationclick', function(event) {
        console.log('[Service Worker] Notification click Received.', event);
        event.notification.close();

        const reminderId = event.notification.data ? event.notification.data.reminderId : null;

        if (event.action === 'taken' && reminderId) {
          event.waitUntil(
            fetch('/api/reminders/' + reminderId + '/taken', { method: 'POST' })
              .then(() => {
                return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
                  for (let i = 0; i < windowClients.length; i++) {
                    const client = windowClients[i];
                    client.postMessage({ type: 'MEDICINE_TAKEN', id: reminderId });
                  }
                });
              })
          );
        } else if (event.action === 'snooze' && reminderId) {
          event.waitUntil(
            fetch('/api/reminders/' + reminderId + '/snooze', { method: 'POST' })
              .then(() => {
                return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
                  for (let i = 0; i < windowClients.length; i++) {
                    const client = windowClients[i];
                    client.postMessage({ type: 'MEDICINE_SNOOZED', id: reminderId });
                  }
                });
              })
          );
        } else {
          // Open the application window or focus any existing open tab
          event.waitUntil(
            self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
              for (var i = 0; i < clientList.length; i++) {
                var client = clientList[i];
                if ('focus' in client) {
                  return client.focus();
                }
              }
              if (self.clients.openWindow) {
                return self.clients.openWindow('/');
              }
            })
          );
        }
      });
    `);
  });

  // Background interval checking for due reminders to fire push notifications
  setInterval(async () => {
    try {
      const db = readDb();
      const now = Date.now();
      let changed = false;

      for (const rem of db.reminders) {
        const check = isReminderRinging(rem, now, db.logs);

        if (check.ringing) {
          let shouldNotify = false;
          let isSnooze = false;

          if (check.isSnooze) {
            // Send snooze push if we haven't notified for this specific snooze yet
            if (rem.snoozedUntil && rem.lastSnoozeNotifiedTime !== rem.snoozedUntil) {
              shouldNotify = true;
              isSnooze = true;
            }
          } else {
            // Send standard push if we haven't notified for today yet
            if (rem.lastNotifiedDate !== check.currentDateString) {
              shouldNotify = true;
            }
          }

          if (shouldNotify) {
            console.log(`Triggering push notification for: ${rem.name} (${rem.dosage})`);
            
            if (isSnooze) {
              rem.lastSnoozeNotifiedTime = rem.snoozedUntil;
            } else {
              rem.lastNotifiedDate = check.currentDateString;
            }
            changed = true;

            // Trigger Web Push to all registered subscriptions
            const payload = JSON.stringify({
              title: isSnooze ? `⏰ Snoozed: Take ${rem.name}` : `🌸 Time for your ${rem.name}!`,
              body: `Dosage: ${rem.dosage}. Instructions: ${rem.instructions || "None"}`,
              reminderId: rem.id,
              vibrate: [500, 110, 500, 110, 450, 110, 200, 110]
            });

            const activeSubs = db.subscriptions;
            console.log(`Sending push to ${activeSubs.length} device subscriptions...`);
            
            for (const sub of activeSubs) {
              try {
                await webpush.sendNotification(sub.subscription, payload);
              } catch (err: any) {
                console.error("Failed to deliver push notification, cleaning up stale subscription:", err.endpoint || err);
                // Clean up expired subscriptions automatically
                if (err.statusCode === 410 || err.statusCode === 404) {
                  db.subscriptions = db.subscriptions.filter(s => s.subscription.endpoint !== sub.subscription.endpoint);
                  changed = true;
                }
              }
            }
          }
        }
      }

      if (changed) {
        writeDb(db);
      }
    } catch (err) {
      console.error("Error in background reminder scheduler:", err);
    }
  }, 10000); // Check every 10 seconds

  // Vite Integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
