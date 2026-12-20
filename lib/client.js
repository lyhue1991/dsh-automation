window.__ModuleLoader__.load({ id: "@lyhue1991/dsh-automation", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);
var import_react10 = require("react");
var import_dsh_client_ui_primitives2 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/AutomationView.tsx
var import_react6 = require("react");

// src/client/create-modal.tsx
var import_react2 = require("react");

// src/client/schedule-mapping.ts
var DAY_CODES = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 };
function sortedWeekdays(days) {
  return [...new Set(days)].sort((left, right) => left - right);
}
var pad = (value) => String(value).padStart(2, "0");
function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
function isValidTimeZone(zone) {
  if (zone.trim() === "") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
function asUtc(parts) {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}
function zonedParts(instant, timeZone) {
  const options = {
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  };
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat("en-US", { ...options, timeZone });
  } catch {
    formatter = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  }
  const parts = {};
  for (const part of formatter.formatToParts(new Date(instant))) parts[part.type] = part.value;
  return {
    year: Number(parts["year"]),
    month: Number(parts["month"]),
    day: Number(parts["day"]),
    hour: Number(parts["hour"]),
    minute: Number(parts["minute"]),
    second: Number(parts["second"])
  };
}
function zonedTimeToInstant(date, time, timeZone) {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(4, 6));
  const day = Number(date.slice(6, 8));
  const hour = Number(time.slice(0, 2));
  const minute = Number(time.slice(2, 4));
  const second = Number(time.slice(4, 6) || "0");
  if (![year, month, day, hour, minute, second].every(Number.isFinite)) return Number.NaN;
  const local = { year, month, day, hour, minute, second };
  let instant = asUtc(local);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const offset = asUtc(zonedParts(instant, timeZone)) - instant;
    instant = asUtc(local) - offset;
  }
  return instant;
}
function clockFrom(value) {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  return match === null ? "00:00" : `${match[1]}:${match[2]}`;
}
function splitClock(value) {
  const [hour = "0", minute = "0"] = value.split(":");
  return { hour: Number(hour), minute: Number(minute) };
}
function rawRule(rule, text, timeZone) {
  return { kind: "raw", rule, text: text.trim(), timeZone };
}
var isPlainNumber = (value) => /^\d{1,2}$/.test(value ?? "");
function scheduleFromCron(expression, timeZone) {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) return rawRule("cron", expression, timeZone);
  const [minute, hour, dayOfMonth, month, dayOfWeek] = fields;
  if (!isPlainNumber(minute)) return rawRule("cron", expression, timeZone);
  const at = (hourValue) => `${pad(hourValue)}:${pad(Number(minute))}`;
  if (hour === "*" && dayOfMonth === "*" && month === "*" && dayOfWeek === "*") {
    return { kind: "hourly", minute: Number(minute), timeZone };
  }
  if (isPlainNumber(hour) && dayOfMonth === "*" && month === "*" && dayOfWeek === "*") {
    return { kind: "daily", time: at(Number(hour)), timeZone };
  }
  if (isPlainNumber(hour) && dayOfMonth === "*" && month === "*" && dayOfWeek !== void 0 && /^\d(?:,\d)*$/.test(dayOfWeek)) {
    const days = dayOfWeek.split(",").map((value) => Number(value) === 0 ? 7 : Number(value));
    if (days.every((day) => day >= 1 && day <= 7)) {
      return { kind: "weekly", time: at(Number(hour)), weekdays: sortedWeekdays(days), timeZone };
    }
  }
  if (isPlainNumber(hour) && isPlainNumber(dayOfMonth) && month === "*" && dayOfWeek === "*") {
    const day = Number(dayOfMonth);
    if (day >= 1 && day <= 31) return { kind: "monthly", day, time: at(Number(hour)), timeZone };
  }
  return rawRule("cron", expression, timeZone);
}
function scheduleFromRRule(text) {
  const lines = text.split("\n").map((line) => line.trim()).filter((line) => line !== "");
  const start = lines.find((line) => line.startsWith("DTSTART"));
  const rule = lines.find((line) => line.startsWith("RRULE:"));
  if (start === void 0 || rule === void 0 || lines.length !== 2) return rawRule("rrule", text, browserTimeZone());
  const zoned = /^DTSTART;TZID=([^:]+):(\d{8})T(\d{6})$/.exec(start);
  const utc = /^DTSTART:(\d{8})T(\d{6})Z$/.exec(start);
  let timeZone;
  let date;
  let clock;
  if (zoned !== null) {
    timeZone = zoned[1] ?? "";
    date = zoned[2];
    clock = zoned[3];
  } else if (utc !== null) {
    timeZone = "UTC";
    date = utc[1];
    clock = utc[2];
  } else {
    return rawRule("rrule", text, browserTimeZone());
  }
  if (date === void 0 || clock === void 0) return rawRule("rrule", text, browserTimeZone());
  const time = `${clock.slice(0, 2)}:${clock.slice(2, 4)}`;
  const parts = {};
  for (const entry of rule.slice("RRULE:".length).split(";")) {
    const separator = entry.indexOf("=");
    if (separator === -1) continue;
    parts[entry.slice(0, separator)] = entry.slice(separator + 1);
  }
  if (!Object.keys(parts).every((key) => key === "FREQ" || key === "INTERVAL" || key === "COUNT" || key === "BYDAY" || key === "BYMINUTE" || key === "BYMONTHDAY" || key === "WKST")) {
    return rawRule("rrule", text, timeZone);
  }
  const frequency = parts["FREQ"];
  const interval = parts["INTERVAL"] === void 0 ? 1 : Number(parts["INTERVAL"]);
  const single = parts["COUNT"] === "1";
  if (!Number.isInteger(interval) || interval < 1) return rawRule("rrule", text, timeZone);
  const plain = parts["COUNT"] === void 0 || single;
  if (frequency === "DAILY" && plain && parts["BYDAY"] === void 0 && parts["BYMINUTE"] === void 0 && parts["BYMONTHDAY"] === void 0) {
    if (single) {
      const instant = zonedTimeToInstant(date, clock, timeZone);
      return Number.isFinite(instant) ? { kind: "once", at: new Date(instant).toISOString() } : rawRule("rrule", text, timeZone);
    }
    return interval === 1 ? { kind: "daily", time, timeZone } : { kind: "custom", everyDays: interval, time, timeZone };
  }
  if (frequency === "WEEKLY" && plain && interval === 1 && parts["BYDAY"] !== void 0) {
    const codes = parts["BYDAY"].split(",");
    const days = [];
    for (const code of codes) {
      const day = DAY_CODES[code];
      if (day !== void 0) days.push(day);
    }
    if (days.length === codes.length && days.length > 0) {
      return { kind: "weekly", time, weekdays: sortedWeekdays(days), timeZone };
    }
  }
  if (frequency === "HOURLY" && plain && interval === 1 && parts["BYDAY"] === void 0 && parts["BYMONTHDAY"] === void 0) {
    const minute = parts["BYMINUTE"] === void 0 ? Number(clock.slice(2, 4)) : Number(parts["BYMINUTE"]);
    if (Number.isInteger(minute) && minute >= 0 && minute <= 59) return { kind: "hourly", minute, timeZone };
  }
  if (frequency === "MONTHLY" && plain && interval === 1 && parts["BYDAY"] === void 0 && parts["BYMONTHDAY"] !== void 0 && /^\d{1,2}$/.test(parts["BYMONTHDAY"])) {
    const day = Number(parts["BYMONTHDAY"]);
    if (day >= 1 && day <= 31) return { kind: "monthly", day, time, timeZone };
  }
  return rawRule("rrule", text, timeZone);
}
function scheduleFromRecord(record) {
  switch (record.kind) {
    case "after":
    case "at":
      return { kind: "once", at: record.scheduledAt };
    case "every":
      return {
        kind: "interval",
        everyMinutes: Math.max(1, Math.round(record.everySeconds / 60)),
        everySeconds: record.everySeconds
      };
    case "daily":
      return { kind: "daily", time: clockFrom(record.time), timeZone: record.timeZone };
    case "weekly":
      return { kind: "weekly", time: clockFrom(record.time), weekdays: sortedWeekdays(record.weekdays), timeZone: record.timeZone };
    case "cron":
      return scheduleFromCron(record.expression, record.timeZone);
    case "rrule":
      return scheduleFromRRule(record.rrule);
  }
}
function dailyIntervalRule(everyDays, time, timeZone, now) {
  const zone = isValidTimeZone(timeZone) ? timeZone.trim() : browserTimeZone();
  const today = zonedParts(now.getTime(), zone);
  const stamp = `${today.year}${pad(today.month)}${pad(today.day)}T${time.replace(":", "")}00`;
  const rule = `RRULE:FREQ=DAILY;INTERVAL=${everyDays}`;
  return zone === "UTC" ? `DTSTART:${stamp}Z
${rule}` : `DTSTART;TZID=${zone}:${stamp}
${rule}`;
}
function scheduleTiming(schedule, now) {
  const zone = (value) => isValidTimeZone(value) ? value.trim() : browserTimeZone();
  switch (schedule.kind) {
    case "once":
      return { kind: "at", at: new Date(schedule.at).toISOString() };
    case "interval":
      return { kind: "every", every_seconds: Math.max(60, schedule.everySeconds) };
    case "daily":
      return { kind: "daily", daily: { time: `${schedule.time}:00`, time_zone: zone(schedule.timeZone) } };
    case "weekly":
      return {
        kind: "weekly",
        weekly: { time: `${schedule.time}:00`, time_zone: zone(schedule.timeZone), weekdays: sortedWeekdays(schedule.weekdays) }
      };
    case "hourly":
      return { kind: "cron", cron: { expression: `${schedule.minute} * * * *`, time_zone: zone(schedule.timeZone) } };
    case "monthly": {
      const { hour, minute } = splitClock(schedule.time);
      return { kind: "cron", cron: { expression: `${minute} ${hour} ${schedule.day} * *`, time_zone: zone(schedule.timeZone) } };
    }
    case "custom":
      return { kind: "rrule", rrule: dailyIntervalRule(schedule.everyDays, schedule.time, schedule.timeZone, now) };
    case "raw":
      return schedule.rule === "cron" ? { kind: "cron", cron: { expression: schedule.text.trim(), time_zone: zone(schedule.timeZone) } } : { kind: "rrule", rrule: schedule.text };
  }
}
function normalizeSchedule(schedule) {
  switch (schedule.kind) {
    case "once":
      return `once:${Date.parse(schedule.at)}`;
    case "interval":
      return `interval:${schedule.everySeconds}`;
    case "weekly":
      return `weekly:${schedule.time}:${schedule.timeZone}:${sortedWeekdays(schedule.weekdays).join(",")}`;
    default:
      return JSON.stringify(schedule);
  }
}
function scheduleEquals(left, right) {
  return normalizeSchedule(left) === normalizeSchedule(right);
}
function creationSpec(input) {
  const cwd = input.cwd?.trim() ?? "";
  const agentPreset = input.agentPreset?.trim() ?? "";
  return {
    ...cwd === "" ? {} : { cwd },
    ...agentPreset === "" ? {} : { agentPreset }
  };
}
function targetRequest(input) {
  const create = creationSpec(input);
  const spec = create.cwd === void 0 && create.agentPreset === void 0 ? {} : { create };
  return input.targetKind === "session" ? { kind: "new_once", ...spec } : { kind: input.targetKind, ...spec };
}
function buildCreateRequest(input, now) {
  return {
    title: input.name,
    prompt: input.prompt,
    timing: scheduleTiming(input.schedule, now),
    target: targetRequest(input)
  };
}
function targetChanged(original, input) {
  if (input.targetKind !== original.targetKind) return true;
  if (original.targetKind === "session") return false;
  const create = creationSpec(input);
  return create.cwd !== original.workspaceCwd || create.agentPreset !== original.agentPreset;
}
function buildUpdatePatch(original, input, now) {
  const patch = {};
  if (input.name !== original.name) patch.title = input.name;
  if (input.prompt !== original.prompt) patch.prompt = input.prompt;
  if (!scheduleEquals(original.schedule, input.schedule)) patch.timing = scheduleTiming(input.schedule, now);
  if (targetChanged(original, input)) patch.target = targetRequest(input);
  return patch;
}
function patchIsEmpty(patch) {
  return Object.keys(patch).length === 0;
}
function scheduleZone(schedule) {
  return "timeZone" in schedule ? schedule.timeZone : browserTimeZone();
}
function nextRunAt(entry) {
  const planned = Date.parse(entry.scheduledAt);
  const floor = entry.deliveryFloorEndsAt === void 0 ? Number.NaN : Date.parse(entry.deliveryFloorEndsAt);
  const latest = Math.max(Number.isFinite(planned) ? planned : 0, Number.isFinite(floor) ? floor : 0);
  return new Date(latest).toISOString();
}
function toAutomation(entry, workspaces) {
  const schedule = scheduleFromRecord(entry);
  const target = entry.target;
  const cwd = target.kind === "session" ? void 0 : target.create?.cwd;
  const agentPreset = target.kind === "session" ? void 0 : target.create?.agentPreset;
  const workspaceId = cwd === void 0 ? void 0 : workspaces.find((workspace) => workspace.path === cwd)?.id;
  return {
    id: entry.id,
    name: entry.title,
    prompt: entry.prompt,
    status: entry.status,
    schedule,
    timeZone: scheduleZone(schedule),
    targetKind: target.kind,
    ...target.kind === "new" ? {} : { targetSessionId: String(target.sessionId) },
    ...agentPreset === void 0 ? {} : { agentPreset },
    ...cwd === void 0 ? {} : { workspaceCwd: cwd },
    ...workspaceId === void 0 ? {} : { workspaceId },
    ...entry.status === "active" ? { nextRunAt: nextRunAt(entry) } : {},
    ...entry.lastDelivery === void 0 ? {} : { lastRunAt: entry.lastDelivery.deliveredAt },
    executionActive: entry.executionActive === true,
    ...entry.createdAt === void 0 ? {} : { createdAt: entry.createdAt },
    ...entry.updatedAt === void 0 ? {} : { updatedAt: entry.updatedAt }
  };
}
function toRun(entry, record) {
  const latest = entry.lastDelivery;
  const running = entry.executionActive === true && latest !== void 0 && latest.messageId === record.messageId && latest.targetSessionId === record.targetSessionId;
  const sessionId = typeof record.targetSessionId === "string" ? record.targetSessionId : void 0;
  return {
    id: `${entry.id}:${String(record.messageId)}`,
    automationId: entry.id,
    automationName: entry.title,
    status: running ? "running" : "delivered",
    scheduledFor: record.scheduledAt,
    deliveredAt: record.deliveredAt,
    ...sessionId === void 0 ? {} : { sessionId },
    ...record.prompt === void 0 ? {} : { prompt: record.prompt }
  };
}
function scheduleCreatedSessionIds(entry, records, registry) {
  const target = entry.target;
  if (target.kind === "new") {
    const ids = /* @__PURE__ */ new Set();
    for (const record of records) {
      if (typeof record.targetSessionId === "string" && record.targetSessionId !== "") ids.add(record.targetSessionId);
    }
    if (entry.lastDelivery !== void 0) ids.add(String(entry.lastDelivery.targetSessionId));
    return [...ids];
  }
  if (target.kind === "new_once") {
    const sessionId2 = String(target.sessionId);
    registry.remember(entry.id, sessionId2);
    return [sessionId2];
  }
  const known = registry.get(entry.id);
  const sessionId = String(target.sessionId);
  return known !== void 0 && known === sessionId ? [sessionId] : [];
}

// src/client/helpers.ts
var AutomationFormError = class extends Error {
  constructor(key) {
    super(key);
    this.key = key;
  }
};
var TITLE_MAX_LENGTH = 120;
var looksLikePath = (value) => value.startsWith("/") || /^[A-Za-z]:[\\/]/.test(value);
function localDateTimeValue(date = /* @__PURE__ */ new Date()) {
  const future = new Date(date.getTime() + 60 * 60 * 1e3);
  future.setMinutes(0, 0, 0);
  const offset = future.getTimezoneOffset() * 6e4;
  return new Date(future.getTime() - offset).toISOString().slice(0, 16);
}
function defaultFormState(now = /* @__PURE__ */ new Date(), workspaces = []) {
  return {
    name: "",
    prompt: "",
    scheduleKind: "daily",
    onceAt: localDateTimeValue(now),
    everyMinutes: "60",
    time: "09:00",
    weekdays: [1, 2, 3, 4, 5],
    hourlyMinute: "00",
    monthDay: "1",
    customDays: "2",
    rawRule: "rrule",
    rawText: "",
    timeZone: browserTimeZone(),
    targetKind: "new",
    workspaceId: workspaces[0]?.id ?? "",
    agentPreset: ""
  };
}
function formTimeZone(form) {
  const zone = form.timeZone.trim() || browserTimeZone();
  if (!isValidTimeZone(zone)) throw new AutomationFormError("form.error.timeZone");
  return zone;
}
function scheduleFromForm(form) {
  const timeZone = formTimeZone(form);
  switch (form.scheduleKind) {
    case "once": {
      const at = new Date(form.onceAt);
      if (!Number.isFinite(at.getTime())) throw new AutomationFormError("form.error.once");
      return { kind: "once", at: at.toISOString() };
    }
    case "interval": {
      const everyMinutes = Number(form.everyMinutes);
      if (!Number.isInteger(everyMinutes) || everyMinutes < 1 || everyMinutes > 43200) {
        throw new AutomationFormError("form.error.interval");
      }
      return { kind: "interval", everyMinutes, everySeconds: everyMinutes * 60 };
    }
    case "daily":
      return { kind: "daily", time: form.time, timeZone };
    case "weekly": {
      if (form.weekdays.length === 0) throw new AutomationFormError("form.error.weekdays");
      return { kind: "weekly", time: form.time, weekdays: [...form.weekdays].sort((left, right) => left - right), timeZone };
    }
    case "hourly": {
      const minute = Number(form.hourlyMinute);
      if (!Number.isInteger(minute) || minute < 0 || minute > 59) throw new AutomationFormError("form.error.interval");
      return { kind: "hourly", minute, timeZone };
    }
    case "monthly": {
      const day = Number(form.monthDay);
      if (!Number.isInteger(day) || day < 1 || day > 31) throw new AutomationFormError("form.error.interval");
      return { kind: "monthly", day, time: form.time, timeZone };
    }
    case "custom": {
      const everyDays = Number(form.customDays);
      if (!Number.isInteger(everyDays) || everyDays < 1 || everyDays > 3650) throw new AutomationFormError("form.error.interval");
      return { kind: "custom", everyDays, time: form.time, timeZone };
    }
    case "raw": {
      const text = form.rawText.trim();
      if (text === "" || form.rawRule === "cron" && text.split(/\s+/).length !== 5) {
        throw new AutomationFormError("form.error.rule");
      }
      return { kind: "raw", rule: form.rawRule, text, timeZone };
    }
  }
}
function buildCreateInput(form, workspaces, now = /* @__PURE__ */ new Date(), options = {}) {
  const name2 = form.name.trim();
  const prompt = form.prompt.trim();
  if (name2 === "") throw new AutomationFormError("form.error.name");
  if (name2.length > TITLE_MAX_LENGTH) throw new AutomationFormError("form.error.nameTooLong");
  if (prompt === "") throw new AutomationFormError("form.error.prompt");
  const schedule = scheduleFromForm(form);
  if (schedule.kind === "once" && options.allowPastOnce !== true && Date.parse(schedule.at) <= now.getTime()) {
    throw new AutomationFormError("form.error.once");
  }
  const selected = workspaces.find((item) => item.id === form.workspaceId);
  const cwd = selected?.path ?? (looksLikePath(form.workspaceId) ? form.workspaceId : "");
  const agentPreset = form.agentPreset.trim();
  return {
    name: name2,
    prompt,
    schedule,
    timeZone: scheduleZone(schedule),
    targetKind: form.targetKind,
    ...cwd === "" ? {} : { cwd },
    ...agentPreset === "" ? {} : { agentPreset }
  };
}
function formatSchedule(schedule, t) {
  switch (schedule.kind) {
    case "once":
      return t("schedule.onceAt", { time: new Date(schedule.at).toLocaleString() });
    case "interval":
      return schedule.everySeconds % 60 === 0 ? t("schedule.everyMinutes", { count: schedule.everySeconds / 60 }) : t("schedule.everySeconds", { count: schedule.everySeconds });
    case "daily":
      return t("schedule.dailyAt", { time: schedule.time });
    case "weekly": {
      const days = schedule.weekdays.map((day) => t(`day.${day}`)).join("\u3001");
      return t("schedule.weeklyAt", { days, time: schedule.time });
    }
    case "hourly":
      return t("schedule.hourlyAt", { minute: String(schedule.minute).padStart(2, "0") });
    case "monthly":
      return t("schedule.monthlyAt", { day: schedule.day, time: schedule.time });
    case "custom":
      return t("schedule.customAt", { count: schedule.everyDays, time: schedule.time });
    case "raw":
      return schedule.text.replace(/\s*\n\s*/g, " \u23CE ");
  }
}
function formatWithin(iso, now, t) {
  const delta = Date.parse(iso) - now.getTime();
  if (!Number.isFinite(delta) || delta <= 0) return t("time.now");
  const minutes = Math.max(1, Math.ceil(delta / 6e4));
  if (minutes < 60) return t("time.withinMinute", { count: minutes });
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return t("time.withinHour", { count: hours });
  return t("time.withinDay", { count: Math.ceil(hours / 24) });
}
function clockTime(iso) {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return iso;
  return value.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}
var HISTORY_STATUS_OPTIONS = ["delivered", "running"];
function sortStamp(value) {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
function sortAutomations(items, key, direction) {
  const factor = direction === "asc" ? 1 : -1;
  return items.slice().sort((left, right) => {
    if (key === "planned") {
      const leftNext = leftNextOf(left);
      const rightNext = leftNextOf(right);
      if (leftNext === void 0 || rightNext === void 0) {
        if (leftNext === void 0 && rightNext === void 0) {
          return left.name.localeCompare(right.name) || left.id.localeCompare(right.id);
        }
        return leftNext === void 0 ? 1 : -1;
      }
      const primary2 = sortStamp(leftNext) - sortStamp(rightNext);
      if (primary2 !== 0) return primary2 * factor;
      return left.name.localeCompare(right.name) || left.id.localeCompare(right.id);
    }
    const leftCreated = left.createdAt;
    const rightCreated = right.createdAt;
    if (leftCreated === void 0 || rightCreated === void 0) {
      if (leftCreated === void 0 && rightCreated === void 0) {
        return left.name.localeCompare(right.name) || left.id.localeCompare(right.id);
      }
      return leftCreated === void 0 ? 1 : -1;
    }
    const primary = sortStamp(leftCreated) - sortStamp(rightCreated);
    if (primary !== 0) return primary * factor;
    return left.id.localeCompare(right.id);
  });
}
function leftNextOf(item) {
  return item.status === "active" ? item.nextRunAt : void 0;
}
var SETTINGS_SORT_DEFAULT_KEY = "dsh-automation.sort-default.settings";
function readSortDefault(storage, storageKey) {
  if (storage === void 0) return void 0;
  try {
    const raw = storage.getItem(storageKey);
    if (raw === null) return void 0;
    const parsed = JSON.parse(raw);
    if (parsed.key !== "created" && parsed.key !== "planned") return void 0;
    if (parsed.direction !== "asc" && parsed.direction !== "desc") return void 0;
    return { key: parsed.key, direction: parsed.direction };
  } catch {
    return void 0;
  }
}
function writeSortDefault(storage, storageKey, key, direction) {
  storage.setItem(storageKey, JSON.stringify({ key, direction }));
}
function groupHistory(runs, range, now, t) {
  const buckets = /* @__PURE__ */ new Map();
  for (const run of runs) {
    const at = new Date(run.deliveredAt ?? run.scheduledFor);
    if (Number.isNaN(at.getTime())) continue;
    let key;
    if (range === "month") {
      key = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}`;
    } else if (range === "week") {
      const start = startOfWeek(at);
      key = localDayKey(start);
    } else {
      key = localDayKey(at);
    }
    const existing = buckets.get(key) ?? [];
    existing.push(run);
    buckets.set(key, existing);
  }
  return [...buckets.entries()].map(([key, items]) => ({
    key,
    label: items[0] === void 0 ? key : range === "month" ? t("history.month", { month: key.replace("-", "/") }) : range === "week" ? t("history.week", { date: key.slice(5).replace("-", "/") }) : key === localDayKey(now) ? t("history.today") : key === localDayKey(new Date(now.getTime() - 864e5)) ? t("history.yesterday") : t("history.date", { date: key.slice(5).replace("-", "/") }),
    items
  }));
}
function localDayKey(value) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}
function startOfWeek(value) {
  const next = new Date(value);
  const day = next.getDay();
  const offset = day === 0 ? 6 : day - 1;
  next.setHours(0, 0, 0, 0);
  next.setDate(next.getDate() - offset);
  return next;
}
function toLocalInput(iso) {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return localDateTimeValue();
  const offset = value.getTimezoneOffset() * 6e4;
  return new Date(value.getTime() - offset).toISOString().slice(0, 16);
}
function formFromAutomation(item, workspaces = []) {
  const base = defaultFormState(/* @__PURE__ */ new Date(), workspaces);
  const schedule = item.schedule;
  const registered = item.workspaceId ?? (item.workspaceCwd === void 0 || !looksLikePath(item.workspaceCwd) ? "" : item.workspaceCwd);
  const common = {
    ...base,
    name: item.name,
    prompt: item.prompt,
    timeZone: scheduleZone(schedule) || item.timeZone || base.timeZone,
    targetKind: item.targetKind,
    workspaceId: registered,
    agentPreset: item.agentPreset ?? ""
  };
  switch (schedule.kind) {
    case "once":
      return { ...common, scheduleKind: "once", onceAt: toLocalInput(schedule.at) };
    case "interval":
      return { ...common, scheduleKind: "interval", everyMinutes: String(schedule.everyMinutes) };
    case "hourly":
      return { ...common, scheduleKind: "hourly", hourlyMinute: String(schedule.minute).padStart(2, "0") };
    case "daily":
      return { ...common, scheduleKind: "daily", time: schedule.time };
    case "weekly":
      return { ...common, scheduleKind: "weekly", time: schedule.time, weekdays: [...schedule.weekdays] };
    case "monthly":
      return { ...common, scheduleKind: "monthly", time: schedule.time, monthDay: String(schedule.day) };
    case "custom":
      return { ...common, scheduleKind: "custom", time: schedule.time, customDays: String(schedule.everyDays) };
    case "raw":
      return { ...common, scheduleKind: "raw", rawRule: schedule.rule, rawText: schedule.text };
  }
}

// src/client/reference-files.ts
function activeMentionToken(text, caret) {
  const before = text.slice(0, caret);
  const quoted = /(?:^|\s)(@"([^"]*))$/u.exec(before);
  if (quoted?.[1] !== void 0 && quoted[2] !== void 0) {
    return { query: quoted[2], start: caret - quoted[1].length, quoted: true };
  }
  const plain = /(?:^|\s)(@([^\s@]*))$/u.exec(before);
  if (plain?.[1] === void 0 || plain[2] === void 0) return null;
  return { query: plain[2], start: caret - plain[1].length, quoted: false };
}
function formatFileReference(path, kind, preserveQuote = false) {
  const cleaned = path.replace(/\\/g, "/");
  if (cleaned === "") return void 0;
  const target = kind === "directory" ? cleaned.endsWith("/") ? cleaned : `${cleaned}/` : cleaned;
  if (/[\u0000-\u001f\u007f-\u009f"]/u.test(target)) return void 0;
  const quoted = preserveQuote || /\s/u.test(target);
  if (!quoted) return `@${target}`;
  return kind === "directory" ? `@"${target}` : `@"${target}"`;
}
function readSessions(ctx) {
  try {
    return ctx.sessions?.list?.getSnapshot()?.byId ?? {};
  } catch {
    return {};
  }
}
function readCurrentSession(ctx) {
  try {
    const current = ctx.sessions?.list?.getSnapshot()?.current;
    return typeof current === "string" && current !== "" ? current : void 0;
  } catch {
    return void 0;
  }
}
function readWorkspaces(ctx) {
  try {
    return ctx.workspaces?.list?.getSnapshot()?.items ?? [];
  } catch {
    return [];
  }
}
function readWorkspaceFilesRemote(ctx) {
  try {
    const remote = typeof ctx.get === "function" ? ctx.get("remote.workspaceFiles") : void 0;
    if (remote === void 0 || remote === null || typeof remote !== "object") return void 0;
    return remote;
  } catch {
    return void 0;
  }
}
function targetForWorkspace(workspace, byId) {
  const rootPath = workspace.path ?? "";
  if (rootPath === "") return void 0;
  const ids = workspace.sessionIds ?? [];
  const listed = ids.find((id) => {
    const summary = byId[id];
    return summary !== void 0 && summary.origin !== "subagent";
  });
  if (listed !== void 0) return { sessionId: listed, rootPath };
  const byCwd = Object.keys(byId).find((id) => {
    const summary = byId[id];
    return summary !== void 0 && summary.origin !== "subagent" && summary.cwd === rootPath;
  });
  return byCwd === void 0 ? void 0 : { sessionId: byCwd, rootPath };
}
function resolveReferenceTarget(ctx, request) {
  const byId = readSessions(ctx);
  if (request.sessionId !== void 0 && request.sessionId !== "") {
    return { sessionId: request.sessionId, rootPath: byId[request.sessionId]?.cwd ?? "" };
  }
  const workspaces = readWorkspaces(ctx);
  if (request.workspaceId !== "") {
    const workspace = workspaces.find((item) => (item.workspaceId ?? item.id) === request.workspaceId);
    if (workspace !== void 0) return targetForWorkspace(workspace, byId);
    const rootPath = request.workspaceId;
    const sessionId = Object.keys(byId).find((id) => {
      const summary = byId[id];
      return summary !== void 0 && summary.origin !== "subagent" && summary.cwd === rootPath;
    });
    return sessionId === void 0 ? void 0 : { sessionId, rootPath };
  }
  const current = readCurrentSession(ctx);
  if (current !== void 0 && byId[current] !== void 0) {
    return { sessionId: current, rootPath: byId[current]?.cwd ?? "" };
  }
  for (const workspace of workspaces) {
    const target = targetForWorkspace(workspace, byId);
    if (target !== void 0) return target;
  }
  const first = Object.keys(byId).find((id) => byId[id]?.origin !== "subagent");
  return first === void 0 ? void 0 : { sessionId: first, rootPath: byId[first]?.cwd ?? "" };
}
function createReferenceFileLister(ctx) {
  return async (request, signal) => {
    const target = resolveReferenceTarget(ctx, request);
    if (target === void 0) return [];
    const remote = readWorkspaceFilesRemote(ctx);
    if (remote === void 0) return [];
    try {
      const query = request.query.replace(/\\/g, "/").trim();
      if (query === "") {
        if (typeof remote.list !== "function") return [];
        const paths = target.rootPath === "" ? ["."] : [target.rootPath, "."];
        let result2;
        for (const path of paths) {
          const attempt = await remote.list(target.sessionId, path, signal);
          if (attempt.ok) {
            result2 = attempt;
            break;
          }
        }
        if (result2 === void 0 || !result2.ok) return [];
        return result2.value.entries.filter((entry) => (entry.type === "file" || entry.type === "directory") && !entry.name.startsWith(".")).slice(0, 50).map((entry) => ({ path: entry.name, kind: entry.type })).sort((left, right) => Number(right.kind === "directory") - Number(left.kind === "directory") || left.path.localeCompare(right.path));
      }
      if (typeof remote.search !== "function") return [];
      const result = await remote.search(target.sessionId, {
        query,
        excludedPaths: [],
        includeHidden: false,
        respectGitignore: true
      }, signal);
      if (!result.ok) return [];
      const seen = /* @__PURE__ */ new Set();
      const options = [];
      for (const match of result.value.matches) {
        if (match.type !== "file" && match.type !== "directory") continue;
        if (match.path === "" || seen.has(match.path)) continue;
        seen.add(match.path);
        options.push({ path: match.path, kind: match.type });
        if (options.length >= 30) break;
      }
      return options;
    } catch {
      return [];
    }
  };
}

// src/client/created-sessions.ts
var CREATED_SESSIONS_STORAGE_KEY = "dsh-automation.schedule-created-sessions";
function parseCreatedSessions(raw) {
  if (raw === null || raw.trim() === "") return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
  const result = {};
  for (const [taskId, sessionId] of Object.entries(parsed)) {
    if (taskId === "" || typeof sessionId !== "string" || sessionId === "") continue;
    result[taskId] = sessionId;
  }
  return result;
}
function serializeCreatedSessions(map) {
  return JSON.stringify(map);
}
function createCreatedSessionRegistry(storage) {
  let map = readInitial(storage);
  function readInitial(source) {
    try {
      return parseCreatedSessions(source?.getItem(CREATED_SESSIONS_STORAGE_KEY) ?? null);
    } catch {
      return {};
    }
  }
  const write = () => {
    try {
      storage?.setItem(CREATED_SESSIONS_STORAGE_KEY, serializeCreatedSessions(map));
    } catch {
    }
  };
  return {
    get: (taskId) => map[taskId],
    remember(taskId, sessionId) {
      if (map[taskId] === sessionId) return;
      map = { ...map, [taskId]: sessionId };
      write();
    },
    retain(taskIds) {
      const keep = new Set(taskIds);
      if (Object.keys(map).every((taskId) => keep.has(taskId))) return;
      map = Object.fromEntries(Object.entries(map).filter(([taskId]) => keep.has(taskId)));
      write();
    }
  };
}

// src/client/protocol.ts
function isTransportError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return /failed to fetch|networkerror|load failed|network request failed/i.test(message);
}

// src/client/schedule-runtime.ts
var ScheduleRequestError = class extends Error {
  code;
  detailsCode;
  constructor(code, message, detailsCode) {
    super(message);
    this.name = "ScheduleRequestError";
    this.code = code;
    this.detailsCode = detailsCode;
  }
};
var HISTORY_PAGE = 20;
var POLL_INTERVAL_MS = 3e4;
function unwrap(result) {
  if (!result.ok) {
    const detailsCode = result.error.details?.code;
    throw new ScheduleRequestError(result.error.code, result.error.message, typeof detailsCode === "string" ? detailsCode : void 0);
  }
  if ("code" in result.value) {
    const miss = result.value;
    throw new ScheduleRequestError(miss.code, miss.code);
  }
  return result.value;
}
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
function scheduleErrorMessage(error, t) {
  if (error instanceof ScheduleRequestError) {
    switch (error.code) {
      case "schedule_execution_pending":
        return t("error.executionPending");
      case "schedule_conflict":
        return t("error.conflict");
      case "schedule_not_found":
        return t("error.taskMissing");
      case "schedule/target-archived":
        return t("error.targetArchived");
      case "schedule/input-invalid":
        return t("error.invalidRule", { message: error.message });
      default:
        return error.message === "" ? t("error.action") : error.message;
    }
  }
  if (isTransportError(error)) return t("error.offline");
  return error instanceof Error && error.message !== "" ? error.message : t("error.action");
}
function createScheduleRuntime(deps) {
  const registry = deps.registry ?? createCreatedSessionRegistry(void 0);
  const listeners2 = /* @__PURE__ */ new Set();
  let state = { phase: "idle" };
  let snapshot;
  let refreshPromise;
  let snapshotEpoch = 0;
  let pollTimer;
  let presets = [];
  let presetsLoaded = false;
  const seenLatest = /* @__PURE__ */ new Map();
  const recordCache = /* @__PURE__ */ new Map();
  const publish = (next) => {
    state = next;
    for (const listener of [...listeners2]) listener();
  };
  const loadPresets = async () => {
    if (deps.presets === void 0 || presetsLoaded) return presets;
    try {
      const result = await deps.presets();
      if (result.ok) {
        presets = result.value.presets;
        presetsLoaded = true;
      }
    } catch {
    }
    return presets;
  };
  const loadHistory = async (entry) => {
    const readPage = async (before) => {
      const result = await deps.schedule.history({ id: entry.id, limit: HISTORY_PAGE, ...before === void 0 ? {} : { before } });
      if (!result.ok) return void 0;
      return result.value;
    };
    const first = await readPage();
    if (first === void 0 || !("records" in first)) return [];
    const records = [...first.records];
    const known = seenLatest.get(entry.id);
    const newest = records[0] === void 0 ? void 0 : String(records[0].messageId);
    if (newest !== void 0) seenLatest.set(entry.id, newest);
    if (known !== void 0 && records.some((record) => String(record.messageId) === known)) return records;
    let page = first;
    while (page.nextBefore !== void 0 && !records.some((record) => String(record.messageId) === known)) {
      const next = await readPage(page.nextBefore);
      if (next === void 0 || !("records" in next)) break;
      records.push(...next.records);
      page = next;
    }
    const merged = /* @__PURE__ */ new Map();
    for (const record of recordCache.get(entry.id) ?? []) merged.set(String(record.messageId), record);
    for (const record of records) merged.set(String(record.messageId), record);
    const all = [...merged.values()].sort((left, right) => Date.parse(right.deliveredAt) - Date.parse(left.deliveredAt));
    recordCache.set(entry.id, all);
    return all;
  };
  const loadSnapshot = async () => {
    const entries = unwrap(await deps.schedule.catalog());
    const histories = await Promise.all(entries.map(async (entry) => loadHistory(entry)));
    const [workspaces, roster] = await Promise.all([Promise.resolve(deps.workspaces()), loadPresets()]);
    const hidden = /* @__PURE__ */ new Set();
    entries.forEach((entry, index) => {
      for (const sessionId of scheduleCreatedSessionIds(entry, histories[index] ?? [], registry)) hidden.add(sessionId);
    });
    registry.retain(entries.map((entry) => entry.id));
    const live = new Set(entries.map((entry) => String(entry.id)));
    for (const taskId of [...recordCache.keys(), ...seenLatest.keys()]) {
      if (!live.has(String(taskId))) {
        recordCache.delete(taskId);
        seenLatest.delete(taskId);
      }
    }
    return {
      workspaces,
      presets: roster,
      defaultPreset: "",
      automations: entries.map((entry) => toAutomation(entry, workspaces)),
      runs: entries.flatMap((entry, index) => (histories[index] ?? []).map((record) => toRun(entry, record))),
      hiddenSessionIds: [...hidden],
      serverNow: (/* @__PURE__ */ new Date()).toISOString()
    };
  };
  const refresh = async () => {
    if (refreshPromise !== void 0) return refreshPromise;
    const requestEpoch = snapshotEpoch;
    const previous = snapshot;
    const refreshedAt = state.refreshedAt;
    publish(previous === void 0 ? { phase: "loading" } : { phase: "loading", snapshot: previous, ...refreshedAt === void 0 ? {} : { refreshedAt } });
    refreshPromise = (async () => {
      try {
        const next = await loadSnapshot();
        if (requestEpoch !== snapshotEpoch) return;
        snapshot = next;
        publish({ phase: "ready", snapshot: next, refreshedAt: Date.now() });
      } catch (error) {
        if (requestEpoch !== snapshotEpoch) return;
        const message = errorMessage(error);
        publish(previous === void 0 ? { phase: "error", error: message } : { phase: "error", snapshot: previous, error: message, ...refreshedAt === void 0 ? {} : { refreshedAt } });
        throw error;
      } finally {
        refreshPromise = void 0;
      }
    })();
    return refreshPromise;
  };
  const settle = async (pending2) => {
    if (pending2 !== void 0) await pending2.catch(() => void 0);
  };
  const mutate = async (operation, patch) => {
    snapshotEpoch += 1;
    try {
      await operation();
    } catch (error) {
      await settle(refreshPromise);
      await refresh().catch(() => void 0);
      throw error;
    }
    if (patch !== void 0 && snapshot !== void 0) {
      snapshot = patch(snapshot);
      publish({ phase: "ready", snapshot, refreshedAt: Date.now() });
    }
    await settle(refreshPromise);
    await refresh().catch(() => void 0);
  };
  const findAutomation = (automationId) => {
    const current = snapshot?.automations.find((item) => item.id === automationId);
    if (current === void 0) throw new ScheduleRequestError("schedule_not_found", "schedule_not_found");
    return current;
  };
  const source = {
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners2.add(listener);
      if (listeners2.size === 1) {
        queueMicrotask(() => {
          if (listeners2.size > 0) void refresh().catch(() => void 0);
        });
        pollTimer = setInterval(() => {
          void refresh().catch(() => void 0);
        }, POLL_INTERVAL_MS);
      }
      return () => {
        listeners2.delete(listener);
        if (listeners2.size === 0 && pollTimer !== void 0) {
          clearInterval(pollTimer);
          pollTimer = void 0;
        }
      };
    }
  };
  return {
    source,
    refresh,
    async createAutomation(input) {
      await mutate(() => deps.schedule.create(buildCreateRequest(input, /* @__PURE__ */ new Date())).then(unwrap));
    },
    async updateAutomation(automationId, input) {
      const current = findAutomation(automationId);
      const patch = buildUpdatePatch(current, input, /* @__PURE__ */ new Date());
      if (patchIsEmpty(patch)) return;
      await mutate(
        () => deps.schedule.edit({
          id: automationId,
          action: "update",
          patch,
          expectedUpdatedAt: current.updatedAt ?? null
        }).then(unwrap),
        (currentSnapshot) => ({
          ...currentSnapshot,
          automations: currentSnapshot.automations.map((item) => item.id === automationId ? { ...item, name: input.name, prompt: input.prompt, schedule: input.schedule } : item)
        })
      );
    },
    async mutateAutomation(automationId, mutation) {
      const id = automationId;
      if (mutation === "delete") {
        await mutate(
          () => deps.schedule.edit({ id, action: "delete" }).then(unwrap),
          (currentSnapshot) => ({
            ...currentSnapshot,
            automations: currentSnapshot.automations.filter((item) => item.id !== automationId),
            runs: currentSnapshot.runs.filter((run) => run.automationId !== automationId)
          })
        );
        return;
      }
      await mutate(
        () => deps.schedule.edit({ id, action: "update", patch: { active: mutation === "resume" } }).then(unwrap),
        (currentSnapshot) => ({
          ...currentSnapshot,
          automations: currentSnapshot.automations.map((item) => item.id === automationId ? { ...item, status: mutation === "resume" ? "active" : "paused" } : item)
        })
      );
    },
    async runNow(automationId) {
      await mutate(() => deps.schedule.run({ id: automationId }).then(unwrap));
    }
  };
}

// src/client/icons.tsx
var import_jsx_runtime = require("react/jsx-runtime");
function IconFrame({ children, ...props }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", ...props, children });
}
function PlusIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconFrame, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 5v14M5 12h14" }) });
}
function RefreshIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(IconFrame, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M19 7v5h-5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M18.1 15.5A7.5 7.5 0 1 1 19 12" })
  ] });
}
function PlayIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { viewBox: "0 0 16 16", width: 16, height: 16, fill: "none", xmlns: "http://www.w3.org/2000/svg", "aria-hidden": "true", ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4.6 3.4 11.7 8l-7.1 4.6V3.4Z", fill: "currentColor", stroke: "currentColor", strokeWidth: "1.6", strokeLinejoin: "round" }) });
}
function PauseIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconFrame, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9 7v10M15 7v10" }) });
}
function TrashIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FillIcon, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M14.478 4.841 14.214 10.115c-.104 2.072-.147 2.896-.827 3.846a3.53 3.53 0 0 1-1.044.993c-.519.333-1.101.478-1.784.546-.671.067-1.509.066-2.559.066s-1.887.001-2.558-.066c-.683-.068-1.266-.213-1.784-.546a3.53 3.53 0 0 1-1.044-.993c-.681-.95-.724-1.774-.828-3.846L1.522 4.841l1.368-.068.263 5.273c.109 2.176.171 2.556.573 3.117a2.16 2.16 0 0 0 .673.64c.263.169.603.277 1.179.334.587.059 1.345.06 2.422.06s1.834-.001 2.422-.06c.575-.057.916-.165 1.179-.335.262-.168.49-.386.672-.64.402-.56.464-.94.573-3.116l.263-5.273 1.369.068ZM5.43 6.228h1.37v5.163H5.43V6.228Zm3.77 0h1.37v5.163H9.2V6.228ZM8.536.434c.644 0 1.116-.007 1.56.137.14.045.276.101.406.168.416.212.745.552 1.2 1.007l.796.795h2.876v1.37H.626V2.541h2.876l.796-.795c.456-.455.784-.795 1.2-1.007.13-.067.266-.123.405-.168C6.348.427 6.82.434 7.464.434h1.072Zm-1.072 1.37c-.732 0-.948.008-1.138.07a2.2 2.2 0 0 0-.206.085c-.156.08-.296.204-.678.583h5.117c-.382-.379-.522-.503-.679-.583a2.2 2.2 0 0 0-.205-.085c-.191-.062-.406-.07-1.138-.07H7.464Z" }) });
}
function MoreIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(IconFrame, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "6", cy: "12", r: "1.2", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "1.2", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "18", cy: "12", r: "1.2", fill: "currentColor" })
  ] });
}
function InfoIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(IconFrame, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "8.25" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 10.4V16" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 7.6h.01" })
  ] });
}
function ClockIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(IconFrame, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "8.25" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 7.6v4.6l3 1.8" })
  ] });
}
function ChatIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconFrame, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5.5 6.5h13v9.2H9.2L5.5 18.8V6.5Z" }) });
}
function FolderIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconFrame, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 7.2h6.1l1.7 1.8H20V18H4V7.2Z" }) });
}
function FillIcon({ children, width = 16, height = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { viewBox: "0 0 16 16", width, height, fill: "none", xmlns: "http://www.w3.org/2000/svg", "aria-hidden": "true", children });
}
function CloseOutlineIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(FillIcon, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M14.1168 13.197L13.197 14.1167L1.8833 2.80303L2.80309 1.88324L14.1168 13.197Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M13.197 1.88326L14.1168 2.80305L2.80309 14.1168L1.8833 13.197L13.197 1.88326Z" })
  ] });
}
function CheckOutlineIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FillIcon, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M15.0498 3.92579L8.49512 12.3818C8.25774 12.6881 8.04517 12.9645 7.84668 13.1689C7.63957 13.3823 7.38732 13.5841 7.04492 13.6719C6.86373 13.7183 6.6757 13.7346 6.48926 13.7197C6.13666 13.6915 5.8528 13.5355 5.6123 13.3604C5.38201 13.1926 5.12573 12.9567 4.83984 12.6953L1.03125 9.21289L1.96875 8.1875L5.77734 11.6699C6.08684 11.9529 6.27773 12.1249 6.43066 12.2363C6.50183 12.2882 6.54699 12.3135 6.57324 12.3252C6.58525 12.3305 6.59269 12.3322 6.5957 12.333C6.59802 12.3336 6.59961 12.334 6.59961 12.334C6.63317 12.3367 6.66758 12.3335 6.7002 12.3252C6.7002 12.3252 6.70211 12.3251 6.7041 12.3242C6.70698 12.3229 6.71348 12.319 6.72461 12.3115C6.74849 12.2956 6.78843 12.2642 6.84961 12.2012C6.98138 12.0654 7.13957 11.8628 7.39648 11.5313L13.9502 3.07422L15.0498 3.92579Z" }) });
}
function SearchOutlineIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(FillIcon, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M11.894845 6.647401C11.894845 3.725463 9.534486 1.356779 6.623219 1.35657C3.711786 1.35657 1.351635 3.725338 1.351635 6.647401C1.351843 9.569296 3.711911 11.938273 6.623219 11.938273C9.534361 11.938064 11.894637 9.569171 11.894845 6.647401ZM13.245462 6.647401C13.245254 10.317935 10.280401 13.293613 6.623219 13.293821C2.965871 13.293821 0.000204 10.31806 0 6.647401C0 2.976574 2.965746 0 6.623219 0C10.280526 0.000205 13.245462 2.9767 13.245462 6.647401Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M16.000417 15.041079L15.044449 16.000433L11.530434 12.473588L12.486298 11.514234L16.000417 15.041079Z" })
  ] });
}
function SlidersIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FillIcon, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M2.2 3.4h6.05a1.85 1.85 0 0 0 3.5 0H13.8v1.3H11.75a1.85 1.85 0 0 0-3.5 0H2.2V3.4Zm8.6 1.15A.75.75 0 1 1 10.05 4.55.75.75 0 0 1 10.8 4.55ZM2.2 7.35h2.35a1.85 1.85 0 0 0 3.5 0H13.8v1.3H8.05a1.85 1.85 0 0 0-3.5 0H2.2V7.35Zm4.1 1.15A.75.75 0 1 1 5.55 8.5a.75.75 0 0 1 .75-.75ZM2.2 11.3h7.35a1.85 1.85 0 0 0 3.5 0H13.8v1.3h-.75a1.85 1.85 0 0 0-3.5 0H2.2v-1.3Zm9.9 1.15a.75.75 0 1 1-.75-.75.75.75 0 0 1 .75.75Z" }) });
}
function FolderClosedIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FillIcon, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", transform: "translate(1.5 2.429)", d: "M5.05582 0.518756L4.50669 0.86654L5.05582 0.518756ZM13 9.4837L13.65 9.4837L13.65 3.53962L13 3.53962L12.35 3.53962L12.35 9.4837L13 9.4837ZM11.3264 1.86603L11.3264 1.21603L6.52313 1.21603L6.52313 1.86603L6.52313 2.51603L11.3264 2.51603L11.3264 1.86603ZM5.58054 1.34727L6.12968 0.999489L5.60495 0.170972L5.05582 0.518756L4.50669 0.86654L5.03141 1.69506L5.58054 1.34727ZM4.11323 1.23058e-13L4.11323 -0.65L1.67359 -0.65L1.67359 5.00699e-14L1.67359 0.65L4.11323 0.65L4.11323 1.23058e-13ZM0 1.67359L-0.65 1.67359L-0.65 9.4837L0 9.4837L0.65 9.4837L0.65 1.67359L0 1.67359ZM11.3264 11.1573L11.3264 10.5073L1.67359 10.5073L1.67359 11.1573L1.67359 11.8073L11.3264 11.8073L11.3264 11.1573ZM0 9.4837L-0.65 9.4837C-0.65 10.767 0.390308 11.8073 1.67359 11.8073L1.67359 11.1573L1.67359 10.5073C1.10828 10.5073 0.65 10.049 0.65 9.4837L0 9.4837ZM1.67359 5.00699e-14L1.67359 -0.65C0.390307 -0.65 -0.65 0.390309 -0.65 1.67359L0 1.67359L0.65 1.67359C0.65 1.10828 1.10828 0.65 1.67359 0.65L1.67359 5.00699e-14ZM5.05582 0.518756L5.60495 0.170972C5.28121 -0.340193 4.71829 -0.65 4.11323 -0.65L4.11323 1.23058e-13L4.11323 0.65C4.27282 0.65 4.4213 0.731715 4.50669 0.86654L5.05582 0.518756ZM6.52313 1.86603L6.52313 1.21603C6.36354 1.21603 6.21507 1.13431 6.12968 0.999489L5.58054 1.34727L5.03141 1.69506C5.35515 2.20622 5.91808 2.51603 6.52313 2.51603L6.52313 1.86603ZM13 3.53962L13.65 3.53962C13.65 2.25634 12.6097 1.21603 11.3264 1.21603L11.3264 1.86603L11.3264 2.51603C11.8917 2.51603 12.35 2.97431 12.35 3.53962L13 3.53962ZM13 9.4837L12.35 9.4837C12.35 10.049 11.8917 10.5073 11.3264 10.5073L11.3264 11.1573L11.3264 11.8073C12.6097 11.8073 13.65 10.767 13.65 9.4837L13 9.4837Z" }) });
}
function FolderOpenIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(FillIcon, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M5.19629 1.57104C5.81144 1.5711 6.38623 1.8786 6.72754 2.39038L7.19922 3.09839C7.28454 3.22635 7.42824 3.30344 7.58203 3.30347H12.1699C13.5039 3.30348 14.5859 4.38548 14.5859 5.71948V6.62671C15.2694 7.02689 15.6605 7.85012 15.4385 8.68726L14.3848 12.658C14.1037 13.7164 13.1449 14.4527 12.0498 14.4529H2.91699C1.51651 14.4529 0.451662 13.2814 0.501954 11.9519V3.98706C0.501954 2.65305 1.58396 1.57104 2.91797 1.57104H5.19629ZM3.7793 7.75562C3.30994 7.75562 2.89883 8.07153 2.77832 8.52515L1.91602 11.7722C1.74167 12.4291 2.23734 13.073 2.91699 13.073H12.0498C12.5191 13.0728 12.9304 12.757 13.0508 12.3035L14.1045 8.33374C14.1819 8.04202 13.9619 7.756 13.6602 7.75562H3.7793ZM2.91797 2.9519C2.34625 2.9519 1.88281 3.41534 1.88281 3.98706V7.2937C2.33068 6.7269 3.02249 6.37476 3.7793 6.37476H13.2051V5.71948C13.2051 5.14777 12.7416 4.68434 12.1699 4.68433H7.58203C6.96675 4.6843 6.39209 4.37595 6.05078 3.86401L5.5791 3.15601C5.49379 3.02821 5.34995 2.95196 5.19629 2.9519H2.91797Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", opacity: "0.2", d: "M13.6602 7.75525C13.9618 7.7556 14.1815 8.04179 14.1045 8.33337L13.0508 12.3031C12.9304 12.7567 12.5191 13.0725 12.0498 13.0726H2.91701C2.23744 13.0725 1.7417 12.4287 1.91603 11.7719L2.77834 8.52478C2.89898 8.07146 3.31018 7.75532 3.77931 7.75525H13.6602ZM5.1963 2.95154C5.34985 2.95159 5.49377 3.02803 5.57912 3.15564L6.0508 3.86365C6.39205 4.37553 6.96685 4.68385 7.58205 4.68396H12.1699C12.7416 4.68396 13.2049 5.14754 13.2051 5.71912V6.37439H3.77931C3.02267 6.37444 2.33067 6.72671 1.88283 7.29333V3.98669C1.88299 3.4152 2.34649 2.95168 2.91798 2.95154H5.1963Z" })
  ] });
}
function PlayOutlineIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(FillIcon, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M14.1446 8C14.1446 4.6062 11.3938 1.85539 8 1.85539C4.6062 1.85539 1.85539 4.6062 1.85539 8C1.85539 11.3938 4.6062 14.1446 8 14.1446C11.3938 14.1446 14.1446 11.3938 14.1446 8ZM15.511 8C15.511 12.148 12.148 15.511 8 15.511C3.85202 15.511 0.489014 12.148 0.489014 8C0.489014 3.85202 3.85202 0.489014 8 0.489014C12.148 0.489014 15.511 3.85202 15.511 8Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M10.5617 8.42578C10.852 8.21614 10.852 7.78386 10.5617 7.57422L7.25708 5.18751C6.90974 4.93666 6.42436 5.18484 6.42436 5.61329V10.3867C6.42436 10.8152 6.90974 11.0633 7.25708 10.8125L10.5617 8.42578Z" })
  ] });
}
function ChevronIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { viewBox: "0 0 14 14", width: props.width || 14, height: props.height || 14, fill: "none", xmlns: "http://www.w3.org/2000/svg", "aria-hidden": "true", ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M4.25 2.828v8.344c0 .49.592.735.939.389l4.172-4.172a.55.55 0 0 0 0-.778L5.189 2.439c-.347-.347-.939-.101-.939.389Z" }) });
}
function EllipsisIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(FillIcon, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M4.55146 8.00001C4.55146 8.63513 4.03659 9.15001 3.40146 9.15001C2.76634 9.15001 2.25146 8.63513 2.25146 8.00001C2.25146 7.36488 2.76634 6.85001 3.40146 6.85001C4.03659 6.85001 4.55146 7.36488 4.55146 8.00001Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M9.1476 8.00001C9.1476 8.63513 8.63273 9.15001 7.9976 9.15001C7.36248 9.15001 6.8476 8.63513 6.8476 8.00001C6.8476 7.36488 7.36248 6.85001 7.9976 6.85001C8.63273 6.85001 9.1476 7.36488 9.1476 8.00001Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M13.7486 8.00001C13.7486 8.63513 13.2338 9.15001 12.5986 9.15001C11.9635 9.15001 11.4486 8.63513 11.4486 8.00001C11.4486 7.36488 11.9635 6.85001 12.5986 6.85001C13.2338 6.85001 13.7486 7.36488 13.7486 8.00001Z" })
  ] });
}
function PencilIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FillIcon, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M9.941 1.349a2.54 2.54 0 0 1 2.473 0c.292.171.555.442.897.784.341.341.612.604.783.896a2.54 2.54 0 0 1 0 2.473c-.171.292-.442.555-.784.896L6.659 13.05c-.378.378-.652.661-.994.86-.341.199-.722.298-1.238.44l-1.183.326c-.469.13-.899.25-1.243.292-.349.043-.821.033-1.19-.336-.369-.369-.379-.841-.336-1.19.042-.344.163-.774.292-1.243l.326-1.183c.143-.516.242-.897.44-1.238.199-.342.482-.615.86-.994l6.652-6.651c.341-.342.604-.613.896-.784Zm1.759 1.222a1.16 1.16 0 0 0-1.045 0c-.095.056-.206.158-.61.562L9.456 3.721l2.265 2.265.589-.588c.404-.403.507-.515.562-.61a1.16 1.16 0 0 0 0-1.045c-.056-.095-.158-.206-.562-.61-.404-.404-.515-.507-.61-.562ZM3.394 9.784c-.429.429-.551.56-.637.706-.085.147-.138.318-.3.903l-.326 1.183c-.129.468-.209.766-.242.978.212-.033.51-.112.979-.241l1.183-.327c.585-.161.756-.214.902-.3.147-.085.277-.208.706-.636l5.062-5.063-2.265-2.265-5.062 5.062Z" }) });
}
function BranchIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FillIcon, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", fillRule: "evenodd", clipRule: "evenodd", d: "M13.076 1.372c1.008 0 1.826.819 1.826 1.827s-.818 1.826-1.826 1.826c-.78 0-1.444-.488-1.706-1.175H4.355c.439.415.804.915 1.062 1.485l1.69 3.733a4.83 4.83 0 0 0 4.312 2.97c.29-.626.923-1.061 1.658-1.061 1.008 0 1.826.818 1.826 1.826s-.818 1.826-1.826 1.826c-.823 0-1.519-.545-1.747-1.293a6.34 6.34 0 0 1-5.406-3.731L4.232 5.871A3.83 3.83 0 0 0 1.098 3.85V2.549h10.272c.263-.687.927-1.177 1.706-1.177Zm0 10.904a.525.525 0 1 0 0 1.052.525.525 0 0 0 0-1.052Zm0-9.603a.526.526 0 1 0 0 1.053.526.526 0 0 0 0-1.053Z" }) });
}
function PresetIcon({ width = 16, height = 16, ...props }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { viewBox: "0 0 16 16", width, height, fill: "none", xmlns: "http://www.w3.org/2000/svg", "aria-hidden": "true", ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("mask", { id: "dsh-agent-preset-16", maskUnits: "userSpaceOnUse", x: "0", y: "0", width: "16", height: "16", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { width: "16", height: "16", fill: "white" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "7.9995", cy: "3.28319", r: "1.712", fill: "black" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "3.51122", cy: "11.3855", r: "1.712", fill: "black" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12.4878", cy: "11.3855", r: "1.712", fill: "black" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { mask: "url(#dsh-agent-preset-16)", d: "M12.2881 11.0425C12.6002 11.3723 13.0413 11.5786 13.5312 11.5786L13.5342 11.5776C13.1476 12.3233 12.6119 12.9785 11.9639 13.5005C10.9327 14.3309 9.6199 14.8286 8.19336 14.8286C7.29864 14.8285 6.45056 14.6313 5.6875 14.2808C6.08309 14.0281 6.36707 13.6189 6.45215 13.1392C6.99022 13.3561 7.57767 13.476 8.19336 13.4761C9.30019 13.4761 10.3157 13.0915 11.1152 12.4478C11.5935 12.0626 11.9924 11.5848 12.2881 11.0425ZM4.14746 4.36475C4.25569 4.83228 4.55488 5.2247 4.95898 5.4585C4.07956 6.30639 3.53144 7.49605 3.53125 8.81396C3.53125 9.69534 3.77613 10.5202 4.20117 11.2231C3.74959 11.3817 3.38395 11.7232 3.19531 12.1597C2.5541 11.2032 2.17969 10.052 2.17969 8.81396C2.17989 7.05087 2.93868 5.4646 4.14746 4.36475ZM8.19336 2.80029C8.85717 2.80029 9.49784 2.90834 10.0967 3.10791C12.3237 3.85044 13.9725 5.86061 14.1846 8.28369C13.9832 8.20048 13.7627 8.15382 13.5312 8.15381C13.2802 8.15381 13.042 8.20907 12.8271 8.30615C12.6281 6.47264 11.3666 4.95616 9.66895 4.39014C9.2063 4.236 8.70989 4.15186 8.19336 4.15186C7.96112 4.15189 7.7329 4.16981 7.50977 4.20264C7.51947 4.12886 7.52637 4.05348 7.52637 3.97705C7.52628 3.56604 7.3811 3.18914 7.13965 2.89404C7.48183 2.83352 7.83381 2.80033 8.19336 2.80029Z", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9.1123 3.28271C9.11205 2.66858 8.61322 2.17041 7.99902 2.17041C7.38504 2.17067 6.88697 2.66874 6.88672 3.28271C6.88672 3.89691 7.38489 4.39574 7.99902 4.396C8.61338 4.396 9.1123 3.89707 9.1123 3.28271ZM10.3115 3.28271C10.3115 4.55981 9.27612 5.59521 7.99902 5.59521C6.72214 5.59496 5.6875 4.55965 5.6875 3.28271C5.68776 2.00599 6.7223 0.971447 7.99902 0.971191C9.27596 0.971191 10.3113 2.00584 10.3115 3.28271Z", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4.62402 11.385C4.62377 10.7709 4.12494 10.2727 3.51074 10.2727C2.89676 10.273 2.39869 10.771 2.39844 11.385C2.39844 11.9992 2.89661 12.498 3.51074 12.4983C4.1251 12.4983 4.62402 11.9994 4.62402 11.385ZM5.82324 11.385C5.82324 12.6621 4.78784 13.6975 3.51074 13.6975C2.23386 13.6973 1.19922 12.6619 1.19922 11.385C1.19947 10.1083 2.23402 9.07374 3.51074 9.07349C4.78768 9.07349 5.82299 10.1081 5.82324 11.385Z", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M13.6006 11.385C13.6003 10.7709 13.1015 10.2727 12.4873 10.2727C11.8733 10.2727 11.3753 10.771 11.375 11.385C11.375 11.9992 11.8732 12.498 12.4873 12.4983C13.1017 12.4983 13.6006 11.9994 13.6006 11.385ZM14.7998 11.385C14.7998 12.6621 13.7644 13.6975 12.4873 13.6975C11.2104 13.6975 10.1758 12.6619 10.1758 11.385C10.176 10.1083 11.2106 9.07374 12.4873 9.07349C13.7642 9.07349 14.7995 10.1081 14.7998 11.385Z", fill: "currentColor" })
  ] });
}
function ArchiveIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { viewBox: "0 0 20 20", width: props.width || 16, height: props.height || 16, fill: "none", xmlns: "http://www.w3.org/2000/svg", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", fillRule: "evenodd", clipRule: "evenodd", d: "M15.866 2.06a2.526 2.526 0 0 1 2.525 2.525v.902c0 .54-.172 1.04-.461 1.45l.009.085v5.866c0 .746 0 1.35-.039 1.837-.035.434-.106.825-.262 1.189l-.072.154a3.03 3.03 0 0 1-1.262 1.366l-.236.132c-.408.208-.848.294-1.344.334-.488.04-1.091.04-1.837.04H7.111c-.746 0-1.35 0-1.837-.04-.434-.035-.825-.105-1.189-.261l-.154-.073a3.03 3.03 0 0 1-1.366-1.262l-.132-.235a2.53 2.53 0 0 1-.335-1.344c-.04-.487-.039-1.091-.039-1.837V7.022c0-.029.005-.057.008-.086A2.48 2.48 0 0 1 1.609 5.487v-.902A2.526 2.526 0 0 1 4.134 2.06h11.732Zm.632 5.87a2.48 2.48 0 0 1-.632.083H4.134a2.48 2.48 0 0 1-.634-.083v4.959c0 .77 0 1.304.034 1.72.034.406.095.635.182.806l.076.137c.191.311.465.565.792.731l.141.061c.156.055.361.096.666.121.415.034.95.035 1.72.035h5.775c.77 0 1.305 0 1.72-.035.407-.033.636-.095.807-.182l.138-.077c.311-.191.565-.464.731-.791l.06-.142c.056-.155.097-.36.122-.665.034-.415.034-.95.034-1.72V7.93ZM4.134 3.5a1.086 1.086 0 0 0-1.085 1.085v.902c0 .599.486 1.085 1.085 1.085h11.732c.599 0 1.085-.486 1.085-1.085v-.902A1.086 1.086 0 0 0 15.866 3.5H4.134Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { fill: "currentColor", d: "M12.796 12.566v-1.483H7.205v1.483h5.591Z" })
  ] });
}
function pinSpinnerAnimations(element) {
  if (element === null) return;
  for (const animation of element.getAnimations?.({ subtree: true }) ?? []) animation.startTime = 0;
}
function RunningStateDot() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "svg",
    {
      className: "dsh-st-run-dot",
      ref: pinSpinnerAnimations,
      "data-state": "ongoing",
      width: 14,
      height: 14,
      viewBox: "0 0 24 24",
      "aria-hidden": "true",
      children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", { className: "dsh-st-run-motion", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { className: "dsh-st-run-track", cx: "12", cy: "12", r: "9.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { className: "dsh-st-run-arc", cx: "12", cy: "12", r: "9.5" })
      ] })
    }
  );
}

// src/client/menu.tsx
var import_react = require("react");
var import_react_dom = require("react-dom");
var import_jsx_runtime2 = require("react/jsx-runtime");
var MenuHostContext = (0, import_react.createContext)(null);
function useMenuOpen() {
  const [open, setOpen] = (0, import_react.useState)(false);
  const root = (0, import_react.useRef)(null);
  const menu = (0, import_react.useRef)(null);
  (0, import_react.useEffect)(() => {
    if (!open) return;
    const close = (event) => {
      const target = event.target;
      if (root.current !== null && root.current.contains(target)) return;
      if (menu.current !== null && menu.current.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => {
      document.removeEventListener("mousedown", close);
    };
  }, [open]);
  return { open, setOpen, root, menu };
}
function flyoutStyle(anchor, host, up, end) {
  const box = anchor.getBoundingClientRect();
  const frame = host.getBoundingClientRect();
  const gap = 6;
  return {
    position: "absolute",
    zIndex: 1200,
    top: up === true ? "auto" : `${box.bottom - frame.top + gap}px`,
    bottom: up === true ? `${frame.bottom - box.top + gap}px` : "auto",
    left: end === true ? "auto" : `${box.left - frame.left}px`,
    right: end === true ? `${frame.right - box.right}px` : "auto"
  };
}
function MenuPopup({
  open,
  anchor,
  menuRef,
  up,
  end,
  className,
  ariaLabel,
  children,
  onClick
}) {
  const host = (0, import_react.useContext)(MenuHostContext);
  const [style, setStyle] = (0, import_react.useState)({});
  (0, import_react.useLayoutEffect)(() => {
    if (!open || anchor.current === null || host === null) return;
    const update = () => {
      if (anchor.current !== null) setStyle(flyoutStyle(anchor.current, host, up, end));
    };
    update();
    window.addEventListener("resize", update);
    document.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("scroll", update, true);
    };
  }, [open, anchor, host, up, end]);
  if (!open) return null;
  const node = /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
    "div",
    {
      ref: menuRef,
      className: `${className}${host !== null ? " is-float" : ""}`,
      role: "menu",
      "aria-label": ariaLabel,
      style: host !== null ? style : void 0,
      onMouseDown: (event) => event.stopPropagation(),
      onClick: (event) => {
        event.stopPropagation();
        onClick?.();
      },
      children
    }
  );
  if (host !== null) return (0, import_react_dom.createPortal)(node, host);
  return node;
}
function MenuHostProvider({
  host,
  children
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(MenuHostContext.Provider, { value: host, children });
}
function MenuRow({
  icon,
  label,
  hint,
  active,
  chevron,
  kv,
  onClick
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: `dsh-st-menu-row${active === true ? " is-on" : ""}${kv === true ? " is-kv" : ""}`, onClick, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "dsh-st-menu-row-main", children: [
      icon,
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: label })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "dsh-st-menu-row-side", children: [
      hint,
      active === true && chevron !== true && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("i", { className: "dsh-st-tick" }),
      chevron === true && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("i", { className: "dsh-st-next" })
    ] })
  ] });
}
function MenuSelect({
  value,
  options,
  onChange,
  wide,
  pill,
  up,
  icon
}) {
  const menu = useMenuOpen();
  const current = options.find((item) => item.value === value)?.label ?? value;
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: `dsh-st-select${wide === true ? " is-wide" : ""}${pill === true ? " is-pill" : ""}${menu.open ? " is-open" : ""}`, ref: menu.root, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "button",
      {
        type: "button",
        className: "dsh-st-select-btn",
        onMouseDown: (event) => event.stopPropagation(),
        onClick: () => menu.setOpen((value2) => !value2),
        children: [
          icon,
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: current }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("em", {})
        ]
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      MenuPopup,
      {
        open: menu.open,
        anchor: menu.root,
        menuRef: menu.menu,
        up,
        end: up,
        className: `dsh-st-select-menu${pill === true ? " is-composer" : ""}${up === true ? " is-up" : ""}${up === true ? " is-end" : ""}`,
        children: options.map((item) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          MenuRow,
          {
            icon: item.icon,
            label: item.label,
            active: item.value === value,
            onClick: () => {
              onChange(item.value);
              menu.setOpen(false);
            }
          },
          item.value
        ))
      }
    )
  ] });
}
function MenuPanel({
  label,
  children,
  ghost,
  up,
  persist
}) {
  const menu = useMenuOpen();
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: `dsh-st-select${ghost === true ? " is-pill" : ""}${menu.open ? " is-open" : ""}`, ref: menu.root, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "button",
      {
        type: "button",
        className: "dsh-st-chip-btn",
        onMouseDown: (event) => event.stopPropagation(),
        onClick: () => menu.setOpen((value) => !value),
        children: [
          label,
          ghost === true && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("em", {})
        ]
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      MenuPopup,
      {
        open: menu.open,
        anchor: menu.root,
        menuRef: menu.menu,
        up,
        className: `dsh-st-select-menu is-composer${up === true ? " is-up" : ""}`,
        onClick: () => {
          if (persist !== true) menu.setOpen(false);
        },
        children
      }
    )
  ] });
}

// src/client/create-modal.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
var KINDS = ["once", "interval", "hourly", "daily", "weekly", "monthly", "custom", "raw"];
var HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"));
var MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));
var looksLikePath2 = (value) => value.startsWith("/") || /^[A-Za-z]:[\\/]/.test(value);
function CreateModal({
  t,
  busy,
  workspaces,
  presets,
  original,
  draft,
  editing,
  onClose,
  onSubmit,
  sessions: sessionsProp,
  listFiles
}) {
  const [form, setForm] = (0, import_react2.useState)(() => ({ ...defaultFormState(/* @__PURE__ */ new Date(), workspaces), ...draft }));
  const [validationError, setValidationError] = (0, import_react2.useState)();
  const [fileReferences, setFileReferences] = (0, import_react2.useState)([]);
  const update = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setValidationError(void 0);
  };
  (0, import_react2.useEffect)(() => {
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      if (document.querySelector(".dsh-st-mask .dsh-st-select-menu") !== null) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);
  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      await onSubmit(form);
    } catch (caught) {
      setValidationError(caught instanceof AutomationFormError ? t(caught.key) : scheduleErrorMessage(caught, t));
    }
  };
  const datePart = form.onceAt.slice(0, 10);
  const timePart = form.onceAt.slice(11, 16) || "09:00";
  const today = localDateValue(/* @__PURE__ */ new Date());
  const minOnceTime = datePart === today ? localTimeValue(/* @__PURE__ */ new Date()) : void 0;
  const [menuHost, setMenuHost] = (0, import_react2.useState)(null);
  const workspace = workspaces.find((item) => item.id === form.workspaceId);
  const promptRef = (0, import_react2.useRef)(null);
  const caretRef = (0, import_react2.useRef)(0);
  const rememberCaret = () => {
    const el = promptRef.current;
    if (el !== null) caretRef.current = el.selectionStart;
  };
  const mention = activeMentionToken(form.prompt, caretRef.current);
  const preferredSessionId = form.targetKind === "session" && original?.targetKind === "session" ? original.targetSessionId : void 0;
  (0, import_react2.useEffect)(() => {
    if (mention === null || listFiles === void 0) {
      setFileReferences([]);
      return;
    }
    const controller = new AbortController();
    let active = true;
    void listFiles({
      workspaceId: form.workspaceId,
      query: mention.query,
      ...preferredSessionId === void 0 ? {} : { sessionId: preferredSessionId }
    }, controller.signal).then((items) => {
      if (active) setFileReferences(items);
    }).catch(() => {
      if (active) setFileReferences([]);
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [mention?.query, form.workspaceId, form.targetKind, preferredSessionId, listFiles]);
  const references = mention === null ? [] : [
    ...fileReferences.slice(0, 30).map((item) => ({
      key: `file:${item.kind}:${item.path}`,
      path: item.path,
      directory: item.kind === "directory"
    })),
    ...(sessionsProp ?? []).filter((item) => `${item.title ?? ""} ${item.id}`.toLowerCase().includes(mention.query.toLowerCase())).slice(0, 20).map((item) => ({
      key: `session:${item.id}`,
      path: item.title ?? item.id,
      sessionId: item.id,
      ...item.title === void 0 ? {} : { title: item.title }
    }))
  ];
  const insertReference = (item) => {
    if (mention === null) return;
    const label = item.sessionId === void 0 ? formatFileReference(item.path, item.directory === true ? "directory" : "file", mention.quoted) : `@[${item.title ?? item.sessionId}](dsh-session:${encodeURIComponent(item.sessionId)})`;
    if (label === void 0) return;
    const next = form.prompt.slice(0, mention.start) + label + form.prompt.slice(caretRef.current);
    const caret = mention.start + label.length;
    update({ prompt: next });
    queueMicrotask(() => {
      const el = promptRef.current;
      if (el !== null) {
        el.focus();
        el.setSelectionRange(caret, caret);
        caretRef.current = caret;
      }
    });
    setFileReferences([]);
  };
  const targetOptions = [
    { value: "new", label: t("form.target.new") },
    { value: "new_once", label: t("form.target.newOnce") },
    ...original?.targetKind === "session" ? [{ value: "session", label: t("form.target.session") }] : []
  ];
  const sessionTarget = form.targetKind === "session";
  const workspaceOptions = looksLikePath2(form.workspaceId) && workspace === void 0 ? [...workspaces, { id: form.workspaceId, title: form.workspaceId, path: form.workspaceId }] : workspaces;
  const presetOptions = [
    { value: "", label: t("form.presetDefault") },
    ...presets.filter((option) => option.broken === void 0).map((option) => ({ value: option.id, label: option.name ?? option.id }))
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "dsh-st-mask", role: "presentation", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(MenuHostProvider, { host: menuHost, children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("form", { className: "dsh-st-modal", onClick: (event) => event.stopPropagation(), onSubmit: handleSubmit, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "dsh-st-modal-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h2", { children: editing === true ? t("modal.edit") : t("modal.title") }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: t("form.subtitle") })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "dsh-st-icon", onClick: onClose, "aria-label": t("form.cancel"), children: "\xD7" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "dsh-st-field", children: [
        t("form.name"),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { value: form.name, placeholder: t("form.namePlaceholder"), maxLength: 120, onChange: (event) => update({ name: event.target.value }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "dsh-st-field", children: [
        t("form.planTime"),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "dsh-st-inline", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            MenuSelect,
            {
              value: form.scheduleKind,
              options: KINDS.map((kind) => ({ value: kind, label: t(`form.${kind}`) })),
              onChange: (value) => update({ scheduleKind: value })
            }
          ),
          form.scheduleKind === "once" && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { type: "date", min: today, value: datePart, onChange: (event) => update({ onceAt: clampOnceAt(`${event.target.value}T${timePart}`) }) }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(TimeSelect, { value: timePart, ...minOnceTime === void 0 ? {} : { minTime: minOnceTime }, onChange: (value) => update({ onceAt: clampOnceAt(`${datePart}T${value}`) }) })
          ] }),
          form.scheduleKind === "interval" && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { className: "is-narrow", type: "number", min: 1, value: form.everyMinutes, onChange: (event) => update({ everyMinutes: event.target.value }) }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "dsh-st-suffix", children: t("form.minutesShort") })
          ] }),
          form.scheduleKind === "hourly" && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(MenuSelect, { value: form.hourlyMinute, options: MINUTES.map((item) => ({ value: item, label: item })), onChange: (value) => update({ hourlyMinute: value }) }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "dsh-st-suffix", children: t("form.minutesShort") })
          ] }),
          (form.scheduleKind === "daily" || form.scheduleKind === "weekly") && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(TimeSelect, { value: form.time, onChange: (value) => update({ time: value }) }),
          form.scheduleKind === "monthly" && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              MenuSelect,
              {
                value: form.monthDay,
                options: Array.from({ length: 31 }, (_, index) => {
                  const day = String(index + 1);
                  return { value: day, label: t("form.monthDay", { day }) };
                }),
                onChange: (value) => update({ monthDay: value })
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(TimeSelect, { value: form.time, onChange: (value) => update({ time: value }) })
          ] }),
          form.scheduleKind === "custom" && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { className: "is-narrow", type: "number", min: 1, max: 3650, value: form.customDays, onChange: (event) => update({ customDays: event.target.value }) }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "dsh-st-suffix", children: t("form.daysShort") }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(TimeSelect, { value: form.time, onChange: (value) => update({ time: value }) })
          ] })
        ] }),
        form.scheduleKind === "raw" && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "textarea",
            {
              className: "dsh-st-raw-rule",
              rows: 2,
              spellCheck: false,
              value: form.rawText,
              placeholder: t("form.rawPlaceholder"),
              "aria-label": t("form.raw"),
              onChange: (event) => update({ rawText: event.target.value, rawRule: event.target.value.includes("\n") ? "rrule" : form.rawRule })
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "dsh-st-field-hint", children: t("form.rawHint") })
        ] })
      ] }),
      form.scheduleKind === "weekly" && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "dsh-st-weekdays", children: WEEKDAYS.map((day) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "button",
        {
          type: "button",
          className: form.weekdays.includes(day) ? "is-on" : "",
          onClick: () => update({
            weekdays: form.weekdays.includes(day) ? form.weekdays.filter((value) => value !== day) : [...form.weekdays, day]
          }),
          children: t(`day.${day}`)
        },
        day
      )) }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "dsh-st-field", children: [
        t("form.target"),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(MenuSelect, { value: form.targetKind, options: targetOptions, onChange: (value) => update({ targetKind: value }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "dsh-st-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: t("form.prompt") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "dsh-st-prompt-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("textarea", { ref: promptRef, value: form.prompt, placeholder: t("form.promptPlaceholder"), onChange: (event) => {
            rememberCaret();
            update({ prompt: event.target.value });
          }, onSelect: rememberCaret, onClick: rememberCaret, onKeyUp: rememberCaret }),
          references.length > 0 && mention !== null && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "dsh-st-reference-menu", role: "listbox", children: references.map((item) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("button", { type: "button", onMouseDown: (event) => event.preventDefault(), onClick: () => insertReference(item), children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: item.sessionId === void 0 ? item.directory === true ? "folder" : "file" : "session" }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: item.sessionId === void 0 ? item.directory === true ? `${item.path}/` : item.path : item.title ?? item.sessionId })
          ] }, item.key)) }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "dsh-st-composer", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "dsh-st-composer-left", children: !sessionTarget && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(MenuPanel, { ghost: true, up: true, label: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(FolderIcon, { width: 14, height: 14 }),
              workspace?.title || (looksLikePath2(form.workspaceId) ? form.workspaceId : t("form.workspaceDefault"))
            ] }), children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                MenuRow,
                {
                  icon: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(FolderIcon, { width: 14, height: 14 }),
                  label: t("form.workspaceDefault"),
                  active: form.workspaceId === "",
                  onClick: () => update({ workspaceId: "" })
                }
              ),
              workspaceOptions.map((item) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                MenuRow,
                {
                  icon: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(FolderIcon, { width: 14, height: 14 }),
                  label: item.title,
                  hint: item.path,
                  active: item.id === form.workspaceId,
                  onClick: () => update({ workspaceId: item.id })
                },
                item.id
              ))
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              MenuSelect,
              {
                pill: true,
                up: true,
                icon: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(PresetIcon, { width: 14, height: 14 }),
                value: presetOptions.some((option) => option.value === form.agentPreset) ? form.agentPreset : "",
                options: presetOptions,
                onChange: (value) => update({ agentPreset: value })
              }
            )
          ] }) }) })
        ] })
      ] }),
      validationError !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "dsh-st-error", children: validationError }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "dsh-st-modal-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "dsh-st-btn", onClick: onClose, disabled: busy, children: t("form.cancel") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "submit", className: "dsh-st-btn dsh-st-btn--primary", disabled: busy, children: t("modal.save") })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "dsh-st-flyout-root", ref: setMenuHost })
  ] }) });
}
function TimeSelect({
  value,
  onChange,
  minTime
}) {
  const hour = value.slice(0, 2) || "09";
  const minute = value.slice(3, 5) || "00";
  const minHour = minTime?.slice(0, 2);
  const minMinute = minTime?.slice(3, 5);
  const hours = HOURS.filter((item) => minHour === void 0 || item >= minHour);
  const minutes = MINUTES.filter((item) => minHour === void 0 || hour > minHour || minMinute === void 0 || item >= minMinute);
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "dsh-st-time", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(MenuSelect, { value: hour, options: hours.map((item) => ({ value: item, label: item })), onChange: (next) => onChange(`${next}:${minute}`) }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "dsh-st-time-sep", children: ":" }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(MenuSelect, { value: minute, options: minutes.map((item) => ({ value: item, label: item })), onChange: (next) => onChange(`${hour}:${next}`) })
  ] });
}
function localDateValue(now) {
  const offset = now.getTimezoneOffset() * 6e4;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}
function localTimeValue(now) {
  const offset = now.getTimezoneOffset() * 6e4;
  return new Date(now.getTime() - offset).toISOString().slice(11, 16);
}
function clampOnceAt(value) {
  const selected = new Date(value);
  const now = /* @__PURE__ */ new Date();
  if (!Number.isFinite(selected.getTime()) || selected.getTime() > now.getTime()) return value;
  const next = new Date(now.getTime() + 6e4);
  next.setSeconds(0, 0);
  const offset = next.getTimezoneOffset() * 6e4;
  return new Date(next.getTime() - offset).toISOString().slice(0, 16);
}

// src/client/delete-confirmation.tsx
var import_react3 = require("react");
var import_jsx_runtime4 = require("react/jsx-runtime");
function DeleteConfirmation({
  target,
  t,
  busy,
  error,
  onCancel,
  onConfirm
}) {
  (0, import_react3.useEffect)(() => {
    if (target === void 0 || busy) return;
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onCancel();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [busy, onCancel, target]);
  if (target === void 0) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "dsh-st-mask", onMouseDown: (event) => event.stopPropagation(), children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
    "section",
    {
      className: "dsh-st-confirm-modal",
      role: "alertdialog",
      "aria-modal": "true",
      "aria-labelledby": "dsh-st-confirm-delete-title",
      "aria-describedby": "dsh-st-confirm-delete-description",
      onMouseDown: (event) => event.stopPropagation(),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("h2", { id: "dsh-st-confirm-delete-title", children: t("card.confirmDelete") }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "dsh-st-confirm-target", children: target.name }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { id: "dsh-st-confirm-delete-description", children: t("card.confirmDeleteHint") }),
        error !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "dsh-st-error", role: "alert", children: error }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "dsh-st-modal-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "dsh-st-btn", autoFocus: true, disabled: busy, onClick: onCancel, children: t("card.cancel") }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "dsh-st-btn dsh-st-btn--danger", disabled: busy, onClick: onConfirm, children: t("card.confirm") })
        ] })
      ]
    }
  ) });
}

// src/client/dropdown-menu.tsx
var import_react4 = require("react");
var import_react_dom2 = require("react-dom");
var import_jsx_runtime5 = require("react/jsx-runtime");
function DropdownMenu({
  ariaLabel,
  className,
  buttonClassName,
  menuClassName,
  options,
  trigger
}) {
  const [open, setOpen] = (0, import_react4.useState)(false);
  const root = (0, import_react4.useRef)(null);
  const menuRef = (0, import_react4.useRef)(null);
  const [menuStyle, setMenuStyle] = (0, import_react4.useState)({});
  const selectedLabel = options.find((option) => option.selected)?.label ?? options[0]?.label ?? ariaLabel;
  (0, import_react4.useEffect)(() => {
    if (!open) return;
    const close = (event) => {
      if (root.current !== null && root.current.contains(event.target)) return;
      if (menuRef.current?.contains(event.target) === true) return;
      setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);
  (0, import_react4.useLayoutEffect)(() => {
    if (!open) return;
    const update = () => {
      const button = root.current?.querySelector(".dsh-st-dropdown-btn");
      const rect = button?.getBoundingClientRect();
      if (rect === void 0) return;
      const height = menuRef.current?.offsetHeight ?? 220;
      const margin = 8;
      let top = rect.bottom + 6;
      if (top + height > window.innerHeight - margin) top = Math.max(margin, rect.top - height - 6);
      const right = Math.max(margin, window.innerWidth - rect.right);
      setMenuStyle((current) => current.top === top && current.right === right ? current : { position: "fixed", top, right });
    };
    const onScroll = (event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      update();
    };
    update();
    window.addEventListener("resize", update);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [open, selectedLabel]);
  const menu = open && typeof document !== "undefined" ? (0, import_react_dom2.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { ref: menuRef, className: `dsh-st-dropdown-menu is-float${menuClassName === void 0 ? "" : ` ${menuClassName}`}`, style: menuStyle, children: options.map((option) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
      DropdownRow,
      {
        label: option.label,
        selected: option.selected,
        trailing: option.trailing,
        onSelect: () => {
          if (option.keepOpen !== true) setOpen(false);
          option.onSelect();
        }
      },
      option.key
    )) }),
    document.body
  ) : null;
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: `dsh-st-dropdown${className === void 0 ? "" : ` ${className}`}`, ref: root, children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: `dsh-st-dropdown-btn${buttonClassName === void 0 ? "" : ` ${buttonClassName}`}${open ? " is-open" : ""}`, "aria-label": ariaLabel, "aria-expanded": open, onClick: () => setOpen((value) => !value), children: trigger ?? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-st-dropdown-label", children: selectedLabel }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(ChevronIcon, { width: 10, height: 10, className: "dsh-st-dropdown-chevron" })
    ] }) }),
    menu
  ] });
}
function DropdownRow({
  label,
  selected,
  trailing,
  onSelect
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
    "div",
    {
      className: `dsh-st-dropdown-row${selected ? " is-selected" : ""}${trailing === void 0 ? "" : " has-trailing"}`,
      role: "menuitemradio",
      "aria-checked": selected,
      tabIndex: 0,
      onClick: onSelect,
      onKeyDown: (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-st-dropdown-label-cell", children: label }),
        trailing !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
          "button",
          {
            type: "button",
            className: `dsh-st-dropdown-default${trailing.active ? " is-on" : ""}`,
            disabled: trailing.active,
            onClick: (event) => {
              event.stopPropagation();
              trailing.onSelect();
            },
            children: trailing.label
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-st-dropdown-spacer" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-st-dropdown-check", children: selected ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CheckOutlineIcon, { width: 16, height: 16 }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "dsh-st-sort-tick" }) })
      ]
    }
  );
}

// src/client/prefill.ts
var pending = null;
var listeners = /* @__PURE__ */ new Set();
function setChatPrefill(text) {
  pending = text;
  for (const listener of [...listeners]) listener(pending);
}
function takeChatPrefill() {
  const value = pending;
  pending = null;
  return value;
}
function peekChatPrefill() {
  return pending;
}
function subscribeChatPrefill(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function applyPrefillToDom(text) {
  const seat = document.querySelector("[data-composer-seat] textarea");
  if (!(seat instanceof HTMLTextAreaElement)) return false;
  const descriptor = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  descriptor?.set?.call(seat, text);
  seat.dispatchEvent(new InputEvent("input", { bubbles: true }));
  seat.focus();
  return true;
}

// src/client/sort-menu.tsx
var import_react5 = require("react");
var import_jsx_runtime6 = require("react/jsx-runtime");
var SORT_OPTIONS = [
  ["created", "desc"],
  ["created", "asc"],
  ["planned", "asc"],
  ["planned", "desc"]
];
function SortMenu({
  t,
  storage,
  storageKey,
  sortKey,
  sortDirection,
  onSelect,
  compact = false,
  iconOnly = false,
  className
}) {
  const [saved, setSaved] = (0, import_react5.useState)(() => readSortDefault(storage, storageKey));
  const options = SORT_OPTIONS.map(([key, direction]) => {
    const selected = sortKey === key && sortDirection === direction;
    const isDefault = saved?.key === key && saved.direction === direction;
    return {
      key: `${key}-${direction}`,
      label: t(key === "planned" ? `sort.planned.${direction}` : `sort.created.${direction}`),
      selected,
      keepOpen: true,
      onSelect: () => onSelect(key, direction),
      ...selected && storage !== void 0 ? {
        trailing: {
          label: t("sort.default.saved"),
          active: isDefault,
          onSelect: () => {
            writeSortDefault(storage, storageKey, key, direction);
            setSaved({ key, direction });
          }
        }
      } : {}
    };
  });
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
    DropdownMenu,
    {
      ariaLabel: t("sort.by"),
      ...compact || className !== void 0 ? { className: [compact ? "dsh-st-dropdown-compact" : "", className ?? ""].filter(Boolean).join(" ") } : {},
      ...iconOnly ? { buttonClassName: "dsh-st-n-head-btn", trigger: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(SlidersIcon, { width: 16, height: 16 }) } : {},
      menuClassName: compact ? "dsh-st-dropdown-sort dsh-st-dropdown-compact" : "dsh-st-dropdown-sort",
      options
    }
  );
}

// src/client/task-settings-request.ts
var AUTOMATION_TASK_SETTINGS_EVENT = "dsh-automation:open-task-settings";
var AUTOMATION_TASK_SETTINGS_STORAGE_KEY = "dsh-automation:pending-task-settings";
function parseAutomationTaskSettingsRequest(value) {
  if (typeof value !== "object" || value === null) return void 0;
  const record = value;
  if (typeof record.name !== "string" || record.name.trim() === "" || !Array.isArray(record.sessionIds) || record.sessionIds.some((id) => typeof id !== "string")) return void 0;
  if (record.automationId !== void 0 && (typeof record.automationId !== "string" || record.automationId.trim() === "")) return void 0;
  return {
    ...typeof record.automationId === "string" ? { automationId: record.automationId } : {},
    name: record.name,
    sessionIds: [...record.sessionIds]
  };
}
function readAutomationTaskSettingsRequest(storage) {
  if (storage === void 0) return void 0;
  try {
    const raw = storage.getItem(AUTOMATION_TASK_SETTINGS_STORAGE_KEY);
    return raw === null ? void 0 : parseAutomationTaskSettingsRequest(JSON.parse(raw));
  } catch {
    return void 0;
  }
}
function clearAutomationTaskSettingsRequest(storage) {
  try {
    storage?.removeItem(AUTOMATION_TASK_SETTINGS_STORAGE_KEY);
  } catch {
  }
}
function resolveAutomationTaskSettings(request, automations, runs) {
  if (request.automationId !== void 0) {
    const exact = automations.find((item) => item.id === request.automationId);
    if (exact !== void 0) return exact;
  }
  const sessionIds = new Set(request.sessionIds);
  const automationId = runs.find((run) => run.sessionId !== void 0 && sessionIds.has(run.sessionId))?.automationId;
  const mapped = automations.find((item) => item.id === automationId);
  if (mapped !== void 0) return mapped;
  const named = automations.filter((item) => item.name === request.name);
  return named.length === 1 ? named[0] : void 0;
}

// src/client/AutomationView.tsx
var import_jsx_runtime7 = require("react/jsx-runtime");
var EXAMPLES = [
  { name: "examples.1.title", scheduleKind: "daily", time: "09:00", weekdays: [1, 2, 3, 4, 5] },
  { name: "examples.2.title", scheduleKind: "weekly", time: "10:00", weekdays: [1] },
  { name: "examples.3.title", scheduleKind: "weekly", time: "08:00", weekdays: [1, 2, 3, 4, 5] }
];
var EXAMPLE_BODY = ["examples.1.body", "examples.2.body", "examples.3.body"];
var EXAMPLE_CHIP = ["examples.1.chip", "examples.2.chip", "examples.3.chip"];
var SORT_STORAGE = typeof window === "undefined" ? void 0 : window.localStorage;
var TASK_SETTINGS_STORAGE = typeof window === "undefined" ? void 0 : window.sessionStorage;
function AutomationView({ t, runtime, closeSettings, openSession, sessions, listFiles }) {
  const state = (0, import_react6.useSyncExternalStore)(runtime.source.subscribe, runtime.source.getSnapshot, runtime.source.getSnapshot);
  const [tab, setTab] = (0, import_react6.useState)("mine");
  const [query, setQuery] = (0, import_react6.useState)("");
  const [creating, setCreating] = (0, import_react6.useState)(false);
  const [editing, setEditing] = (0, import_react6.useState)();
  const [deleteTarget, setDeleteTarget] = (0, import_react6.useState)();
  const [draft, setDraft] = (0, import_react6.useState)();
  const [busy, setBusy] = (0, import_react6.useState)(false);
  const [error, setError] = (0, import_react6.useState)();
  const [historyRange, setHistoryRange] = (0, import_react6.useState)("day");
  const [historyTask, setHistoryTask] = (0, import_react6.useState)("all");
  const [historyStatus, setHistoryStatus] = (0, import_react6.useState)("all");
  const [sortKey, setSortKey] = (0, import_react6.useState)(() => readSortDefault(SORT_STORAGE, SETTINGS_SORT_DEFAULT_KEY)?.key ?? "created");
  const [sortDirection, setSortDirection] = (0, import_react6.useState)(() => readSortDefault(SORT_STORAGE, SETTINGS_SORT_DEFAULT_KEY)?.direction ?? "desc");
  const [taskSettingsRequest, setTaskSettingsRequest] = (0, import_react6.useState)(() => readAutomationTaskSettingsRequest(TASK_SETTINGS_STORAGE));
  const snapshot = state.snapshot;
  const now = (0, import_react6.useMemo)(() => new Date(snapshot?.serverNow ?? Date.now()), [snapshot?.serverNow, state.refreshedAt]);
  const workspaces = snapshot?.workspaces ?? [];
  const automations = sortAutomations(
    (snapshot?.automations ?? []).filter((item) => query.trim() === "" || `${item.name} ${item.prompt}`.toLowerCase().includes(query.trim().toLowerCase())),
    sortKey,
    sortDirection
  );
  const runs = (snapshot?.runs ?? []).filter((run) => {
    if (historyTask !== "all" && run.automationId !== historyTask) return false;
    if (historyStatus !== "all" && run.status !== historyStatus) return false;
    return true;
  });
  const groups = groupHistory(runs, historyRange, now, t);
  const runAction = async (action) => {
    setBusy(true);
    setError(void 0);
    try {
      await action();
    } catch (caught) {
      setError(scheduleErrorMessage(caught, t));
    } finally {
      setBusy(false);
    }
  };
  const closeModal = () => {
    setCreating(false);
    setDraft(void 0);
    setEditing(void 0);
  };
  const openCreate = (partial) => {
    setEditing(void 0);
    setDraft(partial);
    setCreating(true);
  };
  const openEdit = (item) => {
    setEditing(item);
    setDraft(formFromAutomation(item, workspaces));
    setCreating(true);
  };
  (0, import_react6.useEffect)(() => {
    if (typeof window === "undefined") return;
    const onTaskSettings = (event) => {
      const request = parseAutomationTaskSettingsRequest(event.detail);
      if (request !== void 0) setTaskSettingsRequest(request);
    };
    window.addEventListener(AUTOMATION_TASK_SETTINGS_EVENT, onTaskSettings);
    return () => {
      window.removeEventListener(AUTOMATION_TASK_SETTINGS_EVENT, onTaskSettings);
    };
  }, []);
  (0, import_react6.useEffect)(() => {
    if (taskSettingsRequest === void 0 || snapshot === void 0) return;
    const item = resolveAutomationTaskSettings(taskSettingsRequest, snapshot.automations, snapshot.runs);
    clearAutomationTaskSettingsRequest(TASK_SETTINGS_STORAGE);
    setTaskSettingsRequest(void 0);
    setTab("mine");
    setQuery("");
    if (item === void 0) {
      setError(t("error.taskMissing"));
      return;
    }
    openEdit(item);
  }, [snapshot, taskSettingsRequest, t]);
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-shell", children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("header", { className: "dsh-st-top", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-heading", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h1", { children: t("tab") }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: t("header.lead") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-toolbar", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("input", { className: "dsh-st-search", value: query, placeholder: t("search.placeholder"), onChange: (event) => setQuery(event.target.value) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", className: "dsh-st-btn", onClick: () => {
          setChatPrefill(t("chat.prompt"));
          closeSettings?.();
        }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ChatIcon, {}),
          t("action.chatCreate")
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", className: "dsh-st-btn dsh-st-btn--primary", onClick: () => openCreate(), children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PlusIcon, {}),
          t("action.create")
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "dsh-st-icon", onClick: () => {
          void runtime.refresh();
        }, "aria-label": t("section.refresh"), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(RefreshIcon, {}) })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "dsh-st-banner", role: "note", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(InfoIcon, {}),
      t("banner.host")
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { className: "dsh-st-examples", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "dsh-st-examples-head", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h2", { children: t("examples.title") }) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "dsh-st-example-row", children: EXAMPLES.map((example, index) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
        "button",
        {
          type: "button",
          className: "dsh-st-example",
          onClick: () => openCreate({
            name: t(example.name),
            prompt: t(EXAMPLE_BODY[index] ?? example.name),
            scheduleKind: example.scheduleKind,
            time: example.time,
            weekdays: example.weekdays
          }),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: t(example.name) }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: t(EXAMPLE_BODY[index] ?? example.name) }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "dsh-st-chip", children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ClockIcon, {}),
              t(EXAMPLE_CHIP[index] ?? example.name)
            ] })
          ]
        },
        example.name
      )) })
    ] }),
    error !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "dsh-st-error", children: error }),
    (state.phase === "idle" || state.phase === "loading" && snapshot === void 0) && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "dsh-st-muted", children: t("loading") }),
    state.phase === "error" && snapshot === void 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-empty", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h3", { children: t("error.title") }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: state.error }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "dsh-st-btn dsh-st-btn--primary", onClick: () => {
        void runtime.refresh();
      }, children: t("error.retry") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-tabs", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: tab === "mine" ? "is-on" : "", onClick: () => setTab("mine"), children: t("tabs.mine") }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: tab === "runs" ? "is-on" : "", onClick: () => setTab("runs"), children: t("tabs.runs") }),
      tab === "mine" && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "dsh-st-sort-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        SortMenu,
        {
          t,
          ...SORT_STORAGE === void 0 ? {} : { storage: SORT_STORAGE },
          storageKey: SETTINGS_SORT_DEFAULT_KEY,
          sortKey,
          sortDirection,
          onSelect: (key, direction) => {
            setSortKey(key);
            setSortDirection(direction);
          }
        }
      ) }),
      tab === "runs" && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-filters", children: [
        ["day", "week", "month"].map((range) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: historyRange === range ? "is-on" : "", onClick: () => setHistoryRange(range), children: t(`history.range.${range}`) }, range)),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          DropdownMenu,
          {
            ariaLabel: t("history.allTasks"),
            options: [
              { key: "all", label: t("history.allTasks"), selected: historyTask === "all", onSelect: () => setHistoryTask("all") },
              ...(snapshot?.automations ?? []).map((item) => ({
                key: item.id,
                label: item.name,
                selected: historyTask === item.id,
                onSelect: () => setHistoryTask(item.id)
              }))
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          DropdownMenu,
          {
            ariaLabel: t("history.allStatus"),
            options: [
              { key: "all", label: t("history.allStatus"), selected: historyStatus === "all", onSelect: () => setHistoryStatus("all") },
              ...HISTORY_STATUS_OPTIONS.map((status) => ({
                key: status,
                label: t(`status.${status}`),
                selected: historyStatus === status,
                onSelect: () => setHistoryStatus(status)
              }))
            ]
          }
        )
      ] })
    ] }),
    tab === "mine" && (automations.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-empty", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h3", { children: t("empty.title") }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: t("empty.body") })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "dsh-st-grid", children: automations.map((item) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      TaskCard,
      {
        item,
        t,
        now,
        busy,
        onEdit: () => openEdit(item),
        onToggle: () => {
          void runAction(() => runtime.mutateAutomation(item.id, item.status === "active" ? "pause" : "resume"));
        },
        onRun: () => {
          void runAction(() => runtime.runNow(item.id));
        },
        onDelete: () => setDeleteTarget(item)
      },
      item.id
    )) })),
    tab === "runs" && (groups.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "dsh-st-empty", children: t("runs.empty") }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "dsh-st-timeline", children: groups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { className: "dsh-st-group", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h3", { children: group.label }),
      group.items.map((run) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(RunRow, { run, t, ...openSession === void 0 ? {} : { openSession } }, run.id))
    ] }, group.key)) })),
    creating && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      CreateModal,
      {
        t,
        busy,
        workspaces,
        presets: snapshot?.presets ?? [],
        ...editing === void 0 ? {} : { original: editing },
        ...sessions === void 0 ? {} : { sessions },
        ...listFiles === void 0 ? {} : { listFiles },
        editing: editing !== void 0,
        ...draft === void 0 ? {} : { draft },
        onClose: closeModal,
        onSubmit: async (form) => {
          const input = buildCreateInput(form, workspaces, /* @__PURE__ */ new Date(), { allowPastOnce: editing !== void 0 });
          await runAction(async () => {
            if (editing === void 0) await runtime.createAutomation(input);
            else await runtime.updateAutomation(editing.id, input);
            closeModal();
          });
        }
      },
      editing?.id ?? "create"
    ),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      DeleteConfirmation,
      {
        target: deleteTarget,
        t,
        busy,
        onCancel: () => setDeleteTarget(void 0),
        onConfirm: () => {
          const target = deleteTarget;
          if (target === void 0) return;
          void runAction(async () => {
            await runtime.mutateAutomation(target.id, "delete");
            setDeleteTarget(void 0);
          });
        }
      }
    )
  ] });
}
function AutomationTaskEditor({ item, snapshot, t, runtime, sessions, listFiles, onClose }) {
  const [busy, setBusy] = (0, import_react6.useState)(false);
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
    CreateModal,
    {
      t,
      busy,
      workspaces: snapshot.workspaces,
      presets: snapshot.presets,
      original: item,
      ...sessions === void 0 ? {} : { sessions },
      ...listFiles === void 0 ? {} : { listFiles },
      draft: formFromAutomation(item, snapshot.workspaces),
      editing: true,
      onClose,
      onSubmit: async (form) => {
        setBusy(true);
        try {
          await runtime.updateAutomation(item.id, buildCreateInput(form, snapshot.workspaces, /* @__PURE__ */ new Date(), { allowPastOnce: true }));
          onClose();
        } finally {
          setBusy(false);
        }
      }
    }
  );
}
function AutomationTaskCreator({ snapshot, t, runtime, sessions, listFiles, onClose }) {
  const [busy, setBusy] = (0, import_react6.useState)(false);
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
    CreateModal,
    {
      t,
      busy,
      workspaces: snapshot.workspaces,
      presets: snapshot.presets,
      ...sessions === void 0 ? {} : { sessions },
      ...listFiles === void 0 ? {} : { listFiles },
      onClose,
      onSubmit: async (form) => {
        setBusy(true);
        try {
          await runtime.createAutomation(buildCreateInput(form, snapshot.workspaces, /* @__PURE__ */ new Date()));
          onClose();
        } finally {
          setBusy(false);
        }
      }
    }
  );
}
function TaskCard({
  item,
  t,
  now,
  busy,
  onEdit,
  onToggle,
  onRun,
  onDelete
}) {
  const [menu, setMenu] = (0, import_react6.useState)(false);
  const root = (0, import_react6.useRef)(null);
  (0, import_react6.useEffect)(() => {
    if (!menu) return;
    const close = (event) => {
      if (root.current !== null && !root.current.contains(event.target)) setMenu(false);
    };
    document.addEventListener("mousedown", close);
    return () => {
      document.removeEventListener("mousedown", close);
    };
  }, [menu]);
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("article", { className: `dsh-st-card${item.status === "ended" ? " is-ended" : ""}`, ref: root, onClick: onEdit, children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-card-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: `dsh-st-switch ${item.status === "active" ? "is-on" : ""}`, role: "switch", "aria-checked": item.status === "active", "aria-label": t(`status.${item.status}`), disabled: busy, onClick: (event) => {
        event.stopPropagation();
        onToggle();
      } }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "dsh-st-card-state", children: t(`status.${item.status}`) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "dsh-st-more", onClick: (event) => {
        event.stopPropagation();
        setMenu((value) => !value);
      }, "aria-label": t("card.more"), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(MoreIcon, {}) }),
      menu && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-menu", onClick: (event) => event.stopPropagation(), children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", disabled: busy, onClick: () => {
          setMenu(false);
          onRun();
        }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PlayIcon, { width: 16, height: 16 }),
          t("menu.run")
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", disabled: busy, onClick: () => {
          setMenu(false);
          onEdit();
        }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PencilIcon, { width: 16, height: 16 }),
          t("menu.edit")
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", className: "is-danger", disabled: busy, onClick: () => {
          setMenu(false);
          onDelete();
        }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(TrashIcon, { width: 16, height: 16 }),
          t("menu.delete")
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("h3", { children: item.name }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: item.prompt }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dsh-st-card-foot", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "dsh-st-chip", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ClockIcon, {}),
        formatSchedule(item.schedule, t)
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: item.status !== "active" || item.nextRunAt === void 0 ? t("stats.noneScheduled") : t("history.nextApprox", { when: formatWithin(item.nextRunAt, now, t) }) })
    ] })
  ] });
}
function RunRow({ run, t, openSession }) {
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("article", { className: `dsh-st-run is-${run.status}`, children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: run.automationName }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("p", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: clockTime(run.deliveredAt) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: t(`status.${run.status}`) }),
      run.sessionId !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "dsh-st-link", onClick: () => openSession?.(run.sessionId), children: t("run.openSession") })
    ] })
  ] });
}

// src/client/locales.ts
var NS = "dsh-automation";
var en = {
  tab: "Scheduled tasks",
  "panel.official": "Automations",
  "sidebar.tab": "Scheduled Tasks",
  "sidebar.tabs": "Workspace views",
  "sidebar.tasksTab": "Project Sessions",
  "sidebar.channelsTab": "Channels",
  "sidebar.views": "Scheduled views",
  "sidebar.viewOverview": "Task overview",
  "sidebar.empty": "No scheduled deliveries yet.",
  "sidebar.tasksEmpty": "No web tasks yet.",
  "sidebar.ungrouped": "Ungrouped",
  "sidebar.workspaces": "Workspaces",
  "sidebar.search": "Search",
  "sidebar.searchSessions": "Search sessions...",
  "sidebar.clearSearch": "Clear search",
  "header.lead": "Plan recurring work, or trigger it by hand. Describe it in any conversation to let the Agent create it.",
  "examples.title": "Recommended examples",
  "examples.1.title": "Daily regression check",
  "examples.1.body": "Create a scheduled task that runs every day and inspects new test failures.",
  "examples.1.chip": "Every day 09:00",
  "examples.2.title": "Weekly dependency review",
  "examples.2.body": "Create a scheduled task that runs every Monday and reports outdated or risky dependencies.",
  "examples.2.chip": "Monday 10:00",
  "examples.3.title": "Weekday morning briefing",
  "examples.3.body": "Create a scheduled task that runs on weekdays and summarizes overnight changes.",
  "examples.3.chip": "Weekdays 08:00",
  "chat.prompt": "I want to create a scheduled task that runs every [interval] and does [the actual task]. Please schedule it for me.",
  "menu.run": "Run now",
  "menu.edit": "Edit task",
  "menu.pause": "Pause scheduling",
  "menu.resume": "Resume scheduling",
  "menu.delete": "Delete task",
  "session.rename": "Rename",
  "session.fork": "Fork session",
  "session.archive": "Archive session",
  "session.moreActions": "More actions for {title}",
  "session.groupActions": "Actions for {name}",
  "session.taskSettings": "Edit task",
  "session.archiveGroup": "Archive all conversations",
  "session.archiveGroupConfirm": "Archive all",
  "session.archiveGroupDescription": "Archive all {count} conversations for \u201C{name}\u201D. You can restore them later in Settings \u2192 Archived.",
  "session.archiveGroupPending": "Archiving conversations\u2026",
  "session.archiveGroupFailed": "Some conversations could not be archived: {message}",
  "session.archiveGroupClose": "Close",
  "session.archiveGroupCancel": "Cancel",
  "session.expandMore": "Show {count} more sessions",
  "session.collapseMore": "Collapse",
  "history.range.day": "By day",
  "history.range.week": "By week",
  "history.range.month": "By month",
  "history.allTasks": "All tasks",
  "history.allStatus": "All statuses",
  "history.today": "Today",
  "history.yesterday": "Yesterday",
  "history.date": "{date}",
  "history.week": "Week of {date}",
  "history.month": "{month}",
  "history.nextApprox": "Next run in about {when}",
  "time.withinMinute": "about {count} minutes",
  "time.withinHour": "about {count} hours",
  "time.withinDay": "about {count} days",
  "search.placeholder": "Search scheduled tasks...",
  "action.chatCreate": "Create in chat",
  "action.create": "New scheduled task",
  "banner.host": "Scheduled tasks run in the DSH Host: deliveries happen only while it is running, and a restart replays only the latest missed occurrence.",
  "tabs.mine": "My tasks",
  "tabs.runs": "Deliveries",
  "sort.by": "Sort",
  "sort.created.asc": "Created time ascending",
  "sort.created.desc": "Created time descending",
  "sort.planned.asc": "Planned time ascending",
  "sort.planned.desc": "Planned time descending",
  "sort.default.saved": "Default",
  "form.subtitle": "Write a complete, standalone task. Deliveries do not inherit this conversation.",
  "form.name": "Name",
  "form.namePlaceholder": "Daily regression triage",
  "form.prompt": "Task prompt",
  "form.promptPlaceholder": "Inspect new test failures, locate the regression, and propose a verified minimal fix\u2026",
  "form.planTime": "Schedule",
  "form.once": "Does not repeat",
  "form.interval": "Interval",
  "form.daily": "Daily",
  "form.weekly": "Weekly",
  "form.hourly": "Hourly",
  "form.monthly": "Monthly",
  "form.custom": "Custom",
  "form.raw": "Custom rule",
  "form.rawPlaceholder": "An RRULE (two lines) or a five-field cron expression",
  "form.rawHint": "The host validates the rule when saving. Complex rules created by the Agent stay as written until you change them.",
  "form.minutesShort": "min",
  "form.daysShort": "days",
  "form.monthDay": "Day {day} of month",
  "form.target": "Runs in",
  "form.target.new": "A new conversation each run",
  "form.target.newOnce": "One new conversation, reused",
  "form.target.session": "Current conversation",
  "form.workspaceDefault": "Host default directory",
  "form.presetDefault": "Host default",
  "form.cancel": "Cancel",
  "form.error.name": "Enter a name.",
  "form.error.nameTooLong": "The name may have at most 120 characters.",
  "form.error.prompt": "Enter a complete, standalone task prompt.",
  "form.error.once": "Choose a valid future date and time.",
  "form.error.interval": "The value is outside the allowed range.",
  "form.error.weekdays": "Select at least one weekday.",
  "form.error.rule": "Enter the complete custom rule.",
  "form.error.timeZone": "The time zone is not valid.",
  "modal.title": "New scheduled task",
  "modal.edit": "Edit scheduled task",
  "modal.save": "Save",
  "day.1": "Mon",
  "day.2": "Tue",
  "day.3": "Wed",
  "day.4": "Thu",
  "day.5": "Fri",
  "day.6": "Sat",
  "day.7": "Sun",
  "status.active": "Active",
  "status.paused": "Paused",
  "status.ended": "Ended",
  "status.delivered": "Delivered",
  "status.running": "Running",
  "card.more": "More actions",
  "card.confirmDelete": "Delete this scheduled task?",
  "card.confirmDeleteHint": "Its delivery records are removed. Conversations and delivered messages are kept.",
  "card.confirm": "Delete",
  "card.cancel": "Cancel",
  "run.openSession": "Open conversation",
  "runs.empty": "No deliveries yet. Run the task now, or wait for its next occurrence.",
  "stats.next": "Next",
  "stats.noneScheduled": "Not scheduled",
  "overview.empty": "No scheduled tasks yet.",
  "empty.title": "Let recurring coding work run itself",
  "empty.body": "Save a task, a schedule, and where each run happens.",
  "schedule.onceAt": "Once \xB7 {time}",
  "schedule.everyMinutes": "Every {count} minutes",
  "schedule.everySeconds": "Every {count} seconds",
  "schedule.dailyAt": "Daily \xB7 {time}",
  "schedule.weeklyAt": "{days} \xB7 {time}",
  "schedule.hourlyAt": "Hourly at :{minute}",
  "schedule.monthlyAt": "Monthly on day {day} \xB7 {time}",
  "schedule.customAt": "Every {count} days \xB7 {time}",
  loading: "Loading scheduled tasks\u2026",
  "error.title": "Scheduled tasks could not be loaded",
  "section.refresh": "Refresh",
  "error.retry": "Try again",
  "error.action": "The action failed. Please try again.",
  "error.taskMissing": "This scheduled task no longer exists.",
  "error.offline": "Could not reach the DSH Host. Check that it is still running and try again.",
  "error.executionPending": "The previous run is still queued or executing. Try again once it finishes.",
  "error.conflict": "The task was changed elsewhere. Review the latest version and try again.",
  "error.targetArchived": "The target conversation is archived, so it cannot receive this delivery.",
  "error.invalidRule": "The schedule is not valid: {message}",
  "time.now": "now",
  "time.minuteAgo": "{count}m ago",
  "time.hourAgo": "{count}h ago",
  "time.dayAgo": "{count}d ago",
  "time.inMinute": "in {count}m",
  "time.inHour": "in {count}h",
  "time.inDay": "in {count}d"
};
var zh = {
  tab: "\u5B9A\u65F6\u4EFB\u52A1",
  "panel.official": "\u81EA\u52A8\u5316\u4EFB\u52A1",
  "sidebar.tab": "\u5B9A\u65F6\u4EFB\u52A1",
  "sidebar.tabs": "\u5DE5\u4F5C\u533A\u5206\u7C7B",
  "sidebar.tasksTab": "\u9879\u76EE\u4F1A\u8BDD",
  "sidebar.channelsTab": "\u9891\u9053",
  "sidebar.views": "\u5B9A\u65F6\u9875\u89C6\u56FE",
  "sidebar.viewOverview": "\u4EFB\u52A1\u603B\u89C8",
  "sidebar.empty": "\u8FD8\u6CA1\u6709\u6295\u9012\u8BB0\u5F55\u3002",
  "sidebar.tasksEmpty": "\u6682\u65E0\u7F51\u9875\u4EFB\u52A1",
  "sidebar.ungrouped": "\u672A\u5206\u7EC4",
  "sidebar.workspaces": "\u5DE5\u4F5C\u533A",
  "sidebar.search": "\u641C\u7D22",
  "sidebar.searchSessions": "\u641C\u7D22\u4F1A\u8BDD...",
  "sidebar.clearSearch": "\u6E05\u9664\u641C\u7D22",
  "header.lead": "\u6309\u8BA1\u5212\u91CD\u590D\u6267\u884C\u4EFB\u52A1\uFF0C\u4E5F\u53EF\u968F\u65F6\u624B\u52A8\u89E6\u53D1\u3002\u5728\u4EFB\u610F\u5BF9\u8BDD\u4E2D\u63CF\u8FF0\u4F60\u60F3\u5B9A\u671F\u505A\u7684\u4E8B\uFF0C\u5373\u53EF\u8BA9 Agent \u5E2E\u4F60\u521B\u5EFA",
  "examples.title": "\u63A8\u8350\u6848\u4F8B",
  "examples.1.title": "\u6BCF\u65E5\u56DE\u5F52\u68C0\u67E5",
  "examples.1.body": "\u521B\u5EFA\u4E00\u4E2A\u5B9A\u65F6\u4EFB\u52A1\uFF0C\u6BCF\u5929\u68C0\u67E5\u65B0\u589E\u7684\u6D4B\u8BD5\u5931\u8D25\u5E76\u7ED9\u51FA\u6700\u5C0F\u4FEE\u590D\u3002",
  "examples.1.chip": "\u6BCF\u5929 09:00",
  "examples.2.title": "\u6BCF\u5468\u4F9D\u8D56\u5DE1\u68C0",
  "examples.2.body": "\u521B\u5EFA\u4E00\u4E2A\u5B9A\u65F6\u4EFB\u52A1\uFF0C\u6BCF\u5468\u4E00\u68C0\u67E5\u8FC7\u671F\u6216\u6709\u98CE\u9669\u7684\u4F9D\u8D56\u5E76\u7ED9\u51FA\u5904\u7406\u5EFA\u8BAE\u3002",
  "examples.2.chip": "\u6BCF\u5468\u4E00 10:00",
  "examples.3.title": "\u5DE5\u4F5C\u65E5\u65E9\u62A5",
  "examples.3.body": "\u521B\u5EFA\u4E00\u4E2A\u5B9A\u65F6\u4EFB\u52A1\uFF0C\u5728\u6BCF\u4E2A\u5DE5\u4F5C\u65E5\u6C47\u603B\u6628\u591C\u7684\u4ED3\u5E93\u53D8\u66F4\u5E76\u7ED9\u51FA\u4ECA\u65E5\u5173\u6CE8\u70B9\u3002",
  "examples.3.chip": "\u5DE5\u4F5C\u65E5 08:00",
  "chat.prompt": "\u6211\u60F3\u521B\u5EFA\u4E00\u4E2A\u5B9A\u65F6\u4EFB\u52A1\uFF0C\u6BCF\u3010\u65F6\u95F4\u95F4\u9694\u3011\u6267\u884C\u3010\u5177\u4F53\u4EFB\u52A1\u3011\uFF0C\u8BF7\u5E2E\u6211\u5B89\u6392\u3002",
  "menu.run": "\u624B\u52A8\u89E6\u53D1",
  "menu.edit": "\u7F16\u8F91\u4EFB\u52A1",
  "menu.pause": "\u6682\u505C\u8C03\u5EA6",
  "menu.resume": "\u6062\u590D\u8C03\u5EA6",
  "menu.delete": "\u5220\u9664\u4EFB\u52A1",
  "session.rename": "\u91CD\u547D\u540D",
  "session.fork": "\u5206\u53C9\u4F1A\u8BDD",
  "session.archive": "\u5F52\u6863\u4F1A\u8BDD",
  "session.moreActions": "\u201C{title}\u201D\u7684\u66F4\u591A\u64CD\u4F5C",
  "session.groupActions": "\u201C{name}\u201D\u7684\u4EFB\u52A1\u64CD\u4F5C",
  "session.taskSettings": "\u7F16\u8F91\u4EFB\u52A1",
  "session.archiveGroup": "\u5F52\u6863\u6574\u7EC4\u4F1A\u8BDD",
  "session.archiveGroupConfirm": "\u786E\u8BA4\u5F52\u6863",
  "session.archiveGroupDescription": "\u5C06\u5F52\u6863\u201C{name}\u201D\u4E0B\u7684 {count} \u4E2A\u4F1A\u8BDD\u3002\u5F52\u6863\u540E\u53EF\u4EE5\u5728\u201C\u8BBE\u7F6E \u2192 \u5DF2\u5F52\u6863\u201D\u4E2D\u6062\u590D\u3002",
  "session.archiveGroupPending": "\u6B63\u5728\u5F52\u6863\u6574\u7EC4\u4F1A\u8BDD\u2026",
  "session.archiveGroupFailed": "\u90E8\u5206\u4F1A\u8BDD\u5F52\u6863\u5931\u8D25\uFF1A{message}",
  "session.archiveGroupClose": "\u5173\u95ED",
  "session.archiveGroupCancel": "\u53D6\u6D88",
  "session.expandMore": "\u5C55\u5F00\u5176\u4F59 {count} \u4E2A\u4F1A\u8BDD",
  "session.collapseMore": "\u6536\u8D77",
  "history.range.day": "\u6309\u5929",
  "history.range.week": "\u6309\u5468",
  "history.range.month": "\u6309\u6708",
  "history.allTasks": "\u5168\u90E8\u4EFB\u52A1",
  "history.allStatus": "\u5168\u90E8\u72B6\u6001",
  "history.today": "\u4ECA\u5929",
  "history.yesterday": "\u6628\u5929",
  "history.date": "{date}",
  "history.week": "{date} \u5F53\u5468",
  "history.month": "{month}",
  "history.nextApprox": "\u4E0B\u6B21\u6295\u9012 \u5927\u7EA6 {when}",
  "time.withinMinute": "{count} \u5206\u949F\u5185",
  "time.withinHour": "{count} \u5C0F\u65F6\u5185",
  "time.withinDay": "{count} \u5929\u5185",
  "search.placeholder": "\u641C\u7D22\u5B9A\u65F6\u4EFB\u52A1...",
  "action.chatCreate": "\u901A\u8FC7\u5BF9\u8BDD\u521B\u5EFA",
  "action.create": "\u65B0\u5EFA\u5B9A\u65F6\u4EFB\u52A1",
  "banner.host": "\u5B9A\u65F6\u4EFB\u52A1\u7531 DSH \u5BBF\u4E3B\u6267\u884C\uFF1A\u53EA\u5728\u5BBF\u4E3B\u8FD0\u884C\u65F6\u6295\u9012\uFF0C\u91CD\u542F\u540E\u53EA\u8865\u53D1\u6700\u8FD1\u4E00\u6B21\u9519\u8FC7\u7684\u53D1\u751F\u65F6\u70B9\u3002",
  "tabs.mine": "\u6211\u7684\u5B9A\u65F6\u4EFB\u52A1",
  "tabs.runs": "\u6295\u9012\u8BB0\u5F55",
  "sort.by": "\u6392\u5E8F",
  "sort.created.asc": "\u6309\u521B\u5EFA\u65F6\u95F4\u5347\u5E8F",
  "sort.created.desc": "\u6309\u521B\u5EFA\u65F6\u95F4\u5012\u5E8F",
  "sort.planned.asc": "\u6309\u8BA1\u5212\u65F6\u95F4\u5347\u5E8F",
  "sort.planned.desc": "\u6309\u8BA1\u5212\u65F6\u95F4\u5012\u5E8F",
  "sort.default.saved": "\u9ED8\u8BA4",
  "form.subtitle": "\u8BF7\u5199\u5B8C\u6574\u3001\u72EC\u7ACB\u7684\u4EFB\u52A1\u8BF4\u660E\uFF1A\u6295\u9012\u4E0D\u4F1A\u7EE7\u627F\u5F53\u524D\u5BF9\u8BDD\u3002",
  "form.name": "\u540D\u79F0",
  "form.namePlaceholder": "\u6BCF\u65E5\u56DE\u5F52\u6D4B\u8BD5\u5206\u8BCA",
  "form.prompt": "\u4EFB\u52A1\u6307\u4EE4",
  "form.promptPlaceholder": "\u68C0\u67E5\u65B0\u589E\u6D4B\u8BD5\u5931\u8D25\uFF0C\u5B9A\u4F4D\u56DE\u5F52\u539F\u56E0\uFF0C\u5E76\u7ED9\u51FA\u7ECF\u8FC7\u9A8C\u8BC1\u7684\u6700\u5C0F\u4FEE\u590D\u65B9\u6848\u2026\u2026",
  "form.planTime": "\u8FD0\u884C\u8BA1\u5212",
  "form.once": "\u4E0D\u91CD\u590D",
  "form.interval": "\u95F4\u9694",
  "form.daily": "\u6BCF\u5929",
  "form.weekly": "\u6BCF\u5468",
  "form.hourly": "\u6BCF\u5C0F\u65F6",
  "form.monthly": "\u6BCF\u6708",
  "form.custom": "\u81EA\u5B9A\u4E49",
  "form.raw": "\u81EA\u5B9A\u4E49\u89C4\u5219",
  "form.rawPlaceholder": "\u4E24\u884C RRULE\uFF0C\u6216\u5E26\u65F6\u533A\u7684\u4E94\u5B57\u6BB5 Cron",
  "form.rawHint": "\u4FDD\u5B58\u65F6\u7531\u5BBF\u4E3B\u6821\u9A8C\u89C4\u5219\u3002Agent \u521B\u5EFA\u7684\u590D\u6742\u89C4\u5219\u4F1A\u539F\u6837\u4FDD\u7559\uFF0C\u9664\u975E\u4F60\u4FEE\u6539\u5B83\u3002",
  "form.minutesShort": "\u5206",
  "form.daysShort": "\u5929",
  "form.monthDay": "\u6BCF\u6708\u7B2C {day} \u5929",
  "form.target": "\u6267\u884C\u4F4D\u7F6E",
  "form.target.new": "\u6BCF\u6B21\u65B0\u5EFA\u5BF9\u8BDD",
  "form.target.newOnce": "\u65B0\u5EFA\u5BF9\u8BDD\u5E76\u590D\u7528",
  "form.target.session": "\u5F53\u524D\u5173\u8054\u5BF9\u8BDD",
  "form.workspaceDefault": "\u5BBF\u4E3B\u9ED8\u8BA4\u76EE\u5F55",
  "form.presetDefault": "\u5BBF\u4E3B\u9ED8\u8BA4",
  "form.cancel": "\u53D6\u6D88",
  "form.error.name": "\u8BF7\u8F93\u5165\u540D\u79F0\u3002",
  "form.error.nameTooLong": "\u540D\u79F0\u6700\u591A 120 \u4E2A\u5B57\u7B26\u3002",
  "form.error.prompt": "\u8BF7\u8F93\u5165\u5B8C\u6574\u3001\u72EC\u7ACB\u7684\u4EFB\u52A1\u6307\u4EE4\u3002",
  "form.error.once": "\u8BF7\u9009\u62E9\u6709\u6548\u7684\u672A\u6765\u65E5\u671F\u548C\u65F6\u95F4\u3002",
  "form.error.interval": "\u53D6\u503C\u8D85\u51FA\u5141\u8BB8\u8303\u56F4\u3002",
  "form.error.weekdays": "\u8BF7\u81F3\u5C11\u9009\u62E9\u4E00\u5929\u3002",
  "form.error.rule": "\u8BF7\u8F93\u5165\u5B8C\u6574\u7684\u81EA\u5B9A\u4E49\u89C4\u5219\u3002",
  "form.error.timeZone": "\u65F6\u533A\u65E0\u6548\u3002",
  "modal.title": "\u65B0\u5EFA\u5B9A\u65F6\u4EFB\u52A1",
  "modal.edit": "\u7F16\u8F91\u5B9A\u65F6\u4EFB\u52A1",
  "modal.save": "\u4FDD\u5B58",
  "day.1": "\u5468\u4E00",
  "day.2": "\u5468\u4E8C",
  "day.3": "\u5468\u4E09",
  "day.4": "\u5468\u56DB",
  "day.5": "\u5468\u4E94",
  "day.6": "\u5468\u516D",
  "day.7": "\u5468\u65E5",
  "status.active": "\u5DF2\u542F\u7528",
  "status.paused": "\u5DF2\u6682\u505C",
  "status.ended": "\u5DF2\u7ED3\u675F",
  "status.delivered": "\u5DF2\u6295\u9012",
  "status.running": "\u6267\u884C\u4E2D",
  "card.more": "\u66F4\u591A\u64CD\u4F5C",
  "card.confirmDelete": "\u786E\u8BA4\u5220\u9664\u8FD9\u4E2A\u5B9A\u65F6\u4EFB\u52A1\uFF1F",
  "card.confirmDeleteHint": "\u6295\u9012\u8BB0\u5F55\u4F1A\u4E00\u5E76\u5220\u9664\uFF1B\u4F1A\u8BDD\u548C\u5DF2\u6295\u9012\u7684\u6D88\u606F\u4F1A\u4FDD\u7559\u3002",
  "card.confirm": "\u786E\u8BA4\u5220\u9664",
  "card.cancel": "\u53D6\u6D88",
  "run.openSession": "\u6253\u5F00\u4F1A\u8BDD",
  "runs.empty": "\u8FD8\u6CA1\u6709\u6295\u9012\u8BB0\u5F55\u3002\u4F60\u53EF\u4EE5\u7ACB\u5373\u8FD0\u884C\u4E00\u6B21\uFF0C\u6216\u7B49\u5F85\u8BA1\u5212\u89E6\u53D1\u3002",
  "stats.next": "\u4E0B\u6B21",
  "stats.noneScheduled": "\u6682\u65E0\u8BA1\u5212",
  "overview.empty": "\u8FD8\u6CA1\u6709\u5B9A\u65F6\u4EFB\u52A1\u3002",
  "empty.title": "\u8BA9\u91CD\u590D\u7684\u7F16\u7801\u5DE5\u4F5C\u81EA\u52A8\u8FD0\u884C",
  "empty.body": "\u8BBE\u7F6E\u4E00\u4E2A\u660E\u786E\u7684\u4EFB\u52A1\u3001\u8FD0\u884C\u65F6\u95F4\u548C\u6267\u884C\u4F4D\u7F6E\u3002",
  "schedule.onceAt": "\u5355\u6B21 \xB7 {time}",
  "schedule.everyMinutes": "\u6BCF {count} \u5206\u949F",
  "schedule.everySeconds": "\u6BCF {count} \u79D2",
  "schedule.dailyAt": "\u6BCF\u5929 \xB7 {time}",
  "schedule.weeklyAt": "{days} \xB7 {time}",
  "schedule.hourlyAt": "\u6BCF\u5C0F\u65F6 :{minute}",
  "schedule.monthlyAt": "\u6BCF\u6708 {day} \u65E5 \xB7 {time}",
  "schedule.customAt": "\u6BCF {count} \u5929 \xB7 {time}",
  loading: "\u6B63\u5728\u52A0\u8F7D\u5B9A\u65F6\u4EFB\u52A1\u2026",
  "error.title": "\u65E0\u6CD5\u52A0\u8F7D\u5B9A\u65F6\u4EFB\u52A1",
  "section.refresh": "\u5237\u65B0",
  "error.retry": "\u91CD\u8BD5",
  "error.action": "\u64CD\u4F5C\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  "error.taskMissing": "\u8BE5\u5B9A\u65F6\u4EFB\u52A1\u5DF2\u4E0D\u5B58\u5728\u3002",
  "error.offline": "\u65E0\u6CD5\u8FDE\u63A5 DSH \u5BBF\u4E3B\uFF0C\u8BF7\u786E\u8BA4\u5B83\u4ECD\u5728\u8FD0\u884C\u540E\u91CD\u8BD5\u3002",
  "error.executionPending": "\u4E0A\u4E00\u6B21\u8FD0\u884C\u8FD8\u5728\u6392\u961F\u6216\u6267\u884C\u4E2D\uFF0C\u8BF7\u7B49\u5B83\u7ED3\u675F\u540E\u518D\u8BD5\u3002",
  "error.conflict": "\u4EFB\u52A1\u5DF2\u88AB\u5176\u4ED6\u5165\u53E3\u4FEE\u6539\uFF0C\u8BF7\u67E5\u770B\u6700\u65B0\u5185\u5BB9\u540E\u91CD\u8BD5\u3002",
  "error.targetArchived": "\u76EE\u6807\u4F1A\u8BDD\u5DF2\u5F52\u6863\uFF0C\u65E0\u6CD5\u6295\u9012\u3002",
  "error.invalidRule": "\u65F6\u95F4\u89C4\u5219\u65E0\u6548\uFF1A{message}",
  "time.now": "\u521A\u521A",
  "time.minuteAgo": "{count} \u5206\u949F\u524D",
  "time.hourAgo": "{count} \u5C0F\u65F6\u524D",
  "time.dayAgo": "{count} \u5929\u524D",
  "time.inMinute": "{count} \u5206\u949F\u540E",
  "time.inHour": "{count} \u5C0F\u65F6\u540E",
  "time.inDay": "{count} \u5929\u540E"
};

// src/client/native-tabs.ts
var NATIVE_TABS_KEY = "__dshNativeTabs";
function createNativeTabRegistry(officialTree) {
  const tabs = /* @__PURE__ */ new Map();
  const sessionFilters = [];
  const listeners2 = /* @__PURE__ */ new Set();
  let cachedTabs = [];
  const rebuild = () => {
    cachedTabs = [...tabs.values()].sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
  };
  const emit = () => {
    for (const listener of listeners2) listener();
  };
  return {
    version: 1,
    officialTree,
    sessionFilters,
    getTabs() {
      return cachedTabs;
    },
    subscribe(listener) {
      listeners2.add(listener);
      return () => {
        listeners2.delete(listener);
      };
    },
    insert(tab) {
      if (tab.id === "") return () => void 0;
      const existed = tabs.get(tab.id);
      tabs.set(tab.id, tab);
      if (existed !== tab) {
        rebuild();
        emit();
      }
      return () => {
        tabs.delete(tab.id);
        rebuild();
        emit();
      };
    },
    addSessionFilter(filter) {
      sessionFilters.push(filter);
      emit();
      return () => {
        const index = sessionFilters.indexOf(filter);
        if (index >= 0) sessionFilters.splice(index, 1);
        emit();
      };
    }
  };
}
function getNativeTabRegistry(target) {
  if (target === void 0 || target === null || typeof target !== "object" && typeof target !== "function") return void 0;
  const registry = target[NATIVE_TABS_KEY];
  if (registry === void 0 || registry === null || typeof registry !== "object") return void 0;
  return typeof registry.insert === "function" ? registry : void 0;
}
function attachNativeTabRegistry(target, registry) {
  try {
    target[NATIVE_TABS_KEY] = registry;
  } catch {
  }
  return registry;
}
function findNativeTabRegistry(entry) {
  const record = entry;
  return getNativeTabRegistry(entry) ?? getNativeTabRegistry(record?.component);
}
function isForeignSidebarHost(component) {
  if (component === void 0 || component === null) return false;
  const flags = component;
  if (flags.__dshNativeTabHost === true) return true;
  if (flags.__imConnectWrapped === true) return true;
  return getNativeTabRegistry(component) !== void 0;
}

// src/client/native-session-list.tsx
var import_react8 = require("react");
var import_react_dom3 = require("react-dom");
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/native-session-menu.ts
function resolveEventElement(target) {
  if (target == null || typeof target !== "object") return null;
  const node = target;
  if (node.nodeType === 3 || node.nodeType === 8) {
    return node.parentElement ?? null;
  }
  return node;
}
function shouldCloseNativeSessionMenu(target, keepInside) {
  const el = resolveEventElement(target);
  if (el == null) return true;
  return !keepInside.some((root) => {
    if (root == null || typeof root !== "object") return false;
    if (root === el) return true;
    const box = root;
    return typeof box.contains === "function" && box.contains(el);
  });
}
function pointerPoint(event) {
  const x = Number(event?.clientX);
  const y = Number(event?.clientY);
  return {
    x: Number.isFinite(x) ? x : 8,
    y: Number.isFinite(y) ? y : 8
  };
}
function clampMenuPoint(x, y, width, height, viewport) {
  const pad2 = 8;
  const vw = viewport.width || width + pad2 * 2;
  const vh = viewport.height || height + pad2 * 2;
  return {
    x: Math.max(pad2, Math.min(x, Math.max(pad2, vw - width - pad2))),
    y: Math.max(pad2, Math.min(y, Math.max(pad2, vh - height - pad2)))
  };
}
function nextOpenSessionMenu(current, clicked, point) {
  if (current?.id === clicked) return null;
  return { id: clicked, x: point.x, y: point.y };
}
function nativeSessionMenuStyle(point, size = { width: 218, height: 176 }, viewport = { width: 1e3, height: 800 }) {
  const pos = clampMenuPoint(point.x, point.y, size.width, size.height, viewport);
  return {
    position: "fixed",
    zIndex: 4e3,
    left: `${Math.round(pos.x)}px`,
    top: `${Math.round(pos.y)}px`
  };
}
function nativeSessionHoverStyle(row, card, viewport) {
  const pad2 = 8;
  const left = row.right + pad2;
  const top = row.top + card.height > viewport.height - pad2 ? Math.max(pad2, viewport.height - card.height - pad2) : Math.max(pad2, row.top);
  return {
    position: "fixed",
    zIndex: 4100,
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`
  };
}
function relativeTime(value, t, now = Date.now()) {
  const ts = Date.parse(value || "");
  if (!Number.isFinite(ts)) return "";
  const delta = Math.max(0, now - ts);
  const min = Math.floor(delta / 6e4);
  if (min < 1) return t("time.now");
  if (min < 60) return t("time.minuteAgo", { count: min });
  const hour = Math.floor(min / 60);
  if (hour < 24) return t("time.hourAgo", { count: hour });
  return t("time.dayAgo", { count: Math.floor(hour / 24) });
}

// src/client/native-group-actions.ts
var ARCHIVE_MANAGER_PLUGIN = "@michengai/dsh-archive-manager";
function hasArchiveManagerPlugin(root) {
  return root?.querySelector(`[data-plugin="${ARCHIVE_MANAGER_PLUGIN}"]`) != null;
}
function scheduledGroupShowsActiveFolder(expanded, sessionIds, selectedId) {
  return expanded && selectedId !== null && sessionIds.includes(selectedId);
}
async function archiveScheduledGroup(sessionIds, archiveSession) {
  for (const sessionId of sessionIds) await archiveSession(sessionId);
}

// src/client/schedule-rail-model.ts
var NATIVE_SIDEBAR_TAB_KEY = "dsh-automation.sidebar-tab";
var COLLAPSED_SCHEDULED_SESSION_LIMIT = 5;
function resolveArchiveSession(ctx, props) {
  const hostArchive = props.archiveSession;
  if (typeof hostArchive === "function") return hostArchive;
  let workspace;
  try {
    workspace = ctx.uiWorkspace;
  } catch {
    return void 0;
  }
  if (workspace === void 0) return void 0;
  const archive = workspace.archiveSession;
  if (typeof archive !== "function") return void 0;
  return (sessionId) => workspace.archiveSession(sessionId);
}
function formatRunStamp(iso) {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return iso;
  const date = `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  const time = `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
  return `${date} ${time}`;
}
function scheduledSessionsView(sessions, expanded, limit = COLLAPSED_SCHEDULED_SESSION_LIMIT) {
  const hiddenCount = Math.max(0, sessions.length - limit);
  const expandable = hiddenCount > 0;
  return {
    visible: expanded || !expandable ? sessions : sessions.slice(0, limit),
    hiddenCount,
    expandable
  };
}
function groupScheduledSessions(automations, runs) {
  return automations.map(({ id, name: name2 }) => {
    const latest = /* @__PURE__ */ new Map();
    for (const run of runs) {
      if (run.automationId !== id || run.sessionId === void 0 || run.sessionId === "") continue;
      const stamp = Date.parse(run.deliveredAt ?? run.scheduledFor);
      const current = latest.get(run.sessionId);
      if (current === void 0 || stamp > current.stamp) {
        latest.set(run.sessionId, {
          run,
          stamp: Number.isFinite(stamp) ? stamp : 0,
          running: run.status === "running"
        });
      } else if (run.status === "running" && !current.running) {
        latest.set(run.sessionId, { ...current, running: true });
      }
    }
    const sessions = [...latest.entries()].sort((left, right) => right[1].stamp - left[1].stamp).map(([sessionId, { run, running }]) => ({
      id: sessionId,
      running,
      status: running ? "running" : run.status,
      label: formatRunStamp(run.deliveredAt ?? run.scheduledFor) + " - " + name2,
      latestAt: run.deliveredAt ?? run.scheduledFor
    }));
    return { id, name: name2, sessions };
  });
}
function keepScheduledSessionLink(sessionId, archived, presentIds) {
  if (sessionId === void 0 || sessionId === "") return false;
  if (archived.has(sessionId)) return false;
  if (presentIds === void 0) return true;
  return presentIds.has(sessionId);
}
function isHiddenSidebarSessionId(id, hiddenIds = /* @__PURE__ */ new Set()) {
  return id.startsWith("im:") || hiddenIds.has(id);
}
function isNativeTaskSession(item, hiddenIds = /* @__PURE__ */ new Set()) {
  if (item === void 0 || item.blank === true) return false;
  if (item.origin === "im" || item.origin === "subagent") return false;
  const id = item.id ?? "";
  if (id.startsWith("im:")) return false;
  return !hiddenIds.has(id);
}
function groupNativeTaskSessions(sessions, workspaces, ungroupedLabel, hiddenIds = /* @__PURE__ */ new Set()) {
  const byId = sessions.byId ?? {};
  const archived = new Set(workspaces?.archivedSessionIds ?? []);
  const assigned = /* @__PURE__ */ new Set();
  const groups = [];
  for (const workspace of workspaces?.items ?? []) {
    const items = (workspace.sessionIds ?? []).map((id) => byId[id]).filter((item) => item !== void 0 && item.id !== void 0 && isNativeTaskSession(item, hiddenIds) && !archived.has(item.id));
    for (const item of items) {
      if (item.id !== void 0) assigned.add(item.id);
    }
    if (items.length > 0) {
      groups.push({
        id: workspace.workspaceId ?? workspace.id ?? workspace.path ?? workspace.title ?? "workspace",
        label: workspace.title || workspace.path || ungroupedLabel,
        sessions: items
      });
    }
  }
  const ungrouped = (sessions.ids ?? []).map((id) => byId[id]).filter((item) => item !== void 0 && item.id !== void 0 && !assigned.has(item.id) && isNativeTaskSession(item, hiddenIds) && !archived.has(item.id));
  if (ungrouped.length > 0) groups.push({ id: "", label: ungroupedLabel, sessions: ungrouped });
  return groups;
}
function readNativeSidebarTab(raw) {
  if (raw === "channels" || raw === "schedule" || raw === "tasks") return raw;
  return "tasks";
}
function shouldFollowSessionTab(previousCurrent, current) {
  const prev = previousCurrent ?? "";
  const next = current ?? "";
  return next !== "" && prev !== next;
}
function ownedSidebarTabIds(input) {
  const ids = ["tasks"];
  for (const id of input.extraTabIds) {
    if (id === "" || id === "tasks" || id === "schedule" || ids.includes(id)) continue;
    ids.push(id);
  }
  if (input.channelsReady && !ids.includes("channels")) ids.push("channels");
  ids.push("schedule");
  return ids;
}
function resolveVisibleSidebarTab(input) {
  if (input.extraTabIds.includes(input.tab)) return input.tab;
  if (input.tab === "channels" && !input.channelsReady) return "tasks";
  return input.tab;
}
function tabForSessionId(sessionId, hiddenIds) {
  if (sessionId === void 0 || sessionId === null || sessionId === "") return void 0;
  if (hiddenIds?.has(sessionId) === true) return "schedule";
  if (sessionId.startsWith("im:")) return "channels";
  return void 0;
}
var taskFilterCache = /* @__PURE__ */ new WeakMap();
var workspaceFilterCache = /* @__PURE__ */ new WeakMap();
function hiddenCacheKey(hiddenIds) {
  if (hiddenIds.size === 0) return "";
  return [...hiddenIds].sort().join("\0");
}
function filterTaskSessionState(state, hiddenIds = /* @__PURE__ */ new Set()) {
  const src = state ?? { ids: [], byId: {}, current: null };
  const key = hiddenCacheKey(hiddenIds);
  if (typeof src === "object" && src !== null) {
    const hit = taskFilterCache.get(src);
    if (hit !== void 0 && hit.key === key) return hit.result;
  }
  const ids = (src.ids ?? []).filter((id) => !isHiddenSidebarSessionId(String(id), hiddenIds));
  const unchanged = ids.length === (src.ids ?? []).length;
  const result = unchanged ? src : { ...src, ids, byId: Object.fromEntries(ids.map((id) => [id, src.byId?.[id]]).filter((entry) => entry[1] !== void 0)) };
  if (typeof src === "object" && src !== null) taskFilterCache.set(src, { key, result });
  return result;
}
async function ensureOpenScheduledSession(input) {
  const id = input.id.trim();
  if (id === "") return false;
  if (input.listed?.(id) !== true && input.refresh !== void 0) {
    await input.refresh().catch(() => void 0);
  }
  try {
    input.open(id);
    return true;
  } catch {
    return false;
  }
}
function filterWorkspaceListState(state, hiddenIds = /* @__PURE__ */ new Set()) {
  const src = state ?? { items: [], archivedSessionIds: [] };
  const key = hiddenCacheKey(hiddenIds);
  if (typeof src === "object" && src !== null) {
    const hit = workspaceFilterCache.get(src);
    if (hit !== void 0 && hit.key === key) return hit.result;
  }
  let changed = false;
  const items = (src.items ?? []).map((workspace) => {
    const sessionIds = (workspace.sessionIds ?? []).filter((sid) => !isHiddenSidebarSessionId(String(sid), hiddenIds));
    if (sessionIds.length !== (workspace.sessionIds ?? []).length) {
      changed = true;
      return { ...workspace, sessionIds };
    }
    return workspace;
  });
  const result = changed ? { ...src, items } : src;
  if (typeof src === "object" && src !== null) workspaceFilterCache.set(src, { key, result });
  return result;
}
function wrapperFlags(component) {
  if (component === void 0 || component === null || typeof component !== "function" && typeof component !== "object") return {};
  return component;
}
function isOwnAutomationWrapper(component) {
  return wrapperFlags(component).__dshAutomationWrapped === true;
}
function resolveOfficialTreeComponent(component) {
  const seen = /* @__PURE__ */ new Set();
  let current = component;
  while (current !== void 0 && current !== null && !seen.has(current)) {
    seen.add(current);
    const flags = wrapperFlags(current);
    const next = flags.__dshAutomationOriginal ?? flags.__imConnectOriginal;
    if (next !== void 0 && next !== current) {
      current = next;
      continue;
    }
    if (flags.__dshAutomationWrapped === true || flags.__imConnectWrapped === true) return void 0;
    return current;
  }
  return void 0;
}
function isAutomationWorkspaceWrapper(item) {
  const record = item;
  const id = String(record?.options?.id ?? "");
  const name2 = String(record?.component?.displayName ?? record?.component?.name ?? "");
  return id === "dsh-automation-native-switcher" || id === "dsh-automation-wrap-bump" || name2 === "AutomationNativeWorkspaceShell" || name2 === "AutomationWrapBump" || isOwnAutomationWrapper(record?.component);
}
function pickWrappableWorkspacesEntry(entries) {
  for (const item of entries) {
    const record = item;
    if (record?.component === void 0) continue;
    if (isAutomationWorkspaceWrapper(item)) continue;
    return item;
  }
  return void 0;
}
function applyWorkspaceBrowserQuery(groups, query, sort, groupMode = "workspace") {
  const needle = query.trim().toLocaleLowerCase();
  const filtered = groups.map((group) => {
    if (needle === "") return group;
    if (group.name.toLocaleLowerCase().includes(needle)) return group;
    const sessions = group.sessions.filter((session) => `${session.title ?? ""} ${session.label ?? ""}`.toLocaleLowerCase().includes(needle));
    return { ...group, sessions };
  }).filter((group) => needle === "" || group.sessions.length > 0 || group.name.toLocaleLowerCase().includes(needle));
  if (groupMode === "list") {
    const sessions = filtered.flatMap((group) => [...group.sessions]);
    if (sort === "time") sessions.sort((left, right) => sessionTime(right) - sessionTime(left));
    const emptyGroups = filtered.filter((group) => group.sessions.length === 0);
    const sessionGroup = filtered.find((group) => group.sessions.length > 0);
    return sessionGroup === void 0 ? emptyGroups : [{ ...sessionGroup, name: "", sessions }, ...emptyGroups];
  }
  if (sort === "manual") return filtered;
  return [...filtered].sort((left, right) => latestSessionTime(right) - latestSessionTime(left));
}
function sessionTime(session) {
  const ts = Date.parse(session.updatedAt ?? "");
  return Number.isFinite(ts) ? ts : 0;
}
function latestSessionTime(group) {
  let latest = 0;
  for (const session of group.sessions) {
    const ts = sessionTime(session);
    if (ts > latest) latest = ts;
  }
  return latest;
}

// src/client/workspace-toolbar.tsx
var import_react7 = require("react");
var import_jsx_runtime8 = require("react/jsx-runtime");
function officialSearchIconSize(expanded) {
  return expanded ? 11 : 14;
}
function WorkspaceToolbar({
  t,
  query,
  onQueryChange,
  onCreateTask
}) {
  const [searching, setSearching] = (0, import_react7.useState)(query.trim() !== "");
  const inputRef = (0, import_react7.useRef)(null);
  const rootRef = (0, import_react7.useRef)(null);
  const searchSize = officialSearchIconSize(searching);
  (0, import_react7.useEffect)(() => {
    if (searching) inputRef.current?.focus();
  }, [searching]);
  const openSearch = () => {
    setSearching(true);
  };
  const closeSearch = () => {
    onQueryChange("");
    setSearching(false);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: searching ? "dsh-st-n-toolbar is-search" : "dsh-st-n-toolbar", ref: rootRef, children: [
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: "dsh-st-n-head-label", children: t("sidebar.workspaces") }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "dsh-st-n-search-slot", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "dsh-st-n-search", onClick: openSearch, children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", className: "dsh-st-n-search-btn", "aria-label": t("sidebar.search"), "aria-expanded": searching, onClick: openSearch, children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(SearchOutlineIcon, { width: searchSize, height: searchSize }) }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("input", { ref: inputRef, className: "dsh-st-n-search-input", value: query, placeholder: t("sidebar.searchSessions"), "aria-label": t("sidebar.searchSessions"), tabIndex: searching ? 0 : -1, "aria-hidden": !searching, onChange: (event) => onQueryChange(event.target.value), onKeyDown: (event) => {
        if (event.key === "Escape") closeSearch();
      } }),
      searching && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", className: "dsh-st-n-search-clear", "aria-label": t("sidebar.clearSearch"), onClick: (event) => {
        event.stopPropagation();
        closeSearch();
      }, children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(CloseOutlineIcon, { width: 14, height: 14 }) })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "dsh-st-n-head-acts", children: onCreateTask !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", className: "dsh-st-n-head-btn", "aria-label": t("action.create"), title: t("action.create"), onClick: onCreateTask, children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(PlusIcon, { width: 16, height: 16 }) }) })
  ] });
}

// src/client/native-session-list.tsx
var import_jsx_runtime9 = require("react/jsx-runtime");
var EMPTY_SESSION_BY_ID = {};
function NativeScheduleSessionList(props) {
  const { t, runtime, listFiles, openSession, useSessions, useWorkspaces, renameSession, archiveSession, forkSession } = props;
  const state = (0, import_react8.useSyncExternalStore)(runtime.source.subscribe, runtime.source.getSnapshot, runtime.source.getSnapshot);
  const selectedId = useSessions ? useSessions((snap) => snap.current ?? null) : null;
  const sessionById = useSessions ? useSessions((snap) => snap.byId ?? EMPTY_SESSION_BY_ID) : EMPTY_SESSION_BY_ID;
  const archivedIds = useWorkspaces ? useWorkspaces((snap) => snap.archivedSessionIds ?? []) : [];
  const [folded, setFolded] = (0, import_react8.useState)({});
  const [expandedGroups, setExpandedGroups] = (0, import_react8.useState)({});
  const [openMenu, setOpenMenu] = (0, import_react8.useState)(null);
  const [openGroupMenu, setOpenGroupMenu] = (0, import_react8.useState)();
  const [archiveGroupTarget, setArchiveGroupTarget] = (0, import_react8.useState)();
  const [archiveGroupBusy, setArchiveGroupBusy] = (0, import_react8.useState)(false);
  const [archiveGroupError, setArchiveGroupError] = (0, import_react8.useState)();
  const [deleteTaskTarget, setDeleteTaskTarget] = (0, import_react8.useState)();
  const [deleteTaskBusy, setDeleteTaskBusy] = (0, import_react8.useState)(false);
  const [deleteTaskError, setDeleteTaskError] = (0, import_react8.useState)();
  const [actionError, setActionError] = (0, import_react8.useState)();
  const [editTaskTarget, setEditTaskTarget] = (0, import_react8.useState)();
  const [creatingTask, setCreatingTask] = (0, import_react8.useState)(false);
  const [archiveManagerInstalled, setArchiveManagerInstalled] = (0, import_react8.useState)(() => typeof document !== "undefined" && hasArchiveManagerPlugin(document));
  const [query, setQuery] = (0, import_react8.useState)("");
  const archived = (0, import_react8.useMemo)(() => new Set(archivedIds), [archivedIds]);
  const sessionMentions = (0, import_react8.useMemo)(() => Object.entries(sessionById).map(([id, session]) => ({ id, ...(session.title ?? session.displayTitle) === void 0 ? {} : { title: session.title ?? session.displayTitle } })).filter((item) => !archived.has(item.id)), [sessionById, archived]);
  const listedIds = useSessions ? useSessions((snap) => Array.isArray(snap.ids) ? snap.ids : void 0) : void 0;
  const presentIds = (0, import_react8.useMemo)(() => {
    if (listedIds !== void 0) return new Set(listedIds);
    const keys = Object.keys(sessionById);
    return keys.length > 0 ? new Set(keys) : void 0;
  }, [listedIds, sessionById]);
  const groups = (0, import_react8.useMemo)(() => {
    const snapshot = state.snapshot;
    if (snapshot === void 0) return [];
    const automationById = new Map(snapshot.automations.map((item) => [item.id, item]));
    return groupScheduledSessions(snapshot.automations, snapshot.runs).map((group) => ({
      ...group,
      automation: automationById.get(group.id),
      sessions: group.sessions.filter((session) => keepScheduledSessionLink(session.id, archived, presentIds)).map((session) => {
        const run = snapshot.runs.find((item) => item.automationId === group.id && item.sessionId === session.id);
        const latestAt = session.latestAt ?? (run && (run.deliveredAt || run.scheduledFor)) ?? "";
        return {
          ...session,
          title: formatRunStamp(latestAt),
          updatedAt: latestAt,
          running: session.running || sessionById[session.id]?.running === true
        };
      })
    }));
  }, [archived, presentIds, sessionById, state.snapshot]);
  const visibleGroups = (0, import_react8.useMemo)(() => applyWorkspaceBrowserQuery(groups.map((group) => ({ ...group, name: group.name })), query, "time", "workspace"), [groups, query]);
  (0, import_react8.useEffect)(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const refresh = () => {
      setArchiveManagerInstalled(hasArchiveManagerPlugin(document));
    };
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
    };
  }, []);
  const canArchiveGroup = archiveManagerInstalled && archiveSession !== void 0;
  const reportActionError = (caught) => {
    setActionError(scheduleErrorMessage(caught, t));
  };
  const confirmArchiveGroup = () => {
    if (archiveGroupTarget === void 0 || archiveSession === void 0 || archiveGroupBusy) return;
    const target = archiveGroupTarget;
    setArchiveGroupBusy(true);
    setArchiveGroupError(void 0);
    void archiveScheduledGroup(target.sessionIds, archiveSession).then(() => {
      setArchiveGroupTarget(void 0);
    }).catch((caught) => {
      setArchiveGroupError(caught instanceof Error ? caught.message : t("error.action"));
    }).finally(() => {
      setArchiveGroupBusy(false);
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-st-n", children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(import_jsx_runtime9.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(WorkspaceToolbar, { t, query, onQueryChange: setQuery, onCreateTask: () => setCreatingTask(true) }),
      actionError !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "dsh-st-error", role: "alert", children: actionError }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-st-n-tree", role: "tree", children: [
        state.phase === "loading" && visibleGroups.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "dsh-st-n-empty", children: t("loading") }),
        visibleGroups.length === 0 && state.phase !== "loading" && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "dsh-st-n-empty", children: t("sidebar.empty") }),
        visibleGroups.map((group) => {
          const expanded = folded[group.id] !== true;
          const showAllSessions = expandedGroups[group.id] === true;
          const sessionView = scheduledSessionsView(group.sessions, showAllSessions);
          const hasCurrentSession = scheduledGroupShowsActiveFolder(expanded, group.sessions.map((session) => session.id), selectedId);
          return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-st-n-group", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
              NativeScheduleGroupRow,
              {
                t,
                id: group.id,
                name: group.name,
                ...group.automation === void 0 ? {} : { automation: group.automation },
                sessionIds: group.sessions.map((session) => session.id),
                expanded,
                hasCurrentSession,
                menuOpen: openGroupMenu === group.id,
                canArchiveGroup,
                onRunTask: () => {
                  setActionError(void 0);
                  void runtime.runNow(group.id).catch(reportActionError);
                },
                onToggleTask: () => {
                  setActionError(void 0);
                  void runtime.mutateAutomation(group.id, group.automation?.status === "active" ? "pause" : "resume").catch(reportActionError);
                },
                onDeleteTask: () => {
                  if (group.automation !== void 0) {
                    setDeleteTaskError(void 0);
                    setDeleteTaskTarget(group.automation);
                  }
                },
                onToggle: () => {
                  setFolded((current) => ({ ...current, [group.id]: expanded }));
                  if (expanded) {
                    setExpandedGroups((current) => {
                      if (current[group.id] !== true) return current;
                      const next = { ...current };
                      delete next[group.id];
                      return next;
                    });
                  }
                },
                onMenuChange: (open) => {
                  setOpenMenu(null);
                  setOpenGroupMenu(open ? group.id : void 0);
                },
                onTaskSettings: () => {
                  if (group.automation !== void 0) setEditTaskTarget(group.automation);
                },
                onArchiveGroup: () => {
                  setArchiveGroupError(void 0);
                  setArchiveGroupTarget({ id: group.id, name: group.name, sessionIds: group.sessions.map((session) => session.id) });
                }
              }
            ),
            expanded && sessionView.visible.map((session) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
              NativeSessionRow,
              {
                t,
                id: session.id,
                title: session.title,
                hoverTitle: String(sessionById[session.id]?.displayTitle ?? sessionById[session.id]?.title ?? group.name),
                updatedAt: session.updatedAt,
                running: session.running,
                selected: selectedId === session.id,
                menuOpen: openMenu?.id === session.id,
                menuPoint: openMenu === null || openMenu.id !== session.id ? { x: 8, y: 8 } : { x: openMenu.x, y: openMenu.y },
                onToggleMenu: (event) => {
                  setOpenGroupMenu(void 0);
                  setOpenMenu((current) => nextOpenSessionMenu(current, session.id, pointerPoint(event)));
                },
                onCloseMenu: () => setOpenMenu((current) => current?.id === session.id ? null : current),
                onOpen: () => {
                  setOpenMenu(null);
                  openSession?.(session.id);
                },
                ...renameSession === void 0 ? {} : { renameSession },
                ...archiveSession === void 0 ? {} : { archiveSession },
                ...forkSession === void 0 ? {} : { forkSession }
              },
              session.id
            )),
            expanded && sessionView.expandable && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
              "button",
              {
                type: "button",
                className: "dsh-st-n-overflow",
                "aria-expanded": showAllSessions,
                onClick: (event) => {
                  event.stopPropagation();
                  setOpenMenu(null);
                  setExpandedGroups((current) => ({ ...current, [group.id]: !showAllSessions }));
                },
                children: showAllSessions ? t("session.collapseMore") : t("session.expandMore", { count: sessionView.hiddenCount })
              }
            )
          ] }, group.id);
        })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
      import_dsh_client_ui_primitives.Modal,
      {
        open: archiveGroupTarget !== void 0,
        onClose: () => {
          if (archiveGroupBusy) return;
          setArchiveGroupTarget(void 0);
          setArchiveGroupError(void 0);
        },
        closeLabel: t("session.archiveGroupClose"),
        title: t("session.archiveGroup"),
        footer: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-st-n-dialog-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", disabled: archiveGroupBusy, onClick: () => {
            setArchiveGroupTarget(void 0);
            setArchiveGroupError(void 0);
          }, children: t("session.archiveGroupCancel") }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(import_dsh_client_ui_primitives.Button, { variant: "outline", className: "dsh-st-n-danger-button", disabled: archiveGroupBusy, onClick: confirmArchiveGroup, children: t("session.archiveGroupConfirm") })
        ] }),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "dsh-st-n-dialog-copy", children: archiveGroupTarget === void 0 ? "" : t("session.archiveGroupDescription", { name: archiveGroupTarget.name, count: archiveGroupTarget.sessionIds.length }) }),
          archiveGroupBusy && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "dsh-st-n-dialog-status", role: "status", children: t("session.archiveGroupPending") }),
          archiveGroupError !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "dsh-st-n-dialog-error", role: "alert", children: t("session.archiveGroupFailed", { message: archiveGroupError }) })
        ]
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
      DeleteConfirmation,
      {
        target: deleteTaskTarget,
        t,
        busy: deleteTaskBusy,
        ...deleteTaskError === void 0 ? {} : { error: deleteTaskError },
        onCancel: () => {
          setDeleteTaskTarget(void 0);
          setDeleteTaskError(void 0);
        },
        onConfirm: () => {
          const target = deleteTaskTarget;
          if (target === void 0) return;
          setDeleteTaskBusy(true);
          void runtime.mutateAutomation(target.id, "delete").then(() => {
            setDeleteTaskTarget(void 0);
            setDeleteTaskError(void 0);
          }).catch((caught) => {
            setDeleteTaskError(scheduleErrorMessage(caught, t));
          }).finally(() => setDeleteTaskBusy(false));
        }
      }
    ),
    editTaskTarget !== void 0 && state.snapshot !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
      AutomationTaskEditor,
      {
        item: editTaskTarget,
        snapshot: state.snapshot,
        t,
        runtime,
        ...listFiles === void 0 ? {} : { listFiles },
        sessions: sessionMentions,
        onClose: () => setEditTaskTarget(void 0)
      }
    ),
    creatingTask && state.snapshot !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(AutomationTaskCreator, { snapshot: state.snapshot, t, runtime, ...listFiles === void 0 ? {} : { listFiles }, sessions: sessionMentions, onClose: () => setCreatingTask(false) })
  ] });
}
function NativeScheduleGroupRow(props) {
  const { t, id, name: name2, automation, expanded, hasCurrentSession, menuOpen, canArchiveGroup, onToggle, onMenuChange, onTaskSettings, onArchiveGroup, onRunTask, onToggleTask, onDeleteTask } = props;
  const rowRef = (0, import_react8.useRef)(null);
  const hoverRef = (0, import_react8.useRef)(null);
  const [hoverOpen, setHoverOpen] = (0, import_react8.useState)(false);
  const [hoverStyle, setHoverStyle] = (0, import_react8.useState)({});
  const hoverTimer = (0, import_react8.useRef)(void 0);
  (0, import_react8.useEffect)(() => () => {
    if (hoverTimer.current !== void 0) window.clearTimeout(hoverTimer.current);
  }, []);
  (0, import_react8.useEffect)(() => {
    if (!hoverOpen || menuOpen) return;
    const update = () => {
      const row = rowRef.current?.getBoundingClientRect();
      const card = hoverRef.current;
      if (row === void 0) return;
      const size = card === null ? { width: 240, height: 120 } : { width: card.offsetWidth, height: card.offsetHeight };
      setHoverStyle(nativeSessionHoverStyle({ right: row.right, top: row.top }, size, { width: window.innerWidth, height: window.innerHeight }));
    };
    update();
    window.addEventListener("resize", update);
    document.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("scroll", update, true);
    };
  }, [hoverOpen, menuOpen, name2, automation?.nextRunAt, automation?.status]);
  const showHover = () => {
    if (menuOpen) return;
    if (hoverTimer.current !== void 0) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setHoverOpen(true), 500);
  };
  const hideHover = () => {
    if (hoverTimer.current !== void 0) window.clearTimeout(hoverTimer.current);
    setHoverOpen(false);
  };
  const items = [
    { id: "task-settings", label: t("session.taskSettings"), icon: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PencilIcon, { width: 16, height: 16 }) },
    { id: "run-task", label: t("menu.run"), icon: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PlayIcon, { width: 16, height: 16 }) },
    { id: "toggle-task", label: automation?.status === "active" ? t("menu.pause") : t("menu.resume"), icon: automation?.status === "active" ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PauseIcon, { width: 16, height: 16 }) : /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PlayOutlineIcon, { width: 16, height: 16 }) },
    { id: "delete-task", label: t("menu.delete"), icon: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(TrashIcon, { width: 16, height: 16 }), danger: true },
    ...canArchiveGroup ? [
      { type: "separator", id: "archive-separator" },
      { id: "archive-group", label: t("session.archiveGroup"), icon: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ArchiveIcon, { width: 16, height: 16 }), danger: true }
    ] : []
  ];
  const rowClass = "dsh-st-n-row" + (hasCurrentSession ? " has-current-session" : "") + (menuOpen ? " is-menu" : "");
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
    "div",
    {
      ref: rowRef,
      className: rowClass,
      role: "treeitem",
      "aria-expanded": expanded,
      title: name2,
      "data-n-group": id,
      onClick: onToggle,
      onMouseEnter: showHover,
      onMouseLeave: hideHover,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-st-n-slot dsh-st-n-folder", children: expanded ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(FolderOpenIcon, { width: 16, height: 16 }) : /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(FolderClosedIcon, { width: 16, height: 16 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-st-n-title", children: name2 }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "dsh-st-n-acts", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
            import_dsh_client_ui_primitives.Menu,
            {
              open: menuOpen,
              onClose: () => {
                onMenuChange(false);
              },
              items,
              onSelect: (action) => {
                onMenuChange(false);
                if (action === "task-settings") onTaskSettings();
                if (action === "run-task") onRunTask();
                if (action === "toggle-task") onToggleTask();
                if (action === "delete-task") onDeleteTask();
                if (action === "archive-group") onArchiveGroup();
              },
              portal: true,
              dense: true,
              compact: true,
              anchor: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "button",
                {
                  type: "button",
                  className: "dsh-st-n-ico",
                  "aria-label": t("session.groupActions", { name: name2 }),
                  onMouseDown: (event) => {
                    event.stopPropagation();
                  },
                  onClick: (event) => {
                    event.stopPropagation();
                    onMenuChange(!menuOpen);
                  },
                  children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(EllipsisIcon, { width: 16, height: 16 })
                }
              )
            }
          ),
          canArchiveGroup && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
            "button",
            {
              type: "button",
              className: "dsh-st-n-ico",
              "aria-label": t("session.archiveGroup"),
              onMouseDown: (event) => {
                event.stopPropagation();
              },
              onClick: (event) => {
                event.stopPropagation();
                onArchiveGroup();
              },
              children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ArchiveIcon, { width: 14, height: 14 })
            }
          )
        ] }),
        hoverOpen && !menuOpen && typeof document !== "undefined" && (0, import_react_dom3.createPortal)(
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { ref: hoverRef, className: "dsh-st-n-hover", style: hoverStyle, onMouseEnter: showHover, onMouseLeave: hideHover, children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "dsh-st-n-hover-title", children: name2 }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-st-n-hover-state", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: automation?.status === "active" ? "dsh-st-n-hover-dot is-run" : "dsh-st-n-hover-dot" }),
              automation?.status === "paused" ? t("status.paused") : automation?.status === "ended" ? t("status.ended") : t("status.active")
            ] }),
            automation !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dsh-st-n-hover-schedule", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "dsh-st-chip", children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ClockIcon, {}),
                formatSchedule(automation.schedule, t)
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-st-n-hover-time", children: automation.nextRunAt === void 0 ? t("stats.noneScheduled") : t("history.nextApprox", { when: formatWithin(automation.nextRunAt, /* @__PURE__ */ new Date(), t) }) })
            ] })
          ] }),
          document.body
        )
      ]
    }
  );
}
function NativeSessionRow(props) {
  const { t, id, title, hoverTitle, updatedAt, running, selected, menuOpen, menuPoint, onToggleMenu, onCloseMenu, onOpen, renameSession, archiveSession, forkSession } = props;
  const rowRef = (0, import_react8.useRef)(null);
  const menuRef = (0, import_react8.useRef)(null);
  const hoverRef = (0, import_react8.useRef)(null);
  const [hoverOpen, setHoverOpen] = (0, import_react8.useState)(false);
  const [hoverStyle, setHoverStyle] = (0, import_react8.useState)({});
  const hoverTimer = (0, import_react8.useRef)(void 0);
  const [renaming, setRenaming] = (0, import_react8.useState)(false);
  const [draft, setDraft] = (0, import_react8.useState)(title);
  const [menuStyle, setMenuStyle] = (0, import_react8.useState)({});
  (0, import_react8.useEffect)(() => {
    setDraft(title);
  }, [title]);
  (0, import_react8.useEffect)(() => {
    if (!menuOpen) return;
    const close = (event) => {
      if (!shouldCloseNativeSessionMenu(event.target, [rowRef.current, menuRef.current])) return;
      onCloseMenu();
    };
    const onKey = (event) => {
      if (event.key === "Escape") onCloseMenu();
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, onCloseMenu]);
  (0, import_react8.useLayoutEffect)(() => {
    if (!menuOpen) return;
    const update = () => {
      const el = menuRef.current;
      const size = el === null ? { width: 218, height: 176 } : { width: el.offsetWidth, height: el.offsetHeight };
      setMenuStyle(nativeSessionMenuStyle(menuPoint, size, { width: window.innerWidth, height: window.innerHeight }));
    };
    update();
    window.addEventListener("resize", update);
    document.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("scroll", update, true);
    };
  }, [menuOpen, menuPoint]);
  const run = (action) => {
    void Promise.resolve(action()).catch(() => void 0);
  };
  const rowClass = "dsh-st-n-sess" + (selected ? " is-on" : "") + (menuOpen ? " is-menu" : "");
  if (renaming) {
    return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: rowClass, ref: rowRef, children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("input", { className: "dsh-st-n-rename", value: draft, autoFocus: true, "aria-label": t("session.rename"), onChange: (event) => setDraft(event.target.value), onClick: (event) => event.stopPropagation(), onKeyDown: (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        setRenaming(false);
        if (draft.trim() !== "" && draft.trim() !== title) run(() => renameSession?.(id, draft.trim()));
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setRenaming(false);
        setDraft(title);
      }
    }, onBlur: () => {
      setRenaming(false);
      if (draft.trim() !== "" && draft.trim() !== title) run(() => renameSession?.(id, draft.trim()));
    } }) });
  }
  const menuItems = [
    { id: "rename", label: t("session.rename"), icon: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PencilIcon, { width: 16, height: 16 }), go: () => {
      setRenaming(true);
    } },
    { id: "fork", label: t("session.fork"), icon: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(BranchIcon, { width: 16, height: 16 }), go: () => run(() => forkSession?.(id)) },
    { id: "archive", label: t("session.archive"), icon: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ArchiveIcon, { width: 16, height: 16 }), go: () => run(() => archiveSession?.(id)) }
  ];
  const menu = menuOpen && typeof document !== "undefined" ? (0, import_react_dom3.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { ref: menuRef, className: "dsh-st-n-menu is-float", "data-n-menu": id, style: menuStyle, onMouseDown: (event) => event.stopPropagation(), onClick: (event) => event.stopPropagation(), children: menuItems.map((item) => /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("button", { type: "button", className: void 0, onClick: () => {
      onCloseMenu();
      item.go();
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-st-n-mi", children: item.icon }),
      item.label
    ] }, item.id)) }),
    document.body
  ) : null;
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: rowClass, ref: rowRef, role: "treeitem", tabIndex: 0, "aria-selected": selected, "data-n-menu-root": id, onClick: onOpen, onKeyDown: (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  }, onContextMenu: (event) => {
    event.preventDefault();
    event.stopPropagation();
    onToggleMenu(event);
  }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-st-n-slot", children: running ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(RunningStateDot, {}) : null }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-st-n-title", children: title }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dsh-st-n-time", children: relativeTime(updatedAt, t) }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "dsh-st-n-acts", children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", className: "dsh-st-n-ico", "aria-label": t("session.moreActions", { title }), onMouseDown: (event) => event.stopPropagation(), onClick: (event) => {
        event.stopPropagation();
        onToggleMenu(event);
      }, children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(EllipsisIcon, { width: 16, height: 16 }) }),
      archiveSession !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
        "button",
        {
          type: "button",
          className: "dsh-st-n-ico",
          "aria-label": t("session.archive"),
          onMouseDown: (event) => event.stopPropagation(),
          onClick: (event) => {
            event.stopPropagation();
            run(() => archiveSession?.(id));
          },
          children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ArchiveIcon, { width: 14, height: 14 })
        }
      )
    ] }),
    menu
  ] });
}

// src/client/ScheduleRail.tsx
var import_react9 = require("react");
var import_jsx_runtime10 = require("react/jsx-runtime");
var EMPTY_EXTRA_TABS = [];
var EMPTY_IDS = [];
var noopSubscribe = (_listener) => () => void 0;
var OfficialTreeGuard = class extends import_react9.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.warn("[dsh-automation] official workspace tree crashed", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
};
var AutomationShellGuard = class extends import_react9.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.warn("[dsh-automation] scheduled sidebar crashed; falling back to the native workspace tree", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
};
function NativeScheduleShell({
  t,
  runtime,
  officialTree,
  hostProps,
  openSession,
  archiveSession,
  useSessions,
  useWorkspaces,
  renderSlot,
  hasChannels,
  subscribeChannels,
  tabRegistry,
  wide,
  listFiles
}) {
  const Official = officialTree;
  const [tab, setTab] = (0, import_react9.useState)(() => {
    try {
      return readNativeSidebarTab(window.localStorage.getItem(NATIVE_SIDEBAR_TAB_KEY));
    } catch {
      return "tasks";
    }
  });
  const extraTabs = (0, import_react9.useSyncExternalStore)(
    tabRegistry?.subscribe ?? noopSubscribe,
    () => tabRegistry?.getTabs() ?? EMPTY_EXTRA_TABS,
    () => EMPTY_EXTRA_TABS
  );
  const channelsReady = (0, import_react9.useSyncExternalStore)(
    subscribeChannels ?? noopSubscribe,
    () => {
      try {
        return hasChannels?.() === true;
      } catch {
        return false;
      }
    },
    () => false
  );
  const currentId = useSessions?.((state) => state?.current ?? null);
  const automationState = (0, import_react9.useSyncExternalStore)(runtime.source.subscribe, runtime.source.getSnapshot, runtime.source.getSnapshot);
  const hiddenIds = (0, import_react9.useMemo)(() => new Set(automationState.snapshot?.hiddenSessionIds ?? EMPTY_IDS), [automationState.snapshot?.hiddenSessionIds]);
  const useFilteredSessions = (0, import_react9.useCallback)((selector, eq) => {
    if (useSessions === void 0) return selector({ ids: [], byId: {}, current: null });
    return useSessions((state) => selector(filterTaskSessionState(state, hiddenIds)), eq);
  }, [useSessions, hiddenIds]);
  const useFilteredWorkspaces = (0, import_react9.useCallback)((selector, eq) => {
    if (useWorkspaces === void 0) return selector({ items: [], archivedSessionIds: [] });
    return useWorkspaces((state) => selector(filterWorkspaceListState(state, hiddenIds)), eq);
  }, [useWorkspaces, hiddenIds]);
  (0, import_react9.useEffect)(() => {
    try {
      window.localStorage.setItem(NATIVE_SIDEBAR_TAB_KEY, tab);
    } catch {
    }
  }, [tab]);
  const previousCurrentId = (0, import_react9.useRef)(currentId);
  const tabFollowReady = (0, import_react9.useRef)(false);
  (0, import_react9.useEffect)(() => {
    if (!tabFollowReady.current) {
      tabFollowReady.current = true;
      previousCurrentId.current = currentId;
      return;
    }
    const previous = previousCurrentId.current;
    previousCurrentId.current = currentId;
    if (!shouldFollowSessionTab(previous, currentId)) return;
    const next = tabForSessionId(currentId ?? void 0, hiddenIds);
    const extraIds = extraTabs.map((item) => item.id);
    if (next === "channels" && (channelsReady || extraIds.includes("channels"))) setTab("channels");
    const matched = extraTabs.find((item) => currentId !== void 0 && currentId !== null && item.matchSession?.(String(currentId)) === true);
    if (matched !== void 0 && matched.id !== "schedule") setTab(matched.id);
  }, [currentId, channelsReady, extraTabs, hiddenIds]);
  const rawOfficialProps = { ...hostProps ?? {}, ...wide === void 0 ? {} : { wide } };
  const filteredOfficialProps = {
    ...rawOfficialProps,
    ...useSessions === void 0 ? {} : { useSessions: useFilteredSessions },
    ...useWorkspaces === void 0 ? {} : { useWorkspaces: useFilteredWorkspaces }
  };
  const renderOfficial = (props) => {
    if (Official === void 0) {
      return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(NativeTaskRail, { t, ...openSession === void 0 ? {} : { openSession }, ...useSessions === void 0 ? {} : { useSessions: useFilteredSessions }, ...useWorkspaces === void 0 ? {} : { useWorkspaces } });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(OfficialTreeGuard, { fallback: (0, import_react9.createElement)(Official, rawOfficialProps), children: (0, import_react9.createElement)(Official, props) });
  };
  const renderHostSlot = (name2, props) => {
    if (renderSlot === void 0) return null;
    try {
      return renderSlot(name2, props);
    } catch (error) {
      console.warn(`[dsh-automation] sidebar slot '${name2}' is not renderable by this host`, error);
      return null;
    }
  };
  if (wide === false) {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AutomationShellGuard, { fallback: renderOfficial(rawOfficialProps), children: renderOfficial(filteredOfficialProps) });
  }
  const foreignTabs = extraTabs.filter((item) => item.id !== "schedule");
  const visibleTab = resolveVisibleSidebarTab({
    tab,
    channelsReady,
    extraTabIds: ownedSidebarTabIds({ extraTabIds: foreignTabs.map((item) => item.id), channelsReady })
  });
  const hostedSchedule = extraTabs.find((item) => item.id === "schedule");
  const scheduleBody = hostedSchedule === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(NativeScheduleSessionList, { t, runtime, ...listFiles === void 0 ? {} : { listFiles }, ...openSession === void 0 ? {} : { openSession }, ...archiveSession === void 0 ? {} : { archiveSession }, ...useSessions === void 0 ? {} : { useSessions }, ...useWorkspaces === void 0 ? {} : { useWorkspaces } }) : hostedSchedule.render({ ...hostProps ?? {}, openSession, open: openSession, useSessions, wide: true });
  const nativeFallback = /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-st-official-tree", children: renderOfficial(rawOfficialProps) });
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AutomationShellGuard, { fallback: nativeFallback, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-st-shell-rail", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dsh-st-shell-tabs", role: "tablist", "aria-label": t("sidebar.tabs"), children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", role: "tab", "aria-selected": visibleTab === "tasks", className: visibleTab === "tasks" ? "is-on" : void 0, onClick: () => setTab("tasks"), children: t("sidebar.tasksTab") }),
      foreignTabs.map((item) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", role: "tab", "aria-selected": visibleTab === item.id, className: visibleTab === item.id ? "is-on" : void 0, onClick: () => setTab(item.id), children: item.label }, item.id)),
      channelsReady && foreignTabs.every((item) => item.id !== "channels") && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", role: "tab", "aria-selected": visibleTab === "channels", className: visibleTab === "channels" ? "is-on" : void 0, onClick: () => setTab("channels"), children: t("sidebar.channelsTab") }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", role: "tab", "aria-selected": visibleTab === "schedule", className: visibleTab === "schedule" ? "is-on" : void 0, onClick: () => setTab("schedule"), children: t("sidebar.tab") })
    ] }),
    visibleTab === "schedule" ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-st-shell-body", children: scheduleBody }) : foreignTabs.find((item) => item.id === visibleTab) !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-st-shell-body", children: foreignTabs.find((item) => item.id === visibleTab)?.render({ ...hostProps ?? {}, openSession, open: openSession, useSessions, wide: true }) }) : visibleTab === "channels" ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-st-shell-body", children: renderHostSlot("sidebar.channels", { ...hostProps ?? {}, openSession, open: openSession, useSessions, wide: true, skin: "native" }) }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-st-official-tree", children: renderOfficial(filteredOfficialProps) })
  ] }) });
}
function NativeTaskRail({
  t,
  openSession,
  useSessions,
  useWorkspaces
}) {
  const snap = useSessions === void 0 ? { ids: [], byId: {}, current: null } : useSessions((state) => state ?? { ids: [], byId: {}, current: null });
  const workspaces = useWorkspaces === void 0 ? void 0 : useWorkspaces((state) => state ?? { items: [], archivedSessionIds: [] });
  const groups = groupNativeTaskSessions(snap, workspaces, t("sidebar.ungrouped"));
  if (groups.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-st-rail-empty", children: t("sidebar.tasksEmpty") });
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-st-rail", children: groups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("section", { className: "dsh-st-rail-group", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "dsh-st-rail-head is-static", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dsh-st-rail-title", children: group.label }) }),
    group.sessions.map((item) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
      "button",
      {
        type: "button",
        className: `dsh-st-rail-session${snap.current === item.id ? " is-on" : ""}`,
        onClick: () => {
          if (item.id !== void 0) openSession?.(item.id);
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: item.title || item.id })
      },
      item.id
    ))
  ] }, group.id || "ungrouped")) });
}

// src/client/styles.ts
var STYLE_ID = "dsh-automation-styles";
var CSS_TEXT = `
.dsh-st-main{box-sizing:border-box;min-height:0;height:100%;overflow:auto;padding:24px 28px 32px}
.dsh-st-shell{box-sizing:border-box;max-width:1080px;width:100%;margin:0 auto;padding:0 0 32px;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family,system-ui)}
.dsh-st-top{display:flex;flex-direction:column;align-items:stretch;gap:12px;margin-bottom:12px}
.dsh-st-heading h1,.dsh-st-top h1{margin:0;font-size:20px;line-height:28px;font-weight:650;letter-spacing:-.2px}
.dsh-st-heading p,.dsh-st-top p{margin:4px 0 0;max-width:none;color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:1.5}
.dsh-st-toolbar{display:flex;flex-wrap:nowrap;align-items:center;justify-content:flex-start;gap:8px}
.dsh-st-search{flex:1;min-width:0;max-width:280px;height:32px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-3,var(--dsw-alias-bg-layer-1));color:inherit;font:inherit;font-size:13px}
.dsh-st-btn,.dsh-st-icon{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}
.dsh-st-icon{width:32px;padding:0;flex:none}
.dsh-st-btn--primary{border-color:transparent;background:var(--dsw-alias-button-primary-fill,#fff);color:var(--dsw-alias-label-primary-foreground,#111)}
.dsh-st-btn--danger{border-color:var(--dsw-alias-state-error-primary,#f85149);background:var(--dsw-alias-state-error-primary,#f85149);color:#fff}
.dsh-st-hint{margin:-6px 0 14px;padding:10px 12px;border-radius:12px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12px}
.dsh-st-banner{display:flex;align-items:flex-start;gap:8px;margin-bottom:16px;padding:10px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.5}
.dsh-st-banner>span{display:inline-flex;align-items:flex-start;gap:8px}
.dsh-st-switch{width:42px;height:26px;border:0;border-radius:999px;background:rgba(120,120,128,.36);box-shadow:inset 0 0 0 1px rgba(255,255,255,.06);position:relative;cursor:pointer}
.dsh-st-switch:after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.28);transition:transform .16s ease}
.dsh-st-switch.is-on{background:#34c759}
.dsh-st-switch.is-on:after{transform:translateX(16px)}
.dsh-st-examples{margin-bottom:22px}
.dsh-st-examples-head h2{margin:0 0 10px;font-size:13px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.dsh-st-example-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.dsh-st-example{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-height:132px;padding:14px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.03));color:inherit;text-align:left;cursor:pointer}
.dsh-st-example:hover{border-color:rgba(75,124,255,.45)}
.dsh-st-example strong{font-size:14px}
.dsh-st-example p{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.dsh-st-tabs{display:flex;align-items:center;gap:16px;margin:4px 0 16px}
.dsh-st-tabs>button{padding:8px 0;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.dsh-st-tabs>button.is-on{border-bottom-color:currentColor;color:var(--dsw-alias-label-primary);font-weight:650}
.dsh-st-dropdown{position:relative;min-width:0}
.dsh-st-sort-wrap{display:flex;align-items:center;gap:6px;margin-left:auto}
.dsh-st-dropdown-btn{display:inline-flex;align-items:center;gap:4px;max-width:220px;height:28px;padding:0 10px;border:0;border-radius:999px;background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.14));color:var(--dsw-alias-label-primary,inherit);font-family:inherit;font-size:13px;line-height:20px;cursor:pointer;white-space:nowrap}
.dsh-st-dropdown-btn:hover,.dsh-st-dropdown-btn.is-open{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.18))}
.dsh-st-dropdown-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-st-dropdown-chevron{flex:none;transition:transform .16s ease;transform:rotate(90deg)}
.dsh-st-dropdown-btn.is-open .dsh-st-dropdown-chevron{transform:rotate(-90deg)}
.dsh-st-dropdown-menu{box-sizing:border-box;position:absolute;right:0;top:calc(100% + 6px);z-index:30;width:max-content;min-width:180px;max-width:calc(100vw - 16px);max-height:260px;overflow-x:hidden;overflow-y:auto;padding:6px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));border-radius:12px;background:var(--dsw-alias-bg-layer-3,#303033);box-shadow:var(--dsw-shadow-lv3,0 8px 24px rgba(0,0,0,.32))}
.dsh-st-dropdown-menu.is-float{position:fixed;right:auto;top:auto;z-index:1200}
.dsh-st-dropdown-menu.dsh-st-dropdown-sort{min-width:0;transition:width .12s ease}
.dsh-st-dropdown-row{box-sizing:border-box;display:flex;align-items:center;justify-content:flex-start;gap:8px;width:100%;min-height:36px;padding:6px 10px;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary,inherit);font-family:inherit;font-size:13px;line-height:20px;cursor:pointer;text-align:left}
.dsh-st-dropdown-label-cell{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-st-dropdown-row:not(.has-trailing) .dsh-st-dropdown-label-cell{flex:1}
.dsh-st-dropdown-row.has-trailing .dsh-st-dropdown-label-cell{flex:none}
.dsh-st-dropdown-spacer{min-width:0}
.dsh-st-dropdown-row:not(.has-trailing) .dsh-st-dropdown-spacer{flex:0 0 0}
.dsh-st-dropdown-row.has-trailing .dsh-st-dropdown-spacer{flex:1 1 auto}
.dsh-st-dropdown-row.has-trailing{gap:0}
.dsh-st-dropdown-row.has-trailing .dsh-st-dropdown-label-cell{margin-right:8px}
.dsh-st-dropdown-row.has-trailing .dsh-st-dropdown-default{margin-right:4px}
.dsh-st-dropdown-check{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none}
.dsh-st-dropdown-row:hover,.dsh-st-dropdown-row.is-selected{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.08));color:var(--dsw-alias-label-primary,inherit)}
.dsh-st-dropdown-default{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:auto;min-width:0;height:22px;padding:0 6px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));border-radius:999px;background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.14));color:var(--dsw-alias-label-primary,inherit);font-family:inherit;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap;overflow:hidden}
.dsh-st-dropdown-default:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.2))}
.dsh-st-dropdown-default:disabled,.dsh-st-dropdown-default.is-on{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.08);color:var(--dsw-alias-label-tertiary,#8b8f98);cursor:default}
.dsh-st-dropdown.dsh-st-dropdown-compact .dsh-st-dropdown-btn{font-size:12px;line-height:18px}
.dsh-st-dropdown-menu.dsh-st-dropdown-compact .dsh-st-dropdown-row{font-size:12px;line-height:18px}
.dsh-st-dropdown-menu.dsh-st-dropdown-compact .dsh-st-dropdown-default{font-size:11px;line-height:16px}
.dsh-st-sort-tick{width:16px;height:16px;flex:none}
.dsh-st-filters{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-left:auto}
.dsh-st-filters>button{height:28px;padding:0 10px;border:0;border-radius:999px;background:rgba(255,255,255,.06);color:inherit;font-size:12px}
.dsh-st-filters>button.is-on{background:rgba(255,255,255,.14)}
.dsh-st-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.dsh-st-card,.dsh-st-empty{position:relative;padding:16px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.03))}
.dsh-st-card{cursor:pointer}
.dsh-st-card:hover{border-color:rgba(75,124,255,.45)}
.dsh-st-card h3,.dsh-st-empty h3{margin:10px 0 6px;font-size:14px;font-weight:500}
.dsh-st-card p,.dsh-st-empty p{margin:0 0 14px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.dsh-st-card-head{display:flex;align-items:center;justify-content:space-between}
.dsh-st-card-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:12px;border-top:1px dashed var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary);font-size:12px}
.dsh-st-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.06)}
.dsh-st-more{width:28px;height:28px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}
.dsh-st-menu{position:absolute;top:40px;right:12px;z-index:3;min-width:148px;padding:6px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-base);box-shadow:0 10px 30px rgba(0,0,0,.28)}
.dsh-st-menu button{display:flex;width:100%;align-items:center;gap:8px;padding:8px 10px;border:0;border-radius:8px;background:transparent;color:inherit;cursor:pointer}
.dsh-st-menu button svg{flex:none}
.dsh-st-menu button:hover{background:rgba(255,255,255,.06)}
.dsh-st-menu .is-danger{color:#ff6b6b}
.dsh-st-timeline{display:flex;flex-direction:column;gap:22px;padding-left:10px}
.dsh-st-group{position:relative;padding-left:18px}
.dsh-st-group:before{content:'';position:absolute;top:8px;bottom:0;left:4px;width:1px;background:rgba(255,255,255,.08)}
.dsh-st-group h3{margin:0 0 10px;font-size:13px;font-weight:600}
.dsh-st-run{position:relative;margin:0 0 12px}
/* \u56DE\u6267\u53EA\u8868\u793A\u5DF2\u6295\u9012\uFF1A\u4E2D\u6027\u5706\u70B9\uFF1B\u4ECD\u5728\u6267\u884C\u7684\u6295\u9012\u7528\u4E3B\u9898\u8272\u3002 */
.dsh-st-run:after{content:'';position:absolute;top:6px;left:-18px;width:7px;height:7px;border-radius:50%;background:#8b8f98}
.dsh-st-run.is-running:after{background:var(--dsw-alias-border-active,#4b7cff)}
.dsh-st-run strong{display:block;margin-bottom:4px;font-size:14px}
.dsh-st-run p{display:flex;gap:10px;margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px}
.dsh-st-error{color:#ff6b6b;font-size:12px}
.dsh-st-muted{color:var(--dsw-alias-label-secondary)}
.dsh-st-mask{position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:24px;overflow:auto;background:rgba(0,0,0,.45)}.dsh-st-flyout-root{position:absolute;inset:0;z-index:1200;overflow:visible;pointer-events:none}.dsh-st-flyout-root .dsh-st-select-menu,.dsh-st-flyout-root .dsh-st-model-select-menu{pointer-events:auto}
.dsh-st-modal,.dsh-st-modal *{box-sizing:border-box}.dsh-st-modal{display:flex;flex-direction:column;width:min(760px,calc(100vw - 48px));max-width:100%;max-height:min(92vh,900px);overflow:hidden;padding:24px;border:1px solid var(--dsw-alias-border-l2);border-radius:20px;background:var(--dsw-alias-bg-base)}
.dsh-st-confirm-modal,.dsh-st-confirm-modal *{box-sizing:border-box}.dsh-st-confirm-modal{width:min(420px,calc(100vw - 48px));padding:24px;border:1px solid var(--dsw-alias-border-l2);border-radius:18px;background:var(--dsw-alias-bg-base);box-shadow:var(--dsw-shadow-lv3,0 12px 36px rgba(0,0,0,.36))}.dsh-st-confirm-modal h2{margin:0 0 10px;font-size:18px}.dsh-st-confirm-modal p{margin:0 0 8px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.5}.dsh-st-confirm-modal .dsh-st-confirm-target{color:var(--dsw-alias-label-primary);font-weight:600;overflow-wrap:anywhere}
.dsh-st-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px}
.dsh-st-modal-head h2{margin:0 0 4px;font-size:20px}
.dsh-st-field{display:flex;flex-direction:column;gap:6px;margin-bottom:12px;min-width:0;max-width:100%;font-size:13px}.dsh-st-field:has(.dsh-st-prompt-card){flex:1;min-height:0;margin-bottom:10px}
.dsh-st-field input,.dsh-st-field select,.dsh-st-field textarea{width:100%;padding:9px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:inherit}
.dsh-st-field textarea{min-height:140px;max-width:100%;resize:vertical}
.dsh-st-inline{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.dsh-st-inline select,.dsh-st-inline input{flex:1;min-width:120px}
.dsh-st-weekdays{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}
.dsh-st-weekdays button{min-width:40px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:inherit;cursor:pointer}
.dsh-st-weekdays button.is-on{border-color:#4b7cff;color:#4b7cff}
.dsh-st-check{display:inline-flex;align-items:center;gap:6px;margin:0 0 12px;font-size:12px}
.dsh-st-modal-actions{display:flex;justify-content:flex-end;flex:none;gap:8px;margin-top:8px}
@media(max-width:860px){.dsh-st-main{padding:16px}.dsh-st-toolbar{flex-wrap:wrap}.dsh-st-search{flex-basis:100%;max-width:none}.dsh-st-grid,.dsh-st-example-row{grid-template-columns:1fr}.dsh-st-filters{width:100%;margin:8px 0}}
.dsh-st-select{position:relative;min-width:108px;z-index:1}.dsh-st-select.is-open{z-index:30}
.dsh-st-select.is-wide{min-width:148px}
.dsh-st-select-btn,.dsh-st-field input,.dsh-st-field textarea{border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:rgba(255,255,255,.04);color:inherit}
.dsh-st-select-btn{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:36px;width:100%;padding:0 12px;cursor:pointer}
.dsh-st-select.is-pill{width:auto;min-width:0;flex:none}
.dsh-st-select.is-pill .dsh-st-select-btn{width:auto;min-height:28px;height:28px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:500;gap:6px;white-space:nowrap}
.dsh-st-select.is-pill .dsh-st-select-btn:hover{background:rgba(255,255,255,.06);color:var(--dsw-alias-label-primary)}
.dsh-st-select.is-pill .dsh-st-select-menu,.dsh-st-select-menu.is-composer{min-width:260px}
.dsh-st-select-btn em{width:8px;height:8px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg) translateY(-2px);opacity:.7}
.dsh-st-select-menu{position:absolute;top:calc(100% + 6px);left:0;z-index:30;min-width:196px;max-height:280px;overflow:auto;padding:6px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:#2a2c31;box-shadow:0 16px 40px rgba(0,0,0,.42)}
.dsh-st-select-menu.is-up{top:auto;bottom:calc(100% + 6px)}
.dsh-st-select-menu.is-end{left:auto;right:0}.dsh-st-select-menu.is-float{position:absolute;z-index:1200;max-height:min(280px,calc(100vh - 24px));box-sizing:border-box}
.dsh-st-menu-row{white-space:nowrap}
.dsh-st-menu-row.is-kv .dsh-st-menu-row-main{flex:none}
.dsh-st-menu-row.is-kv .dsh-st-menu-row-side{flex:1;justify-content:flex-end;min-width:0}
.dsh-st-select-menu button,.dsh-st-menu-row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:8px 10px;border:0;border-radius:10px;background:transparent;color:inherit;text-align:left;cursor:pointer;font-size:13px}
.dsh-st-menu-row-main{display:inline-flex;align-items:center;gap:8px;min-width:0}
.dsh-st-menu-row-side{display:inline-flex;align-items:center;gap:8px;color:var(--dsw-alias-label-secondary);font-size:12px}
.dsh-st-menu-row-side small{display:block;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-tertiary)}
.dsh-st-select-menu button:hover,.dsh-st-menu-row:hover,.dsh-st-menu-row.is-on{background:rgba(255,255,255,.06)}
.dsh-st-tick,.dsh-st-next{width:7px;height:11px;border-right:1.6px solid currentColor;border-bottom:1.6px solid currentColor;flex:none}
.dsh-st-tick{height:12px;width:6px;transform:rotate(45deg) translateY(-2px);border-right-color:#7aa2ff;border-bottom-color:#7aa2ff}
.dsh-st-next{height:7px;transform:rotate(-45deg);opacity:.55}
.dsh-st-select-empty{padding:14px 12px;color:var(--dsw-alias-label-tertiary);font-size:12px;text-align:center}
.dsh-st-chip-btn{display:inline-flex;align-items:center;gap:6px;min-height:28px;height:28px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:500;white-space:nowrap;cursor:pointer}
.dsh-st-chip-btn:hover{background:rgba(255,255,255,.06);color:var(--dsw-alias-label-primary)}
.dsh-st-chip-btn.is-static{cursor:default;opacity:.78}
.dsh-st-chip-btn em,.dsh-st-select.is-pill .dsh-st-select-btn em{width:6px;height:6px;margin-left:2px;opacity:.55}
.dsh-st-model-select{position:relative;z-index:1;min-width:0;flex:none}.dsh-st-model-select.is-open{z-index:30}.dsh-st-model-select-trigger{display:flex;align-items:center;gap:4px;min-width:0;max-width:260px;height:28px;padding:0 4px 0 8px;border:0;border-radius:24px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:500;line-height:20px;cursor:pointer}.dsh-st-model-select-trigger:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}.dsh-st-model-select-trigger>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dsh-st-model-trigger-effort{flex:none;color:var(--dsw-alias-label-tertiary);white-space:nowrap}.dsh-st-model-trigger-chevron{flex:none;transition:transform .16s ease}.dsh-st-model-trigger-chevron.is-open{transform:rotate(180deg)}.dsh-st-model-select-menu{z-index:30;width:min(240px,calc(100vw - 32px));max-height:min(360px,calc(100vh - 96px));overflow-y:auto;padding:4px;border:1px solid var(--dsw-alias-border-inverted,var(--dsw-alias-border-l2));border-radius:12px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-base));box-shadow:var(--dsw-shadow-lv3)}.dsh-st-model-select-menu.is-float{position:absolute;z-index:1200;box-sizing:border-box}.dsh-st-model-select-menu .dsh-st-menu-row{min-height:40px;padding:0 10px;border-radius:10px;font-size:14px}.dsh-st-model-select-menu .dsh-st-menu-row.is-kv .dsh-st-menu-row-side{font-size:13px;color:var(--dsw-alias-label-tertiary)}.dsh-st-model-group+.dsh-st-model-group{margin-top:4px}.dsh-st-model-group-title{position:sticky;top:0;z-index:1;padding:5px 8px 3px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-tertiary);font-size:12px;font-weight:500;line-height:18px}.dsh-st-model-option{display:flex;width:100%;min-height:38px;align-items:center;gap:8px;padding:6px 8px;border:0;border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer}.dsh-st-model-option:hover,.dsh-st-model-option:focus-visible{background:var(--dsw-alias-interactive-bg-hover);outline:none}.dsh-st-model-option-copy{display:flex;min-width:0;flex:1;flex-direction:column}.dsh-st-model-name{overflow:hidden;font-size:14px;font-weight:500;line-height:20px;text-overflow:ellipsis;white-space:nowrap}.dsh-st-model-description{overflow:hidden;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;text-overflow:ellipsis;white-space:nowrap}.dsh-st-model-check{display:grid;flex:0 0 18px;place-items:center;color:var(--dsw-alias-label-primary)}.dsh-st-model-warning{margin:4px;padding:8px;border-radius:8px;background:var(--dsw-alias-interactive-bg-hover-danger,rgba(248,81,73,.1));color:var(--dsw-alias-state-error-primary,#f85149);font-size:12px;line-height:18px}.dsh-st-model-empty{padding:14px 12px;color:var(--dsw-alias-label-tertiary);font-size:12px;text-align:center}
.dsh-st-suffix{color:var(--dsw-alias-label-secondary);font-size:13px}
.dsh-st-inline input.is-narrow{width:72px;flex:none}
.dsh-st-time{display:inline-flex;align-items:center;gap:2px;min-height:36px;padding:0 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:rgba(255,255,255,.04)}
.dsh-st-time .dsh-st-select{min-width:48px}
.dsh-st-time .dsh-st-select-btn{width:auto;min-height:32px;padding:0 6px;border:0;background:transparent}
.dsh-st-time-sep{padding:0 2px;color:var(--dsw-alias-label-secondary)}
.dsh-st-inline input[type=date]{min-width:148px;max-width:170px}
.dsh-st-weekdays button{min-width:52px;height:34px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);background:transparent}
.dsh-st-weekdays button.is-on{border-color:transparent;background:#fff;color:#111}
.dsh-st-prompt-card{position:relative;display:flex;flex-direction:column;flex:1;min-height:160px;max-width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:22px;overflow:visible;background:rgba(255,255,255,.03)}
.dsh-st-prompt-card textarea{flex:1;width:100%;max-width:100%;min-height:140px;border:0;background:transparent;padding:16px 18px;font-size:14px;line-height:1.65;resize:none}.dsh-st-reference-menu{position:absolute;z-index:50;left:14px;right:14px;top:48px;max-height:220px;overflow:auto;padding:4px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-specific-menu,#1c2128);box-shadow:0 8px 24px rgba(0,0,0,.3)}.dsh-st-reference-menu button{display:flex;gap:8px;width:100%;padding:7px 9px;border:0;border-radius:7px;background:transparent;color:inherit;text-align:left;cursor:pointer}.dsh-st-reference-menu button:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.08))}
.dsh-st-composer,.dsh-st-composer-left,.dsh-st-composer-right{display:flex;align-items:center;flex-wrap:nowrap}
.dsh-st-composer{justify-content:space-between;gap:8px;padding:2px 8px 10px;border-top:0}
.dsh-st-composer-left,.dsh-st-composer-right{gap:2px;min-width:0}
.dsh-st-composer .dsh-st-select{min-width:0}
.dsh-st-composer svg{flex:none}
.dsh-st-menu-split{height:1px;margin:6px 8px;background:rgba(255,255,255,.08)}
.dsh-st-subdialog{margin:0 0 12px;padding:12px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:rgba(255,255,255,.03)}
.dsh-st-subdialog>strong{display:block;margin:0 0 8px;font-size:13px}
.dsh-st-rail-views{display:flex;flex:none;gap:3px;margin:16px 8px 10px;padding:2px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:9px;background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.035))}
.dsh-st-rail-views button{flex:1;appearance:none;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary,#9ca3af);padding:3px 7px;font-size:12px;line-height:18px;cursor:pointer;transition:background .16s ease,border-color .16s ease,color .16s ease,box-shadow .16s ease}
.dsh-st-rail-views button:hover{color:var(--dsw-alias-label-primary,inherit)}
.dsh-st-rail-views button.is-on{border-color:var(--dsw-alias-border-l2,rgba(255,255,255,.18));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.15));color:var(--dsw-alias-label-primary,#fff);font-weight:650;box-shadow:0 1px 3px rgba(0,0,0,.34),inset 0 1px rgba(255,255,255,.06)}
.dsh-st-overview{display:flex;flex-direction:column;flex:1;min-height:0;overflow-y:auto;padding:2px 8px 14px}
.dsh-st-overview-head{display:flex;flex:none;align-items:center;justify-content:space-between;gap:8px;height:36px;min-height:36px;margin-bottom:4px;padding:6px 0}
.dsh-st-overview-title{display:flex;align-items:baseline;min-width:0;gap:6px;color:var(--dsw-alias-label-tertiary,#81858C)}
.dsh-st-overview-title strong{font-size:14px;font-weight:400;line-height:20px}
.dsh-st-overview-title span{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.1));color:var(--dsw-alias-label-tertiary,#8b8f98);font-size:11px;line-height:18px}
.dsh-st-overview-sort{display:flex;align-items:center}
.dsh-st-overview-row{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto 12px;align-items:center;gap:8px;width:100%;min-height:88px;margin:0 0 8px;padding:9px 10px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));border-radius:9px;background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.035));color:var(--dsw-alias-label-primary,inherit);text-align:left;cursor:pointer;box-shadow:inset 0 1px rgba(255,255,255,.025);transition:background .14s ease,border-color .14s ease}
.dsh-st-overview-row:hover:not(:disabled){border-color:var(--dsw-alias-border-inverted,rgba(255,255,255,.18));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.06))}
.dsh-st-overview-row:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4c8dff);outline-offset:2px}
.dsh-st-overview-row:disabled{cursor:default}
.dsh-st-overview-copy{display:flex;flex:1;min-width:0;flex-direction:column;gap:4px}
.dsh-st-overview-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;line-height:18px;font-weight:580}
.dsh-st-overview-status{display:inline-flex;align-self:flex-start;align-items:center;gap:4px;padding:2px 6px;border-radius:999px;background:rgba(50,205,143,.12);color:#45d483;font-size:11px;line-height:16px}
.dsh-st-overview-row.is-paused .dsh-st-overview-status{background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.08));color:var(--dsw-alias-label-secondary,#aeb3bd)}
.dsh-st-overview-schedule{display:inline-flex;align-items:center;gap:5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-tertiary,#8b8f98);font-size:12px;line-height:16px}
.dsh-st-overview-next{display:flex;flex:none;min-width:50px;flex-direction:column;align-items:flex-end;gap:2px;color:var(--dsw-alias-label-tertiary,#8b8f98);font-size:10px;line-height:14px}
.dsh-st-overview-next strong{color:var(--dsw-alias-label-secondary,#b6bac2);font-size:12px;font-weight:600;line-height:16px;white-space:nowrap}
.dsh-st-overview-row:not(.is-paused) .dsh-st-overview-next strong{color:#45d483}
.dsh-st-overview-chevron{flex:none;color:var(--dsw-alias-label-tertiary,#8b8f98)}
.dsh-st-rail{box-sizing:border-box;height:100%;overflow:auto;padding:4px var(--dsh-sidebar-inline-padding,12px) 18px 8px;color:inherit;scrollbar-gutter:stable}
.dsh-st-rail-empty{padding:16px 10px;color:var(--dsw-alias-label-tertiary,#8b8f98);font-size:12px}
.dsh-st-rail-group{margin:0 0 8px}
.dsh-st-rail-head,.dsh-st-rail-session{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}
.dsh-st-rail-head{min-height:32px;padding:4px 8px;border-radius:8px;font-size:13px;font-weight:600}
.dsh-st-rail-session{min-height:28px;padding:3px 8px 3px 28px;border-radius:8px;color:var(--dsw-alias-label-secondary,#9ca39f);font-size:12px}
.dsh-st-rail-head:hover,.dsh-st-rail-session:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06))}
.dsh-st-rail-folder{display:grid;place-items:center;width:16px;height:20px;flex:none;opacity:.8}
.dsh-st-rail-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-st-rail-session span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-st-rail-dot{width:6px;height:6px;margin-left:auto;border-radius:50%;background:#34c759;flex:none}.dsh-st-run-dot{flex:none;color:var(--dsw-alias-label-tertiary)}.dsh-st-run-motion{transform-origin:center;animation:dsh-st-run-spin 1.5s linear infinite}.dsh-st-run-track,.dsh-st-run-arc{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}.dsh-st-run-track{opacity:.25}.dsh-st-run-arc{stroke-dasharray:12 150;animation:dsh-st-run-dash 1.5s ease-in-out infinite}@keyframes dsh-st-run-spin{to{transform:rotate(360deg)}}@keyframes dsh-st-run-dash{0%{stroke-dasharray:12 150;stroke-dashoffset:0}50%{stroke-dasharray:24 150;stroke-dashoffset:-6}100%{stroke-dasharray:12 150;stroke-dashoffset:0}}@media (prefers-reduced-motion:reduce){.dsh-st-run-motion,.dsh-st-run-arc{animation:none}.dsh-st-run-arc{stroke-dasharray:18 150;stroke-dashoffset:-3}}
.dsh-st-shell-rail{display:flex;flex-direction:column;min-height:0;flex:1;height:100%;overflow:hidden}
.dsh-st-shell-tabs{display:flex;flex:none;gap:18px;padding:6px 12px 0;border-bottom:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.08))}
.dsh-st-shell-tabs button{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#8b8f98);padding:8px 0 9px;font-size:13px;cursor:pointer}
.dsh-st-shell-tabs button.is-on{color:var(--dsw-alias-label-primary,inherit);box-shadow:inset 0 -2px 0 currentColor}
.dsh-st-shell-body{display:flex;min-height:0;flex:1;overflow:hidden}
.dsh-st-shell-body>*{min-width:0;flex:1}.dsh-st-official-tree{display:flex;min-height:0;flex:1;overflow:hidden}.dsh-st-official-tree>*{min-width:0;flex:1}
.dsh-st-rail-head.is-static{cursor:default;font-weight:600}
.dsh-st-rail-session.is-on{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06))}
.dsh-st-n,.dsh-st-n *{box-sizing:border-box}.dsh-st-n{box-sizing:border-box;display:flex;flex:1;min-width:0;max-width:100%;min-height:0;flex-direction:column;padding:0;padding-right:var(--dsh-sidebar-inline-padding,12px);color:var(--dsw-alias-label-primary,inherit);font:14px/20px inherit;overflow:hidden}.dsh-st-n-toolbar{box-sizing:border-box;flex:none;height:36px;margin:2px -4px 4px 0;padding-left:4px;display:flex;justify-content:flex-end;align-items:center;gap:4px;overflow:visible;position:relative;z-index:2;color:var(--dsw-alias-label-tertiary,#81858C);border-radius:12px}.dsh-st-n-head-label{white-space:nowrap;min-width:0;max-width:45%;flex:none;line-height:20px;font-size:14px;overflow:hidden;transition:max-width .18s var(--ds-ease-in-out,ease),margin-right .18s var(--ds-ease-in-out,ease),opacity .12s var(--ds-ease-in-out,ease),transform .18s var(--ds-ease-in-out,ease),visibility 0s linear}.dsh-st-n-toolbar.is-search .dsh-st-n-head-label{opacity:0;visibility:hidden;max-width:0;margin-right:-4px;transform:translate(-4px);transition-delay:0s,0s,0s,0s,.18s}.dsh-st-n-search-slot{box-sizing:border-box;min-width:28px;max-width:28px;transition:max-width .18s var(--ds-ease-in-out,ease);flex:none;align-items:center;margin-left:auto;display:flex;position:relative;z-index:2}.dsh-st-n-toolbar.is-search .dsh-st-n-search-slot{flex:1;min-width:0;max-width:100%}.dsh-st-n-search{box-sizing:border-box;cursor:text;width:100%;height:28px;color:var(--dsw-alias-label-secondary);transition:width .18s var(--ds-ease-in-out,ease),padding .18s var(--ds-ease-in-out,ease),border-color .18s var(--ds-ease-in-out,ease);background:transparent;border:none;border-radius:50%;flex:none;align-items:center;margin:0;padding:0;display:flex;overflow:hidden}.dsh-st-n-toolbar.is-search .dsh-st-n-search{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.10));width:calc(100% + 4px);height:30px;border-radius:10px;margin-inline:-2px;padding:0 4px 0 0}.dsh-st-n-search-btn,.dsh-st-n-head-btn{cursor:pointer;width:28px;height:28px;min-width:28px;min-height:28px;position:relative;z-index:1;color:var(--dsw-alias-label-secondary);background:transparent;border:none;border-radius:50%;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.dsh-st-n-toolbar.is-search .dsh-st-n-search-btn{width:28px;height:30px}.dsh-st-n-search-btn:hover,.dsh-st-n-head-btn:hover,.dsh-st-n-head-btn.is-on{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06));color:var(--dsw-alias-label-primary,inherit)}.dsh-st-n-toolbar.is-search .dsh-st-n-search-btn:hover{background:transparent}.dsh-st-n-head-acts{opacity:1;visibility:visible;max-width:32px;transition:max-width .18s var(--ds-ease-in-out,ease),opacity .12s var(--ds-ease-in-out,ease),transform .18s var(--ds-ease-in-out,ease),visibility 0s linear;flex:none;align-items:center;gap:4px;display:flex;overflow:visible;position:relative}.dsh-st-n-toolbar.is-search .dsh-st-n-head-acts{opacity:0;visibility:hidden;pointer-events:none;max-width:0;transform:translate(4px);transition-delay:0s,0s,0s,.18s}.dsh-st-n-head-filter{position:relative}.dsh-st-n-search-input{display:none;opacity:0;pointer-events:none;width:0;min-width:0;flex:none;color:var(--dsw-alias-label-primary,inherit);transition:opacity .12s var(--ds-ease-in-out,ease);background:transparent;border:none;outline:none;flex:1;font-size:13px;line-height:18px}.dsh-st-n-toolbar.is-search .dsh-st-n-search-input{display:block;opacity:1;pointer-events:auto;margin-left:-2px;width:auto;flex:1;min-width:0}.dsh-st-n-search-input::placeholder{color:var(--dsw-alias-label-tertiary,#81858C)}.dsh-st-n-search-clear{cursor:pointer;width:24px;height:24px;color:var(--dsw-alias-label-secondary);background:transparent;border:none;border-radius:50%;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.dsh-st-n-search-clear:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06))}@media (prefers-reduced-motion:reduce){.dsh-st-n-head-label,.dsh-st-n-search-slot,.dsh-st-n-search,.dsh-st-n-head-acts,.dsh-st-n-search-input{transition:none}}.dsh-st-n-filter-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:30;min-width:196px;padding:8px 6px;border:1px solid var(--dsw-alias-border-inverted,rgba(255,255,255,.12));border-radius:12px;background:var(--dsw-specific-menu,#1c2128);box-shadow:var(--dsw-shadow-lv3,0 8px 24px rgba(0,0,0,.36))}.dsh-st-n-filter-label{padding:6px 10px 4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858C)}.dsh-st-n-filter-split{height:1px;margin:6px 8px;background:var(--dsw-alias-border-l2,rgba(255,255,255,.1))}.dsh-st-n-filter-menu button{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:36px;padding:6px 10px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary,inherit);font:14px/20px inherit;cursor:pointer;text-align:left}.dsh-st-n-filter-menu button:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06))}.dsh-st-n-filter-tick{width:16px;height:16px;flex:none}.dsh-st-n-tree{flex:1;min-width:0;max-width:100%;min-height:0;overflow-x:hidden;overflow-y:auto;padding:0 0 16px;user-select:none}.dsh-st-n-empty{padding:14px 8px;color:var(--dsw-alias-label-tertiary,#8b8f98);font-size:12px}.dsh-st-n-group{min-width:0;max-width:100%}.dsh-st-n-row,.dsh-st-n-sess{display:flex;align-items:center;max-width:100%;border-radius:8px;padding:0 8px 0 12px;cursor:pointer;border:0;background:transparent;color:var(--dsw-alias-label-primary,inherit);text-align:left;font:14px/20px inherit}.dsh-st-n-row{height:34px;gap:6px}.dsh-st-n-sess{height:32px;gap:0;position:relative;width:100%;appearance:none}.dsh-st-n-row:hover,.dsh-st-n-sess:hover,.dsh-st-n-sess.is-on,.dsh-st-n-sess.is-menu{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06))}.dsh-st-n-slot{flex:none;width:16px;height:20px;display:inline-flex;align-items:center;justify-content:center}.dsh-st-n-folder{color:var(--dsw-alias-label-secondary,#9ca39f)}.dsh-st-n-lead{color:var(--dsw-alias-label-tertiary,#81858C)}.dsh-st-n-corner{color:var(--dsw-alias-label-caption,#ADB2B8);width:8px}.dsh-st-n-title{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;line-height:20px}.dsh-st-n-sess .dsh-st-n-title{margin:0 6px 0 4px}.dsh-st-n-time{flex:none;font-size:12px;line-height:20px;color:var(--dsw-alias-label-tertiary,#81858C);white-space:nowrap}.dsh-st-n-acts{flex:none;display:none;align-items:center;gap:10px}.dsh-st-n-row:hover .dsh-st-n-acts,.dsh-st-n-sess:hover .dsh-st-n-acts,.dsh-st-n-row.is-menu .dsh-st-n-acts,.dsh-st-n-sess.is-menu .dsh-st-n-acts{display:inline-flex}.dsh-st-n-sess:hover .dsh-st-n-time,.dsh-st-n-sess.is-menu .dsh-st-n-time{display:none}.dsh-st-n-ico{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:0;border-radius:4px;background:transparent;color:var(--dsw-alias-label-tertiary,#81858C);padding:0;cursor:pointer}.dsh-st-n-ico:hover{color:var(--dsw-alias-label-primary,inherit)}.dsh-st-n-menu.is-float{position:fixed;z-index:4000;right:auto;top:auto}.dsh-st-n-menu{position:absolute;right:8px;top:calc(100% + 4px);z-index:1100;min-width:218px;max-width:360px;box-sizing:border-box;padding:4px;display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-inverted,rgba(255,255,255,.12));border-radius:12px;background:var(--dsw-specific-menu,#1c2128);box-shadow:var(--dsw-shadow-lv3,0 8px 24px rgba(0,0,0,.36))}.dsh-st-n-menu button{display:flex;align-items:center;gap:8px;width:100%;min-height:40px;padding:8px 10px;border:0;border-radius:10px;background:transparent;cursor:pointer;font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary,inherit);text-align:left}.dsh-st-n-menu button:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06))}.dsh-st-n-mi{display:inline-flex;flex:none;width:16px;height:16px;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary,#81858C)}.dsh-st-n-menu button.danger{color:var(--dsw-alias-state-error-primary,#f85149)}.dsh-st-n-menu button.danger .dsh-st-n-mi{color:inherit}.dsh-st-n-menu button.danger:hover{background:var(--dsw-alias-interactive-bg-hover-danger,rgba(248,81,73,.12))}.dsh-st-n-hover{position:fixed;z-index:4100;min-width:188px;max-width:280px;padding:12px 14px;border:1px solid var(--dsw-alias-border-inverted,rgba(255,255,255,.12));border-radius:12px;background:var(--dsw-specific-menu,#1c2128);box-shadow:var(--dsw-shadow-lv3,0 8px 24px rgba(0,0,0,.36));color:var(--dsw-alias-label-primary,inherit)}.dsh-st-n-hover-title{font-size:14px;line-height:20px;font-weight:500}.dsh-st-n-hover-time{margin-top:4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#81858C)}.dsh-st-n-hover-state{display:flex;align-items:center;gap:6px;margin-top:8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#9ca39f)}.dsh-st-n-hover-dot{width:8px;height:8px;border-radius:50%;background:#34c759;flex:none}.dsh-st-n-hover-dot.is-run{background:#4c8dff}.dsh-st-n-rename{flex:1;min-width:0;margin:0 6px 0 4px;border:1px solid var(--dsw-alias-border-l2);border-radius:4px;background:var(--dsw-alias-button-elevated-fill,rgba(255,255,255,.04));color:inherit;font:inherit;padding:0 2px}
.dsh-st-n-row.is-menu{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06))}
.dsh-st-overview-sort .dsh-st-n-head-btn.is-open{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.06));color:var(--dsw-alias-label-primary,inherit)}
.dsh-st-n-row[aria-expanded="true"].has-current-session .dsh-st-n-folder{color:var(--dsw-static-deepseek-450,#4c8dff)}
.dsh-st-n-overflow{cursor:pointer;text-align:left;width:100%;height:28px;color:var(--dsw-alias-label-tertiary,#81858C);background:transparent;border:0;border-radius:8px;padding:0 12px 0 32px;font-size:12px;line-height:18px;font-family:inherit;appearance:none}.dsh-st-n-overflow:hover{color:var(--dsw-alias-label-secondary,#9ca39f)}.dsh-st-n-overflow:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4c8dff);outline-offset:-2px}.dsh-st-n-sess:focus{outline:none}.dsh-st-n-sess:focus-visible:not(.is-on){box-shadow:inset 0 0 0 2px var(--dsw-alias-state-business-primary,#4c8dff)}
.dsh-st-n-row>.dsh-st-n-acts{display:inline-flex;opacity:0;visibility:hidden;pointer-events:none}
.dsh-st-n-row:hover>.dsh-st-n-acts,.dsh-st-n-row:focus-within>.dsh-st-n-acts,.dsh-st-n-row.is-menu>.dsh-st-n-acts{opacity:1;visibility:visible;pointer-events:auto}
.dsh-st-n-dialog-actions{display:flex;justify-content:flex-end;gap:8px}
.dsh-st-n-dialog-copy{margin:0;color:var(--dsw-alias-label-secondary);font-size:14px;line-height:22px}
.dsh-st-n-dialog-status{margin-top:12px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px}
.dsh-st-n-dialog-error{margin-top:12px;color:var(--dsw-alias-state-error-primary,#f85149);font-size:13px;line-height:20px}
.dsh-st-n-danger-button{color:var(--dsw-alias-state-error-primary,#f85149)!important}
.dsh-st-n-danger-button:hover{background:var(--dsw-alias-interactive-bg-hover-danger,rgba(248,81,73,.12))!important}
.dsh-st-n-status-dot{width:8px;height:8px;border-radius:50%;background:#34c759;display:block;flex:none}.dsh-st-n-status-dot.is-error{background:#ff5f57}
.dsh-st-n-hover-dot{background:#f2c94c}.dsh-st-n-hover-dot.is-run{background:#34c759}
.dsh-st-n-hover-schedule{display:flex;flex-direction:column;align-items:flex-start;gap:6px;margin-top:10px;padding-top:10px;border-top:1px dashed var(--dsw-alias-border-l2,rgba(255,255,255,.1));font-size:12px;line-height:18px}.dsh-st-n-hover-schedule .dsh-st-chip{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dsh-st-n-hover-schedule .dsh-st-n-hover-time{width:100%;text-align:left}
.dsh-st-n-head-acts{max-width:64px}.dsh-st-field textarea.dsh-st-raw-rule{min-height:64px;font-family:var(--dsw-font-family-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px;line-height:1.5;resize:vertical}
.dsh-st-field-hint{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.5}
.dsh-st-card-state{margin-right:auto;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsh-st-card.is-ended{opacity:.72}
.dsh-st-link{border:0;background:transparent;color:var(--dsw-alias-label-link,#4b7cff);font:inherit;font-size:12px;cursor:pointer;padding:0}
[data-dsh-automation-hidden-panel]{display:none!important}
.dsh-st-panel-cloaker{display:inline-flex}

`;
function installStyles() {
  const existing = document.getElementById(STYLE_ID);
  if (existing instanceof HTMLStyleElement) {
    existing.textContent = CSS_TEXT;
    return () => void 0;
  }
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS_TEXT;
  document.head.append(style);
  return () => {
    style.remove();
  };
}

// src/client/index.tsx
var import_jsx_runtime11 = require("react/jsx-runtime");
var name = "dsh-automation-client";
var inject = ["slots", "locale", "remote", "remote.schedule", "remoteAccess", "workspaces", "sessions", "uiWorkspace"];
var OFFICIAL_PANEL_ID = "schedules";
var HIDDEN_PANEL_ATTRIBUTE = "data-dsh-automation-hidden-panel";
function isSessionSelector(value) {
  return typeof value === "function";
}
function isWorkspaceSelector(value) {
  return typeof value === "function";
}
function safeLocalStorage() {
  try {
    return typeof window === "undefined" ? void 0 : window.localStorage;
  } catch {
    return void 0;
  }
}
function readWorkspaces2(ctx) {
  let items = [];
  try {
    items = ctx.workspaces?.list?.getSnapshot()?.items ?? [];
  } catch {
    items = [];
  }
  const options = [];
  for (const item of items) {
    const id = item.workspaceId ?? item.id;
    const path = item.path ?? "";
    if (id === void 0 || path === "") continue;
    options.push({ id, title: item.title || path, path });
  }
  return options;
}
function OfficialPanelRow({ size }) {
  const ref = (0, import_react10.useRef)(null);
  (0, import_react10.useLayoutEffect)(() => {
    const element = ref.current;
    if (element === null) return;
    const row = element.closest("nav > div");
    if (row instanceof HTMLElement) {
      row.setAttribute(HIDDEN_PANEL_ATTRIBUTE, OFFICIAL_PANEL_ID);
      row.style.display = "none";
    }
  }, []);
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { ref, className: "dsh-st-panel-cloaker", children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(ClockIcon, { width: size ?? 16, height: size ?? 16 }) });
}
function SettingsSectionIcon({ size }) {
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(ClockIcon, { width: size ?? 16, height: size ?? 16 });
}
function readPresetRoster(ctx) {
  const roster = typeof ctx.get === "function" ? ctx.get("remote.agentPresets") : void 0;
  if (roster === void 0) return Promise.resolve({ ok: false, error: { code: "gateway/invocation-unavailable", message: "agent presets unavailable" } });
  return roster.list();
}
function apply(ctx) {
  ctx.effect(() => installStyles(), "dsh-automation: styles");
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "dsh-automation: locale");
  const t = ctx.locale.bind(NS);
  const runtime = createScheduleRuntime({
    schedule: ctx.remote.schedule,
    presets: () => readPresetRoster(ctx),
    workspaces: () => readWorkspaces2(ctx),
    registry: createCreatedSessionRegistry(safeLocalStorage())
  });
  const listFiles = createReferenceFileLister(ctx);
  ctx.remoteAccess.whenAccess("schedule/catalog", function* () {
    yield ctx.remote.$on("schedule/changed", () => {
      void runtime.refresh().catch(() => void 0);
    });
    yield ctx.on("connection/reset", () => {
      void runtime.refresh().catch(() => void 0);
    });
    void runtime.refresh().catch(() => void 0);
  });
  const openSession = createScheduledSessionOpener(ctx);
  ctx.slots.inject("settings.section", () => ctx.slots.register({
    name: "settings.section",
    id: "scheduled-tasks",
    order: 28,
    locale: NS,
    label: () => t("tab")
  }, function ScheduledTasksSettings(props) {
    const sessions = Object.entries(ctx.sessions?.list?.getSnapshot().byId ?? {}).map(([id, value]) => {
      const item = value;
      const title = item.title ?? item.displayTitle;
      return { id, ...title === void 0 ? {} : { title } };
    });
    return (0, import_react10.createElement)(AutomationView, { t, runtime, openSession, sessions, listFiles, ...props.close === void 0 ? {} : { closeSettings: props.close } });
  }));
  ctx.slots.inject("settings.section.icon", () => ctx.slots.register({
    name: "settings.section.icon",
    id: "scheduled-tasks",
    locale: NS
  }, SettingsSectionIcon));
  ctx.slots.inject("sidebar.panellist", () => {
    let disposeShadow;
    const sync = () => {
      const official = readRawSlotEntries(ctx, "sidebar.panellist").some(isOfficialPanelEntry);
      if (official === (disposeShadow !== void 0)) return;
      if (!official) {
        disposeShadow?.();
        disposeShadow = void 0;
        return;
      }
      try {
        disposeShadow = ctx.slots.register({
          name: "sidebar.panellist",
          id: OFFICIAL_PANEL_ID,
          priority: -1,
          order: 10,
          locale: NS,
          label: () => t("panel.official")
        }, OfficialPanelRow);
      } catch (error) {
        console.warn("[dsh-automation] \u65E0\u6CD5\u906E\u853D\u5B98\u65B9\u300C\u81EA\u52A8\u5316\u4EFB\u52A1\u300D\u5165\u53E3", error);
      }
    };
    sync();
    const unsub = typeof ctx.slots.subscribe === "function" ? ctx.slots.subscribe("sidebar.panellist", sync) : () => void 0;
    return () => {
      unsub();
      disposeShadow?.();
    };
  });
  ctx.slots.inject("sidebar.panellist.actions", () => {
    function OfficialPanelMenuAction(props) {
      const hasOfficial = Array.isArray(props.entries) && props.entries.some((entry) => entry.id === OFFICIAL_PANEL_ID);
      if (!hasOfficial || typeof props.onOpen !== "function") return null;
      return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
        import_dsh_client_ui_primitives2.MenuItemButton,
        {
          icon: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(ClockIcon, { width: 16, height: 16 }),
          onSelect: () => {
            props.onDismiss?.();
            props.onOpen?.(OFFICIAL_PANEL_ID);
          },
          children: t("panel.official")
        }
      );
    }
    return ctx.slots.register({
      name: "sidebar.panellist.actions",
      id: "dsh-automation-official-panel",
      order: -10,
      locale: NS
    }, OfficialPanelMenuAction);
  });
  ctx.slots.inject("sidebar.workspaces", () => {
    let wrappedEntry;
    let originalComp;
    let removeInsertedTab = () => void 0;
    let wrapped = false;
    let syncing = false;
    let retryTimer;
    const listenChannels = (listener) => ctx.slots.subscribe?.("sidebar.channels", listener) ?? (() => void 0);
    const stopRetry = () => {
      if (retryTimer !== void 0) {
        window.clearInterval(retryTimer);
        retryTimer = void 0;
      }
    };
    const unwrap2 = () => {
      stopRetry();
      removeInsertedTab();
      removeInsertedTab = () => void 0;
      if (wrappedEntry !== void 0 && originalComp !== void 0) {
        try {
          wrappedEntry.component = originalComp;
        } catch {
        }
      }
      wrappedEntry = void 0;
      originalComp = void 0;
      wrapped = false;
    };
    const insertScheduleTab = (entry, openSession2) => {
      const registry = findNativeTabRegistry(entry);
      if (registry === void 0) return false;
      if (registry.getTabs().some((item) => item.id === "schedule")) return true;
      removeInsertedTab = registry.insert({
        id: "schedule",
        label: t("sidebar.tab"),
        order: 30,
        matchSession: (sessionId) => runtime.source.getSnapshot().snapshot?.hiddenSessionIds.includes(sessionId) === true,
        render: (props) => {
          const hostOpen = typeof props.openSession === "function" ? props.openSession : typeof props.open === "function" ? props.open : openSession2;
          const opener = createScheduledSessionOpener(ctx, hostOpen);
          const archiveSession = resolveArchiveSession(ctx, props);
          return (0, import_react10.createElement)(NativeScheduleSessionList, {
            t,
            runtime,
            listFiles,
            openSession: opener,
            ...isSessionSelector(props.useSessions) ? { useSessions: props.useSessions } : {},
            ...isWorkspaceSelector(props.useWorkspaces) ? { useWorkspaces: props.useWorkspaces } : {},
            ...typeof props.renameSession === "function" ? { renameSession: props.renameSession } : {},
            ...archiveSession === void 0 ? {} : { archiveSession },
            ...typeof props.deleteSession === "function" ? { deleteSession: props.deleteSession } : {},
            ...typeof props.forkSession === "function" ? { forkSession: props.forkSession } : {}
          });
        }
      });
      return true;
    };
    const insertIntoKnownHosts = () => {
      const entries = readSlotEntries(ctx, "sidebar.workspaces");
      for (const entry of entries) {
        const record = entry;
        if (insertScheduleTab(entry) || insertScheduleTab(record.component)) return true;
      }
      return wrappedEntry !== void 0 && insertScheduleTab(wrappedEntry);
    };
    const ensureScheduleTab = () => {
      if (insertIntoKnownHosts()) {
        stopRetry();
        return;
      }
      if (retryTimer !== void 0) return;
      let tries = 0;
      retryTimer = window.setInterval(() => {
        tries += 1;
        if (insertIntoKnownHosts() || tries >= 20) stopRetry();
      }, 250);
    };
    const sync = () => {
      if (syncing) return;
      syncing = true;
      try {
        let AutomationNativeWorkspaceShell2 = function(innerProps) {
          const opener = createScheduledSessionOpener(ctx, innerProps.openSession ?? innerProps.open);
          const archiveSession = resolveArchiveSession(ctx, innerProps);
          return (0, import_react10.createElement)(NativeScheduleShell, {
            t,
            runtime,
            listFiles,
            hostProps: innerProps,
            openSession: opener,
            ...archiveSession === void 0 ? {} : { archiveSession },
            tabRegistry: registry,
            ...innerProps.wide === void 0 ? {} : { wide: innerProps.wide },
            hasChannels: () => slotHasEntries(ctx, "sidebar.channels"),
            subscribeChannels: listenChannels,
            ...innerProps.useSessions === void 0 ? {} : { useSessions: innerProps.useSessions },
            ...innerProps.useWorkspaces === void 0 ? {} : { useWorkspaces: innerProps.useWorkspaces },
            ...innerProps.renderSlot === void 0 ? {} : { renderSlot: innerProps.renderSlot },
            ...originalComp === void 0 ? {} : { officialTree: originalComp }
          });
        };
        var AutomationNativeWorkspaceShell = AutomationNativeWorkspaceShell2;
        const entries = readSlotEntries(ctx, "sidebar.workspaces");
        const occupant = pickWrappableWorkspacesEntry(entries);
        const current = occupant?.component;
        if (current !== void 0 && isForeignSidebarHost(current)) {
          ensureScheduleTab();
          return;
        }
        if (wrappedEntry?.component !== void 0 && wrappedEntry.component.__dshAutomationWrapped === true) {
          ensureScheduleTab();
          return;
        }
        if (occupant?.component === void 0 || wrapped) return;
        const resolved = resolveOfficialTreeComponent(occupant.component);
        if (resolved === void 0) return;
        originalComp = resolved;
        const registry = createNativeTabRegistry(originalComp);
        attachNativeTabRegistry(occupant, registry);
        const marked = AutomationNativeWorkspaceShell2;
        marked.displayName = "AutomationNativeWorkspaceShell";
        marked.__dshNativeTabHost = true;
        marked.__dshAutomationWrapped = true;
        marked.__dshAutomationOriginal = originalComp;
        attachNativeTabRegistry(marked, registry);
        occupant.component = marked;
        wrappedEntry = occupant;
        wrapped = true;
        ensureScheduleTab();
      } catch (error) {
        console.warn("[dsh-automation] \u5305\u88F9\u5B98\u65B9\u4EFB\u52A1\u6811\u5931\u8D25", error);
      } finally {
        syncing = false;
      }
    };
    sync();
    const unsub = typeof ctx.slots.subscribe === "function" ? ctx.slots.subscribe("sidebar.workspaces", sync) : () => void 0;
    ensureScheduleTab();
    return () => {
      unsub();
      unwrap2();
    };
  });
  ctx.slots.inject("conversation.input.left", () => ctx.slots.register({
    name: "conversation.input.left",
    id: "dsh-automation-prefill",
    order: 80,
    locale: NS
  }, PrefillBridge));
}
function createScheduledSessionOpener(ctx, hostOpen) {
  const openRuntime = typeof ctx.uiWorkspace?.openSession === "function" ? (id) => {
    ctx.uiWorkspace.openSession(id);
  } : typeof ctx.sessions?.open === "function" ? (id) => {
    ctx.sessions.open(id);
  } : void 0;
  return (sessionId) => {
    void ensureOpenScheduledSession({
      id: sessionId,
      listed: (id) => {
        const snap = ctx.sessions?.list?.getSnapshot();
        return snap?.byId?.[id] !== void 0 || (snap?.ids ?? []).some((item) => item === id);
      },
      ...ctx.sessions?.refresh === void 0 ? {} : { refresh: () => ctx.sessions.refresh() },
      open: (id) => {
        if (openRuntime !== void 0) openRuntime(id);
        else hostOpen?.(id);
      }
    });
  };
}
function PrefillBridge(props) {
  (0, import_react10.useEffect)(() => {
    const applyPrefill = (text) => {
      if (text === null || text === "") return;
      if (props.inputActions !== void 0) {
        props.inputActions.setDraft(text);
        takeChatPrefill();
        return;
      }
      if (applyPrefillToDom(text)) takeChatPrefill();
    };
    applyPrefill(peekChatPrefill());
    return subscribeChatPrefill(applyPrefill);
  }, [props.inputActions]);
  return null;
}
function readSlotEntries(ctx, name2) {
  try {
    const read = ctx.slots.entriesOfSlot ?? ctx.slots.entries;
    return read?.call(ctx.slots, name2) ?? [];
  } catch {
    return [];
  }
}
function readRawSlotEntries(ctx, name2) {
  try {
    const read = ctx.slots.entries ?? ctx.slots.entriesOfSlot;
    return read?.call(ctx.slots, name2) ?? [];
  } catch {
    return [];
  }
}
function slotHasEntries(ctx, name2) {
  return readRawSlotEntries(ctx, name2).length > 0;
}
function isOfficialPanelEntry(entry) {
  const record = entry;
  return record?.options?.id === OFFICIAL_PANEL_ID && (record.options.priority ?? 0) === 0;
}
return module.exports; } });
//# sourceMappingURL=client.js.map
