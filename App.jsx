import "./storage-shim.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Dumbbell,
  Droplet,
  Flame,
  MessageCircle,
  Milk,
  Minus,
  Plus,
  Send,
  Settings2,
  Sparkles,
  Timer,
  Utensils,
  X,
} from "lucide-react";

/* ============================================================================
   CHLOE NUTRI FIT AI · PC 2.0
   Single-file tracker: Día / Nutrición / Rutina, backed by persistent storage.

   NOTE ON STYLING: this environment only supports Tailwind's predefined core
   utility classes, not arbitrary bracket values (bg-[#hex], text-[13px]…).
   All custom colors/sizes below are defined as plain CSS classes in <Styles/>
   and combined with core Tailwind utilities for layout/spacing.
   ========================================================================== */

/* ---------- design tokens (plain CSS, not Tailwind) ---------- */

function Styles() {
  return (
    <style>{`
      :root { font-size: 19px; }

      .cnf-app-bg { background:#0B0F1A; }
      .cnf-card { background:#131826; border:1px solid #212838; }
      .cnf-elev { background:#0E1420; }
      .cnf-track { background:#1A2132; }

      .cnf-b { border-color:#212838; }
      .cnf-b-soft { border-color:#26304a; }
      .cnf-b-accent { border-color:rgba(53,210,138,0.4); }
      .cnf-b-accent-strong { border-color:#35D28A; }
      .cnf-b-chk-off { border-color:#3A4459; }
      .cnf-b-rest { border-color:rgba(53,210,138,0.35); }
      .cnf-b-amber { border-color:rgba(242,177,85,0.3); }

      .cnf-text { color:#E8ECF3; }
      .cnf-muted { color:#8A93A8; }
      .cnf-muted2 { color:#6B7385; }
      .cnf-muted3 { color:#4B5468; }
      .cnf-accent-t { color:#35D28A; }
      .cnf-blue-t { color:#5AA9FF; }
      .cnf-amber-t { color:#F2B155; }
      .cnf-dark-t { color:#0B0F1A; }
      .cnf-soft-t { color:#B7BFCF; }
      .cnf-soft-t2 { color:#C8CFDD; }
      .cnf-rest-t { color:#8FBFA5; }
      .cnf-rest-btn-t { color:#B7C4B9; }

      .cnf-accent-bg { background:#35D28A; }
      .cnf-accent-soft { background:rgba(53,210,138,0.10); }
      .cnf-accent-soft2 { background:rgba(53,210,138,0.06); }
      .cnf-amber-soft { background:rgba(242,177,85,0.10); }
      .cnf-rest-bg { background:#0F1A16; }
      .cnf-chk-on { background:#35D28A; border-color:#35D28A; }
      .cnf-chk-off { background:rgba(255,255,255,0.06); border-color:#7A85A0; border-width:2px; }

      .cnf-gradient { background-image:linear-gradient(90deg,#2E6FCC,#35D28A); color:#0B0F1A; }

      .cnf-pill-muted { background:#1A2132; color:#8A93A8; }
      .cnf-pill-accent { background:rgba(53,210,138,0.10); color:#35D28A; border:1px solid rgba(53,210,138,0.25); }
      .cnf-pill-amber { background:rgba(242,177,85,0.10); color:#F2B155; border:1px solid rgba(242,177,85,0.25); }

      .cnf-input { background:#0E1420; border:1px solid #26304a; color:#E8ECF3; }

      .cnf-fs-10 { font-size:0.625rem; line-height:1.3; }
      .cnf-fs-11 { font-size:0.6875rem; line-height:1.35; }
      .cnf-tracking2 { letter-spacing:0.16em; }
      .cnf-mono { font-variant-numeric:tabular-nums; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }

      .cnf-tap:active { background:#161d2c; }

      button, select, input, textarea {
        font: inherit;
        color: inherit;
        background: transparent;
        border: none;
        -webkit-appearance: none;
        appearance: none;
        outline: none;
      }
      select { color-scheme: dark; }
      input[type="date"], input[type="number"] { color-scheme: dark; }
      ::placeholder { color:#4B5468; }
    `}</style>
  );
}

/* ---------- static reference data (from PC 2.0) ---------- */

const DAY_ORDER = ["pierna", "espalda", "pecho", "descanso"];

/** Bump this string every time the file changes — shown in Ajustes so we can
 *  confirm you're actually looking at the latest version, not a cached one. */
const APP_BUILD = "2026-07-08 · v45 (Coach fuera; Hidratación nueva con meta de 3.5L)";

const DAY_META = {
  pierna: { short: "Pierna", label: "Pierna + Glúteo + Core", tint: "#35D28A" },
  espalda: { short: "Espalda", label: "Espalda + Bíceps + Core", tint: "#5AA9FF" },
  pecho: { short: "Pecho", label: "Pecho + Hombro + Tríceps + Core", tint: "#F2B155" },
  descanso: { short: "Descanso", label: "Descanso activo", tint: "#8A93A8" },
};

const ROUTINES = {
  pierna: {
    warmup: [
      { id: "p_warm1", name: "Caminata inclinada o bici", sets: 1, reps: "5 min" },
      { id: "p_warm2", name: "Sentadilla al aire", sets: 2, reps: 15, rest: 30 },
      { id: "p_warm3", name: "Puente de glúteo", sets: 2, reps: 15, rest: 30 },
      { id: "p_warm4", name: "Balanceos de pierna", sets: 1, reps: "10 por lado" },
      { id: "p_warm5", name: "Hack Squat ligero", sets: 1, reps: 15 },
      { id: "p_warm6", name: "Prensa ligera", sets: 1, reps: 15 },
    ],
    main: [
      { id: "p_hack", section: "Piernas", name: "Hack Squat", sets: 4, reps: 10, rest: 120, note: "Enfocado en técnica. Mantener 180 lb hasta perfeccionarla." },
      { id: "p_hipthrust", section: "Glúteo", name: "Hip Thrust", sets: 4, reps: 12, rest: 120, note: "Mantener 230 lb en máquina. Con barra libre, reiniciar en 95–135 lb (no es equivalente)." },
      { id: "p_prensa", section: "Piernas", name: "Prensa", sets: 3, reps: 12, rest: 90, note: "Mantener con recorrido completo antes de aumentar peso." },
      { id: "p_curl", section: "Piernas", name: "Seated Leg Curl", sets: 3, reps: 15, rest: 60 },
      { id: "p_split", section: "Glúteo", name: "Split Squat estático", sets: 3, reps: 10, rest: 60, note: "45 lb kettlebell por mano." },
      { id: "p_abd", section: "Glúteo", name: "Abducción", sets: 3, reps: 20, rest: 45 },
      { id: "p_ext45", section: "Glúteo", name: "Extensión 45° (enfoque glúteo)", sets: 3, reps: 12, rest: 60, note: "Pausa de 2 segundos arriba." },
      { id: "p_pant", section: "Piernas", name: "Pantorrilla", sets: 3, reps: 15, rest: 45 },
    ],
    core: [
      { id: "p_crunch", name: "Crunch pesado", sets: 3, reps: 15, weighted: true },
      { id: "p_plank", name: "Plank", sets: 3, reps: 80, repsUnit: "s" },
      { id: "p_vacio", name: "Vacío abdominal", sets: 3, reps: 60, repsUnit: "s" },
    ],
    cardio: {
      type: "caminadora",
      hasIncline: true,
      defaultSpeed: 5,
      defaultIncline: 12,
      primary: "Caminadora inclinada · 20 min · 12% · 5.0–5.5 km/h",
      alt: { label: "Sin inclinada (caminadora en casa)", note: "30–35 min · 5.0 km/h plana", type: "caminadora", hasIncline: false },
      rule: "Siempre caminadora en día de pierna. Nunca StairMaster.",
    },
    homeCore: [{ id: "p_rueda", name: "Rueda abdominal", sets: 3, reps: 8, note: "Solo al regresar del gym. No sustituye el abdomen de hoy. Si aparece dolor lumbar, detener la serie." }],
  },
  espalda: {
    warmup: [
      { id: "e_warm1", name: "Dominadas escapulares", sets: 3, reps: 10, rest: 30 },
      { id: "e_warm2", name: "Band Pull Apart", sets: 2, reps: 15, rest: 30 },
      { id: "e_warm3", name: "Jalón ligero", sets: 1, reps: 15 },
    ],
    main: [
      { id: "e_dom_prono", section: "Dominadas", name: "Dominadas prono", sets: 2, reps: 6, rest: 90 },
      { id: "e_dom_neutro", section: "Dominadas", name: "Dominadas neutro", sets: 1, reps: 6, rest: 90 },
      { id: "e_dom_supino", section: "Dominadas", name: "Dominadas supino", sets: 1, reps: 6, rest: 90 },
      { id: "e_dom_asist", section: "Dominadas", name: "Dominadas asistidas", sets: 2, reps: 8, rest: 90, note: "Peso = asistencia (a mayor peso, más ayuda)." },
      { id: "e_jalon", section: "Espalda", name: "Jalón amplio", sets: 4, reps: 10, rest: 90, note: "Siguiente objetivo: 75 lb." },
      { id: "e_lowrow", section: "Espalda", name: "Hammer Strength Low Row", sets: 4, reps: 10, rest: 90, note: "Probar 205 lb cuando las últimas reps ya no sean reto." },
      { id: "e_row", section: "Espalda", name: "Hammer Strength Row", sets: 3, reps: 12, rest: 75, note: "Probar 205 lb cuando las últimas reps ya no sean reto." },
      { id: "e_pullover", section: "Espalda", name: "Pullover barra recta", sets: 3, reps: 15, rest: 60 },
      { id: "e_reardelt", section: "Espalda", name: "Rear Delt Machine", sets: 3, reps: 15, rest: 60 },
      { id: "e_curlz", section: "Bíceps", name: "Curl Z", sets: 3, reps: 12, rest: 60 },
      { id: "e_curlinc", section: "Bíceps", name: "Curl inclinado", sets: 3, reps: 12, rest: 60 },
      { id: "e_martillo", section: "Bíceps", name: "Martillo", sets: 3, reps: 12, rest: 75 },
    ],
    core: [
      { id: "e_colgado", name: "Elevaciones colgado", sets: 2, reps: 8 },
      { id: "e_silla", name: "Elevaciones silla romana", sets: 3, reps: 15 },
      { id: "e_plank", name: "Plank", sets: 3, reps: 80, repsUnit: "s" },
    ],
    cardio: {
      type: "stairmaster",
      defaultLevel: 6,
      primary: "StairMaster · 15–20 min · FC objetivo 135–145 bpm",
      alt: { label: "Sin StairMaster (caminadora)", note: "caminata inclinada 20 min", type: "caminadora", hasIncline: true },
      rule: "Solo espalda y pecho. Nunca después del día de pierna. Progresa primero el tiempo hasta 20 min; después el nivel, manteniendo la FC.",
    },
    homeCore: [{ id: "e_rueda", name: "Rueda abdominal", sets: 3, reps: 8, note: "Solo al regresar del gym. No sustituye el abdomen de hoy. Si aparece dolor lumbar, detener la serie." }],
  },
  pecho: {
    warmup: [
      { id: "c_warm1", name: "Band Pull Apart", sets: 2, reps: 15, rest: 30 },
      { id: "c_warm2", name: "Rotación externa", sets: 2, reps: 15, rest: 30 },
      { id: "c_warm3", name: "Push Ups inclinadas", sets: 1, reps: 15 },
      { id: "c_warm4", name: "Press ligero", sets: 1, reps: 15 },
    ],
    main: [
      { id: "c_pressbanca", section: "Pecho", name: "Press banca DB", sets: 4, reps: 10, rest: 120, note: "Patrón actual: 70×10, 70×8, 65×10, 65×10. Al lograr 70×10 en las 4 series → sube a 75 lb. Meta: rack de 80 lb." },
      { id: "c_pressinc", section: "Pecho", name: "Press inclinado DB", sets: 4, reps: 10, rest: 90 },
      { id: "c_fly", section: "Pecho", name: "Pec Fly", sets: 3, reps: 15, rest: 60 },
      { id: "c_cablefly", section: "Pecho", name: "High to Low Cable Fly", sets: 3, reps: 15, rest: 60, note: "20 lb por lado." },
      { id: "c_presshombro", section: "Hombro", name: "Press hombro DB", sets: 3, reps: 10, rest: 75, note: "Siguiente objetivo: 45 lb tras 3×10 sólidas con 40 lb." },
      { id: "c_lateral", section: "Hombro", name: "Elevaciones laterales", sets: 4, reps: 15, rest: 45, note: "Buscar 30 lb manteniendo ejecución estricta." },
      { id: "c_fondos", section: "Tríceps", name: "Fondos máquina", sets: 3, reps: 12, rest: 60 },
      { id: "c_overhead", section: "Tríceps", name: "Extensión overhead cuerda", sets: 3, reps: 15, rest: 60, note: "Cuidar el hombro en el recorrido." },
      { id: "c_cuerda", section: "Tríceps", name: "Extensión cuerda normal", sets: 2, reps: 15, rest: 45 },
      { id: "c_fondosasist", section: "Tríceps", name: "Fondos asistidos", sets: 2, reps: 10, rest: 60 },
    ],
    core: [
      { id: "c_crunch", name: "Crunch pesado", sets: 3, reps: 15, weighted: true },
      { id: "c_plank", name: "Plank", sets: 3, reps: 80, repsUnit: "s" },
      { id: "c_vacio", name: "Vacío abdominal", sets: 3, reps: 60, repsUnit: "s" },
      { id: "c_elevop", name: "Elevaciones (opcional)", sets: 3, reps: 15, optional: true },
    ],
    cardio: {
      type: "stairmaster",
      defaultLevel: 6,
      primary: "StairMaster · 15–20 min · FC objetivo 135–145 bpm",
      alt: { label: "Sin StairMaster (caminadora)", note: "caminata inclinada 20 min", type: "caminadora", hasIncline: true },
      rule: "Solo espalda y pecho. Nunca después del día de pierna.",
    },
    homeCore: [{ id: "c_rueda", name: "Rueda abdominal", sets: 3, reps: 8, note: "Solo al regresar del gym. No sustituye el abdomen de hoy. Si aparece dolor lumbar, detener la serie." }],
  },
  descanso: {
    warmup: [],
    main: [],
    core: [],
    cardio: {
      type: "caminadora",
      hasIncline: false,
      defaultSpeed: 5,
      primary: "Caminadora en casa · 30–35 min · 5 km/h",
      alt: "",
      rule: "Sustituye la inclinada solo cuando no se pueda hacer afuera.",
    },
  },
};

const FATIGUE_OPTIONS = [
  { key: "excelente", emoji: "🟢", label: "Excelente" },
  { key: "bien", emoji: "🟡", label: "Bien" },
  { key: "fatigado", emoji: "🟠", label: "Fatigado" },
  { key: "muy_fatigado", emoji: "🔴", label: "Muy fatigado" },
];

const WEIGHT_REASON_OPTIONS = ["No había mancuernas", "Equipo ocupado", "Fatiga", "Dolor", "Técnica", "Otro"];

const EMERGENCY_MEALS = [
  { key: "sincronizadas", label: "Sincronizadas", detail: "Tortillinas + Gouda + pechuga de pavo + verduras libres (espinaca, cebolla, jitomate, lechuga, pepino, jalapeños)", kcal: 325, protein: 28, recommended: true },
  { key: "sandwich", label: "Sandwich", detail: "Pan integral + pechuga de pavo + gouda + las mismas verduras libres", kcal: 325, protein: 28 },
  { key: "subway", label: "Subway 15 cm", detail: "Pechuga de pavo o pollo + todas las verduras + mostaza. Sin aderezos altos en calorías.", kcal: 380, protein: 25 },
  { key: "burrito_wf", label: "Burrito Wild Fork", detail: "Sustituto rápido cuando no hay tiempo de cocinar.", kcal: 400, protein: 30 },
  { key: "bowl_proteico", label: "Bowl Proteico", detail: "Yogur griego + scoop Gold Standard vainilla + blueberries — la misma receta del Bowl fijo, como comida de emergencia.", kcal: 280, protein: 42 },
];

const NUTRITION_BASE = [
  { id: "shake1", title: "Shake 1", detail: "Café + Gold Standard (o solo Gold Standard si ya es tarde o no quieres café) — siempre la primera comida del día", kcal: 120, protein: 25, carbs: 3, fat: 1, tag: "shake1" },
  { id: "preentreno", title: "Pre-entreno", detail: "Citrulina + L-teanina, 30–45 min antes del gym. Sin calorías.", kcal: 0, protein: 0, carbs: 0, fat: 0, tag: "preentreno" },
  {
    id: "shake2",
    title: "Shake 2",
    detail: "1 scoop Gold Standard + 20 g Collagen Peptides — siempre inmediatamente al terminar el entreno",
    kcal: 190,
    protein: 43,
    carbs: 3,
    fat: 1,
    tag: "shake2",
  },
  {
    id: "comida",
    title: "Comida sólida",
    detail: "220–250 g carne magra (o sardinas) + papa 350 g + caldo 250 ml + verduras + vitamina C + omega 3 — SIEMPRE la primera comida completa después del entreno. Nunca depende de una hora fija.",
    kcal: 805,
    protein: 58,
    carbs: 75,
    fat: 22,
    tag: "comida",
    canEmergency: true,
  },
  {
    id: "bowl_proteico",
    title: "Bowl Proteico",
    detail: "170 g yogur griego + 1 scoop Gold Standard vainilla + 90 g blueberries — siempre aparece, nunca desaparece. Puede tomarse normal o congelado tipo helado. Puedes registrar más de uno si comes varios en el día.",
    kcal: 280,
    protein: 42,
    carbs: 22,
    fat: 3,
    tag: "bowl_proteico",
    allowMultiple: true,
    options: [{ key: "bowl", label: "Registrar Bowl Proteico", kcal: 280, protein: 42, carbs: 22, fat: 3 }],
  },
  {
    id: "cena_flex",
    title: "Cena Flexible",
    detail: "Elige tu opción de hoy. Con pan integral o tortillinas + gouda + pavo + espinaca/lechuga/pepino/jitomate/cebolla/jalapeños + mostaza. Solo se omite si no tienes hambre.",
    kcal: 325,
    protein: 28,
    carbs: 30,
    fat: 12,
    tag: "cena_flex",
    canEmergency: true,
    asksHunger: true,
    options: [
      { key: "sandwich", label: "Sandwich", kcal: 325, protein: 28 },
      { key: "sincronizadas", label: "2 Sincronizadas", kcal: 325, protein: 28 },
    ],
  },
  {
    id: "shake_extra",
    title: "Shakes (Gold Standard)",
    detail: "Registrados desde la pestaña Shakes.",
    kcal: 120,
    protein: 24,
    carbs: 3,
    fat: 1.5,
    tag: "shake_extra",
    optional: true,
    allowMultiple: true,
    hideOptionsInNutricion: true,
    options: [
      { key: "agua", label: "Con agua", kcal: 120, protein: 24, carbs: 3, fat: 1.5 },
      { key: "leche", label: "Con leche (250 ml)", kcal: 275, protein: 32, carbs: 15, fat: 9.5 },
    ],
  },
  { id: "magnesio", title: "Magnesio + Melatonina", detail: "Último evento del día", kcal: 0, protein: 0, carbs: 0, fat: 0, tag: "magnesio" },
];

/** How much an item actually contributes to the day's kcal/protein totals —
 *  multi-entry items (Bowl Proteico, Shake extra) sum every logged entry;
 *  everything else is just its kcal/protein if checked and counted. */
function itemContribution(item, st) {
  if (!st) return { kcal: 0, protein: 0 };
  if (item.allowMultiple) {
    const entries = st.entries || [];
    return entries.reduce((acc, e) => ({ kcal: acc.kcal + (Number(e.kcal) || 0), protein: acc.protein + (Number(e.protein) || 0) }), { kcal: 0, protein: 0 });
  }
  if (st.checked && !st.noContar) return { kcal: Number(st.kcal) || 0, protein: Number(st.protein) || 0 };
  return { kcal: 0, protein: 0 };
}

const AGENDA_LABELS = {
  shake1: "Shake 1",
  preentreno: "Pre-entreno",
  gym: "Gym",
  shake2: "Shake 2",
  comida: "Comida sólida",
  bowl_proteico: "Bowl Proteico",
  cena_flex: "Cena Flexible",
  magnesio: "Magnesio + Melatonina",
  shake_extra: "Shake extra (si hace falta)",
  dormir: "Dormir",
};

/** Fixed by design, not user-editable — dormir siempre a las 22:00, magnesio
 *  una hora antes a las 21:00, sin importar qué tan tarde termine el gym. */
const FIXED_BEDTIME_MIN = 22 * 60;

function timeToMinutes(t) {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}
function minutesToTime(m) {
  const wrapped = ((Math.round(m) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
function nowTimeString() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** PC 2.2: nutrition is no longer built around fixed clock times — it's an
 *  ORDER of events anchored to the workout. Comida sólida always lands right
 *  after Shake 2 (post-training), no matter what time the gym happens to be.
 *  Whether Shake 1 is at 6:30 or 11:00, whether gym is at 8, 4, or 8 pm, the
 *  same sequence just slides — there's no more "esquema A/B/C" branching. */
function computeAgendaFromAnchors(shake1Min, gymMin, gymEndMin) {
  if (shake1Min == null) return { times: {}, rawMinutes: {}, gapToGymMin: null, detected: false };

  if (gymMin == null) {
    return { times: { shake1: minutesToTime(shake1Min) }, rawMinutes: { shake1: shake1Min }, gapToGymMin: null, detected: false };
  }

  const gapToGymMin = gymMin - shake1Min;
  const t = {};
  t.shake1 = shake1Min;
  t.preentreno = gymMin - 35;
  t.gym = gymMin;
  // Use the REAL end time if logged — otherwise fall back to a 90-min estimate.
  const gymEnd = gymEndMin != null ? gymEndMin : gymMin + 90;
  t.shake2 = gymEnd + 15;
  t.comida = t.shake2 + 30; // always right after Shake 2 — the new top priority

  // Magnesio/Dormir are anchored to your REAL target bedtime, not chained
  // forward from meals — otherwise a late or long workout can push them
  // into the middle of the night.
  const bedtime = FIXED_BEDTIME_MIN;
  t.dormir = bedtime;
  t.magnesio = bedtime - 60;
  t.shake_extra = t.magnesio - 30; // flexible top-up slot, only used if you're short on protein for the day

  // Bowl Proteico (+240) and Cena Flexible (+120 more) normally follow
  // Comida — but if the day started late, that cascade can land AFTER
  // Magnesio (even past midnight), which is impossible: you can't eat and
  // be asleep at the same time. So they're compressed to always fit inside
  // whatever time is actually left before Magnesio.
  const idealBowl = t.comida + 240;
  const idealCena = idealBowl + 120;
  const latestCena = t.magnesio - 15; // leave a small buffer before Magnesio
  if (idealCena <= latestCena) {
    t.bowl_proteico = idealBowl;
    t.cena_flex = idealCena;
  } else {
    const available = Math.max(latestCena - t.comida, 60); // never collapse below 1h total spacing
    t.bowl_proteico = t.comida + available * (240 / 360);
    t.cena_flex = t.comida + available;
  }

  const out = {};
  Object.entries(t).forEach(([k, v]) => (out[k] = minutesToTime(v)));
  // Raw (unwrapped) minutes too, so the nutrition list can sort correctly
  // even when an event technically falls after midnight — a wrapped
  // "01:45" string would otherwise sort before "21:00" and show up out of
  // order, even though it's actually later that same night.
  return { times: out, rawMinutes: t, gapToGymMin, detected: true };
}

const RULES = [
  "La nutrición gira alrededor del gym, no del reloj: el orden de eventos siempre es Shake 1 → Pre-entreno → Gym → Shake 2 → Comida sólida → Bowl Proteico → Cena Flexible → Magnesio. Los Shakes extra (Gold Standard) se registran libremente desde la pestaña Shakes.",
  "Comida sólida SIEMPRE es la primera comida completa después del entreno — nunca depende de una hora fija, tiene prioridad sobre cualquier otro horario.",
  "Café: solo en Shake 1 (o se omite si ya es tarde). Nunca antes del gym de la tarde.",
  "Citrulina + L-teanina: solo 30–45 min antes del entrenamiento (pre-entreno).",
  "Shakes extra (Gold Standard, con agua o leche): libres, se registran desde la pestaña Shakes cuando haga falta — más de 2.5 h para el gym, hambre, o para completar la proteína del día.",
  "Bowl Proteico nunca desaparece. Cena Flexible (Sandwich o Sincronizadas) tampoco desaparece — solo se omite si el usuario indica que no tiene hambre.",
  "Comidas de emergencia (Sincronizadas, Sandwich, Subway 15 cm, Burrito Wild Fork, o Bowl Proteico): no cuentan como incumplimiento ni afectan el progreso — pueden sustituir la Cena Flexible, y excepcionalmente la Comida sólida.",
  "Caminadora casa: solo sustituye la inclinada cuando no se pueda hacer afuera (30–35 min · 5 km/h).",
  "StairMaster: solo espalda y pecho. Nunca después del día de pierna.",
  "Progresión: 1) técnica perfecta → 2) completar repeticiones → 3) subir peso. Nunca subir peso sacrificando técnica.",
  "Hambre persistente: si ≥3 días de la misma semana terminan con hambre ≥7/10 al final del día, revisar la meta de calorías antes de seguir reduciendo el déficit.",
  "Papa cocida 350 g es el carbohidrato estándar. Arroz solo si no hay papa o por sustitución específica.",
];

const GOALS = [
  "Press banca: subir a 75 lb cuando completes 4×10 con 70 lb. Meta final: rack de 80 lb.",
  "Hack Squat: mantener 180 lb hasta que la técnica y profundidad sean consistentes.",
  "Prensa: mantener 180 lb con recorrido completo antes de aumentar.",
  "Hip Thrust: mantener 230 lb en máquina (con barra libre no es equivalente — reiniciar en 95–135 lb).",
  "Hammer Low Row y Hammer Row: probar 205 lb cuando las últimas reps ya no sean reto.",
  "Jalón amplio: siguiente objetivo 75 lb.",
  "Press hombro: siguiente objetivo 45 lb tras lograr 3×10 sólidas con 40 lb.",
  "Elevaciones laterales: buscar 30 lb manteniendo ejecución estricta.",
  "StairMaster: progresar primero el tiempo hasta 20 min; después el nivel, manteniendo FC 135–145 bpm.",
  "Mantener el descenso de grasa hacia 10% sin sacrificar fuerza ni masa muscular.",
];

const OBJ_ESTETICA = ["Abdomen", "Glúteos", "Espalda en V", "Pecho", "Brazos"];

/** InBody history. Each Sunday, send the new scan in chat and I'll add a row
 *  here (and push the updated file) — the app then recomputes the trend,
 *  deltas, and chart automatically. Dates are ISO (YYYY-MM-DD). */
const INBODY_HISTORY = [
  { date: "2026-03-01", peso: 91.0, grasa: 19.2, mme: 41.5, pgc: 21.1, imc: 30.8, visceral: 8, tmb: 1921 },
  { date: "2026-03-08", peso: 91.4, grasa: 19.4, mme: 41.6, pgc: 21.2, imc: 30.9, visceral: 8, tmb: 1925 },
  { date: "2026-03-29", peso: 87.6, grasa: 16.1, mme: 41.3, pgc: 18.4, imc: 29.6, visceral: 6, tmb: 1915 },
  { date: "2026-04-05", peso: 87.6, grasa: 15.2, mme: 41.9, pgc: 17.4, imc: 29.6, visceral: 6, tmb: 1934 },
  { date: "2026-04-19", peso: 84.6, grasa: 14.1, mme: 40.7, pgc: 16.7, imc: 28.6, visceral: 6, tmb: 1893 },
  { date: "2026-04-26", peso: 84.7, grasa: 13.7, mme: 41.0, pgc: 16.2, imc: 28.6, visceral: 5, tmb: 1903 },
  { date: "2026-05-03", peso: 84.0, grasa: 12.9, mme: 41.0, pgc: 15.4, imc: 28.4, visceral: 5, tmb: 1905 },
  { date: "2026-05-17", peso: 82.0, grasa: 13.2, mme: 39.6, pgc: 16.0, imc: 27.7, visceral: 5, tmb: 1857 },
  { date: "2026-05-24", peso: 81.7, grasa: 12.6, mme: 39.8, pgc: 15.4, imc: 27.6, visceral: 5, tmb: 1862 },
  { date: "2026-06-28", peso: 82.1, grasa: 11.4, mme: 40.8, pgc: 13.9, imc: 27.8, visceral: 4, tmb: 1897 },
];

/** For each metric: whether a drop (negative delta) is the desired direction. */
const INBODY_METRICS = [
  { key: "peso", label: "Peso", unit: " kg", decimals: 1, goodDown: true },
  { key: "grasa", label: "Grasa", unit: " kg", decimals: 1, goodDown: true },
  { key: "mme", label: "Músculo", unit: " kg", decimals: 1, goodDown: false },
  { key: "pgc", label: "PGC", unit: "%", decimals: 1, goodDown: true },
  { key: "imc", label: "IMC", unit: "", decimals: 1, goodDown: true },
  { key: "visceral", label: "Visceral", unit: "", decimals: 0, prefix: "Nivel ", goodDown: true },
  { key: "tmb", label: "TMB", unit: " kcal", decimals: 0, goodDown: false },
];

const DEFAULT_LAST_WEIGHTS = {
  // Pierna
  p_hack: 180,
  p_hipthrust: 230,
  p_prensa: 180,
  p_curl: 115,
  p_split: 45,
  p_abd: 205,
  p_ext45: 90,
  p_pant: 205,
  p_crunch: 170,
  // Espalda
  e_dom_asist: 40,
  e_jalon: 70,
  e_lowrow: 200,
  e_row: 200,
  e_pullover: 57.5,
  e_reardelt: 85,
  e_curlz: 70,
  e_curlinc: 27.5,
  e_martillo: 27.5,
  // Pecho
  c_pressbanca: 70,
  c_pressinc: 50,
  c_fly: 100,
  c_cablefly: 20,
  c_presshombro: 40,
  c_lateral: 27.5,
  c_fondos: 160,
  c_overhead: 25,
  c_cuerda: 30,
  c_fondosasist: 40,
  c_crunch: 170,
};

/* ---------- helpers ---------- */

function dateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function prettyDate(d) {
  return d.toLocaleDateString("es-MX", { weekday: "long", day: "2-digit", month: "short", year: "numeric" });
}

function addDays(d, n) {
  const nd = new Date(d);
  nd.setDate(nd.getDate() + n);
  return nd;
}

/** Monday of the week containing d (ISO week, Monday start). */
function startOfWeek(d) {
  const nd = new Date(d);
  nd.setHours(0, 0, 0, 0);
  const dow = nd.getDay(); // 0=Sunday..6=Saturday
  const diff = dow === 0 ? -6 : 1 - dow;
  nd.setDate(nd.getDate() + diff);
  return nd;
}

/** Computes which day-type applies to `dateObj`, projecting forward/backward
 *  from a single anchor point (the last date the user explicitly picked a
 *  day type), rotating Pierna → Espalda → Pecho → Descanso → repeat. */
function computeDayType(dateObj, anchorDateStr, anchorType) {
  if (!anchorDateStr || !anchorType) return "pierna";
  const anchor = new Date(anchorDateStr + "T00:00:00");
  const d = new Date(dateObj);
  d.setHours(0, 0, 0, 0);
  anchor.setHours(0, 0, 0, 0);
  const diffDays = Math.round((d - anchor) / 86400000);
  const anchorIdx = DAY_ORDER.indexOf(anchorType);
  const idx = (((anchorIdx + diffDays) % 4) + 4) % 4;
  return DAY_ORDER[idx];
}

function emptyDayState(metaKcal) {
  return {
    scheduleId: "A",
    metaKcal: metaKcal || 1520,
    hambre: "0-4",
    hambreFinal: null,
    energia: "Normal",
    shake1Time: "",
    gymTime: "",
    gymEndTime: "",
    closed: false,
    nutrition: {},
    routine: {},
    cardio: {},
    extras: [],
    homeCardio: { done: false, minutes: 20 },
    fatigue: null,
    hydration: { entries: [] },
    notes: "",
  };
}

function storageAvailable() {
  return typeof window !== "undefined" && typeof window.storage !== "undefined" && window.storage !== null;
}

async function storageGet(key) {
  if (!storageAvailable()) return null;
  try {
    const r = await window.storage.get(key, false);
    return r ? JSON.parse(r.value) : null;
  } catch {
    return null;
  }
}
async function storageSet(key, value, attempt = 0) {
  if (!storageAvailable()) return false;
  try {
    const r = await window.storage.set(key, JSON.stringify(value), false);
    return !!r;
  } catch (e) {
    if (attempt < 1) {
      await new Promise((res) => setTimeout(res, 400));
      return storageSet(key, value, attempt + 1);
    }
    console.error("storage set failed", e);
    return false;
  }
}

/** One-line progress summary for an arbitrary stored day, used to give the
 *  in-app coach a rolling view of the week without dumping raw state. */
function summarizeStoredDay(dateStr, d, settings) {
  const dt = computeDayType(new Date(dateStr + "T00:00:00"), settings.cycleAnchorDate, settings.cycleAnchorType);
  const routine = ROUTINES[dt] || ROUTINES.pierna;
  const mainList = routine.main || [];
  const setsTotal = mainList.reduce((s, ex) => s + ex.sets, 0);
  const setsDone = mainList.reduce((s, ex) => {
    const st = d.routine && d.routine[ex.id];
    if (!st || !st.sets) return s;
    return s + st.sets.filter((x) => x.done).length;
  }, 0);
  const kcalTotal =
    NUTRITION_BASE.reduce((sum, item) => {
      const st = d.nutrition && d.nutrition[item.id];
      return sum + itemContribution(item, st).kcal;
    }, 0) + (d.extras || []).reduce((sum, ex) => sum + (Number(ex.kcal) || 0), 0);
  const meta = d.metaKcal || settings.defaultMeta || 1520;
  return `${dateStr} (${DAY_META[dt].short}): nutrición ${kcalTotal}/${meta} kcal, rutina ${setsDone}/${setsTotal} series${d.closed ? " · cerrado" : ""}`;
}

/** Pulls up to 6 prior days (excluding today, which is passed separately
 *  from live state) so the coach can see adherence trends, not just today. */
async function buildWeeklyContext(todayKey, settings) {
  try {
    const list = await window.storage.list("day:", false);
    if (!list || !list.keys) return "";
    const keys = list.keys.filter((k) => k < todayKey).sort().slice(-6);
    const lines = [];
    for (const k of keys) {
      const r = await window.storage.get(k, false);
      if (!r) continue;
      try {
        const d = JSON.parse(r.value);
        lines.push(summarizeStoredDay(k.replace("day:", ""), d, settings));
      } catch {}
    }
    return lines.join("\n");
  } catch {
    return "";
  }
}

const COACH_QUICK_PROMPTS = [
  "Analiza mi día de hoy",
  "¿Cómo voy esta semana?",
  "Revisa mi rutina de hoy",
  "¿Ajusto algo en mi nutrición?",
];

function buildCoachSystemPrompt({ todayLines, weeklyLines, inbodyLines }) {
  return [
    `Eres el coach personal (entrenamiento de fuerza + orientación nutricional general) dentro de la app "Chloe Nutri Fit AI" de un usuario cuya meta es bajar de grasa corporal manteniendo/ganando masa muscular, buscando una estética tipo Capitán América / Thor.`,
    ``,
    `Plan de entrenamiento (PC 2.0): ciclo 3×1 — Pierna+Glúteo+Core, Espalda+Bíceps+Core, Pecho+Hombro+Tríceps+Core, Descanso activo, repitiendo.`,
    `Prioridad estética declarada: ${OBJ_ESTETICA.join(", ")}.`,
    `Reglas del plan: ${RULES.join(" | ")}`,
    `Objetivos de fuerza actuales: ${GOALS.join(" | ")}`,
    ``,
    `Historial InBody reciente:`,
    inbodyLines,
    ``,
    `Progreso de días anteriores:`,
    weeklyLines || "(sin registros previos todavía)",
    ``,
    `Registro de HOY:`,
    todayLines,
    ``,
    `Instrucciones: da retroalimentación breve, honesta y accionable en español. Señala qué está funcionando, qué ajustar en nutrición (kcal, proteína, horarios) o en la rutina (pesos, series, técnica). Ve directo a lo específico y accionable, sin repetir todos los datos de vuelta. Máximo ~180 palabras salvo que pidan más profundidad. No eres médico ni nutriólogo licenciado — evita diagnósticos clínicos o prescripciones de medicamentos; si algo suena a síntoma médico, sugiere ver a un profesional.`,
  ].join("\n");
}

function SaveStatusPill({ status, onRetry }) {
  if (status === "idle") return null;
  const map = {
    saving: { label: "Guardando…", cls: "cnf-pill-muted" },
    saved: { label: "Guardado ✓", cls: "cnf-pill-accent" },
    error: { label: "No se guardó · toca para reintentar ⟳", cls: "cnf-pill-amber" },
  };
  const m = map[status] || map.saving;
  if (status === "error") {
    return (
      <button onClick={onRetry} className={`cnf-tap inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${m.cls}`}>
        {m.label}
      </button>
    );
  }
  return <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${m.cls}`}>{m.label}</span>;
}

/* ---------- small UI atoms ---------- */

function Card({ children, className = "" }) {
  return <div className={`rounded-2xl cnf-card ${className}`}>{children}</div>;
}

function Pill({ children, tone = "muted" }) {
  const cls = tone === "accent" ? "cnf-pill-accent" : tone === "amber" ? "cnf-pill-amber" : "cnf-pill-muted";
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>{children}</span>;
}

function Checkbox({ checked, onChange, size = 22 }) {
  return (
    <button
      onClick={onChange}
      style={{ width: size, height: size, minWidth: size }}
      className={`grid place-items-center rounded-full border transition-colors ${checked ? "cnf-chk-on" : "cnf-chk-off"}`}
      aria-label="toggle"
    >
      {checked && <Check size={Math.round(size * 0.6)} strokeWidth={3} color="#0B0F1A" />}
    </button>
  );
}

function Stepper({ value, onChange, step = 5, unit = "lb", min = 0, compact = false }) {
  if (compact) {
    return (
      <div className="flex shrink-0 items-center gap-1">
        <button onClick={() => onChange(Math.max(min, (Number(value) || 0) - step))} className="cnf-tap grid h-6 w-6 shrink-0 place-items-center rounded-md border cnf-b-soft cnf-muted">
          <Minus size={11} />
        </button>
        <div className="cnf-mono min-w-8 rounded-md border cnf-b-soft cnf-elev px-1 py-0.5 text-center text-sm font-semibold cnf-text">{value}</div>
        <button onClick={() => onChange((Number(value) || 0) + step)} className="cnf-tap grid h-6 w-6 shrink-0 place-items-center rounded-md border cnf-b-soft cnf-muted">
          <Plus size={11} />
        </button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5">
      <button onClick={() => onChange(Math.max(min, (Number(value) || 0) - step))} className="cnf-tap grid h-8 w-8 place-items-center rounded-lg border cnf-b-soft cnf-muted">
        <Minus size={14} />
      </button>
      <div className="cnf-mono min-w-16 rounded-lg border cnf-b-soft cnf-elev px-2 py-1.5 text-center text-sm font-semibold cnf-text">
        {value}
        <span className="ml-1 text-xs font-normal cnf-muted">{unit}</span>
      </div>
      <button onClick={() => onChange((Number(value) || 0) + step)} className="cnf-tap grid h-8 w-8 place-items-center rounded-lg border cnf-b-soft cnf-muted">
        <Plus size={14} />
      </button>
    </div>
  );
}

function ProgressBar({ value, max, tint = "#35D28A" }) {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full cnf-track">
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: `linear-gradient(90deg, #4E9CFF, ${tint})` }} />
    </div>
  );
}

/* ---------- Rest timer bar ---------- */

/** Short beep via Web Audio API — this naturally respects the phone's
 *  silent/ring switch on iOS (unlike some <audio> playback modes), so no
 *  special handling is needed for that. */
function playBeep(freq = 880, duration = 0.12, type = "sine") {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    setTimeout(() => ctx.close && ctx.close(), Math.ceil(duration * 1000) + 100);
  } catch (e) {
    // Silently ignore — sound is a nice-to-have, never block the timer over it.
  }
}

function RestTimer({ seconds, label, onCancel, soundEnabled }) {
  const [remaining, setRemaining] = useState(seconds);
  const [overtime, setOvertime] = useState(0);
  useEffect(() => {
    setRemaining(seconds);
    setOvertime(0);
  }, [seconds, label]);

  useEffect(() => {
    const t = setInterval(() => {
      setRemaining((r) => {
        if (r > 0) return r - 1;
        setOvertime((o) => o + 1);
        return 0;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // 3, 2, 1 → short ticks; 0 → a longer, higher-pitched "go" sound.
  useEffect(() => {
    if (!soundEnabled) return;
    if (remaining === 3 || remaining === 2 || remaining === 1) playBeep(880, 0.12, "sine");
    else if (remaining === 0 && overtime === 0) playBeep(1320, 0.35, "square");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  function reset() {
    setRemaining(seconds);
    setOvertime(0);
  }

  const showing = remaining > 0 ? remaining : overtime;
  const mm = String(Math.floor(showing / 60)).padStart(2, "0");
  const ss = String(showing % 60).padStart(2, "0");

  return (
    <div className="fixed inset-x-0 z-30 mx-auto max-w-md px-3" style={{ bottom: "78px" }}>
      <div className="flex items-center justify-between rounded-2xl border cnf-b-rest cnf-rest-bg px-4 py-3 shadow-lg">
        <div className="flex items-center gap-3">
          <Timer size={18} className="cnf-accent-t" />
          <div>
            <div className="text-xs cnf-rest-t">{label}</div>
            <div className="cnf-mono cnf-accent-t text-xl font-bold">
              {remaining > 0 ? `${mm}:${ss}` : `+${mm}:${ss}`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={reset} className="cnf-tap rounded-lg border cnf-b-rest cnf-rest-btn-t px-3 py-1.5 text-xs">
            Reiniciar
          </button>
          <button onClick={onCancel} className="cnf-tap rounded-lg border cnf-b-rest cnf-rest-btn-t px-3 py-1.5 text-xs">
            Detener
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   MAIN APP
   ========================================================================== */

export default function ChloeNutriFit() {
  const [tab, setTab] = useState("dia");
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState(() => new Date());
  const [settings, setSettings] = useState({
    cycleAnchorDate: dateKey(new Date()),
    cycleAnchorType: "pierna",
    defaultMeta: 1520,
    proteinGoal: 185,
    hydrationGoalMl: 3500,
    lastWeights: DEFAULT_LAST_WEIGHTS,
    lastReps: {},
    restSoundEnabled: true,
  });
  const [day, setDay] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [rest, setRest] = useState(null);
  const [toast, setToast] = useState("");
  const [summaryText, setSummaryText] = useState("");
  const [saveStatus, setSaveStatus] = useState("idle"); // idle | saving | saved | error

  const key = dateKey(today);
  const loadedKeyRef = useRef(null);

  /* load settings once, then day state whenever the viewed date changes */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let s = await storageGet("settings");
      if (!s) {
        s = { cycleAnchorDate: dateKey(new Date()), cycleAnchorType: "pierna", defaultMeta: 1520, proteinGoal: 185, hydrationGoalMl: 3500, lastWeights: DEFAULT_LAST_WEIGHTS, lastReps: {}, restSoundEnabled: true };
        await storageSet("settings", s);
      } else {
        s.lastWeights = { ...DEFAULT_LAST_WEIGHTS, ...(s.lastWeights || {}) };
        s.lastReps = s.lastReps || {};
        if (s.restSoundEnabled === undefined) s.restSoundEnabled = true;
        if (s.proteinGoal === undefined) s.proteinGoal = 185;
        if (s.hydrationGoalMl === undefined) s.hydrationGoalMl = 3500;
      }
      if (cancelled) return;
      setSettings(s);

      let d = await storageGet(`day:${key}`);
      if (!d) d = emptyDayState(s.defaultMeta);
      if (cancelled) return;
      setDay(d);
      loadedKeyRef.current = key;
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!ready || !day) return;
    if (loadedKeyRef.current !== key) return;
    let cancelled = false;
    setSaveStatus("saving");
    (async () => {
      const ok = await storageSet(`day:${key}`, day);
      if (cancelled) return;
      setSaveStatus(ok ? "saved" : "error");
    })();
    return () => {
      cancelled = true;
    };
  }, [day, ready, key]);

  /** "Hambre persistente" alert: if ≥3 days this week ended with hambreFinal
   *  ≥7, flag it — the plan itself is telling you the deficit needs a look,
   *  not just willpower. */
  const [hambreAlertCount, setHambreAlertCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const monday = startOfWeek(today);
      let count = 0;
      for (let i = 0; i < 7; i++) {
        const d = addDays(monday, i);
        if (d > today) break;
        const dk = dateKey(d);
        const stored = dk === key ? day : await storageGet(`day:${dk}`);
        if (stored && typeof stored.hambreFinal === "number" && stored.hambreFinal >= 7) count++;
      }
      if (!cancelled) setHambreAlertCount(count);
    })();
    return () => {
      cancelled = true;
    };
  }, [today, key, day && day.hambreFinal]);

  async function retrySave() {
    setSaveStatus("saving");
    const ok = await storageSet(`day:${key}`, day);
    setSaveStatus(ok ? "saved" : "error");
    if (!ok) showToast("Sigue sin guardarse — revisa la conexión");
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 1800);
  }

  /** Dumps every stored day + settings into one JSON blob the person can copy
   *  out as insurance — independent of whether the artifact sandbox's storage
   *  survives future code edits. */
  async function exportBackup() {
    try {
      const settingsRes = await window.storage.get("settings", false);
      const list = await window.storage.list("day:", false);
      const days = {};
      if (list && list.keys) {
        for (const k of list.keys) {
          const r = await window.storage.get(k, false);
          if (r) days[k] = JSON.parse(r.value);
        }
      }
      const payload = {
        exportedAt: new Date().toISOString(),
        settings: settingsRes ? JSON.parse(settingsRes.value) : null,
        days,
      };
      const text = JSON.stringify(payload, null, 2);
      try {
        await navigator.clipboard.writeText(text);
        showToast("Respaldo copiado ✓");
      } catch {
        showToast("Respaldo listo abajo ↓");
      }
      return text;
    } catch (e) {
      showToast("Error al exportar");
      return "";
    }
  }

  /** Restores every key from a previously exported JSON blob, then reloads
   *  whatever date is currently on screen so the change shows immediately. */
  async function importBackup(text) {
    try {
      const payload = JSON.parse(text);
      if (payload.settings) await storageSet("settings", payload.settings);
      if (payload.days) {
        for (const [k, v] of Object.entries(payload.days)) {
          await storageSet(k, v);
        }
      }
      const s = await storageGet("settings");
      if (s) setSettings(s);
      const d = await storageGet(`day:${key}`);
      setDay(d || emptyDayState(s ? s.defaultMeta : 1520));
      showToast("Respaldo restaurado ✓");
      return true;
    } catch (e) {
      showToast("JSON inválido");
      return false;
    }
  }

  if (!ready || !day) {
    return (
      <div className="cnf-app-bg cnf-muted flex h-screen w-full items-center justify-center">
        <Styles />
        Cargando…
      </div>
    );
  }

  const dayType = computeDayType(today, settings.cycleAnchorDate, settings.cycleAnchorType);
  const routine = ROUTINES[dayType];
  const dayMeta = DAY_META[dayType];

  /* --------- recalculated agenda from the real Shake 1 + Gym times --------- */
  const shake1Minutes = timeToMinutes(day.shake1Time);
  const gymMinutes = timeToMinutes(day.gymTime);
  const gymEndMinutes = timeToMinutes(day.gymEndTime);
  const agenda = computeAgendaFromAnchors(shake1Minutes, gymMinutes, gymEndMinutes);
  const effectiveTimes = agenda.times;

  const hambreAlta = day.hambre !== "0-4";
  const gapToGymHrs = agenda.gapToGymMin != null ? agenda.gapToGymMin / 60 : null;
  const shakeExtraRecommended = (gapToGymHrs != null && gapToGymHrs > 2.5) || hambreAlta;
  const snackAdvice = !shake1Minutes
    ? "Registra la hora del Shake 1 y del gym para calcular el orden de tu día."
    : !gymMinutes
    ? "Agrega la hora del gym para completar la secuencia."
    : shakeExtraRecommended
    ? `Faltan ${gapToGymHrs?.toFixed(1)} h para el gym${hambreAlta ? " y reportaste hambre" : ""} — conviene un Shake extra (pestaña Shakes) antes de entrenar.`
    : `Solo ${gapToGymHrs?.toFixed(1)} h para el gym y hambre baja — puedes omitir el shake pre-gym hoy.`;

  /** Caminadora complementaria (casa): NOT a substitute for the gym cardio —
   *  it's an extra session on top of it. Suggests the best window using the
   *  three real times: if there's a solid gap before the gym, that's the
   *  natural slot (fasted-ish, doesn't eat into recovery time); otherwise it
   *  suggests the evening window between Cena Flexible and Magnesio. */
  let homeCardioSuggestion = null;
  if (shake1Minutes != null && gymMinutes != null) {
    if (gapToGymHrs != null && gapToGymHrs > 1.5) {
      const t = shake1Minutes + Math.round((gymMinutes - shake1Minutes) / 2);
      homeCardioSuggestion = { time: minutesToTime(t), note: "Aprovecha el hueco antes del gym." };
    } else if (agenda.rawMinutes.cena_flex != null && agenda.rawMinutes.magnesio != null && agenda.rawMinutes.magnesio > agenda.rawMinutes.cena_flex + 20) {
      const t = Math.round((agenda.rawMinutes.cena_flex + agenda.rawMinutes.magnesio) / 2);
      homeCardioSuggestion = { time: minutesToTime(t), note: "Después de la Cena Flexible, antes del Magnesio." };
    } else {
      homeCardioSuggestion = { time: null, note: "El día está muy ajustado — hazla cuando mejor te acomode, sin restar horas de sueño." };
    }
  }

  /* --------- nutrition derived state --------- */
  function nState(id) {
    const base = NUTRITION_BASE.find((n) => n.id === id);
    return day.nutrition[id] || { checked: false, noContar: false, kcal: base.kcal, protein: base.protein, entries: [] };
  }

  const kcalTotal =
    NUTRITION_BASE.reduce((sum, item) => sum + itemContribution(item, nState(item.id)).kcal, 0) +
    (day.extras || []).reduce((sum, ex) => sum + (Number(ex.kcal) || 0), 0);

  const proteinTotal =
    NUTRITION_BASE.reduce((sum, item) => sum + itemContribution(item, nState(item.id)).protein, 0) +
    (day.extras || []).reduce((sum, ex) => sum + (Number(ex.protein) || 0), 0);

  const hydrationTotalMl = (day.hydration?.entries || []).reduce((sum, e) => sum + (Number(e.ml) || 0), 0);

  const kcalRemaining = day.metaKcal - kcalTotal;

  const nutritionOrdered = NUTRITION_BASE.filter((n) => {
    if (n.id === "shake_extra" && (nState(n.id).entries || []).length === 0) return false;
    return true;
  }).sort((a, b) => {
    const ma = agenda.rawMinutes[a.tag];
    const mb = agenda.rawMinutes[b.tag];
    if (ma == null && mb == null) return 0;
    if (ma == null) return 1;
    if (mb == null) return -1;
    return ma - mb;
  });

  const nutritionDone = nutritionOrdered.filter((n) => (n.allowMultiple ? (nState(n.id).entries || []).length > 0 : nState(n.id).checked)).length;

  /* --------- routine derived state --------- */
  function exState(ex) {
    const st = day.routine[ex.id];
    if (st && st.sets) return st;
    const lastW = settings.lastWeights ? settings.lastWeights[ex.id] : undefined;
    const lastR = settings.lastReps ? settings.lastReps[ex.id] : undefined;
    const sets = Array.from({ length: ex.sets }, (_, i) => {
      const w = Array.isArray(lastW) ? (lastW[i] != null ? lastW[i] : ex.defaultWeight || 0) : lastW != null ? lastW : ex.defaultWeight || 0;
      const r = typeof ex.reps === "number" && Array.isArray(lastR) && lastR[i] != null ? lastR[i] : ex.reps;
      return { weight: w, reps: r, done: false };
    });
    return { sets };
  }

  const allMain = routine.main || [];
  const setsTotal = allMain.reduce((s, ex) => s + exState(ex).sets.length, 0);
  const setsDone = allMain.reduce((s, ex) => s + exState(ex).sets.filter((x) => x.done).length, 0);

  const nextExercise = allMain.find((ex) => exState(ex).sets.some((x) => !x.done));
  const nextNutrition = nutritionOrdered.find((n) => !nState(n.id).checked);

  /* --------- mutators --------- */

  function patchDay(patch) {
    setDay((d) => ({ ...d, ...patch }));
  }

  /** Recalibrates the 3×1 cycle so the viewed date = the chosen type;
   *  every other date's type is then derived automatically from this anchor. */
  async function setDayType(t) {
    const newSettings = { ...settings, cycleAnchorDate: key, cycleAnchorType: t };
    setSettings(newSettings);
    await storageSet("settings", newSettings);
  }

  async function applySettings(newSettings) {
    setSettings(newSettings);
    await storageSet("settings", newSettings);
  }

  function toggleNutrition(id) {
    setDay((d) => {
      const base = NUTRITION_BASE.find((n) => n.id === id);
      const cur = d.nutrition[id] || { checked: false, noContar: false, kcal: base.kcal, protein: base.protein };
      return { ...d, nutrition: { ...d.nutrition, [id]: { ...cur, checked: !cur.checked } } };
    });
  }

  /** Marking a meal done asks for the REAL time it happened — for Shake 1
   *  specifically, that time becomes the actual anchor (same field the Día
   *  tab uses), so the whole rest of the day recalculates from it. Magnesio
   *  (21:00) and Dormir (22:00) stay fixed regardless — that rule never
   *  moves, no matter how the rest of the day shifts. */
  function toggleNutritionWithTime(id, timeStr) {
    setDay((d) => {
      const base = NUTRITION_BASE.find((n) => n.id === id);
      const cur = d.nutrition[id] || { checked: false, noContar: false, kcal: base.kcal, protein: base.protein };
      const patch = { nutrition: { ...d.nutrition, [id]: { ...cur, checked: true, actualTime: timeStr || undefined } } };
      if (id === "shake1" && timeStr) patch.shake1Time = timeStr;
      // Pre-entreno is ~35 min before gym, and Shake 2 is ~15 min after gym
      // ends — if the gym time(s) haven't been logged yet, back-derive them
      // from these natural checkpoints so the rest of the day can complete
      // itself, instead of getting stuck on "Falta hora de gym".
      if (id === "preentreno" && timeStr && !d.gymTime) {
        patch.gymTime = minutesToTime(timeToMinutes(timeStr) + 35);
      }
      if (id === "shake2" && timeStr && !d.gymEndTime) {
        patch.gymEndTime = minutesToTime(timeToMinutes(timeStr) - 15);
      }
      return { ...d, ...patch };
    });
  }

  /** Marks a meal done via a chosen option — either a normal recipe variant
   *  (e.g. Cena: Sandwich vs Sincronizadas) or an emergency substitute. Never
   *  treated as "breaking the plan" — it just logs which version was eaten. */
  function chooseNutritionOption(id, option, isEmergency) {
    setDay((d) => {
      const base = NUTRITION_BASE.find((n) => n.id === id);
      const cur = d.nutrition[id] || { checked: false, noContar: false, kcal: base.kcal, protein: base.protein };
      return {
        ...d,
        nutrition: {
          ...d.nutrition,
          [id]: { ...cur, checked: true, kcal: option.kcal, protein: option.protein != null ? option.protein : cur.protein, optionLabel: option.label, isEmergency: !!isEmergency },
        },
      };
    });
    if (isEmergency) showToast("Comida de emergencia registrada — la constancia importa más que la perfección 💙");
  }

  /** For multi-entry items (Bowl Proteico, Shake extra) — logs one more
   *  occurrence rather than replacing a single checked state, so drinking
   *  two shakes or eating two bowls in a day both count. */
  function addNutritionEntry(id, option, time) {
    setDay((d) => {
      const cur = d.nutrition[id] || { checked: false, noContar: false, entries: [] };
      const entries = [...(cur.entries || []), { id: `${id}-${Date.now()}`, kcal: option.kcal, protein: option.protein, label: option.label, time: time || "" }];
      return { ...d, nutrition: { ...d.nutrition, [id]: { ...cur, checked: true, entries } } };
    });
  }
  function removeNutritionEntry(id, entryId) {
    setDay((d) => {
      const cur = d.nutrition[id] || { checked: false, noContar: false, entries: [] };
      const entries = (cur.entries || []).filter((e) => e.id !== entryId);
      return { ...d, nutrition: { ...d.nutrition, [id]: { ...cur, checked: entries.length > 0, entries } } };
    });
  }

  function toggleNoContar(id) {
    setDay((d) => {
      const base = NUTRITION_BASE.find((n) => n.id === id);
      const cur = d.nutrition[id] || { checked: false, noContar: false, kcal: base.kcal, protein: base.protein };
      return { ...d, nutrition: { ...d.nutrition, [id]: { ...cur, noContar: !cur.noContar } } };
    });
  }

  function setKcalOverride(id, val) {
    setDay((d) => {
      const base = NUTRITION_BASE.find((n) => n.id === id);
      const cur = d.nutrition[id] || { checked: false, noContar: false, kcal: base.kcal, protein: base.protein };
      return { ...d, nutrition: { ...d.nutrition, [id]: { ...cur, kcal: val } } };
    });
  }

  function setProteinOverride(id, val) {
    setDay((d) => {
      const base = NUTRITION_BASE.find((n) => n.id === id);
      const cur = d.nutrition[id] || { checked: false, noContar: false, kcal: base.kcal, protein: base.protein };
      return { ...d, nutrition: { ...d.nutrition, [id]: { ...cur, protein: val } } };
    });
  }

  function addExtra(name, kcal, time, protein) {
    setDay((d) => ({
      ...d,
      extras: [...(d.extras || []), { id: `extra-${Date.now()}`, name: name || "Alimento", kcal: Number(kcal) || 0, protein: Number(protein) || 0, time: time || "" }],
    }));
  }
  function removeExtra(id) {
    setDay((d) => ({ ...d, extras: (d.extras || []).filter((e) => e.id !== id) }));
  }

  function addHydrationEntry(time) {
    setDay((d) => ({
      ...d,
      hydration: { entries: [...((d.hydration || {}).entries || []), { id: `hyd-${Date.now()}`, ml: 500, time: time || "" }] },
    }));
  }
  function removeHydrationEntry(id) {
    setDay((d) => ({ ...d, hydration: { entries: ((d.hydration || {}).entries || []).filter((e) => e.id !== id) } }));
  }

  /** Updates ONE set's weight and remembers it (per set-index) for next time
   *  this exercise appears in a future session — so a 70/70/65/65 pattern
   *  carries over correctly instead of collapsing to one shared number. */
  function setSeriesWeight(ex, idx, val) {
    setDay((d) => {
      const cur = exState(ex);
      const sets = cur.sets.map((s, i) => (i === idx ? { ...s, weight: val, weightReason: undefined } : s));
      return { ...d, routine: { ...d.routine, [ex.id]: { sets } } };
    });
    setSettings((s) => {
      const prevRaw = s.lastWeights ? s.lastWeights[ex.id] : undefined;
      const prevArr = Array.isArray(prevRaw) ? prevRaw.slice() : Array.from({ length: ex.sets }, () => (typeof prevRaw === "number" ? prevRaw : ex.defaultWeight || 0));
      prevArr[idx] = val;
      const ns = { ...s, lastWeights: { ...s.lastWeights, [ex.id]: prevArr } };
      storageSet("settings", ns);
      return ns;
    });
  }

  /** The weight actually recommended for this set — what was remembered
   *  from last session (or the exercise's default starting weight). */
  function getBaselineWeight(ex, idx) {
    const raw = settings.lastWeights ? settings.lastWeights[ex.id] : undefined;
    if (Array.isArray(raw)) return raw[idx] != null ? raw[idx] : ex.defaultWeight || 0;
    if (typeof raw === "number") return raw;
    return ex.defaultWeight || 0;
  }

  /** Used when logging LESS than the recommended weight for a reason that
   *  isn't a real loss of strength (equipment busy, no dumbbells, etc.) —
   *  this session's actual weight is still saved, but the remembered
   *  baseline that pre-fills NEXT session is left untouched, so a one-off
   *  circumstance doesn't quietly ratchet the whole plan down. */
  function setSeriesWeightWithReason(ex, idx, val, reason) {
    setDay((d) => {
      const cur = exState(ex);
      const sets = cur.sets.map((s, i) => (i === idx ? { ...s, weight: val, weightReason: reason } : s));
      return { ...d, routine: { ...d.routine, [ex.id]: { sets } } };
    });
  }

  function setSeriesReps(ex, idx, val) {
    setDay((d) => {
      const cur = exState(ex);
      const sets = cur.sets.map((s, i) => (i === idx ? { ...s, reps: val } : s));
      return { ...d, routine: { ...d.routine, [ex.id]: { sets } } };
    });
    setSettings((s) => {
      const prevRaw = s.lastReps ? s.lastReps[ex.id] : undefined;
      const prevArr = Array.isArray(prevRaw) ? prevRaw.slice() : Array.from({ length: ex.sets }, () => (typeof ex.reps === "number" ? ex.reps : 0));
      prevArr[idx] = val;
      const ns = { ...s, lastReps: { ...s.lastReps, [ex.id]: prevArr } };
      storageSet("settings", ns);
      return ns;
    });
  }

  function toggleSet(ex, idx) {
    const cur = exState(ex);
    const willBeDone = !cur.sets[idx].done;
    setDay((d) => {
      const c = exState(ex);
      const sets = c.sets.map((s, i) => (i === idx ? { ...s, done: !s.done } : s));
      return { ...d, routine: { ...d.routine, [ex.id]: { sets } } };
    });
    if (willBeDone && ex.rest) {
      setRest({ id: `${ex.id}-${idx}-${Date.now()}`, seconds: ex.rest, label: `${ex.name} · serie ${idx + 1}/${ex.sets}` });
    }
  }

  /** Lets you go beyond (or below) the prescribed set count for a given
   *  exercise — some days you have one more rep in you, or need to stop
   *  short. The new series copies the last one's weight/reps as a sensible
   *  starting point. */
  function addSeries(ex) {
    setDay((d) => {
      const cur = exState(ex);
      const last = cur.sets[cur.sets.length - 1];
      const newSet = { weight: last ? last.weight : ex.defaultWeight || 0, reps: last ? last.reps : ex.reps, done: false };
      return { ...d, routine: { ...d.routine, [ex.id]: { sets: [...cur.sets, newSet] } } };
    });
  }
  function removeSeries(ex) {
    setDay((d) => {
      const cur = exState(ex);
      if (cur.sets.length <= 1) return d;
      return { ...d, routine: { ...d.routine, [ex.id]: { sets: cur.sets.slice(0, -1) } } };
    });
  }

  function cardioState() {
    const c = day.cardio || {};
    const cfg = routine.cardio;
    return {
      done: !!c.done,
      usingAlt: !!c.usingAlt,
      speed: c.speed != null ? c.speed : cfg.defaultSpeed ?? 5,
      incline: c.incline != null ? c.incline : cfg.defaultIncline ?? 0,
      level: c.level != null ? c.level : cfg.defaultLevel ?? 6,
    };
  }
  function toggleCardioDone() {
    setDay((d) => ({ ...d, cardio: { ...cardioState(), done: !cardioState().done } }));
  }
  function setCardioField(field, val) {
    setDay((d) => ({ ...d, cardio: { ...cardioState(), [field]: val } }));
  }

  function toggleHomeCardioDone() {
    setDay((d) => ({ ...d, homeCardio: { ...(d.homeCardio || { minutes: 20 }), done: !(d.homeCardio || {}).done } }));
  }
  function setHomeCardioMinutes(v) {
    setDay((d) => ({ ...d, homeCardio: { ...(d.homeCardio || { done: false }), minutes: v } }));
  }

  function closeDay() {
    patchDay({ closed: true });
    showToast("Día cerrado ✓");
  }
  function reopenDay() {
    patchDay({ closed: false });
  }

  function buildTodaySummaryLines() {
    const lines = [];
    lines.push(`${prettyDate(today)} · ${dayMeta.label}`);
    if (day.shake1Time) lines.push(`Shake 1 real: ${day.shake1Time} · Gym: ${day.gymTime || "sin registrar"} (secuencia recalculada desde ahí)`);
    lines.push(`Nutrición: ${nutritionDone}/${nutritionOrdered.length} · ${kcalTotal}/${day.metaKcal} kcal · ${proteinTotal}/${settings.proteinGoal || 185} g proteína`);
    nutritionOrdered.forEach((n) => {
      const st = nState(n.id);
      if (n.allowMultiple) {
        (st.entries || []).forEach((e) => {
          lines.push(`  ✓ ${e.time || ""} ${n.title}${e.label ? ` (${e.label})` : ""} · ${e.kcal} kcal / ${e.protein}g prot`);
        });
        return;
      }
      const t = st.actualTime || effectiveTimes[n.tag] || "";
      lines.push(
        `  ${st.checked ? "✓" : "○"} ${t}${st.actualTime ? " (real)" : ""} ${n.title}${st.optionLabel ? ` (${st.optionLabel})` : ""}${st.isEmergency ? " [emergencia]" : ""}${st.noContar ? " (no contado)" : ""}`
      );
    });
    (day.extras || []).forEach((ex) => {
      lines.push(`  ✓ ${ex.time || ""} ${ex.name} (extra) · ${ex.kcal} kcal`);
    });
    lines.push(`Rutina (${dayMeta.short}): ${setsDone}/${setsTotal} series`);
    allMain.forEach((ex) => {
      const st = exState(ex);
      const done = st.sets.filter((s) => s.done).length;
      const weights = st.sets.map((s) => s.weight);
      const w = weights.every((x) => x === weights[0]) ? `${weights[0]} lb` : `${weights.join("/")} lb`;
      lines.push(`  ${ex.name}: ${done}/${ex.sets} series · ${w}`);
    });
    if (day.notes) lines.push(`Notas: ${day.notes}`);
    return lines;
  }

  async function copySummary() {
    const lines = [`CHLOE NUTRI FIT AI · PC 2.0`, "", ...buildTodaySummaryLines()];
    const text = lines.join("\n");
    setSummaryText(text);
    try {
      await navigator.clipboard.writeText(text);
      showToast("Resumen copiado ✓");
    } catch {
      showToast("Resumen listo abajo ↓");
    }
  }

  /* ============================ RENDER ============================ */

  return (
    <div className="cnf-app-bg cnf-text relative mx-auto flex max-w-md flex-col overflow-x-hidden" style={{ height: "100dvh", fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif" }}>
      <Styles />

      {/* content — header + date nav scroll away with the rest now, instead of staying pinned */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 pb-40 pt-4">
        {/* header */}
        <div className="mb-2 flex items-center justify-between border-b cnf-b pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="cnf-fs-10 cnf-tracking2 cnf-accent-t font-bold uppercase">Chloe Nutri Fit AI</span>
              <Pill tone="muted">PC 2.0</Pill>
            </div>
            <div className="mt-0.5 text-base font-semibold capitalize">{prettyDate(today)}</div>
          </div>
          <div className="flex items-center gap-2">
            <SaveStatusPill status={saveStatus} onRetry={retrySave} />
            <button onClick={() => setShowSettings(true)} className="cnf-tap grid h-9 w-9 shrink-0 place-items-center rounded-full border cnf-b cnf-muted">
              <Settings2 size={17} />
            </button>
          </div>
        </div>

        {/* date nav */}
        <div className="mb-1 flex items-center justify-between py-2">
          <button className="cnf-tap rounded-lg border cnf-b cnf-muted px-3 py-1.5 text-xs" onClick={() => setToday((t) => addDays(t, -1))}>
            ← Ayer
          </button>
          <button className="cnf-tap rounded-lg border cnf-b cnf-muted px-3 py-1.5 text-xs" onClick={() => setToday(new Date())}>
            Hoy
          </button>
          <button className="cnf-tap rounded-lg border cnf-b cnf-muted px-3 py-1.5 text-xs" onClick={() => setToday((t) => addDays(t, 1))}>
            Mañana →
          </button>
        </div>

        {!storageAvailable() && (
          <div className="cnf-amber-soft cnf-b-amber mb-3 rounded-xl border p-3 text-xs cnf-soft-t">
            ⚠️ Este navegador no tiene guardado automático disponible (pasa seguido en navegadores integrados, como el de Instagram o TikTok). Abre este link en Safari o Chrome directamente para que se guarde solo. Mientras tanto, usa "Exportar respaldo" en Ajustes antes de cerrar.
          </div>
        )}
        {hambreAlertCount >= 3 && (
          <div className="cnf-amber-soft cnf-b-amber mb-3 rounded-xl border p-3 text-xs cnf-soft-t">
            <span className="font-semibold cnf-amber-t">⚠️ Se detectó hambre persistente al final del día.</span> ({hambreAlertCount} días esta semana con hambre ≥7/10). Se recomienda revisar las calorías objetivo o la distribución de alimentos antes de continuar reduciendo el déficit.
          </div>
        )}
        {tab === "dia" && (
          <DiaTab
            day={day}
            dayType={dayType}
            dayMeta={dayMeta}
            setDayType={setDayType}
            agendaDetected={agenda.detected}
            patchDay={patchDay}
            kcalTotal={kcalTotal}
            kcalRemaining={kcalRemaining}
            proteinTotal={proteinTotal}
            proteinGoal={settings.proteinGoal || 185}
            nutritionDone={nutritionDone}
            nutritionTotal={nutritionOrdered.length}
            setsDone={setsDone}
            setsTotal={setsTotal}
            nextNutrition={nextNutrition}
            nextExercise={nextExercise}
            closeDay={closeDay}
            reopenDay={reopenDay}
            copySummary={copySummary}
            summaryText={summaryText}
            showRules={showRules}
            setShowRules={setShowRules}
            effectiveTimes={effectiveTimes}
            snackAdvice={snackAdvice}
          />
        )}
        {tab === "nutricion" && (
          <NutricionTab
            items={nutritionOrdered}
            nState={nState}
            toggleNutrition={toggleNutrition}
            toggleNutritionWithTime={toggleNutritionWithTime}
            toggleNoContar={toggleNoContar}
            setKcalOverride={setKcalOverride}
            setProteinOverride={setProteinOverride}
            kcalTotal={kcalTotal}
            proteinTotal={proteinTotal}
            metaKcal={day.metaKcal}
            proteinGoal={settings.proteinGoal || 185}
            hydrationTotalMl={hydrationTotalMl}
            hydrationGoalMl={settings.hydrationGoalMl || 3500}
            effectiveTimes={effectiveTimes}
            shake1Logged={!!shake1Minutes}
            extras={day.extras || []}
            addExtra={addExtra}
            removeExtra={removeExtra}
            hambreFinal={day.hambreFinal}
            setHambreFinal={(v) => patchDay({ hambreFinal: v })}
            chooseNutritionOption={chooseNutritionOption}
            addNutritionEntry={addNutritionEntry}
            removeNutritionEntry={removeNutritionEntry}
            agendaDetected={agenda.detected}
          />
        )}
        {tab === "shakes" && (
          <ShakesTab
            entries={(nState("shake_extra").entries || [])}
            addNutritionEntry={addNutritionEntry}
            removeNutritionEntry={removeNutritionEntry}
            options={NUTRITION_BASE.find((n) => n.id === "shake_extra").options}
            kcalTotal={kcalTotal}
            proteinTotal={proteinTotal}
            metaKcal={day.metaKcal}
            proteinGoal={settings.proteinGoal || 185}
            advice={shakeExtraRecommended ? snackAdvice : null}
          />
        )}
        {tab === "rutina" && (
          <RutinaTab
            dayType={dayType}
            setDayType={setDayType}
            routine={routine}
            dayMeta={dayMeta}
            exState={exState}
            setSeriesWeight={setSeriesWeight}
            setSeriesWeightWithReason={setSeriesWeightWithReason}
            getBaselineWeight={getBaselineWeight}
            setSeriesReps={setSeriesReps}
            toggleSet={toggleSet}
            addSeries={addSeries}
            removeSeries={removeSeries}
            setsDone={setsDone}
            setsTotal={setsTotal}
            cardio={cardioState()}
            toggleCardioDone={toggleCardioDone}
            setCardioField={setCardioField}
            homeCardio={day.homeCardio || { done: false, minutes: 20 }}
            toggleHomeCardioDone={toggleHomeCardioDone}
            setHomeCardioMinutes={setHomeCardioMinutes}
            homeCardioSuggestion={homeCardioSuggestion}
            fatigue={day.fatigue}
            setFatigue={(v) => patchDay({ fatigue: v })}
          />
        )}
        {tab === "hidratacion" && (
          <HidratacionTab
            entries={day.hydration?.entries || []}
            addHydrationEntry={addHydrationEntry}
            removeHydrationEntry={removeHydrationEntry}
            goalMl={settings.hydrationGoalMl || 3500}
          />
        )}
      </div>

      {rest && <RestTimer key={rest.id} seconds={rest.seconds} label={rest.label} onCancel={() => setRest(null)} soundEnabled={settings.restSoundEnabled !== false} />}

      {toast && (
        <div className="cnf-rest-bg cnf-b-rest cnf-accent-t fixed inset-x-0 top-3 z-40 mx-auto w-fit rounded-full border px-4 py-1.5 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* bottom nav */}
      <div
        className="cnf-app-bg fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t cnf-b px-3 pt-2"
        style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}
      >
        <div className="grid grid-cols-5 gap-2">
          {[
            { id: "dia", label: "Día", icon: CalendarDays },
            { id: "nutricion", label: "Nutrición", icon: Utensils },
            { id: "shakes", label: "Shakes", icon: Milk },
            { id: "rutina", label: "Rutina", icon: Dumbbell },
            { id: "hidratacion", label: "Hidratación", icon: Droplet },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium transition-colors ${
                tab === id ? "cnf-b-accent cnf-accent-soft cnf-accent-t" : "cnf-b cnf-muted"
              }`}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {showSettings && (
        <SettingsSheet
          settings={settings}
          onClose={() => setShowSettings(false)}
          onSave={async (s) => {
            await applySettings(s);
            setShowSettings(false);
            showToast("Ajustes guardados ✓");
          }}
          exportBackup={exportBackup}
          importBackup={importBackup}
        />
      )}
    </div>
  );
}

/* ============================================================================
   DÍA TAB
   ========================================================================== */

function DiaTab({
  day,
  dayType,
  dayMeta,
  setDayType,
  agendaDetected,
  patchDay,
  kcalTotal,
  kcalRemaining,
  proteinTotal,
  proteinGoal,
  nutritionDone,
  nutritionTotal,
  setsDone,
  setsTotal,
  nextNutrition,
  nextExercise,
  closeDay,
  reopenDay,
  copySummary,
  summaryText,
  showRules,
  setShowRules,
  effectiveTimes,
  snackAdvice,
}) {
  return (
    <div className="flex flex-col gap-4 pt-2">
      {/* the two first questions of the day → recalculated agenda */}
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-semibold cnf-muted">Para empezar: tus horarios de hoy</div>
          {agendaDetected && <Pill tone="accent">Secuencia calculada</Pill>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1 min-h-8 text-xs cnf-muted2">¿A qué hora tomaste el Shake 1?</div>
            <input
              type="time"
              value={day.shake1Time}
              onChange={(e) => patchDay({ shake1Time: e.target.value })}
              className="cnf-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <div className="mb-1 min-h-8 text-xs cnf-muted2">¿A qué hora vas al gym?</div>
            <input
              type="time"
              value={day.gymTime}
              onChange={(e) => patchDay({ gymTime: e.target.value })}
              className="cnf-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="col-span-2">
            <div className="mb-1 min-h-8 text-xs cnf-muted2">¿A qué hora terminaste el gym? (opcional — si no lo pones, estimo 90 min)</div>
            <input
              type="time"
              value={day.gymEndTime}
              onChange={(e) => patchDay({ gymEndTime: e.target.value })}
              className="cnf-input w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-2 text-xs cnf-muted2">
          {agendaDetected
            ? day.gymEndTime
              ? "Shake 2 se calcula justo desde tu hora real de fin de gym."
              : "Sin hora de fin registrada, estimo 90 min de entreno para calcular el Shake 2 — agrégala cuando termines para ajustar el resto del día."
            : "Agrega Shake 1 y hora de gym para calcular tu secuencia de hoy."}
        </div>

        <div className="mt-3 flex flex-col gap-1.5">
          {Object.entries(effectiveTimes).map(([tag, time]) => (
            <div key={tag} className="cnf-elev flex items-center justify-between rounded-lg px-3 py-2">
              <span className="text-sm cnf-soft-t2">{AGENDA_LABELS[tag] || tag}</span>
              <span className="cnf-mono text-sm font-semibold cnf-text">{time}</span>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-lg cnf-amber-soft border cnf-b-amber p-3 text-xs cnf-soft-t">{snackAdvice}</div>
      </Card>

      {/* day type selector */}
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-semibold cnf-muted">Tipo de día</div>
          <Pill tone="accent">{dayMeta.label}</Pill>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {DAY_ORDER.map((k) => (
            <button
              key={k}
              onClick={() => setDayType(k)}
              className="rounded-xl border py-2.5 text-xs font-semibold transition-colors"
              style={
                dayType === k
                  ? { background: DAY_META[k].tint, borderColor: DAY_META[k].tint, color: "#0B0F1A" }
                  : { borderColor: "#212838", color: "#8A93A8" }
              }
            >
              {DAY_META[k].short}
            </button>
          ))}
        </div>
        <div className="mt-2 cnf-fs-11 cnf-muted2">
          El ciclo 3×1 continúa automáticamente desde aquí: Pierna → Espalda → Pecho → Descanso → se repite.
        </div>
      </Card>

      {/* pre-gym state */}
      <Card className="p-4">
        <div className="mb-3 text-sm font-semibold cnf-muted">Estado pre-gym</div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1 text-xs cnf-muted2">Hambre</div>
            <select value={day.hambre} onChange={(e) => patchDay({ hambre: e.target.value })} className="cnf-input w-full rounded-lg px-2 py-2 text-sm">
              <option value="0-4">0–4</option>
              <option value="5-7">5–7</option>
              <option value="8-10">8–10</option>
            </select>
          </div>
          <div>
            <div className="mb-1 text-xs cnf-muted2">Energía</div>
            <select value={day.energia} onChange={(e) => patchDay({ energia: e.target.value })} className="cnf-input w-full rounded-lg px-2 py-2 text-sm">
              <option value="Baja">Baja</option>
              <option value="Normal">Normal</option>
              <option value="Alta">Alta</option>
            </select>
          </div>
        </div>
      </Card>

      {/* kcal summary */}
      <Card className="p-4">
        <div className="mb-2 flex items-baseline justify-between">
          <div className="text-sm font-semibold cnf-muted">Total contado</div>
          <div className="flex items-center gap-1 text-xs cnf-muted2">
            <Flame size={13} /> meta
            <input
              type="number"
              value={day.metaKcal}
              onChange={(e) => patchDay({ metaKcal: Number(e.target.value) || 0 })}
              className="cnf-input cnf-mono w-16 rounded-md px-1.5 py-0.5 text-right text-xs"
            />
          </div>
        </div>
        <div className="cnf-mono text-4xl font-bold">{kcalTotal}</div>
        <div className="mt-2">
          <ProgressBar value={kcalTotal} max={day.metaKcal} />
        </div>
        <div className="mt-2 text-xs cnf-muted">{kcalRemaining >= 0 ? `Te quedan ${kcalRemaining} kcal.` : `${Math.abs(kcalRemaining)} kcal sobre la meta.`}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Pill>{`Nutrición ${nutritionDone}/${nutritionTotal}`}</Pill>
          <Pill>{`💪 ${proteinTotal}/${proteinGoal} g`}</Pill>
          <Pill>{`Rutina ${setsDone}/${setsTotal}`}</Pill>
          {day.closed && <Pill tone="accent">Día cerrado</Pill>}
        </div>
      </Card>

      {/* lo siguiente */}
      <Card className="p-4">
        <div className="mb-3 text-sm font-semibold cnf-muted">Lo siguiente</div>
        <div className="flex flex-col gap-2">
          <div className="cnf-elev rounded-xl border cnf-b p-3">
            <div className="text-xs cnf-muted2">Nutrición siguiente</div>
            <div className="text-sm font-semibold">{nextNutrition ? nextNutrition.title : "Todo completado ✓"}</div>
          </div>
          <div className="cnf-elev rounded-xl border cnf-b p-3">
            <div className="text-xs cnf-muted2">Rutina siguiente</div>
            <div className="text-sm font-semibold">{nextExercise ? nextExercise.name : "Sin ejercicios pendientes"}</div>
          </div>
        </div>
      </Card>

      {/* actions */}
      <Card className="p-4">
        <div className="mb-3 text-sm font-semibold cnf-muted">Resumen</div>
        <textarea
          value={day.notes}
          onChange={(e) => patchDay({ notes: e.target.value })}
          placeholder="Notas del día..."
          rows={2}
          className="cnf-input mb-3 w-full resize-none rounded-xl px-3 py-2 text-sm"
        />
        <div className="flex flex-col gap-2">
          <button onClick={copySummary} className="cnf-gradient flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold">
            <Copy size={15} /> Copiar resumen del día
          </button>
          {!day.closed ? (
            <button onClick={closeDay} className="cnf-tap rounded-xl border cnf-b py-3 text-sm font-semibold cnf-text">
              Cerrar día
            </button>
          ) : (
            <button onClick={reopenDay} className="cnf-tap rounded-xl border cnf-b py-3 text-sm font-semibold cnf-text">
              Reabrir día
            </button>
          )}
        </div>
        {summaryText && <pre className="cnf-input mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl p-3 text-xs cnf-muted">{summaryText}</pre>}
      </Card>

      {/* rules & goals */}
      <Card className="overflow-hidden">
        <button onClick={() => setShowRules(!showRules)} className="flex w-full items-center justify-between p-4">
          <div className="flex items-center gap-2 text-sm font-semibold cnf-muted">
            <Sparkles size={15} /> Reglas, objetivos y estado
          </div>
          <ChevronDown size={16} className={`cnf-muted2 transition-transform ${showRules ? "rotate-180" : ""}`} />
        </button>
        {showRules && (
          <div className="space-y-4 border-t cnf-b p-4">
            <div>
              <div className="mb-1.5 text-xs font-semibold cnf-accent-t">Objetivo general</div>
              <ul className="space-y-1 text-xs leading-snug cnf-soft-t">
                <li>• Mantener masa muscular.</li>
                <li>• Bajar de ~14% a ~10% de grasa.</li>
                <li>• Seguir aumentando fuerza.</li>
              </ul>
              <div className="mt-2 mb-1.5 text-xs font-semibold cnf-accent-t">Prioridad estética</div>
              <div className="flex flex-wrap gap-1.5">
                {OBJ_ESTETICA.map((o, i) => (
                  <Pill key={o}>{`${i + 1}. ${o}`}</Pill>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold cnf-accent-t">Reglas</div>
              <ul className="space-y-1.5">
                {RULES.map((r, i) => (
                  <li key={i} className="text-xs leading-snug cnf-soft-t">
                    • {r}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold cnf-blue-t">Próximos objetivos</div>
              <ul className="space-y-1.5">
                {GOALS.map((g, i) => (
                  <li key={i} className="text-xs leading-snug cnf-soft-t">
                    • {g}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <InBodySection />
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ============================================================================
   NUTRICIÓN TAB
   ========================================================================== */

function HidratacionTab({ entries, addHydrationEntry, removeHydrationEntry, goalMl }) {
  const totalMl = entries.reduce((sum, e) => sum + (Number(e.ml) || 0), 0);
  return (
    <div className="flex flex-col gap-3 pt-2">
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold cnf-muted">Hidratación de hoy</div>
          <Pill tone="accent">×{entries.length}</Pill>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs cnf-muted2">💧 Agua</span>
          <Pill tone="accent">
            {(totalMl / 1000).toFixed(1)}/{(goalMl / 1000).toFixed(1)} L
          </Pill>
        </div>
        <div className="mt-1.5">
          <ProgressBar value={totalMl} max={goalMl} />
        </div>
      </Card>

      <button onClick={() => addHydrationEntry(nowTimeString())} className="cnf-gradient w-full rounded-2xl py-6 text-center font-semibold">
        <div className="text-base">+ 500 ml</div>
        <div className="mt-1 text-xs opacity-80">Registrar una toma de agua</div>
      </button>

      {entries.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="px-1 text-xs font-semibold uppercase tracking-wider cnf-muted2">Registradas hoy</div>
          {entries.map((e) => (
            <Card key={e.id} className="cnf-b-accent">
              <div className="flex items-center gap-3 p-4">
                <div className="flex-1">
                  <div className="text-xs cnf-muted2">{e.time || "Sin hora"}</div>
                  <div className="text-sm font-semibold cnf-text">Agua</div>
                </div>
                <span className="cnf-mono text-sm cnf-muted">{e.ml} ml</span>
                <button onClick={() => removeHydrationEntry(e.id)} className="cnf-tap grid h-7 w-7 place-items-center rounded-full cnf-muted2">
                  <X size={15} />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ShakesTab({ entries, addNutritionEntry, removeNutritionEntry, options, kcalTotal, proteinTotal, metaKcal, proteinGoal, advice }) {
  return (
    <div className="flex flex-col gap-3 pt-2">
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold cnf-muted">Shakes de hoy</div>
          <Pill tone="accent">×{entries.length}</Pill>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs cnf-muted2">🔥 Calorías</span>
          <Pill tone="accent">
            {kcalTotal}/{metaKcal} kcal
          </Pill>
        </div>
        <div className="mt-1.5">
          <ProgressBar value={kcalTotal} max={metaKcal} />
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs cnf-muted2">💪 Proteína</span>
          <Pill tone="accent">
            {proteinTotal}/{proteinGoal} g
          </Pill>
        </div>
        <div className="mt-1.5">
          <ProgressBar value={proteinTotal} max={proteinGoal} />
        </div>

        {advice && <div className="mt-3 rounded-lg cnf-amber-soft border cnf-b-amber p-3 text-xs cnf-soft-t">{advice}</div>}
      </Card>

      <div className="flex gap-2">
        {options.map((opt) => (
          <button
            key={opt.key}
            onClick={() => addNutritionEntry("shake_extra", opt, nowTimeString())}
            className="cnf-gradient flex-1 rounded-2xl py-6 text-center font-semibold"
          >
            <div className="text-base">{opt.label}</div>
            <div className="mt-1 text-xs opacity-80">
              {opt.kcal} kcal · {opt.protein}g prot
            </div>
          </button>
        ))}
      </div>

      {entries.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="px-1 text-xs font-semibold uppercase tracking-wider cnf-muted2">Registrados hoy</div>
          {entries.map((e) => (
            <Card key={e.id} className="cnf-b-accent">
              <div className="flex items-center gap-3 p-4">
                <div className="flex-1">
                  <div className="text-xs cnf-muted2">{e.time || "Sin hora"}</div>
                  <div className="text-sm font-semibold cnf-text">{e.label}</div>
                </div>
                <span className="cnf-mono text-sm cnf-muted">
                  {e.kcal} kcal · {e.protein}g
                </span>
                <button onClick={() => removeNutritionEntry("shake_extra", e.id)} className="cnf-tap grid h-7 w-7 place-items-center rounded-full cnf-muted2">
                  <X size={15} />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function NutricionTab({
  items,
  nState,
  toggleNutrition,
  toggleNutritionWithTime,
  toggleNoContar,
  setKcalOverride,
  setProteinOverride,
  kcalTotal,
  proteinTotal,
  metaKcal,
  proteinGoal,
  hydrationTotalMl,
  hydrationGoalMl,
  effectiveTimes,
  shake1Logged,
  extras,
  addExtra,
  removeExtra,
  hambreFinal,
  setHambreFinal,
  chooseNutritionOption,
  addNutritionEntry,
  removeNutritionEntry,
  agendaDetected,
}) {
  const [timePromptFor, setTimePromptFor] = useState(null);
  const [tempTime, setTempTime] = useState("");

  function startTimePrompt(item, defaultTime) {
    setTimePromptFor(item.id);
    setTempTime(defaultTime || "");
  }
  function confirmTime(item) {
    toggleNutritionWithTime(item.id, tempTime);
    setTimePromptFor(null);
  }

  return (
    <div className="flex flex-col gap-3 pt-2">
      <Card className="p-4">
        <div className="text-sm font-semibold cnf-muted">Secuencia de hoy</div>

        <div className="mt-2 flex items-center justify-between">
          <span className="text-xs cnf-muted2">🔥 Calorías</span>
          <Pill tone="accent">
            {kcalTotal}/{metaKcal} kcal
          </Pill>
        </div>
        <div className="mt-1.5">
          <ProgressBar value={kcalTotal} max={metaKcal} />
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs cnf-muted2">💪 Proteína</span>
          <Pill tone="accent">
            {proteinTotal}/{proteinGoal} g
          </Pill>
        </div>
        <div className="mt-1.5">
          <ProgressBar value={proteinTotal} max={proteinGoal} />
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs cnf-muted2">💧 Hidratación</span>
          <Pill tone="accent">
            {(hydrationTotalMl / 1000).toFixed(1)}/{(hydrationGoalMl / 1000).toFixed(1)} L
          </Pill>
        </div>
        <div className="mt-1.5">
          <ProgressBar value={hydrationTotalMl} max={hydrationGoalMl} />
        </div>

        <div className="mt-2 text-xs cnf-muted2">
          {shake1Logged ? "Horarios recalculados desde tu Shake 1 real (pestaña Día)." : "Horarios por defecto — registra tu Shake 1 real en la pestaña Día para recalcular."}
        </div>
      </Card>

      {(() => {
        const isDone = (item) => {
          const s = nState(item.id);
          return item.allowMultiple ? (s.entries || []).length > 0 : s.checked || s.noContar;
        };
        const sortedItems = [...items].sort((a, b) => {
          const aDone = isDone(a);
          const bDone = isDone(b);
          if (aDone === bDone) return 0;
          return aDone ? -1 : 1;
        });
        const doneCount = sortedItems.filter(isDone).length;
        return (
          <>
            {doneCount > 0 && <div className="px-1 text-xs font-semibold uppercase tracking-wider cnf-muted2">Completado</div>}
            {sortedItems.map((item, idx) => (
              <div key={item.id} className="contents">
                {idx === doneCount && doneCount > 0 && doneCount < sortedItems.length && (
                  <div className="mt-1 px-1 text-xs font-semibold uppercase tracking-wider cnf-muted2">Pendiente</div>
                )}
                {(() => {
        const item2 = item;
        const st = nState(item2.id);
        const time = effectiveTimes[item2.tag] || (agendaDetected ? "Flexible" : "Falta hora de gym");

        if (item2.allowMultiple) {
          const entries = st.entries || [];
          return (
            <Card className={entries.length > 0 ? "cnf-b-accent" : ""}>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold cnf-text">{item2.title}</div>
                  {entries.length > 0 && <Pill tone="accent">×{entries.length}</Pill>}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <Clock size={13} className="cnf-accent-t" />
                  <span className="cnf-mono text-base font-bold cnf-accent-t">{time}</span>
                </div>
                <div className="mt-0.5 text-xs leading-snug cnf-muted">{item2.detail}</div>

                {entries.length > 0 && (
                  <div className="mt-3 flex flex-col gap-1.5">
                    {entries.map((e) => (
                      <div key={e.id} className="flex items-center justify-between rounded-lg cnf-b cnf-elev px-3 py-2">
                        <span className="text-xs cnf-text">{e.label || item2.title}</span>
                        <div className="flex items-center gap-2">
                          <span className="cnf-mono text-xs cnf-muted2">
                            {e.kcal} kcal · {e.protein}g
                          </span>
                          <button onClick={() => removeNutritionEntry(item2.id, e.id)} className="cnf-tap grid h-6 w-6 place-items-center rounded-full cnf-muted2">
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!item2.hideOptionsInNutricion && (
                  <div className="mt-3 flex gap-2">
                    {item2.options.map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => addNutritionEntry(item2.id, opt, effectiveTimes[item2.tag])}
                        className="cnf-tap flex-1 rounded-xl border cnf-b-soft px-3 py-2.5 text-center text-sm font-semibold cnf-accent-t"
                      >
                        + {opt.label}
                        <div className="cnf-fs-10 cnf-muted2">
                          {opt.kcal} kcal · {opt.protein}g
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          );
        }

        const collapsed = st.checked || st.noContar;

        if (collapsed) {
          const undo = () => (st.checked ? toggleNutrition(item2.id) : toggleNoContar(item2.id));
          const titleColor = st.checked ? "cnf-accent-t" : "cnf-muted2";
          return (
            <Card className={st.checked ? "cnf-b-accent" : "cnf-b"}>
              <div onClick={undo} className="cnf-tap flex w-full cursor-pointer items-center gap-3 p-4">
                {st.checked ? (
                  <Checkbox checked={true} onChange={undo} size={22} />
                ) : (
                  <span className="grid place-items-center rounded-full cnf-track" style={{ width: 22, height: 22, minWidth: 22 }}>
                    <Minus size={12} className="cnf-muted2" />
                  </span>
                )}
                <div className="flex-1 text-left">
                  <div className="flex items-center gap-2">
                    <span className="text-xs cnf-muted2">{st.actualTime || time}</span>
                    {st.actualTime && <span className="cnf-fs-10 cnf-muted2">(real)</span>}
                    {st.noContar && <Pill tone="muted">No contado</Pill>}
                    {st.isEmergency && <Pill tone="amber">Emergencia</Pill>}
                  </div>
                  <div className={`text-sm font-semibold line-through ${titleColor}`}>
                    {item2.title}
                    {st.optionLabel ? ` · ${st.optionLabel}` : ""}
                  </div>
                </div>
                <div className="text-right">
                  <span className="cnf-mono text-xs cnf-muted2">{st.noContar ? "—" : `${st.kcal} kcal`}</span>
                  {!st.noContar && st.protein > 0 && <div className="cnf-fs-10 cnf-muted2">💪 {st.protein} g</div>}
                </div>
              </div>
            </Card>
          );
        }

        return (
          <Card className="p-4">
            {item2.asksHunger ? (
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Clock size={13} className="cnf-accent-t" />
                    <span className="cnf-mono text-base font-bold cnf-accent-t">{time}</span>
                  </div>
                  <Pill tone="amber">Se omite si no hay hambre</Pill>
                </div>
                <div className="mt-1 text-sm font-semibold cnf-text">¿Tienes hambre? ({item2.title})</div>
                <div className="mt-0.5 text-xs leading-snug cnf-muted">{item2.detail}</div>
                {item2.options ? (
                  <div className="mt-3 flex gap-2">
                    {item2.options.map((opt) => (
                      <button key={opt.key} onClick={() => chooseNutritionOption(item2.id, opt, false)} className="cnf-gradient flex-1 rounded-2xl p-4 text-center">
                        <div className="text-sm font-semibold">{opt.label}</div>
                        <div className="mt-0.5 text-xs opacity-80">{opt.kcal} kcal</div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="mt-3">
                    <button onClick={() => toggleNutrition(item2.id)} className="cnf-gradient w-full rounded-2xl p-4 text-center text-sm font-semibold">
                      Sí, tengo hambre
                    </button>
                  </div>
                )}
                <button onClick={() => toggleNoContar(item2.id)} className="cnf-tap mt-2 w-full rounded-xl border cnf-b py-2.5 text-sm font-semibold cnf-muted2">
                  No, gracias — hoy no hace falta
                </button>
                {item2.canEmergency && <EmergencyPicker onChoose={(opt) => chooseNutritionOption(item2.id, opt, true)} />}
              </div>
            ) : item2.options ? (
              <div>
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold cnf-text">{item2.title}</div>
                  {item2.optional && <Pill tone="amber">Opcional</Pill>}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <Clock size={13} className="cnf-accent-t" />
                  <span className="cnf-mono text-base font-bold cnf-accent-t">{time}</span>
                </div>
                <div className="mt-0.5 text-xs leading-snug cnf-muted">{item2.detail}</div>
                <div className="mt-3 flex gap-2">
                  {item2.options.map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => chooseNutritionOption(item2.id, opt, false)}
                      className="cnf-tap flex-1 rounded-xl border cnf-b-soft px-3 py-2.5 text-center text-sm font-semibold cnf-accent-t"
                    >
                      {opt.label}
                      <div className="cnf-fs-10 cnf-muted2">
                        {opt.kcal} kcal · {opt.protein}g prot
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {timePromptFor === item2.id ? (
                  <div className="rounded-xl border cnf-b-accent p-3">
                    <div className="mb-2 text-sm font-semibold cnf-text">¿A qué hora {item2.id === "shake1" ? "tomaste" : "fue"} {item2.title}?</div>
                    {item2.id === "shake1" && <div className="mb-2 text-xs cnf-amber-t">Esto recalcula el resto del día desde esta hora.</div>}
                    <div className="flex gap-2">
                      <input type="time" value={tempTime} onChange={(e) => setTempTime(e.target.value)} className="cnf-input flex-1 rounded-lg px-3 py-2 text-sm" />
                      <button onClick={() => setTimePromptFor(null)} className="cnf-tap rounded-lg border cnf-b px-3 py-2 text-xs font-semibold cnf-muted2">
                        Cancelar
                      </button>
                      <button onClick={() => confirmTime(item2)} className="cnf-gradient rounded-lg px-4 py-2 text-xs font-semibold">
                        Confirmar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => startTimePrompt(item2, effectiveTimes[item2.tag])} className="cnf-gradient w-full rounded-2xl p-4 text-left">
                    <div className="flex items-center justify-between">
                      <div className="text-base font-semibold">{item2.title}</div>
                      {item2.optional && <Pill tone="amber">Opcional</Pill>}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-sm opacity-90">
                      <Clock size={13} /> {time}
                    </div>
                    <div className="mt-1 text-xs opacity-75">{item2.detail}</div>
                  </button>
                )}

                {item2.canEmergency && <EmergencyPicker onChoose={(opt) => chooseNutritionOption(item2.id, opt, true)} />}
              </>
            )}

            <div className="mt-3 flex items-center justify-between border-t cnf-b pt-3">
              <button onClick={() => toggleNoContar(item2.id)} className="cnf-tap -ml-1 flex items-center gap-2 rounded-lg px-1 py-1 text-xs cnf-muted">
                <span
                  className={`grid place-items-center rounded-full border transition-colors ${st.noContar ? "cnf-chk-on" : "cnf-chk-off"}`}
                  style={{ width: 16, height: 16, minWidth: 16 }}
                >
                  {st.noContar && <Check size={10} strokeWidth={3} color="#0B0F1A" />}
                </span>
                No contar
              </button>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={st.kcal}
                    onChange={(e) => setKcalOverride(item2.id, Number(e.target.value) || 0)}
                    className="cnf-input cnf-mono w-14 rounded-lg px-2 py-1 text-right text-sm"
                  />
                  <span className="text-xs cnf-muted2">kcal</span>
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={st.protein || 0}
                    onChange={(e) => setProteinOverride(item2.id, Number(e.target.value) || 0)}
                    className="cnf-input cnf-mono w-12 rounded-lg px-2 py-1 text-right text-sm"
                  />
                  <span className="text-xs cnf-muted2">g</span>
                </div>
              </div>
            </div>
          </Card>
        );
                })()}
              </div>
            ))}
          </>
        );
      })()}

      {extras.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="px-1 text-xs font-semibold uppercase tracking-wider cnf-muted2">Extras de hoy</div>
          {extras.map((ex) => (
            <Card key={ex.id} className="cnf-b-accent">
              <div className="flex items-center gap-3 p-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs cnf-muted2">{ex.time || "Sin hora"}</span>
                  </div>
                  <div className="text-sm font-semibold cnf-text">{ex.name}</div>
                </div>
                <div className="text-right">
                  <span className="cnf-mono text-sm cnf-muted">{ex.kcal} kcal</span>
                  {ex.protein > 0 && <div className="cnf-fs-10 cnf-muted2">💪 {ex.protein} g</div>}
                </div>
                <button onClick={() => removeExtra(ex.id)} className="cnf-tap grid h-7 w-7 place-items-center rounded-full cnf-muted2">
                  <X size={15} />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <AddExtraForm onAdd={addExtra} />

      <Card className="p-4">
        <div className="mb-2 text-sm font-semibold cnf-muted">Hambre al terminar el día</div>
        <div className="mb-3 text-xs cnf-muted2">Al final del día, después de la Cena Flexible. Si esto marca ≥7 tres días en la misma semana, la app te avisa para revisar tu meta de calorías.</div>
        <Stepper value={hambreFinal ?? 0} onChange={setHambreFinal} step={1} unit="/10" min={0} />
      </Card>
    </div>
  );
}

function EmergencyPicker({ onChoose }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="cnf-tap mt-3 flex items-center gap-1.5 border-t cnf-b pt-3 text-xs font-medium cnf-amber-t">
        🚨 ¿No tuviste tiempo de cocinar? Usar comida de emergencia
      </button>
    );
  }
  return (
    <div className="mt-3 border-t cnf-b pt-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold cnf-amber-t">Comidas de emergencia</span>
        <button onClick={() => setOpen(false)} className="cnf-tap text-xs cnf-muted2">
          Cancelar
        </button>
      </div>
      <div className="flex flex-col gap-2">
        {EMERGENCY_MEALS.map((opt) => (
          <button key={opt.key} onClick={() => onChoose(opt)} className="cnf-tap flex items-center justify-between rounded-xl border cnf-b-amber p-3 text-left">
            <div>
              <div className="text-sm font-semibold cnf-text">
                {opt.label} {opt.recommended && <span className="cnf-fs-10 cnf-amber-t">⭐ recomendada</span>}
              </div>
              <div className="mt-0.5 text-xs cnf-muted2">{opt.detail}</div>
            </div>
            <span className="cnf-mono ml-2 shrink-0 text-xs cnf-muted">{opt.kcal} kcal</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function AddExtraForm({ onAdd }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [time, setTime] = useState("");

  function submit() {
    if (!name.trim() || !kcal) return;
    onAdd(name.trim(), kcal, time, protein);
    setName("");
    setKcal("");
    setProtein("");
    setTime("");
    setOpen(false);
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="cnf-tap flex items-center justify-center gap-2 rounded-xl border cnf-b py-3 text-sm font-semibold cnf-muted">
        <Plus size={15} /> Agregar alimento
      </button>
    );
  }

  return (
    <Card className="p-4">
      <div className="mb-3 text-sm font-semibold cnf-muted">Agregar alimento</div>
      <div className="flex flex-col gap-3">
        <div>
          <div className="mb-1 text-xs cnf-muted2">¿Qué comiste?</div>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Manzana, galletas..." className="cnf-input w-full rounded-lg px-3 py-2 text-sm" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <div className="mb-1 text-xs cnf-muted2">Kcal</div>
            <input type="number" value={kcal} onChange={(e) => setKcal(e.target.value)} placeholder="150" className="cnf-input w-full rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <div className="mb-1 text-xs cnf-muted2">Proteína (g)</div>
            <input type="number" value={protein} onChange={(e) => setProtein(e.target.value)} placeholder="0" className="cnf-input w-full rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <div className="mb-1 text-xs cnf-muted2">¿A qué hora?</div>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="cnf-input w-full rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setOpen(false)} className="cnf-tap flex-1 rounded-xl border cnf-b py-2.5 text-sm font-semibold cnf-muted">
            Cancelar
          </button>
          <button onClick={submit} disabled={!name.trim() || !kcal} className="cnf-gradient flex-1 rounded-xl py-2.5 text-sm font-semibold">
            Agregar
          </button>
        </div>
      </div>
    </Card>
  );
}

/* ============================================================================
   RUTINA TAB
   ========================================================================== */

function RutinaTab({
  dayType,
  setDayType,
  routine,
  dayMeta,
  exState,
  setSeriesWeight,
  setSeriesWeightWithReason,
  getBaselineWeight,
  setSeriesReps,
  toggleSet,
  addSeries,
  removeSeries,
  setsDone,
  setsTotal,
  cardio,
  toggleCardioDone,
  setCardioField,
  homeCardio,
  toggleHomeCardioDone,
  setHomeCardioMinutes,
  homeCardioSuggestion,
  fatigue,
  setFatigue,
}) {
  const sections = useMemo(() => {
    const map = {};
    (routine.main || []).forEach((ex) => {
      const s = ex.section || "Principal";
      if (!map[s]) map[s] = [];
      map[s].push(ex);
    });
    return map;
  }, [routine]);

  if (dayType === "descanso") {
    return (
      <div className="flex flex-col gap-3 pt-2">
        <DayTypeRow dayType={dayType} setDayType={setDayType} />
        <CardioCard cfg={routine.cardio} cardio={cardio} toggleDone={toggleCardioDone} setField={setCardioField} />
      </div>
    );
  }

  if (!fatigue) {
    return (
      <div className="flex flex-col gap-3 pt-2">
        <DayTypeRow dayType={dayType} setDayType={setDayType} />
        <Card className="p-4">
          <div className="mb-3 text-sm font-semibold cnf-text">¿Cómo te sientes hoy?</div>
          <div className="grid grid-cols-2 gap-2">
            {FATIGUE_OPTIONS.map((opt) => (
              <button key={opt.key} onClick={() => setFatigue(opt.key)} className="cnf-tap flex items-center gap-2 rounded-xl border cnf-b-soft px-3 py-3 text-sm font-semibold cnf-text">
                <span className="text-lg">{opt.emoji}</span> {opt.label}
              </button>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  const fatigueOpt = FATIGUE_OPTIONS.find((o) => o.key === fatigue);
  const suppressProgression = fatigue === "fatigado" || fatigue === "muy_fatigado";

  return (
    <div className="flex flex-col gap-3 pt-2">
      <DayTypeRow dayType={dayType} setDayType={setDayType} />

      <button onClick={() => setFatigue(null)} className="cnf-tap flex items-center justify-between rounded-xl border cnf-b-soft px-3 py-2 text-left">
        <span className="text-sm font-medium cnf-text">
          {fatigueOpt.emoji} {fatigueOpt.label}
        </span>
        <span className="cnf-fs-10 cnf-muted2">Cambiar</span>
      </button>

      {fatigue === "muy_fatigado" && (
        <div className="rounded-lg cnf-amber-soft border cnf-b-amber p-3 text-xs cnf-soft-t">
          <span className="font-semibold cnf-amber-t">Considera descansar hoy.</span> No se elimina tu entrenamiento — puedes moverlo a otro día si lo prefieres, sin culpa.
        </div>
      )}

      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold cnf-muted">{dayMeta.label}</div>
          <Pill tone="accent">
            {setsDone}/{setsTotal} series
          </Pill>
        </div>
        <div className="mt-2">
          <ProgressBar value={setsDone} max={setsTotal} tint={dayMeta.tint} />
        </div>
      </Card>

      {routine.warmup.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="px-1 text-xs font-semibold uppercase tracking-wider cnf-muted2">Calentamiento</div>
          {routine.warmup.map((ex) => (
            <ExerciseCard
              key={ex.id}
              ex={ex}
              exState={exState}
              setSeriesWeight={setSeriesWeight}
              setSeriesWeightWithReason={setSeriesWeightWithReason}
              getBaselineWeight={getBaselineWeight}
              setSeriesReps={setSeriesReps}
              toggleSet={toggleSet}
              addSeries={addSeries}
              removeSeries={removeSeries}
              showWeight={false}
              suppressProgression={suppressProgression}
            />
          ))}
        </div>
      )}

      {Object.entries(sections).map(([section, exs]) => (
        <div key={section} className="flex flex-col gap-2">
          <div className="px-1 text-xs font-semibold uppercase tracking-wider cnf-muted2">{section}</div>
          {exs.map((ex) => (
            <ExerciseCard
              key={ex.id}
              ex={ex}
              exState={exState}
              setSeriesWeight={setSeriesWeight}
              setSeriesWeightWithReason={setSeriesWeightWithReason}
              getBaselineWeight={getBaselineWeight}
              setSeriesReps={setSeriesReps}
              toggleSet={toggleSet}
              addSeries={addSeries}
              removeSeries={removeSeries}
              showWeight
              suppressProgression={suppressProgression}
            />
          ))}
        </div>
      ))}

      {routine.core.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="px-1 text-xs font-semibold uppercase tracking-wider cnf-muted2">Core</div>
          {routine.core.map((ex) => (
            <ExerciseCard
              key={ex.id}
              ex={ex}
              exState={exState}
              setSeriesWeight={setSeriesWeight}
              setSeriesReps={setSeriesReps}
              toggleSet={toggleSet}
              addSeries={addSeries}
              removeSeries={removeSeries}
              showWeight={!!ex.weighted}
            />
          ))}
        </div>
      )}

      <CardioCard cfg={routine.cardio} cardio={cardio} toggleDone={toggleCardioDone} setField={setCardioField} />

      {routine.homeCore && routine.homeCore.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="px-1 text-xs font-semibold uppercase tracking-wider cnf-muted2">🏠 Rueda abdominal (casa) — extra, no sustituye el abdomen del gym</div>
          {routine.homeCore.map((ex) => (
            <ExerciseCard
              key={ex.id}
              ex={ex}
              exState={exState}
              setSeriesWeight={setSeriesWeight}
              setSeriesReps={setSeriesReps}
              toggleSet={toggleSet}
              addSeries={addSeries}
              removeSeries={removeSeries}
              showWeight={false}
            />
          ))}
        </div>
      )}

      <HomeCardioCard homeCardio={homeCardio} toggleDone={toggleHomeCardioDone} setMinutes={setHomeCardioMinutes} suggestion={homeCardioSuggestion} />
    </div>
  );
}

/** Cardio is trackable now: mark it done, and log speed+incline (caminadora)
 *  or level (StairMaster). Collapses + strikes through once marked done,
 *  same pattern as every other trackable item in the app. */
function HomeCardioCard({ homeCardio, toggleDone, setMinutes, suggestion }) {
  const complete = homeCardio.done;
  return (
    <Card className={complete ? "cnf-b-accent" : ""}>
      <div onClick={complete ? toggleDone : undefined} className={`flex items-center gap-3 p-4 ${complete ? "cnf-tap cursor-pointer" : ""}`}>
        {complete ? (
          <Checkbox checked={true} onChange={toggleDone} />
        ) : (
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide cnf-muted2">
            <Clock size={13} /> Extra
          </div>
        )}
        <div className="flex-1">
          {complete ? (
            <>
              <div className="text-sm font-semibold cnf-accent-t line-through">Caminadora complementaria (casa)</div>
              <div className="cnf-fs-11 cnf-muted2">{homeCardio.minutes} min</div>
            </>
          ) : (
            <div className="mt-1 text-sm font-medium cnf-text">🚶 Caminadora complementaria (casa)</div>
          )}
        </div>
      </div>

      {!complete && (
        <div className="border-t cnf-b p-4">
          <div className="mb-3 text-xs cnf-muted">Adicional a la del gym, no la sustituye.</div>
          {suggestion ? (
            <div className="mb-3 rounded-lg cnf-amber-soft border cnf-b-amber p-3 text-xs cnf-soft-t">
              {suggestion.time ? (
                <>
                  <span className="font-semibold cnf-amber-t">Mejor horario hoy: ~{suggestion.time}.</span> {suggestion.note}
                </>
              ) : (
                suggestion.note
              )}
            </div>
          ) : (
            <div className="mb-3 text-xs cnf-muted2">Registra Shake 1 y hora de gym para que te sugiera el mejor horario.</div>
          )}
          <div className="mb-3 flex items-center gap-3">
            <Checkbox checked={false} onChange={toggleDone} />
            <span className="text-sm font-medium">Marcar como completada</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs cnf-muted">Duración</span>
            <Stepper value={homeCardio.minutes} onChange={setMinutes} step={5} unit="min" min={5} />
          </div>
        </div>
      )}
    </Card>
  );
}

function CardioCard({ cfg, cardio, toggleDone, setField }) {
  const complete = cardio.done;
  // Which config is actually being tracked right now: the primary, or the
  // alternative (e.g. flat home treadmill instead of the inclined one).
  const active = cardio.usingAlt && cfg.alt ? { type: cfg.alt.type, hasIncline: cfg.alt.hasIncline, label: cfg.alt.label } : { type: cfg.type, hasIncline: cfg.hasIncline, label: null };
  const summary = active.type === "stairmaster" ? `Nivel ${cardio.level}` : `${cardio.speed} km/h${active.hasIncline ? ` · ${cardio.incline}% inclinación` : ""}`;

  return (
    <Card className={complete ? "cnf-b-accent" : ""}>
      <div onClick={complete ? toggleDone : undefined} className={`flex items-center gap-3 p-4 ${complete ? "cnf-tap cursor-pointer" : ""}`}>
        {complete ? (
          <Checkbox checked={true} onChange={toggleDone} />
        ) : (
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide cnf-muted2">
            <Clock size={13} /> Cardio
          </div>
        )}
        <div className="flex-1">
          {complete ? (
            <>
              <div className="text-sm font-semibold cnf-accent-t line-through">Cardio{active.label ? ` · ${active.label}` : ""}</div>
              <div className="cnf-fs-11 cnf-muted2">{summary}</div>
            </>
          ) : (
            <div className="mt-1 text-sm font-medium cnf-text">{cardio.usingAlt && cfg.alt ? cfg.alt.label : cfg.primary}</div>
          )}
        </div>
      </div>

      {!complete && (
        <div className="border-t cnf-b p-4">
          <div className="mb-3 flex items-center gap-3">
            <Checkbox checked={false} onChange={toggleDone} />
            <span className="text-sm font-medium">Marcar como completado</span>
          </div>

          {active.type === "caminadora" ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs cnf-muted">Velocidad</span>
                <Stepper value={cardio.speed} onChange={(v) => setField("speed", v)} step={0.5} unit="km/h" min={0} />
              </div>
              {active.hasIncline && (
                <div className="flex items-center justify-between">
                  <span className="text-xs cnf-muted">Inclinación</span>
                  <Stepper value={cardio.incline} onChange={(v) => setField("incline", v)} step={1} unit="%" min={0} />
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-xs cnf-muted">Nivel StairMaster</span>
              <Stepper value={cardio.level} onChange={(v) => setField("level", v)} step={1} unit="" min={1} />
            </div>
          )}

          {cfg.alt && (
            <button onClick={() => setField("usingAlt", !cardio.usingAlt)} className="cnf-tap mt-3 flex w-full items-center justify-between rounded-lg border cnf-b-soft px-3 py-2 text-left">
              <span className="text-xs cnf-text">{cardio.usingAlt ? cfg.primary : `${cfg.alt.label} · ${cfg.alt.note}`}</span>
              <span className="cnf-fs-10 shrink-0 cnf-accent-t">{cardio.usingAlt ? "Usar principal" : "Usar esta"}</span>
            </button>
          )}
          {cfg.rule && <div className="mt-2 text-xs italic cnf-muted2">{cfg.rule}</div>}
        </div>
      )}
    </Card>
  );
}

function DayTypeRow({ dayType, setDayType }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {DAY_ORDER.map((k) => (
        <button
          key={k}
          onClick={() => setDayType(k)}
          className="rounded-xl border py-2 text-xs font-semibold transition-colors"
          style={dayType === k ? { background: DAY_META[k].tint, borderColor: DAY_META[k].tint, color: "#0B0F1A" } : { borderColor: "#212838", color: "#8A93A8" }}
        >
          {DAY_META[k].short}
        </button>
      ))}
    </div>
  );
}

function InBodySection() {
  const latest = INBODY_HISTORY[INBODY_HISTORY.length - 1];
  const prev = INBODY_HISTORY[INBODY_HISTORY.length - 2];
  const first = INBODY_HISTORY[0];

  const chartData = INBODY_HISTORY.map((e) => ({ date: e.date.slice(5), Grasa: e.grasa, Músculo: e.mme }));

  function fmtLabel(m, val) {
    return `${m.prefix || ""}${val}${m.unit}`;
  }
  function deltaFor(m) {
    if (!prev) return null;
    const d = +(latest[m.key] - prev[m.key]).toFixed(m.decimals === 0 ? 0 : 1);
    return d;
  }
  function deltaColor(m, d) {
    if (d == null || d === 0) return "cnf-muted2";
    const isGood = m.goodDown ? d < 0 : d > 0;
    return isGood ? "cnf-accent-t" : "cnf-amber-t";
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="text-xs font-semibold cnf-amber-t">Historial InBody · último: {latest.date}</div>
        <Pill tone="accent">{INBODY_HISTORY.length} registros</Pill>
      </div>

      <div className="mb-3" style={{ height: 160 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
            <CartesianGrid stroke="#212838" strokeDasharray="3 3" />
            <XAxis dataKey="date" stroke="#6B7385" fontSize={10} tickLine={false} />
            <YAxis stroke="#6B7385" fontSize={10} tickLine={false} width={30} />
            <Tooltip contentStyle={{ background: "#131826", border: "1px solid #212838", borderRadius: 8, fontSize: 12, color: "#E8ECF3" }} />
            <Line type="monotone" dataKey="Grasa" stroke="#F2B155" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="Músculo" stroke="#35D28A" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {INBODY_METRICS.map((m) => {
          const d = deltaFor(m);
          return (
            <div key={m.key} className="cnf-input rounded-lg p-2 text-center">
              <div className="cnf-mono text-sm font-bold">{fmtLabel(m, latest[m.key])}</div>
              <div className="cnf-fs-10 cnf-muted2">{m.label}</div>
              {d != null && (
                <div className={`cnf-fs-10 cnf-mono ${deltaColor(m, d)}`}>
                  {d > 0 ? "+" : ""}
                  {d} vs. anterior
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3 text-xs cnf-soft-t">
        Desde el {first.date}: {(latest.peso - first.peso).toFixed(1)} kg de peso, {(latest.grasa - first.grasa).toFixed(1)} kg de grasa,{" "}
        {(latest.mme - first.mme).toFixed(1)} kg de músculo esquelético.
      </div>
    </div>
  );
}

/** Open state is derived ONLY from completion — no manual toggle exists, so
 *  there is no way for a stray tap to leave it stuck open. Used for both
 *  warmup drills and main exercises (showWeight hides the weight stepper for
 *  bodyweight/warmup movements). */
function ExerciseCard({ ex, exState, setSeriesWeight, setSeriesWeightWithReason, getBaselineWeight, setSeriesReps, toggleSet, addSeries, removeSeries, showWeight, suppressProgression }) {
  const [reopened, setReopened] = useState(false);
  const [reasonPrompt, setReasonPrompt] = useState(null); // { idx, val } | null
  const st = exState(ex);
  const done = st.sets.filter((s) => s.done).length;
  const complete = done === st.sets.length; // actual current count, so added series count too
  const isOpen = !complete || reopened;
  const extraSeries = st.sets.length > ex.sets;

  const weights = st.sets.map((s) => s.weight);
  const weightSummary = showWeight ? (weights.every((w) => w === weights[0]) ? `${weights[0]} lb` : `${weights.join("/")} lb`) : "";

  function handleWeightChange(idx, val) {
    const baseline = getBaselineWeight ? getBaselineWeight(ex, idx) : 0;
    if (val < baseline) {
      setReasonPrompt({ idx, val });
    } else {
      setSeriesWeight(ex, idx, val);
    }
  }

  return (
    <Card className={complete ? "cnf-b-accent" : ""}>
      <div
        onClick={complete ? () => setReopened((o) => !o) : undefined}
        className={`flex items-center justify-between p-4 ${complete ? "cnf-tap cursor-pointer" : ""}`}
      >
        <div>
          <div className={`text-sm font-semibold ${complete ? "cnf-accent-t line-through" : "cnf-text"}`}>{ex.name}</div>
          <div className="mt-0.5 text-xs cnf-muted2">
            {ex.sets}×{ex.reps}
            {ex.repsUnit || ""} objetivo · {done}/{st.sets.length} series{extraSeries ? " (+extra)" : ""}
            {ex.rest ? ` · descanso ${ex.rest}s` : ""}
            {complete && weightSummary ? ` · ${weightSummary}` : ""}
          </div>
          {ex.note && !complete && !suppressProgression && <div className="mt-0.5 text-xs italic cnf-amber-t">{ex.note}</div>}
        </div>
        {complete && <ChevronDown size={16} className={`shrink-0 cnf-muted2 transition-transform ${isOpen ? "rotate-180" : ""}`} />}
      </div>

      {isOpen && (
        <div className="border-t cnf-b p-4">
          {reasonPrompt && (
            <div className="mb-3 rounded-xl border cnf-b-amber cnf-amber-soft p-3">
              <div className="mb-2 text-xs font-semibold cnf-amber-t">Usaste menos peso del recomendado — ¿por qué?</div>
              <div className="flex flex-wrap gap-1.5">
                {WEIGHT_REASON_OPTIONS.map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      setSeriesWeightWithReason(ex, reasonPrompt.idx, reasonPrompt.val, r);
                      setReasonPrompt(null);
                    }}
                    className="cnf-tap rounded-full border cnf-b-soft px-2.5 py-1 text-xs cnf-text"
                  >
                    {r}
                  </button>
                ))}
              </div>
              <button onClick={() => setReasonPrompt(null)} className="cnf-tap mt-2 text-xs cnf-muted2">
                Cancelar
              </button>
            </div>
          )}
          {(showWeight || typeof st.sets[0]?.reps === "number") && (
            <div className="mb-1.5 flex items-center gap-2 px-1">
              <span className="cnf-fs-10 uppercase cnf-muted2" style={{ width: "1.6rem" }}>
                Serie
              </span>
              {showWeight && <span className="cnf-fs-10 flex-1 text-center uppercase cnf-muted2">Peso</span>}
              {typeof st.sets[0]?.reps === "number" && <span className="cnf-fs-10 flex-1 text-center uppercase cnf-muted2">{ex.repsUnit === "s" ? "Seg" : "Reps"}</span>}
            </div>
          )}
          <div className="flex flex-col gap-2">
            {st.sets.map((s, idx) => (
              <div key={idx} className={`flex flex-col gap-1 overflow-hidden rounded-xl border p-2 ${s.done ? "cnf-b-accent cnf-accent-soft2" : "cnf-b cnf-elev"}`}>
                <div className="flex items-center gap-2">
                  <Checkbox checked={s.done} onChange={() => toggleSet(ex, idx)} size={20} />
                  <span className="shrink-0 text-sm font-medium">S{idx + 1}</span>
                  {showWeight && (
                    <div className="flex flex-1 justify-center">
                      <Stepper value={s.weight} onChange={(v) => handleWeightChange(idx, v)} compact />
                    </div>
                  )}
                  {typeof s.reps === "number" ? (
                    <div className="flex flex-1 justify-center">
                      <Stepper value={s.reps} onChange={(v) => setSeriesReps(ex, idx, v)} step={1} min={0} compact />
                    </div>
                  ) : (
                    <span className="cnf-mono flex-1 text-center text-xs cnf-muted2">{s.reps}</span>
                  )}
                </div>
                {s.weightReason && <div className="cnf-fs-10 pl-8 cnf-amber-t">Motivo: {s.weightReason}</div>}
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <button onClick={() => addSeries(ex)} className="cnf-tap flex-1 rounded-lg border cnf-b-soft py-2 text-xs font-semibold cnf-accent-t">
              + Agregar serie
            </button>
            {st.sets.length > 1 && (
              <button onClick={() => removeSeries(ex)} className="cnf-tap flex-1 rounded-lg border cnf-b-soft py-2 text-xs font-semibold cnf-muted2">
                Quitar última
              </button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

/* ============================================================================
   SETTINGS SHEET
   ========================================================================== */

/* ============================================================================
   COACH TAB — calls Claude directly from inside the artifact
   ========================================================================== */

function CoachTab({ todayLines, todayKey, settings }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  async function send(text) {
    const userText = (text || input).trim();
    if (!userText || loading) return;
    setInput("");
    setErrorMsg("");
    const nextMessages = [...messages, { role: "user", content: userText }];
    setMessages(nextMessages);
    setLoading(true);
    try {
      const inbodyLines = INBODY_HISTORY.slice(-3).map((e) => `${e.date}: peso ${e.peso}kg · grasa ${e.grasa}kg · músculo ${e.mme}kg · PGC ${e.pgc}%`).join("\n");
      const weeklyLines = await buildWeeklyContext(todayKey, settings);
      const system = buildCoachSystemPrompt({ todayLines, weeklyLines, inbodyLines });

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          system,
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await response.json();
      const text = (data.content || []).map((c) => c.text || "").join("\n").trim();
      setMessages((m) => [...m, { role: "assistant", content: text || "No obtuve respuesta, intenta de nuevo." }]);
    } catch (e) {
      setErrorMsg("No se pudo contactar al coach. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 pt-2">
      <Card className="p-4">
        <div className="mb-1 flex items-center gap-2 text-sm font-semibold cnf-muted">
          <MessageCircle size={15} /> Tu coach
        </div>
        <div className="text-xs cnf-muted2">
          Ya tiene tu plan PC 2.0, tu historial InBody, tu semana y tu registro de hoy. Pregúntale directo — qué ajustar en nutrición, si subir peso en algún ejercicio, o cómo va tu progreso.
        </div>
      </Card>

      {messages.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {COACH_QUICK_PROMPTS.map((p) => (
            <button key={p} onClick={() => send(p)} className="cnf-tap rounded-full border cnf-b cnf-muted px-3 py-1.5 text-xs">
              {p}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`rounded-2xl px-3 py-2 text-sm leading-snug ${m.role === "user" ? "cnf-accent-bg" : "cnf-card cnf-text"}`}
              style={{ maxWidth: "85%", color: m.role === "user" ? "#0B0F1A" : undefined }}
            >
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="cnf-card rounded-2xl px-3 py-2 text-sm cnf-muted2">Pensando…</div>
          </div>
        )}
        {errorMsg && <div className="text-center text-xs cnf-amber-t">{errorMsg}</div>}
        <div ref={scrollRef} />
      </div>

      <div className="sticky bottom-0 flex items-center gap-2 border-t cnf-b cnf-app-bg pb-1 pt-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Pregúntale a tu coach…"
          className="cnf-input flex-1 rounded-full px-4 py-2.5 text-sm"
        />
        <button onClick={() => send()} disabled={loading || !input.trim()} className="cnf-accent-bg grid h-10 w-10 place-items-center rounded-full">
          <Send size={16} color="#0B0F1A" />
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
   SETTINGS SHEET
   ========================================================================== */

function SettingsSheet({ settings, onClose, onSave, exportBackup, importBackup }) {
  const [anchorDate, setAnchorDate] = useState(settings.cycleAnchorDate);
  const [anchorType, setAnchorType] = useState(settings.cycleAnchorType);
  const [defaultMeta, setDefaultMeta] = useState(settings.defaultMeta);
  const [proteinGoal, setProteinGoal] = useState(settings.proteinGoal || 185);
  const [hydrationGoalMl, setHydrationGoalMl] = useState(settings.hydrationGoalMl || 3500);
  const [restSoundEnabled, setRestSoundEnabled] = useState(settings.restSoundEnabled !== false);
  const [backupText, setBackupText] = useState("");
  const [restoreText, setRestoreText] = useState("");
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  async function handleExport() {
    setExporting(true);
    const text = await exportBackup();
    setBackupText(text);
    setExporting(false);
  }

  async function handleImport() {
    if (!restoreText.trim()) return;
    setImporting(true);
    const ok = await importBackup(restoreText);
    setImporting(false);
    if (ok) setRestoreText("");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end" style={{ background: "rgba(0,0,0,0.6)" }} onClick={onClose}>
      <div className="cnf-card w-full overflow-y-auto rounded-t-3xl border-t p-5 pb-8" style={{ maxHeight: "85vh" }} onClick={(e) => e.stopPropagation()}>
        <div className="cnf-track mx-auto mb-4 h-1 w-10 rounded-full" />
        <div className="mb-1 text-base font-semibold">Ciclo 3×1</div>
        <div className="mb-4 text-xs cnf-muted2">Define qué día toca en una fecha de referencia; el resto del calendario rota automáticamente Pierna → Espalda → Pecho → Descanso desde ahí.</div>

        <div className="mb-5 rounded-xl border cnf-b p-3 text-xs cnf-muted2">
          Dormir siempre a las 22:00 y Magnesio + Melatonina a las 21:00 — fijo, sin importar qué tan tarde termine el gym.
        </div>

        <div className="mb-3">
          <div className="mb-1 text-xs cnf-muted">Fecha de referencia</div>
          <input type="date" value={anchorDate} onChange={(e) => setAnchorDate(e.target.value)} className="cnf-input w-full rounded-lg px-3 py-2 text-sm" />
        </div>

        <div className="mb-5">
          <div className="mb-1 text-xs cnf-muted">Tipo de día en esa fecha</div>
          <select value={anchorType} onChange={(e) => setAnchorType(e.target.value)} className="cnf-input w-full rounded-lg px-3 py-2 text-sm">
            {DAY_ORDER.map((k) => (
              <option key={k} value={k}>
                {DAY_META[k].label}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-5">
          <div className="mb-1 text-xs cnf-muted">Meta kcal por defecto</div>
          <input type="number" value={defaultMeta} onChange={(e) => setDefaultMeta(Number(e.target.value) || 0)} className="cnf-input cnf-mono w-full rounded-lg px-3 py-2 text-sm" />
        </div>

        <div className="mb-5">
          <div className="mb-1 text-xs cnf-muted">Meta de proteína (g)</div>
          <input type="number" value={proteinGoal} onChange={(e) => setProteinGoal(Number(e.target.value) || 0)} className="cnf-input cnf-mono w-full rounded-lg px-3 py-2 text-sm" />
        </div>

        <div className="mb-5">
          <div className="mb-1 text-xs cnf-muted">Meta de hidratación (L)</div>
          <input
            type="number"
            step="0.1"
            value={hydrationGoalMl / 1000}
            onChange={(e) => setHydrationGoalMl(Math.round((Number(e.target.value) || 0) * 1000))}
            className="cnf-input cnf-mono w-full rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div className="mb-5 flex items-center justify-between rounded-xl border cnf-b p-3">
          <div>
            <div className="text-sm font-medium cnf-text">Sonido de descanso</div>
            <div className="text-xs cnf-muted2">Beeps en 3-2-1 y aviso al terminar. Respeta el modo silencio de tu teléfono.</div>
          </div>
          <button
            onClick={() => setRestSoundEnabled((v) => !v)}
            className="cnf-tap relative h-7 w-12 shrink-0 rounded-full border cnf-b-soft"
            style={{ background: restSoundEnabled ? "#35D28A" : "#1A2132" }}
          >
            <span
              className="absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all"
              style={{ left: restSoundEnabled ? "22px" : "2px" }}
            />
          </button>
        </div>

        <button
          onClick={() => onSave({ ...settings, cycleAnchorDate: anchorDate, cycleAnchorType: anchorType, defaultMeta, proteinGoal, hydrationGoalMl, restSoundEnabled })}
          className="cnf-gradient w-full rounded-xl py-3 text-sm font-semibold"
        >
          Guardar ajustes
        </button>

        <div className="my-5 border-t cnf-b" />

        <div className="mb-1 text-base font-semibold">Respaldo</div>
        <div className="mb-3 text-xs cnf-muted2">
          Copia todo tu historial de días (nutrición y rutina marcadas) como texto. Guárdalo en Notas o donde quieras — si algo se pierde, lo pegas abajo y lo restauras.
        </div>

        <button onClick={handleExport} disabled={exporting} className="cnf-tap mb-2 w-full rounded-xl border cnf-b py-3 text-sm font-semibold cnf-text">
          {exporting ? "Exportando…" : "Exportar respaldo"}
        </button>
        {backupText && (
          <textarea
            readOnly
            value={backupText}
            rows={4}
            onFocus={(e) => e.target.select()}
            className="cnf-input mb-4 w-full resize-none rounded-xl px-3 py-2 text-xs"
          />
        )}

        <div className="mb-1 mt-2 text-xs cnf-muted">Restaurar desde un respaldo</div>
        <textarea
          value={restoreText}
          onChange={(e) => setRestoreText(e.target.value)}
          placeholder="Pega aquí el JSON del respaldo…"
          rows={4}
          className="cnf-input mb-2 w-full resize-none rounded-xl px-3 py-2 text-xs"
        />
        <button onClick={handleImport} disabled={importing || !restoreText.trim()} className="cnf-tap w-full rounded-xl border cnf-b-amber py-3 text-sm font-semibold cnf-amber-t">
          {importing ? "Restaurando…" : "Restaurar respaldo"}
        </button>

        <div className="mt-5 text-center cnf-fs-10 cnf-muted3">{APP_BUILD}</div>
      </div>
    </div>
  );
}
