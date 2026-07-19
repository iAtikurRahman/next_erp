"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";

// ─── Icons ────────────────────────────────────────────────────────────────────
const BotIcon = () => (
  <img src="/asset/nexora1.jpeg" alt="Nexora" className="w-full h-full object-contain rounded-full" />
);
const SendIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
  </svg>
);
const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
  </svg>
);
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-green-500 flex-shrink-0">
    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
  </svg>
);
const WarnIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-yellow-500 flex-shrink-0">
    <path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z" />
  </svg>
);
const ErrorIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-red-500 flex-shrink-0">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
  </svg>
);
const MicIcon = ({ active }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={`w-5 h-5 ${active ? "text-red-500" : "text-gray-500"}`}>
    <path d="M12 15c1.66 0 3-1.34 3-3V6c0-1.66-1.34-3-3-3S9 4.34 9 6v6c0 1.66 1.34 3 3 3zm5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-2.08c3.39-.49 6-3.39 6-6.92h-2z" />
  </svg>
);

// ─── Helpers ──────────────────────────────────────────────────────────────────
function downloadCSV(table) {
  if (!table || !table.rows || !table.cols) return;
  const header = table.cols.join(",");
  const body = table.rows.map((r) => r.map((c) => `"${String(c || "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + header + "\n" + body], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = (table.title || "export") + ".csv"; a.click();
  URL.revokeObjectURL(url);
}
const fmt = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const todayStr = () => new Date().toISOString().split("T")[0];
const nDaysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split("T")[0];
};
const formatDate = (str) => {
  if (!str) return "";
  const d = new Date(String(str).split("T")[0]);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

// ─── Date range extraction from message ──────────────────────────────────────
function getDateRange(text) {
  const l = text.toLowerCase();
  const t = todayStr();
  if (/আজকে?র?|today/.test(l)) return { start: t, end: t, label: "আজকে" };
  if (/গতকালে?র?|yesterday/.test(l)) { const d = nDaysAgo(1); return { start: d, end: d, label: "গতকাল" }; }
  if (/এই সপ্তাহ|this week|গত\s*৭\s*দিন|গত\s*7\s*দিন|7\s*day|৭\s*day/.test(l)) return { start: nDaysAgo(7), end: t, label: "গত ৭ দিন" };
  if (/এই মাস|this month|গত\s*৩০\s*দিন|গত\s*30\s*দিন|30\s*day/.test(l)) return { start: nDaysAgo(30), end: t, label: "গত ৩০ দিন" };
  if (/৩\s*মাস|3\s*month|90\s*day/.test(l)) return { start: nDaysAgo(90), end: t, label: "গত ৩ মাস" };
  // Specific day number: "18 tarikhe" / "18 tarikher" / "18 তারিখে"
  const dayMatch = l.match(/(\d{1,2})\s*(?:tarikhe?r?|তারিখে?র?|তারিখ)/);
  if (dayMatch) {
    const day = parseInt(dayMatch[1], 10);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const dayStr = String(day).padStart(2, "0");
    const dateStr = `${year}-${month}-${dayStr}`;
    return { start: dateStr, end: dateStr, label: `${day} তারিখ` };
  }
  // Specific date with month name: "5 april", "april 5", "5 jan er", "5 এপ্রিল"
  const MONTH_MAP = {
    jan: 1, january: 1, জানুয়ারি: 1, জানুয়ারী: 1,
    feb: 2, february: 2, ফেব্রুয়ারি: 2, ফেব্রুয়ারী: 2,
    mar: 3, march: 3, মার্চ: 3,
    apr: 4, april: 4, এপ্রিল: 4,
    may: 5, মে: 5,
    jun: 6, june: 6, জুন: 6,
    jul: 7, july: 7, জুলাই: 7,
    aug: 8, august: 8, আগস্ট: 8,
    sep: 9, september: 9, সেপ্টেম্বর: 9,
    oct: 10, october: 10, অক্টোবর: 10,
    nov: 11, november: 11, নভেম্বর: 11,
    dec: 12, december: 12, ডিসেম্বর: 12,
  };
  const monthPattern = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|জানুয়ারি[ী]?|ফেব্রুয়ারি[ী]?|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর)";
  const monthDayRe = new RegExp(`(\\d{1,2})\\s*(?:er?|র|এর)?\\s*(${monthPattern})|(?:^|\\s)(${monthPattern})\\s*(\\d{1,2})`);
  const mdMatch = l.match(monthDayRe);
  if (mdMatch) {
    let day, monthKey;
    if (mdMatch[1] && mdMatch[2]) { day = parseInt(mdMatch[1], 10); monthKey = mdMatch[2].replace(/ী$/, "ি"); }
    else if (mdMatch[3] && mdMatch[4]) { day = parseInt(mdMatch[4], 10); monthKey = mdMatch[3].trim().replace(/ী$/, "ি"); }
    const monthNum = MONTH_MAP[monthKey];
    if (monthNum && day >= 1 && day <= 31) {
      const now = new Date();
      let year = now.getFullYear();
      // If the date is in the future, assume last year
      const candidate = new Date(year, monthNum - 1, day);
      if (candidate > now) year -= 1;
      const monthStr = String(monthNum).padStart(2, "0");
      const dayStr2 = String(day).padStart(2, "0");
      const dateStr2 = `${year}-${monthStr}-${dayStr2}`;
      return { start: dateStr2, end: dateStr2, label: `${day} ${monthKey}` };
    }
  }
  // All-time: "ei porjonto/porjono" / "এই পর্যন্ত" / "সর্বমোট" / "abdi" / "bashit"
  if (/ei porjont?o|এই পর্যন্ত|এখন পর্যন্ত|সর্বমোট|abdi|ab.*porjont?o|shob.*milay|সব.*মিলায়|bashit.*porjont?o|porjont?o.*bashit|\bbashot\b|\bbashit\b|ei por[jy]on[to]*|ekhon.*porjont?o|sorbo.*mot|\bporjont?o\b|\bporjono\b/.test(l))
    return { start: "2000-01-01", end: t, label: "এই পর্যন্ত (সর্বমোট)" };
  // Default: today (no date specified = show today's data)
  return { start: t, end: t, label: "আজকে" };
}

// ─── Extract entity name from message (removes stop-words) ───────────────────
function extractEntityName(text) {
  const cleaned = text
    .replace(/\b(customer|গ্রাহক|কাস্টমার|supplier|সরবরাহকারী)\b/gi, "")
    .replace(/\b(er|এর|র|e|somporke|সম্পর্কে|somporkei|details|তথ্য|info|information|ki|ke|কি|কে|kore|করে|bolo|bolun|dao|দাও|dekao|দেখাও|show|jante|janao|amake|amr|আমাকে|আমার|report|রিপোর্ট|নিয়ে|নিয়া|সম্পর্কিত|ata|eta|itar|etar|akta|ekta|bolun|dao|deu|jani|janai|boli|phone|ফোন|number|নম্বর|নাম্বার|contact|কন্টাক্ট|যোগাযোগ|dau|দিন|list|tালিকা|talika|koto|কত|ache|আছে|nai|নেই|thake|থাকে|hobe|হবে|sob|সব|সবাই|all|সকল)\b/gi, "")
    .replace(/[।.?,!]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length >= 2 ? cleaned : null;
}

// ─── Navigation map ───────────────────────────────────────────────────────────
const NAV_MAP = [
  { keys: ["বিক্রয় রিপোর্ট", "sale report", "sell report"], path: "/module/report/sale_report", label: "Sale Report" },
  { keys: ["বিক্রয় ফেরত রিপোর্ট", "sale return report"], path: "/module/report/sale_return_report", label: "Sale Return Report" },
  { keys: ["গ্রাহক রিপোর্ট", "customer report"], path: "/module/report/customer_report", label: "Customer Report" },
  { keys: ["সরবরাহকারী রিপোর্ট", "supplier report"], path: "/module/report/supplier_report", label: "Supplier Report" },
  { keys: ["খরচ রিপোর্ট", "expenditure report", "ব্যয় রিপোর্ট"], path: "/module/report/expendeture_report", label: "Expenditure Report" },
  { keys: ["আর্থিক বিবরণী", "statement", "বিবরণী"], path: "/module/report/statement", label: "Financial Statement" },
  { keys: ["বিক্রয় রেজিস্টার", "sale register"], path: "/module/report/sale_register", label: "Sale Register" },
  { keys: ["সরবরাহ রিপোর্ট", "supply report"], path: "/module/report/supply_report", label: "Supply Report" },
  { keys: ["হ্যাচারি রিপোর্ট", "hatchery report"], path: "/module/report/hatchery_report", label: "Hatchery Report" },
  { keys: ["অন্যান্য আয় রিপোর্ট", "other income report"], path: "/module/report/other_income_report", label: "Other Income Report" },
  { keys: ["পেমেন্ট রিপোর্ট", "payment report"], path: "/module/report/payment_report", label: "Payment Report" },
  { keys: ["গ্রাহক বাকি রিপোর্ট", "customer due report"], path: "/module/report/customer_due_report", label: "Customer Due Report" },
  { keys: ["সরবরাহকারী বাকি রিপোর্ট", "supplier due report"], path: "/module/report/supplier_due_report", label: "Supplier Due Report" },
  { keys: ["বেতন", "payroll", "salary", "স্যালারি"], path: "/module/account/payroll", label: "Payroll" },
  { keys: ["ব্যাংক ব্যালেন্স", "bank balance"], path: "/module/account/bank_balance", label: "Bank Balance" },
  { keys: ["ব্যাংক ট্রান্সফার", "bank transfer"], path: "/module/account/bank_transfer", label: "Bank Transfer" },
  { keys: ["ব্যাংক", "bank"], path: "/module/account/bank", label: "Bank" },
  { keys: ["ঋণ", "loan", "লোন"], path: "/module/account/loan", label: "Loan" },
  { keys: ["লোন রিপোর্ট", "loan report"], path: "/module/report/loan_report", label: "Loan Report" },
  { keys: ["উত্তোলন", "withdraw"], path: "/module/account/withdraw", label: "Withdraw" },
  { keys: ["হ্যাচারি", "hatchery"], path: "/module/account/hatchery", label: "Hatchery" },
  { keys: ["অন্যান্য আয়", "other income"], path: "/module/account/other_income", label: "Other Income" },
  { keys: ["পেমেন্ট", "payment", "প্রাপ্তি"], path: "/module/account/payment", label: "Payment" },
  { keys: ["কর্মচারী", "employee"], path: "/module/administration/employee", label: "Employee" },
  { keys: ["ডিপার্টমেন্ট", "department", "বিভাগ"], path: "/module/administration/department", label: "Department" },
  { keys: ["ডিজিনেশন", "designation", "পদবী"], path: "/module/administration/designation", label: "Designation" },
  { keys: ["অ্যাক্সেস রোল", "access role", "role"], path: "/module/administration/access_role", label: "Access Role" },
  { keys: ["কোম্পানি প্রোফাইল", "company profile"], path: "/module/administration/company_profile", label: "Company Profile" },
  { keys: ["গুদাম", "warehouse"], path: "/module/administration/warehouse", label: "Warehouse" },
  { keys: ["এলাকা", "area"], path: "/module/administration/area", label: "Area" },
  { keys: ["পণ্যের ক্যাটাগরি", "product category"], path: "/module/product/product_category", label: "Product Category" },
  { keys: ["বিক্রয় ফেরত", "sale return", "ফেরত"], path: "/module/sale_return", label: "Sale Return" },
  { keys: ["ইনভেন্টরি লস", "inventory loss", "ক্ষতি"], path: "/module/inventory_loss", label: "Inventory Loss" },
  { keys: ["হিসাব", "account", "একাউন্ট"], path: "/module/account", label: "Account" },
  { keys: ["প্রশাসন", "administration", "অ্যাডমিন"], path: "/module/administration", label: "Administration" },
  { keys: ["গ্রাহক", "customer", "কাস্টমার"], path: "/module/customer", label: "Customer" },
  { keys: ["সরবরাহকারী", "supplier"], path: "/module/supplier", label: "Supplier" },
  { keys: ["পণ্য", "product"], path: "/module/product", label: "Product" },
  { keys: ["খরচ", "expenditure", "ব্যয়"], path: "/module/expenditure", label: "Expenditure" },
  { keys: ["বিক্রয়", "sale", "বিক্রি", "sell"], path: "/module/sale", label: "Sale" },
  { keys: ["উৎপাদন", "manufacture"], path: "/module/manufacture", label: "Manufacture" },
  { keys: ["স্টক", "stock"], path: "/module/stock", label: "Stock" },
  { keys: ["সরবরাহ", "supply"], path: "/module/supply", label: "Supply" },
  { keys: ["পরিবহন", "transportation", "ট্রান্সপোর্ট"], path: "/module/transportation", label: "Transportation" },
  { keys: ["রিপোর্ট", "report"], path: "/module/report", label: "Report" },
  { keys: ["ড্যাশবোর্ড", "dashboard", "হোম", "home"], path: "/dashboard", label: "Dashboard" },
];

// ─── Suggestion chips ─────────────────────────────────────────────────────────
const SUGGESTIONS = [
  "আজকের বিক্রয় দেখাও",
  "top selling product দেখাও",
  "low stock alert",
  "সব due customer দেখাও",
  "ব্যাংক ব্যালেন্স",
  "pending salary দেখাও",
  "supplier বাকি payment",
  "business overview দাও",
];

// ─── Banglish → Bengali/English normalizer ────────────────────────────────────
// Converts common romanized Bengali (Banglish) words so existing patterns match.
// Applied to `l` only; `text` stays original for proper-name extraction.
function normalizeBanglish(t) {
  return t
    // Greetings
    .replace(/\bsalaam\b/gi, "সালাম")
    .replace(/\bnamoshkar\b|\bnamaskar\b/gi, "নমস্কার")
    // Action / show verbs
    .replace(/\bdekhao\b|\bdekhai\b|\bdekhan\b/gi, "দেখাও")
    .replace(/\bjanao\b|\bjante\b|\bjanai\b/gi, "জানাও")
    // Profit / loss
    .replace(/\blabh\b|\blav\b/gi, "লাভ")
    .replace(/\blokshon\b|\blokshan\b|\blokhshon\b|\blokhshan\b/gi, "লোকসান")
    // Expenditure / cost
    .replace(/\bkhorocha?\b|\bkhoroch\b/gi, "খরচ")
    // Statement / accounts
    .replace(/\bhishab\b|\bhesab\b|\bhicab\b/gi, "statement")
    // Due / pending
    .replace(/\bbaki\b/gi, "বাকি")
    .replace(/\bpaonar?\b/gi, "পাওনা")
    // Customer
    .replace(/\bgrahak\b|\bgrahok\b|\bgratak\b|\bgrahok\b/gi, "গ্রাহক")
    // Damage / loss goods
    .replace(/\bnosto\b|\bnostho\b/gi, "নষ্ট")
    // Salary / payroll
    .replace(/\bbeton\b|\bbedon\b/gi, "বেতন")
    // Cash / payment
    .replace(/\bnakod\b|\bnakid\b/gi, "নগদ")
    .replace(/\bporishod\b|\bporiso\b/gi, "payment")
    // Stock / inventory
    .replace(/\bmojud\b|\bmajud\b/gi, "মজুদ")
    // Overview / status
    .replace(/\bobostha\b/gi, "অবস্থা")
    .replace(/\bkemon\s+cholche\b/gi, "কেমন চলছে")
    // Sudden
    .replace(/\bhothat\b|\bhothath\b/gi, "হঠাৎ")
    // Withdrawal
    .replace(/\buttolon\b/gi, "উত্তোলন")
    // Loan
    .replace(/\brin\b/gi, "ঋণ")
    // Hatchery
    .replace(/\bhachary\b|\bhatchary\b|\bhetchari\b/gi, "হ্যাচারি")
    // Summary
    .replace(/\bsharangsho\b|\bsorangsho\b/gi, "সারসংক্ষেপ")
    // Problem / issue
    .replace(/\bsomossa\b|\bshomoshya\b|\bsomoshya\b/gi, "সমস্যা");
}

// ─── Intent detection — returns ARRAY so multiple things can be shown at once ──
function detectIntents(text) {
  const l = normalizeBanglish(text).toLowerCase().trim();

  // Invoice number lookup — highest priority (before everything else)
  const invoiceMatch = text.match(/\bINV-\d+-\d+\b/i);
  if (invoiceMatch) return [{ type: "show_invoice", invoiceNumber: invoiceMatch[0].toUpperCase() }];

  // ── Single-action intents (take full priority) ──────────────────────────────
  if (/print|প্রিন্ট|ছাপাও/.test(l)) return [{ type: "print" }];
  if (/logout|লগ.?আউট|বের হও/.test(l)) return [{ type: "logout" }];
  if (/^(hi|hello|হ্যালো|হেলো|সালাম|নমস্কার|আস্সালামু|hey)\b/.test(l)) return [{ type: "greeting" }];
  if (/ধন্যবাদ|thanks|thank you|শুক্রিয়া/.test(l)) return [{ type: "thanks" }];
  if (/^(bye|বিদায়|আল্লাহ হাফেজ|দেখা হবে|goodbye)\b/.test(l)) return [{ type: "bye" }];
  if (/help|সাহায্য|কি করতে পারো|কী করতে পারো|সহায়তা/.test(l)) return [{ type: "help" }];
  if (/আজকে?র? কত তারিখ|what.*date|আজকের তারিখ|কত তারিখ/.test(l)) return [{ type: "date_query" }];
  if (/কেমন আছ|how are you|ভালো আছ/.test(l)) return [{ type: "how_are_you" }];

  // Verify / analyze (single)
  if (/মিলিয়ে|check করো|verify|ঠিক আছে কিনা|সমস্যা আছে কিনা|analyze|সব ঠিক|কোনো সমস্যা/.test(l))
    return [{ type: "verify_statement" }];

  // Navigate (explicit go-to keywords → single action)
  if (/যাও\b|নিয়ে যাও|go to|navigate|page.*খোলো|open.*page|চলো যাই/.test(l)) {
    for (const entry of NAV_MAP) {
      for (const key of entry.keys) {
        if (l.includes(key.toLowerCase()))
          return [{ type: "navigate", path: entry.path, label: entry.label }];
      }
    }
    return [{ type: "navigate_unknown" }];
  }

  // ── Multi-show intents — scan ALL keywords and collect ──────────────────────
  const intents = [];
  const added = new Set();
  const add = (type, extra = {}) => {
    if (!added.has(type)) { added.add(type); intents.push({ type, ...extra }); }
  };

  // Specific reports (checked before generic keywords to avoid double-matching)
  if (/আর্থিক বিবরণী|statement|বিবরণী/.test(l)) add("show_statement");
  if (/বিক্রয় রিপোর্ট|sale report|sell report/.test(l)) add("show_sale");
  if (/গ্রাহক রিপোর্ট|customer report/.test(l)) add("show_customer");
  if (/সরবরাহকারী রিপোর্ট|supplier report/.test(l)) add("show_supplier");
  if (/খরচ রিপোর্ট|expenditure report|ব্যয় রিপোর্ট/.test(l)) add("show_expenditure");

  // Profit/loss formula explanation
  if (/(?:kivabe|kemon|how|k[iy]vabe|কিভাবে|কেমনভাবে|কোথায়).*(?:calculate|calculation|formula|হিসাব|বিদ্যা)|(?:calculate|calculation|formula|হিসাব|বিদ্যা).*(?:profit|loss|লাভ|লোকসান)|profit.*loss.*(?:formula|calculation|kivabe|কিভাবে)/.test(l))
    add("show_profit_formula");
  if (!added.has("show_profit_formula") &&
    /(?:profit|loss|লাভ|লোকসান).*(?:calculation|formula|কিভাবে|কিভাব e|হিসাব|বিদ্যা|দেখাবা|দেখাবো)/.test(l))
    add("show_profit_formula");

  // Dashboard summary
  if (/সারসংক্ষেপ|summary|overview|সবকিছু দেখাও/.test(l)) add("show_summary");

  // Financial metrics — each can appear independently
  if (/লাভ|profit|লোকসান|loss/.test(l)) add("show_profit");
  // আয়: exclude "অন্যান্য আয়" / "অন্য আয়" (other income) and হ্যাচারি text-level to avoid conflict
  if (/আয়|\baay\b|\baai\b|income/.test(l) && !added.has("show_statement") && !added.has("show_summary") && !/হ্যাচারি|\bhate?c?hery\b/.test(l) && !/অন্যান্য|অন্য\s*আয়|other.*income/.test(l)) add("show_income");
  // খরচ: same \b issue; exclude হ্যাচারি text-level
  if (/খরচ|\bkharch\b|\bcost\b/.test(l) && !added.has("show_expenditure") && !added.has("show_summary") && !/হ্যাচারি|\bhate?c?hery\b/.test(l)) add("show_cost");

  // Hatchery — detected before generic sale so "sell" in hatchery queries doesn't trigger show_sale
  if (/হ্যাচারি|\bhate?c?hery\b/.test(l)) add("show_hatchery");

  // Sale return — MUST come before generic sale (বিক্রয় ফেরত contains বিক্রয়)
  if (/বিক্রয় ফেরত|ফেরত|sale.?return|return.*sale/.test(l)) add("show_sale_return");

  // Sale by specific customer name — requires both customer keyword + sale keyword
  if (/বিক্রয়|বিক্রি|\bbikroy\b|\bsale\b|\bsell\b/.test(l) && /customer|গ্রাহক|কাস্টমার/.test(l) && !added.has("show_sale_return") && !added.has("show_sale_by_customer")) {
    const beforeKwSale = text.match(/^(.+?)\s+(?:customer|গ্রাহক|কাস্টমার)/i);
    const afterKwSale = text.match(/(?:customer|গ্রাহক|কাস্টমার)\s+(.+?)(?:\s+(?:er\b|র\b|এর\b|sale|বিক্রয়|বিক্রি|bikroy)|\s*$)/i);
    let saleNameQ = "";
    if (beforeKwSale) saleNameQ = beforeKwSale[1].replace(/^(?:ei|oi|এই|ওই|kon|কোন|kono|কোনো|amader|আমাদের|amar|আমার)\s+/i, "").trim();
    else if (afterKwSale) saleNameQ = afterKwSale[1].trim();
    if (saleNameQ && saleNameQ.length >= 2 && !/^(?:সব|সবাই|সকল|all|sob|list|তালিকা)$/i.test(saleNameQ)) {
      add("show_sale_by_customer", { query: saleNameQ });
    }
  }

  // Generic sale keyword (bikkroy = double-k variant also accepted; not if sale_return/hatchery/statement already added)
  if (/বিক্রয়|বিক্রি|\bbecha\b|\bbikroy\b|\bbikkroy\b|\bbikri\b|\bsale\b|\bsell\b/.test(l) && !added.has("show_sale") && !added.has("show_sale_return") && !added.has("show_statement") && !added.has("show_hatchery") && !added.has("show_sale_by_customer"))
    add("show_sale");

  // Payment received from customers
  if (/receive|রিসিভ|গ্রহণ|পেয়েছি|পেমেন্ট পাওয়া|payment\s*receive|customer.*payment|payment.*customer|গ্রাহকের.*পেমেন্ট|পেমেন্ট.*গ্রাহক|টাকা\s*(?:পেয়েছি|পাওয়া|আদায়|receive)/.test(l))
    add("show_payment_received");

  // Customer due / outstanding (before NAV_MAP so it shows data, not a link)
  if (/due|বাকি|পাওনা|ধার|outstanding/.test(l) && /customer|গ্রাহক/.test(l))
    add("show_customer_due");
  if (!added.has("show_customer_due") &&
    /(?:কার|কোন|কত|বেশি|সবচেয়ে|highest|most|top).*(?:due|বাকি|পাওনা)|(?:due|বাকি|পাওনা).*(?:কার|কোন|বেশি|বেশি|highest|most|top)/.test(l))
    add("show_customer_due");

  // Expenditure by sector/type
  if (/sector|খাত|খাতে|khatay?|khaত|type.*(?:expenditure|kharch|খরচ)|(?:expenditure|kharch|খরচ).*type/.test(l) ||
    /(?:কোন|কোন\s*সেক্টর|kon sector|which sector|sector.wise|khaতন.wise).*(?:expenditure|kharch|বায়)/.test(l) ||
    /(?:expenditure|kharch|খরচ|বায়).*(?:কোন|kon|which|sector|খাতে|খাত|বেশি|besi|beshi|highest|most|top|breakdown)/.test(l))
    add("show_expenditure_by_sector");

  // Withdrawal / উত্তোলন (uttolon = romanized উত্তোলন)
  if (/উত্তোলন|\buttolon\b|\bwithdraw/.test(l)) add("show_withdrawal");

  // Other income / অন্যান্য আয় — "অন্য আয়" short form also matched; checked before show_income
  if (/অন্যান্য\s*আয়|অন্য\s*আয়|other.*income/.test(l)) add("show_other_income");

  // Loan / ঋণ — uttolon is now only in withdrawal pattern, so no withdrawal guard needed
  if (/ঋণ|\bloan\b|লোন/.test(l)) add("show_loan");

  // Supply stock view (current inventory levels — separate from supply report)
  if (/\bstock\b|স্টক|মজুদ/.test(l) && /\bsupply\b|সরবরাহ/.test(l) && !l.includes("সরবরাহকারী") && !added.has("show_supplier")) {
    const nm = l.match(/(.+?)\s+(?:er\b|র\b|এর\b)\s+stock/i);
    const q = nm && !/supply|stock/.test(nm[1]) ? nm[1].trim() : "";
    add("show_supply_stock", { query: q, sortBy: /besi|বেশি|beshi|highest|most/.test(l) ? "desc" : /\bkom\b|কম|least|lowest/.test(l) ? "asc" : "" });
  }

  // Product stock view (finished product stock)
  if (/\bstock\b|স্টক|মজুদ/.test(l) && !added.has("show_supply_stock") && !added.has("show_supply") && !added.has("show_supplier")) {
    const nm = l.match(/(.+?)\s+(?:er\b|র\b|এর\b)\s+stock/i);
    const q = nm && !/product|stock/.test(nm[1]) ? nm[1].trim() : "";
    add("show_product_stock", { query: q, sortBy: /besi|বেশি|beshi|highest|most/.test(l) ? "desc" : /\bkom\b|কম|least|lowest/.test(l) ? "asc" : "" });
  }

  // Supply report — \bsupply\b matches English "supply" without requiring "report"; exclude সরবরাহকারী
  if (/\bsupply\b|সরবরাহ/.test(l) && !l.includes("সরবরাহকারী") && !added.has("show_supplier") && !added.has("show_supplier_by_name") && !added.has("show_supply_stock")) add("show_supply");

  // Warehouse stock — which products are in which warehouse
  if (/\bwarehouse\b|গুদাম|ওয়্যারহাউস|\bgodam\b/.test(l) && !added.has("show_supply_stock")) {
    const wNm = l.match(/([a-z0-9\u0980-\u09FF]+(?:\s+[a-z0-9\u0980-\u09FF]+)?)\s+(?:warehouse|গুদাম|ওয়্যারহাউস)/i);
    const rawW = wNm ? wNm[1].trim() : "";
    const q = rawW.replace(/^(?:ei|oi|এই|ওই|kon|কোন|kono|কোনো|amader|আমাদের)\s+/i, "");
    const movement = /\bsell\b|\bbikri\b|বিক্রি|production|উৎপাদন|\bsupply\b|সরবরাহ|sale.?return|ফেরত|লেনদেন/.test(l);
    add("show_warehouse_stock", { query: q, movement });
  }

  // Bank balance / statement / transactions
  if (/\bbank\b|ব্যাংক/.test(l)) {
    const bankNm = l.match(/([a-z0-9\u0980-\u09FF]+(?:\s+[a-z0-9\u0980-\u09FF]+){0,2})\s+(?:bank|ব্যাংক)/i);
    const rawB = bankNm ? bankNm[1].trim() : "";
    const q = rawB.replace(/^(?:ei|oi|এই|ওই|amader|আমাদের|amar|আমার|apnar|আপনার|kon|কোন|kono|কোনো|ek|এক)\s+/i, "");
    add("show_bank_statement", { query: q });
  }

  // Payroll / বেতন / salary
  if (/\bpayroll\b|বেতন|salary|মাইনে/.test(l)) add("show_payroll");

  // Company profile / contact info — broad কোম্পানি pattern in first group avoids negative-guard issue
  if (/(?:company\s*(?:profile|info|details|phone|email|address|name|contact|website)|কোম্পানি.*(?:প্রোফাইল|তথ্য|ইনফো|ফোন|phone|নম্বর|number|ঠিকানা|address|যোগাযোগ|contact|email|website|নাম|name)|আমাদের\s*(?:কোম্পানি|প্রতিষ্ঠান|অফিস|office|company)|amader\s*(?:company|protishthan|office)|our\s*(?:company|office)|office\s*(?:phone|address|number|ফোন|ঠিকানা))/.test(l) ||
    (/(?:phone[\s-]*(?:number|no)?|ফোন[\s-]*(?:নম্বর)?|contact|যোগাযোগ|address|ঠিকানা|website|email)/.test(l) &&
     !/(?:[\w\u0980-\u09FF]+)\s+(?:(?:er|র|এর)\s+)?(?:phone|ফোন|address|ঠিকানা|number|নম্বর)/.test(l) &&
     !/customer|গ্রাহক|কাস্টমার|supplier|সরবরাহকারী/.test(l)))
    add("show_company_info");

  // Generic report keyword → statement (only if nothing specific matched)
  if (/রিপোর্ট|\breport\b/.test(l) && intents.length === 0) add("show_statement");

  // Specific customer lookup by name — guard against sale_return queries like "কোন গ্রাহকের ফেরত আছে"
  if (/customer|গ্রাহক|কাস্টমার/.test(l) && !added.has("show_customer") && !added.has("show_customer_due") && !added.has("show_payment_received") && !added.has("show_sale_return")) {
    if (!/রিপোর্ট|report|সবাই|সকল|সব|\bsob\b|\ball\b|\blist\b|all\s*list|all\s*customer|সব গ্রাহক|কারা|কোন|কার|kie\s*kie|ke\s*ke/.test(l)) {
      // Pattern 1: "NAME customer [er details...]" — name appears before keyword
      const beforeKw = text.match(/^(.+?)\s+(?:customer|গ্রাহক|কাস্টমার)/i);
      // Pattern 2: "customer NAME [er details...]" — name appears after keyword
      const afterKw = text.match(/(?:customer|গ্রাহক|কাস্টমার)\s+(.+?)(?:\s+(?:er\b|র\b|এর\b|details|তথ্য|info|dekhai|dau|dao|janai|jante|chai|show|দেখাও|বলো|bolo)|\s*$)/i);
      let nameQuery = "";
      if (beforeKw) nameQuery = beforeKw[1].replace(/^(?:ei|oi|এই|ওই|kon|কোন|kono|কোনো|amader|আমাদের|amar|আমার)\s+/i, "").trim();
      else if (afterKw) nameQuery = afterKw[1].trim();
      if (nameQuery && nameQuery.length >= 2) add("show_customer_by_name", { query: nameQuery });
    }
  }

  // Specific supplier lookup by name
  if (/supplier|সরবরাহকারী/.test(l) && !added.has("show_supplier") && !added.has("show_supply")) {
    if (!/রিপোর্ট|report|সবাই|সকল|সব|\bsob\b|\ball\b|\blist\b|all\s*list|all\s*supplier|সব সরবরাহকারী|কারা|কোন|কার|kie\s*kie|ke\s*ke/.test(l)) {
      // Pattern 1: "NAME supplier [er details...]" — name appears before keyword
      const beforeKwS = text.match(/^(.+?)\s+(?:supplier|সরবরাহকারী)/i);
      // Pattern 2: "supplier NAME [er details...]" — name appears after keyword
      const afterKwS = text.match(/(?:supplier|সরবরাহকারী)\s+(.+?)(?:\s+(?:er\b|র\b|এর\b|details|তথ্য|info|dekhai|dau|dao|janai|jante|chai|show|দেখাও|বলো|bolo)|\s*$)/i);
      let nameQueryS = "";
      if (beforeKwS) nameQueryS = beforeKwS[1].replace(/^(?:ei|oi|এই|ওই|kon|কোন|kono|কোনো|amader|আমাদের|amar|আমার)\s+/i, "").trim();
      else if (afterKwS) nameQueryS = afterKwS[1].trim();
      if (nameQueryS && nameQueryS.length >= 2) add("show_supplier_by_name", { query: nameQueryS });
    }
  }

  // ── NEW INTENTS ─────────────────────────────────────────────────────────────

  // Top selling products (by quantity or amount)
  if (/(?:top|সেরা|best|সবচেয়ে\s*বেশি|most)\s*(?:sell(?:ing)?|product|পণ্য|বিক্রি|বিক্রয়)|fast[\s-]?moving|দ্রুত\s*বিক্রি|\d+\s*(?:ta|টা|টি)\s*(?:top|সেরা)?\s*product|কোন\s*product\s*(?:বেশি|দ্রুত|সবচেয়ে)|product\s*rank/.test(l) && !added.has("show_sale_by_customer") && !added.has("show_top_products") && !added.has("show_sale"))
    add("show_top_products");

  // Low stock alert (products with stock below threshold)
  if (/low[\s-]?stock|stock.*(?:কম|নিচে|শেষের দিকে)|(\d+)\s*(?:er|এর|র)?\s*(?:নিচে|below|under).*stock|stock.*\d+\s*(?:এর|র)?\s*নিচে|low.*স্টক|স্টক.*(?:কম|নিম্ন)|stock\s*alert|reorder|নিম্ন.*স্টক/.test(l) && !added.has("show_product_stock") && !added.has("show_supply_stock") && !added.has("show_low_stock"))
    add("show_low_stock", { threshold: (() => { const m = l.match(/(\d+)\s*(?:er|এর|র)?\s*(?:নিচে|below|under)/); return m ? Number(m[1]) : 10; })() });

  // Out of stock
  if (/out[\s-]?of[\s-]?stock|stock\s*নেই|স্টক\s*(?:নেই|শেষ|zero)|শেষ\s*হয়ে\s*(?:গেছে|গেছে)/.test(l) && !added.has("show_out_of_stock"))
    add("show_out_of_stock");

  // Dead / slow-moving stock (60+ days without sale)
  if (/dead[\s-]?stock|slow[\s-]?moving|৬০\s*দিন.*(?:sell|বিক্রি)|দিন.*(?:sell|বিক্রি).*হয়নি|বিক্রি\s*হয়নি.*\d+\s*দিন/.test(l) && !added.has("show_dead_stock"))
    add("show_dead_stock");

  // Damage / inventory loss products
  if (/damage|নষ্ট\s*(?:পণ্য|product)?|ক্ষতিগ্রস্ত|inventory[\s_]?loss|ক্ষতির\s*তালিকা/.test(l) && !added.has("show_damage_products") && !added.has("show_cost"))
    add("show_damage_products");

  // Top customers by total purchase amount
  if (/(?:top|সেরা|best|valuable|VIP)\s*(?:customer|গ্রাহক)|(?:সবচেয়ে\s*বেশি)\s*(?:purchase|কেনাকাটা|buy|কিনেছে)|বেশি\s*purchase.*(?:customer|গ্রাহক)|কোন\s*(?:customer|গ্রাহক)\s*(?:সবচেয়ে|বেশি)\s*(?:purchase|কিনেছে)|customer\s*ranking/.test(l) && !added.has("show_customer_due") && !added.has("show_customer_by_name") && !added.has("show_sale_by_customer") && !added.has("show_top_customers"))
    add("show_top_customers");

  // Customer due above a specific threshold
  if (!added.has("show_due_above") && !added.has("show_customer_due")) {
    const dueThM = l.match(/(\d[\d,]*)\s*(?:হাজার|thousand|lakh|lac)?\s*(?:টাকা|taka|৳)?\s*(?:er|র|এর)?\s*(?:beshi|বেশি|উপরে|above|over)\s*.{0,25}(?:due|বাকি)|(?:due|বাকি).{0,25}(\d[\d,]*)\s*(?:হাজার|thousand|lakh|lac)?\s*(?:er|র|এর)?\s*(?:beshi|বেশি|উপরে|above|over)/);
    if (dueThM) {
      const raw = (dueThM[1] || dueThM[2] || "50000").replace(/,/g, "");
      let thr = Number(raw);
      if (/হাজার|thousand/i.test(l)) thr *= 1000;
      if (/lakh|lac/i.test(l)) thr *= 100000;
      add("show_due_above", { threshold: thr });
    }
  }

  // Inactive customers (no purchases recorded)
  if (/inactive\s*(?:customer|গ্রাহক)|(?:customer|গ্রাহক)\s*inactive|নিষ্ক্রিয়\s*(?:customer|গ্রাহক)|কেনাকাটা\s*(?:করেনি|করছে না)|purchase\s*(?:করেনি|নেই|হয়নি)/.test(l) && !added.has("show_customer") && !added.has("show_inactive_customers"))
    add("show_inactive_customers");

  // Supplier pending payment / due
  if (/(?:supplier|সরবরাহকারী)\s*(?:due|বাকি|pending)|pending\s*(?:supplier|সরবরাহকারী)\s*payment|supplier.*payment.*(?:due|বাকি)/.test(l) && !added.has("show_supplier") && !added.has("show_supplier_pending"))
    add("show_supplier_pending");

  // Supplier-wise purchase summary
  if (/supplier[\s-]?wise|কোন\s*(?:supplier|সরবরাহকারী)\s*(?:সবচেয়ে|বেশি|best|most|top)|supplier.*purchase.*(?:report|wise|ভিত্তিক)|purchase.*supplier.*wise/.test(l) && !added.has("show_supply") && !added.has("show_supplier_purchase"))
    add("show_supplier_purchase");

  // Office-wise payroll
  if (/office\s*(?:wise|ভিত্তিক)?\s*(?:salary|বেতন|payroll)|(?:salary|বেতন|payroll)\s*(?:office|branch)\s*wise|kon\s*office\s*(?:koto|কত)\s*(?:salary|taka|বেতন|দেওয়া)|office\s*a\s*(?:koto|কত)\s*(?:salary|beton|taka)/.test(l) && !added.has("show_payroll") && !added.has("show_payroll_by_office"))
    add("show_payroll_by_office");

  // Payroll pending (unpaid salary)
  if (/(?:salary|বেতন|payroll)\s*(?:pending|বাকি|unpaid|দেওয়া হয়নি|পরিশোধ হয়নি)|(?:pending|বাকি)\s*(?:salary|বেতন|payroll)|কার\s*(?:salary|বেতন)\s*(?:বাকি|pending|হয়নি)/.test(l) && !added.has("show_payroll") && !added.has("show_payroll_pending"))
    add("show_payroll_pending");

  // Payment history for a specific customer
  if (/payment\s*(?:history|record|ইতিহাস)|(?:history|ইতিহাস)\s*(?:of\s*)?payment/.test(l) && !added.has("show_payment_received") && !added.has("show_payment_history_customer")) {
    const phMatch = text.match(/^(.+?)\s+(?:er|র|এর)?\s*payment\s*(?:history|record|ইতিহাস)/i);
    if (phMatch) {
      const custQ = phMatch[1].replace(/^(?:ei|oi|এই|ওই|amader|আমাদের|amar|আমার)\s+/i, "").trim();
      if (custQ.length >= 2 && !/^(?:customer|গ্রাহক|supplier|আজকে|today|payment)$/i.test(custQ))
        add("show_payment_history_customer", { query: custQ });
      else add("show_payment_received");
    } else add("show_payment_received");
  }

  // Business overview / full health check
  if (/business\s*(?:overview|summary|health|কেমন|overall)|কেমন\s*চলছে|সার্বিক\s*অবস্থা|আজকের\s*(?:সব|important\s*alert|overview)|business\s*(?:er|এর)?\s*(?:কেমন|অবস্থা)|biggest\s*risk|decision\s*recommendation|কোথায়\s*improvement/.test(l) && !added.has("show_summary") && !added.has("show_business_overview"))
    add("show_business_overview");

  // Smart alerts (combined check)
  if (/smart\s*alert|important\s*alert|আজকের\s*(?:alert|সতর্ক)|সতর্কতা|overdue.*alert|high.*damage\s*alert|unusual.*(?:sale|drop)/.test(l) && !added.has("verify_statement") && !added.has("show_business_overview") && !added.has("show_smart_alerts"))
    add("show_smart_alerts");

  // Sale trend / month-over-month comparison
  if (/(?:গত\s*মাস|last\s*month|previous\s*month).{0,30}(?:তুলনায়|compare|বেড়েছে|কমেছে|%)|sale\s*trend|trend\s*(?:analysis|sale)|কত\s*%\s*(?:বেড়েছে|কমেছে|increase|decrease)|month.*over.*month|মাসে.*(?:বেড়েছে|কমেছে)/.test(l) && !added.has("show_sale") && !added.has("show_sale_trend"))
    add("show_sale_trend");

  // Net profit for a period
  if (/net\s*profit|নেট\s*(?:লাভ|profit)|net\s*income|আজকের?\s*(?:net|profit|লাভ)/.test(l) && !added.has("show_profit") && !added.has("show_net_profit"))
    add("show_net_profit");

  // Last 7 days vs previous 7 days comparison
  if (/(?:last|গত|আগের)\s*7\s*(?:days?|দিন).{0,20}(?:vs|versus|compare|comparison|তুলনা|আগের)|7\s*দিন.{0,20}(?:তুলনা|comparison|vs|previous)|previous\s*7/.test(l) && !added.has("show_week_comparison"))
    add("show_week_comparison");

  // Overall business profit trend (monthly)
  if (/(?:overall|সার্বিক|monthly|মাসিক)\s*(?:profit|business)\s*trend|profit\s*trend\s*(?:কেমন|analysis|overall)|business\s*profit\s*trend|গত\s*(?:\d+|কয়েক)\s*মাস.*(?:profit|লাভ)/.test(l) && !added.has("show_profit_trend") && !added.has("show_sale_trend") && !added.has("show_net_profit"))
    add("show_profit_trend");

  // Cash flow positive / negative
  if (/cash[\s_-]?flow|cash.*(?:positive|negative|in|out|situation)|টাকার\s*প্রবাহ|নগদ\s*প্রবাহ/.test(l) && !added.has("show_cash_flow"))
    add("show_cash_flow");

  // Expense analysis / unnecessary expense / increase reason
  if (/expense.*(?:বাড়ার|বাড়ছে|increase|কারণ|reason|why|breakdown|sector)|(?:মূল|main)\s*(?:কারণ).{0,10}(?:expense|খরচ)|unnecessary\s*expense|অপ্রয়োজনীয়\s*(?:expense|খরচ)|খরচ.*(?:বাড়ার|analysis|কারণ)/.test(l) && !added.has("show_expenditure_by_sector") && !added.has("show_expense_analysis"))
    add("show_expense_analysis");

  // Slow moving stock / liquidation suggestion
  if (/slow[\s-]?moving\s*(?:stock|পণ্য)|liquidat(?:ion|e)|stock.*বেশি.*sell.*(?:হচ্ছে না|না|কম)|বেশি.*stock.*(?:sell|বিক্রি).*(?:হচ্ছে না|কম|না)/.test(l) && !added.has("show_slow_moving_stock") && !added.has("show_dead_stock"))
    add("show_slow_moving_stock");

  // Dead stock value (monetary worth of unsold stock)
  if (/dead[\s-]?stock.*(?:value|মূল্য|টাকা|worth|কত)|(?:value|মূল্য|কত\s*টাকা).*dead[\s-]?stock/.test(l) && !added.has("show_dead_stock_value"))
    add("show_dead_stock_value");

  // Warehouse imbalance / comparison
  if (/warehouse.{0,20}(?:imbalance|comparison|compare|wise|তুলনা|ভারসাম্য)|imbalance.{0,15}warehouse/.test(l) && !added.has("show_warehouse_stock") && !added.has("show_warehouse_comparison"))
    add("show_warehouse_comparison");

  // Area-wise sale growth
  if (/area.{0,20}(?:sale|বিক্রয়|কত|wise|growth|বাড়ছে)|(?:sale|বিক্রয়).{0,20}area.{0,20}(?:wise|বেশি|দ্রুত|ভিত্তিক)|কোন\s*area/.test(l) && !added.has("show_sale_by_area") && !added.has("show_sale"))
    add("show_sale_by_area");

  // Discount analysis (what sells more with discount / discount causing loss)
  if (/discount.{0,30}(?:product|পণ্য|sell|বিক্রি|loss|লোকসান|কারণে|effect|impact)|(?:product|পণ্য).{0,20}discount.{0,20}(?:sell|বেশি|বিক্রি)|discount.*(?:কারণে|দিলে)/.test(l) && !added.has("show_discount_analysis"))
    add("show_discount_analysis");

  // Product sudden drop / decline
  if (/(?:product|পণ্য).{0,20}(?:suddenly|হঠাৎ|drop|decline|কমে\s*গেছে|fall)|(?:suddenly|হঠাৎ).{0,15}(?:drop|কমে|কমেছে).{0,15}(?:sale|বিক্রি|product|পণ্য)|sale.{0,15}(?:drop|কমেছে|কমে\s*গেছে)/.test(l) && !added.has("show_product_drop"))
    add("show_product_drop");

  // Product profit margin (highest margin product)
  if (/(?:product|পণ্য).{0,20}(?:margin|মার্জিন).{0,20}(?:বেশি|সবচেয়ে|highest)|(?:সবচেয়ে|highest|কোন).{0,15}(?:margin|মার্জিন).{0,15}(?:product|পণ্য)|profit.{0,15}margin/.test(l) && !added.has("show_product_margin") && !added.has("show_profit"))
    add("show_product_margin");

  // Break-even point analysis
  if (/break[\s-]?even|ব্রেক[\s-]?ইভেন|বিক্রয়\s*লাভ\s*শুরু|কোথায়\s*থেকে\s*লাভ/.test(l) && !added.has("show_break_even"))
    add("show_break_even");

  // Sales funnel
  if (/sales?\s*funnel|funnel.{0,15}analysis/.test(l) && !added.has("show_sales_funnel"))
    add("show_sales_funnel");

  // Stock not selling / unsold analysis
  if (/stock.*(?:বেশি|থাকা\s*সত্ত্বেও|সত্বেও).*sell.*(?:না|হচ্ছে\s*না)|sell.*(?:হচ্ছে\s*না|না).{0,20}(?:কেন|why)|কেন.*sell.*(?:হচ্ছে\s*না|না)|unsold\s*stock|stock.*unsold/.test(l) && !added.has("show_unsold_stock_analysis"))
    add("show_unsold_stock_analysis");

  // Supplier delay impact on stock
  if (/supplier.{0,20}(?:delay|দেরি|দেরিতে|late|impact).{0,20}stock|stock.{0,20}(?:impact|সমস্যা).{0,20}supplier.{0,20}(?:delay|দেরি)/.test(l) && !added.has("show_supplier_delay"))
    add("show_supplier_delay");

  // ── END NEW INTENTS ──────────────────────────────────────────────────────────

  // No show intent found → try entity name search (customer OR supplier by name)
  if (intents.length === 0) {
    const entityPattern = /(?:er|র|এর)\s+(?:details|info|tathyo|তথ্য|somporke|সম্পর্কে|phone|ফোন|number|নম্বর|bolo|জানাও|jante|কি|ki)|(?:details|info|তথ্য|somporke|সম্পর্কে)\s+(?:dao|দাও|bolo|বলো|janao|জানাও)|(?:[\u0980-\u09FF]{2,}[\s\w\u0980-\u09FF]*)\s+(?:phone|ফোন|number|নম্বর|নাম্বার)[\s\w\u0980-\u09FF]*(?:dao|দাও|dau|bolo|বলো|ki|কি|ache|আছে|din|দিন|koto|কত)/i;
    if (entityPattern.test(l)) {
      const nameQuery = extractEntityName(text);
      if (nameQuery) add("show_entity_search", { query: nameQuery });
    }
  }

  // No show intent found → check for module link
  if (intents.length === 0) {
    for (const entry of NAV_MAP) {
      for (const key of entry.keys) {
        if (l.includes(key.toLowerCase())) {
          add("show_module_link", { path: entry.path, label: entry.label });
          break;
        }
      }
      if (intents.length > 0) break;
    }
  }

  return intents.length ? intents : [{ type: "chat" }];
}

// ─── Conversational fallback ──────────────────────────────────────────────────
const CHAT_RESPONSES = [
  "বুঝতে পারিনি ঠিকমতো। একটু স্পষ্ট করে বলুন?",
  "এটা ঠিক বুঝলাম না। বিক্রয়, রিপোর্ট, বা হিসাব সম্পর্কে কিছু জানতে চাইলে বলুন।",
  "আমি ERP-এর বিষয়ে সাহায্য করতে পারি। যেমন: 'বিক্রয় দেখাও', 'রিপোর্ট মিলিয়ে দেখো', 'আয় কত'।",
  "ঠিকঠাক বুঝিনি। একটু ভিন্নভাবে বলুন?",
];
let chatIdx = 0;
const getChatFallback = () => CHAT_RESPONSES[chatIdx++ % CHAT_RESPONSES.length];

// ─── Message bubble renderer ──────────────────────────────────────────────────
function MessageBubble({ msg }) {
  const isUser = msg.from === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-3`}>
      {!isUser && (
        <div className="w-8 h-8 rounded-full flex items-center justify-center mr-2 flex-shrink-0 mt-0.5 text-white shadow-md"
          style={{ background: "linear-gradient(135deg,#1f2937,#374151)" }}>
          <BotIcon />
        </div>
      )}
      <div className={`flex flex-col gap-2 ${isUser ? "items-end" : "items-start"} max-w-[88%]`}>
        {msg.text && (
          <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
            isUser
              ? "text-white rounded-tr-sm"
              : "bg-white text-gray-800 border border-gray-100 rounded-tl-sm"
          }`}
            style={isUser ? { background: "linear-gradient(135deg,#374151,#4b5563)" } : {}}>
            {msg.text}
          </div>
        )}

        {/* Summary cards */}
        {msg.cards && msg.cards.length > 0 && (
          <div className="px-4 py-2.5 rounded-2xl rounded-tl-sm text-sm leading-relaxed shadow-sm bg-white text-gray-800 border border-gray-100 whitespace-pre-wrap">
            {msg.cards.map((c) => `${c.label}: ${c.value}`).join("\n")}
          </div>
        )}

        {/* List-style data (plain text, no table) */}
        {msg.table && msg.table.rows && msg.table.rows.length > 0 && (
          <div className="px-4 py-2.5 rounded-2xl rounded-tl-sm text-sm leading-relaxed shadow-sm bg-white text-gray-800 border border-gray-100 whitespace-pre-wrap">
            {msg.table.title + "\n\n" +
              msg.table.rows.map((row, i) =>
                `${i + 1}. ` + msg.table.cols.map((col, j) => `${col}: ${row[j]}`).join(" | ")
              ).join("\n") +
              (msg.table.more > 0 ? `\n\n...আরও ${msg.table.more}টি রেকর্ড আছে` : "")}
          </div>
        )}
        {/* CSV export */}
        {msg.table && msg.table.rows && msg.table.rows.length > 0 && (
          <button
            onClick={() => downloadCSV(msg.table)}
            className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-md px-2 py-1 transition-all"
          >
            ↓ CSV Export
          </button>
        )}

        {/* Verification results */}
        {msg.issues && (
          <div className="px-4 py-2.5 rounded-2xl rounded-tl-sm text-sm leading-relaxed shadow-sm bg-white text-gray-800 border border-gray-100 whitespace-pre-wrap">
            {(msg.issueTitle ? msg.issueTitle + "\n\n" : "") +
              msg.issues.map((issue) =>
                (issue.severity === "ok" ? "✓ " : issue.severity === "warn" ? "⚠ " : "✗ ") + issue.msg
              ).join("\n")}
          </div>
        )}

        {/* Module / page link */}
        {msg.link && (
          <a href={msg.link.path}
            className="inline-flex items-center gap-1.5 text-xs text-gray-600 hover:text-white bg-gray-100 hover:bg-gray-700 border border-gray-300 hover:border-gray-700 rounded-lg px-3 py-1.5 transition-all duration-200 font-medium">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3 flex-shrink-0">
              <path d="M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/>
            </svg>
            {msg.link.label} page দেখুন
          </a>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function AiChatBot({ dashboardData }) {
  const router = useRouter();
  const [token, setToken] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 0,
      from: "bot",
      text: "আমি Nexora, আপনার ERP সহকারী।\nবিক্রয়, স্টক, রিপোর্ট, পেরোল, ব্যাংক বা খরচ — যেকোনো বিষয়ে প্রশ্ন করুন।",
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [hasSpeech, setHasSpeech] = useState(false);
  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  // Fetch token once on mount
  useEffect(() => {
    axios.get("/api/auth/token")
      .then((r) => { if (r.data?.token) setToken(r.data.token); })
      .catch(() => {});
  }, []);

  // Initialize Web Speech API for voice input
  useEffect(() => {
    if (typeof window === "undefined") return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    setHasSpeech(true);
    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "bn-BD";
    rec.onresult = (e) => { setInputText(e.results[0][0].transcript); setIsListening(false); };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    return () => { try { rec.abort(); } catch {} };
  }, []);

  const toggleVoice = useCallback(() => {
    if (!recognitionRef.current) return;
    if (isListening) { recognitionRef.current.stop(); setIsListening(false); }
    else { try { recognitionRef.current.start(); setIsListening(true); } catch {} }
  }, [isListening]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isProcessing]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 150);
  }, [isOpen]);

  const addMsg = useCallback((msg) => {
    setMessages((prev) => [...prev, { id: Date.now() + Math.random(), ...msg }]);
  }, []);

  // API fetcher using auth token
  const apiFetch = useCallback(async (endpoint, params = {}) => {
    if (!token) throw new Error("token not ready");
    const res = await axios.get(endpoint, {
      params,
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  }, [token]);

  // Main command processor — handles multiple intents per message
  const processMessage = useCallback(async (text) => {
    const intents = detectIntents(text);
    const dateRange = getDateRange(text);

    const handleOne = async (intent) => {
    switch (intent.type) {

      case "show_profit_formula": {
        addMsg({
          from: "bot",
          text:
            "লাভ / লোকসান কিভাবে হিসাব হয়:\n\n" +
            "লাভ = মোট আয় − মোট খরচ",
          cards: [
            {
              label: "মোট আয় (যা যোগ হয়)",
              value: "গ্রাহক Payment + অন্য আয় + হ্যাচারি আয়",
              bg: "bg-blue-50 border-blue-200",
              labelColor: "text-blue-700",
              valueColor: "text-blue-900",
            },
            {
              label: "মোট খরচ (যা যোগ হয়)",
              value: "সরবরাহকারী Payment + অন্য খরচ + হ্যাচারি খরচ + উত্তোলন",
              bg: "bg-red-50 border-red-200",
              labelColor: "text-red-700",
              valueColor: "text-red-900",
            },
          ],
        });
        addMsg({
          from: "bot",
          text:
            "বিস্তারিত হিসাব:\n\n" +
            "মোট আয়:\n" +
            "  • গ্রাহকের কাছ থেকে প্রাপ্ত payment (amount\_receive)\n" +
            "  • অন্যান্য আয় (other\_income)\n" +
            "  • হ্যাচারি আয় (hatchery\_income)\n\n" +
            "মোট খরচ:\n" +
            "  • সরবরাহকারীকে payment (amount\_payment)\n" +
            "  • অন্যান্য খরচ (other\_expenditure)\n" +
            "  • হ্যাচারি খরচ (hatchery\_expenditure)\n" +
            "  • উত্তোলন (withdrawal)\n\n" +
            "সতর্কতা: বিক্রয় (sell) বা সরবরাহ (supply) সড়কে লাভে যোগ হয় না — শুধু নগদ লেনদেন (কাশ) ভিত্তিক হিসাব।",
          cards: [
            {
              label: "লাভ / লোকসান দেখুন",
              value: "আর্থিক বিবরণী page",
              bg: "bg-indigo-50 border-indigo-200",
              labelColor: "text-indigo-700",
              valueColor: "text-indigo-900",
            },
            {
              label: "Dashboardে",
              value: "সারসংক্ষেপ দেখায়",
              bg: "bg-emerald-50 border-emerald-200",
              labelColor: "text-emerald-700",
              valueColor: "text-emerald-900",
            },
          ],
          link: { path: "/module/report/statement", label: "আর্থিক বিবরণী" },
        });
        break;
      }

      case "greeting":
        addMsg({ from: "bot", text: "হ্যালো! আমি সবসময় আপনার সেবায় আছি। কী জানতে চান?" });
        break;

      case "how_are_you":
        addMsg({ from: "bot", text: "আমি বেশ ভালো আছি, ধন্যবাদ! আপনি কী জানতে চান?" });
        break;

      case "thanks":
        addMsg({ from: "bot", text: "আপনাকে স্বাগতম! আর কিছু লাগলে বলুন।" });
        break;

      case "bye":
        addMsg({ from: "bot", text: "আবার কথা হবে! ভালো থাকুন।" });
        break;

      case "date_query":
        addMsg({ from: "bot", text: `আজকের তারিখ: ${formatDate(todayStr())}` });
        break;

      case "help":
        addMsg({
          from: "bot",
          text:
            "আমি যা করতে পারি:\n\n" +
            "📊 বিক্রয় ও রিপোর্ট:\n" +
            "  • 'আজকের বিক্রয় দেখাও', 'গত ৭ দিনের sale summary'\n" +
            "  • 'top selling product দেখাও', 'এই মাসের sale trend'\n" +
            "  • 'ABC Trading customer er sale' → পণ্য-সহ বিস্তারিত\n\n" +
            "📦 স্টক ও গুদাম:\n" +
            "  • 'low stock alert', 'out of stock product দেখাও'\n" +
            "  • 'চালের stock কত', 'damage product list'\n\n" +
            "👥 গ্রাহক ও সরবরাহকারী:\n" +
            "  • 'সব due customer দেখাও', '৫০ হাজারের বেশি due customer'\n" +
            "  • 'top customer', 'inactive customer list'\n" +
            "  • 'Rahim Enterprise payment history'\n" +
            "  • 'supplier বাকি payment'\n\n" +
            "💰 আর্থিক:\n" +
            "  • 'আজকের net profit কত', 'bank balance কত'\n" +
            "  • 'আজকের income expense summary'\n\n" +
            "💼 পেরোল:\n" +
            "  • 'pending salary দেখাও', 'office wise payroll'\n\n" +
            "🔔 স্মার্ট:\n" +
            "  • 'business overview দাও' → সব একসাথে\n" +
            "  • 'smart alert দেখাও' → সতর্কতা চেক\n" +
            "  • 'sale কত % বেড়েছে গত মাসের তুলনায়'\n\n" +
            "🎙️ Voice: মাইক বাটনে ক্লিক করে বাংলায় বলুন\n" +
            "📥 Export: যেকোনো তালিকার নিচে '↓ CSV Export' বাটন\n" +
            "🗓️ তারিখ: 'আজকের', 'গত ৭ দিন', 'এই মাস', 'গত ৩০ দিন'\n" +
            "📄 Invoice: 'INV-123-45' → সরাসরি invoice details",
        });
        break;

      case "print":
        addMsg({ from: "bot", text: "Page print করা হচ্ছে..." });
        setTimeout(() => window.print(), 400);
        break;

      case "logout":
        addMsg({ from: "bot", text: "Logout হচ্ছে..." });
        setTimeout(() => router.push("/"), 600);
        break;

      case "navigate":
        addMsg({ from: "bot", text: `${intent.label} page-এ নিয়ে যাচ্ছি...` });
        setTimeout(() => router.push(intent.path), 500);
        break;

      case "navigate_unknown":
        addMsg({ from: "bot", text: "কোন page-এ যেতে চান বুঝতে পারিনি। যেমন: 'বিক্রয় page এ যাও'" });
        break;

      case "show_module_link":
        addMsg({
          from: "bot",
          text: `${intent.label} সম্পর্কে আরও দেখতে:`,
          link: { path: intent.path, label: intent.label },
        });
        break;

      case "show_income": {
        const d3 = dashboardData?.data3;
        if (d3) {
          addMsg({
            from: "bot",
            text: "আয়ের তথ্য (সাম্প্রতিক):",
            cards: [
              { label: "মোট আয়", value: "৳ " + fmt(d3[0]), bg: "bg-blue-50 border-blue-200", labelColor: "text-blue-600", valueColor: "text-blue-800" },
            ],
          });
        } else {
          addMsg({ from: "bot", text: "Dashboard data লোড হয়নি। 'আর্থিক বিবরণী দেখাও' বলুন।" });
        }
        break;
      }

      case "show_cost": {
        const d3 = dashboardData?.data3;
        if (d3) {
          addMsg({
            from: "bot",
            text: "খরচের তথ্য (সাম্প্রতিক):",
            cards: [
              { label: "মোট খরচ", value: "৳ " + fmt(d3[1]), bg: "bg-red-50 border-red-200", labelColor: "text-red-600", valueColor: "text-red-800" },
              { label: "অন্যান্য খরচ", value: "৳ " + fmt(d3[2]), bg: "bg-orange-50 border-orange-200", labelColor: "text-orange-600", valueColor: "text-orange-800" },
            ],
          });
        } else {
          addMsg({ from: "bot", text: "Dashboard data লোড হয়নি। 'আর্থিক বিবরণী দেখাও' বলুন।" });
        }
        break;
      }

      case "show_profit": {
        const d3 = dashboardData?.data3;
        if (d3 && d3.length >= 4) {
          const profit = Number(d3[3]);
          const isLoss = profit < 0;
          addMsg({
            from: "bot",
            text: isLoss ? "সতর্কতা: লোকসান রয়েছে!" : "লাভ/ক্ষতির তথ্য:",
            cards: [
              {
                label: isLoss ? "ক্ষতি" : "লাভ",
                value: "৳ " + fmt(Math.abs(profit)),
                bg: isLoss ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200",
                labelColor: isLoss ? "text-red-600" : "text-emerald-600",
                valueColor: isLoss ? "text-red-800" : "text-emerald-800",
              },
              { label: "মোট আয়", value: "৳ " + fmt(d3[0]), bg: "bg-blue-50 border-blue-200", labelColor: "text-blue-600", valueColor: "text-blue-800" },
              { label: "মোট খরচ", value: "৳ " + fmt(d3[1]), bg: "bg-red-50 border-red-200", labelColor: "text-red-600", valueColor: "text-red-800" },
              { label: "অন্যান্য খরচ", value: "৳ " + fmt(d3[2]), bg: "bg-orange-50 border-orange-200", labelColor: "text-orange-600", valueColor: "text-orange-800" },
            ],
          });
        } else {
          addMsg({ from: "bot", text: "এই মুহূর্তে dashboard data নেই। 'আর্থিক বিবরণী দেখাও' বলুন।" });
        }
        break;
      }

      case "show_summary": {
        const d3 = dashboardData?.data3;
        if (d3 && d3.length >= 4) {
          const profit = Number(d3[3]);
          addMsg({
            from: "bot",
            text: "Dashboard সারসংক্ষেপ:",
            cards: [
              { label: "মোট আয়", value: "৳ " + fmt(d3[0]), bg: "bg-blue-50 border-blue-200", labelColor: "text-blue-600", valueColor: "text-blue-800" },
              { label: "মোট খরচ", value: "৳ " + fmt(d3[1]), bg: "bg-red-50 border-red-200", labelColor: "text-red-600", valueColor: "text-red-800" },
              { label: "অন্যান্য খরচ", value: "৳ " + fmt(d3[2]), bg: "bg-orange-50 border-orange-200", labelColor: "text-orange-600", valueColor: "text-orange-800" },
              {
                label: profit < 0 ? "ক্ষতি" : "লাভ",
                value: "৳ " + fmt(Math.abs(profit)),
                bg: profit < 0 ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200",
                labelColor: profit < 0 ? "text-red-600" : "text-emerald-600",
                valueColor: profit < 0 ? "text-red-800" : "text-emerald-800",
              },
            ],
          });
        } else {
          addMsg({ from: "bot", text: "Dashboard data লোড হচ্ছে। একটু পরে চেষ্টা করুন।" });
        }
        break;
      }

      // ── Fetch & show statement data inline ────────────────────────────────
      case "show_statement": {
        try {
          const data = await apiFetch("/api/auth/report/statement", {
            startDate: dateRange.start,
            endDate: dateRange.end,
            queryOpiton: "date",
            fetchAll: "true",
          });
          const rows = data?.data || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র জন্য কোনো বিবরণী পাওয়া যায়নি।` });
            break;
          }
          const display = rows.slice(0, 10);
          addMsg({
            from: "bot",
            text: `${dateRange.label}-র আর্থিক বিবরণী:`,
            table: {
              title: `আর্থিক বিবরণী — ${dateRange.label}`,
              cols: ["তারিখ", "বিক্রয়", "মোট আয়", "মোট খরচ", "লাভ/ক্ষতি"],
              rows: display.map((r) => {
                const d = r.details?.[0] || {};
                const profit = Number(r.total_income || 0) - Number(r.total_cost || 0);
                return [
                  formatDate(r.date),
                  "৳ " + fmt(d.sell || 0),
                  "৳ " + fmt(r.total_income || 0),
                  "৳ " + fmt(r.total_cost || 0),
                  (profit >= 0 ? "+" : "") + "৳ " + fmt(profit),
                ];
              }),
              more: Math.max(0, rows.length - 10),
            },
            link: { path: "/module/report/statement", label: "সম্পূর্ণ বিবরণী" },
          });
        } catch {
          addMsg({ from: "bot", text: "বিবরণী আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।" });
        }
        break;
      }

      // ── Generic entity search: customer OR supplier by name ──────────────────────
      case "show_entity_search": {
        try {
          const q = intent.query || "";
          // Search customer (by org name, fallback to owner name)
          let customers = [];
          const rc1 = await apiFetch("/api/auth/report/customer_report", { org_name: q });
          customers = rc1?.report || [];
          if (!customers.length) {
            const rc2 = await apiFetch("/api/auth/report/customer_report", { name: q });
            customers = rc2?.report || [];
          }
          // Search supplier (by org name, fallback to owner name)
          let suppliers = [];
          const rs1 = await apiFetch("/api/auth/report/supplier_report", { org_name: q });
          suppliers = rs1?.report || [];
          if (!suppliers.length) {
            const rs2 = await apiFetch("/api/auth/report/supplier_report", { name: q });
            suppliers = rs2?.report || [];
          }

          if (!customers.length && !suppliers.length) {
            addMsg({ from: "bot", text: `"${q}" নামে কোনো গ্রাহক বা সরবরাহকারী পাওয়া যায়নি।\nযদি গ্রাহক হয়: 'নাম customer er info'\nযদি সরবরাহকারী হয়: 'নাম supplier er info'` });
            break;
          }

          if (customers.length) {
            const c = customers[0];
            const due = Number(c.due_amount || 0);
            if (customers.length === 1) {
              addMsg({
                from: "bot",
                text: `গ্রাহক হিসেবে পাওয়া গেছে:`,
                cards: [
                  { label: "প্রতিষ্ঠান", value: c.customer_organization_name || "—", bg: "bg-blue-50 border-blue-200", labelColor: "text-blue-600", valueColor: "text-blue-900" },
                  { label: "মালিক", value: c.owner_name || "—", bg: "bg-indigo-50 border-indigo-200", labelColor: "text-indigo-600", valueColor: "text-indigo-900" },
                  { label: "ফোন", value: c.phone || "—", bg: "bg-slate-50 border-slate-200", labelColor: "text-slate-600", valueColor: "text-slate-900" },
                  { label: "মোট বিক্রয়", value: "৳ " + fmt(c.total_payable_amount || 0), bg: "bg-emerald-50 border-emerald-200", labelColor: "text-emerald-600", valueColor: "text-emerald-900" },
                  { label: "পেমেন্ট", value: "৳ " + fmt(c.total_payment_amount || 0), bg: "bg-cyan-50 border-cyan-200", labelColor: "text-cyan-600", valueColor: "text-cyan-900" },
                  { label: "বাকি", value: "৳ " + fmt(due), bg: due > 0 ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200", labelColor: due > 0 ? "text-red-600" : "text-green-600", valueColor: due > 0 ? "text-red-900" : "text-green-900" },
                ],
                link: { path: "/module/report/customer_report", label: "গ্রাহক রিপোর্ট" },
              });
            } else {
              addMsg({
                from: "bot",
                text: `গ্রাহক হিসেবে ${customers.length} জন পাওয়া গেছে:`,
                table: {
                  title: `গ্রাহক খোঁজ: "${q}"`,
                  cols: ["নাম / প্রতিষ্ঠান", "ফোন", "মোট বিক্রয়", "বাকি"],
                  rows: customers.slice(0, 10).map((c) => [
                    c.customer_organization_name || c.owner_name || "—",
                    c.phone || "—",
                    "৳ " + fmt(c.total_payable_amount || 0),
                    "৳ " + fmt(c.due_amount || 0),
                  ]),
                  more: Math.max(0, customers.length - 10),
                },
              });
            }
          }

          if (suppliers.length) {
            const s = suppliers[0];
            const due = Number(s.due_amount || 0);
            if (suppliers.length === 1) {
              addMsg({
                from: "bot",
                text: customers.length ? `এছাড়া সরবরাহকারী হিসেবেও পাওয়া গেছে:` : `সরবরাহকারী হিসেবে পাওয়া গেছে:`,
                cards: [
                  { label: "প্রতিষ্ঠান", value: s.supplier_organization_name || "—", bg: "bg-purple-50 border-purple-200", labelColor: "text-purple-600", valueColor: "text-purple-900" },
                  { label: "মালিক", value: s.owner_name || "—", bg: "bg-indigo-50 border-indigo-200", labelColor: "text-indigo-600", valueColor: "text-indigo-900" },
                  { label: "ফোন", value: s.phone || "—", bg: "bg-slate-50 border-slate-200", labelColor: "text-slate-600", valueColor: "text-slate-900" },
                  { label: "মোট সরবরাহ", value: "৳ " + fmt(s.total_supply_amount || s.total_payable_amount || 0), bg: "bg-emerald-50 border-emerald-200", labelColor: "text-emerald-600", valueColor: "text-emerald-900" },
                  { label: "পেমেন্ট", value: "৳ " + fmt(s.total_payment_amount || 0), bg: "bg-cyan-50 border-cyan-200", labelColor: "text-cyan-600", valueColor: "text-cyan-900" },
                  { label: "বাকি", value: "৳ " + fmt(due), bg: due > 0 ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200", labelColor: due > 0 ? "text-red-600" : "text-green-600", valueColor: due > 0 ? "text-red-900" : "text-green-900" },
                ],
                link: { path: "/module/report/supplier_report", label: "সরবরাহকারী রিপোর্ট" },
              });
            } else {
              addMsg({
                from: "bot",
                text: (customers.length ? "এছাড়া " : "") + `সরবরাহকারী হিসেবে ${suppliers.length} জন পাওয়া গেছে:`,
                table: {
                  title: `সরবরাহকারী খোঁজ: "${q}"`,
                  cols: ["নাম / প্রতিষ্ঠান", "ফোন", "মোট সরবরাহ", "বাকি"],
                  rows: suppliers.slice(0, 10).map((s) => [
                    s.supplier_organization_name || s.owner_name || "—",
                    s.phone || "—",
                    "৳ " + fmt(s.total_supply_amount || s.total_payable_amount || 0),
                    "৳ " + fmt(s.due_amount || 0),
                  ]),
                  more: Math.max(0, suppliers.length - 10),
                },
              });
            }
          }
        } catch {
          addMsg({ from: "bot", text: "তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Company profile / contact info ───────────────────────────────────────────
      case "show_company_info": {
        try {
          const data = await apiFetch("/api/auth/administration/company_profile");
          const ci = data?.data?.company_info;
          const phones = data?.data?.phones || [];
          const emails = data?.data?.emails || [];
          if (!ci) {
            addMsg({ from: "bot", text: "কোম্পানির তথ্য পাওয়া যায়নি।" });
            break;
          }
          const phoneStr = phones.map((p) => p.phone_number).join(", ") || "—";
          const emailStr = emails.map((e) => e.email_address).join(", ") || "—";
          addMsg({
            from: "bot",
            text: `${ci.company_name || "কোম্পানি"}-র যোগাযোগ তথ্য:`,
            cards: [
              { label: "কোম্পানির নাম", value: ci.company_name || "—", bg: "bg-blue-50 border-blue-200", labelColor: "text-blue-600", valueColor: "text-blue-900" },
              { label: "মালিক / CEO", value: ci.owner_name || "—", bg: "bg-indigo-50 border-indigo-200", labelColor: "text-indigo-600", valueColor: "text-indigo-900" },
              { label: "ফোন নম্বর", value: phoneStr, bg: "bg-emerald-50 border-emerald-200", labelColor: "text-emerald-600", valueColor: "text-emerald-900" },
              { label: "ইমেইল", value: emailStr, bg: "bg-cyan-50 border-cyan-200", labelColor: "text-cyan-600", valueColor: "text-cyan-900" },
              { label: "ঠিকানা", value: ci.address || "—", bg: "bg-slate-50 border-slate-200", labelColor: "text-slate-600", valueColor: "text-slate-900" },
              { label: "ওয়েবসাইট", value: ci.website || "—", bg: "bg-violet-50 border-violet-200", labelColor: "text-violet-600", valueColor: "text-violet-900" },
            ],
            link: { path: "/module/administration/company_profile", label: "কোম্পানি প্রোফাইল" },
          });
        } catch {
          addMsg({ from: "bot", text: "কোম্পানির তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Invoice lookup by number ────────────────────────────────────────────
      case "show_invoice": {
        try {
          const data = await apiFetch("/api/auth/report/sale_report", {
            invoice_number: intent.invoiceNumber,
            fetchAll: "true",
          });
          const rows = data?.sales || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `Invoice "${intent.invoiceNumber}" পাওয়া যায়নি।\n\nইনভয়েস নম্বরটি সঠিক কিনা যাচাই করুন।` });
            break;
          }
          const s = rows[0];
          let products = [];
          try { products = JSON.parse(s.sale_products_all || "[]"); } catch {}
          addMsg({
            from: "bot",
            text: `Invoice পাওয়া গেছে ✓`,
            cards: [
              { label: "ইনভয়েস নং", value: s.invoice_number || "—", bg: "bg-blue-50 border-blue-200", labelColor: "text-blue-600", valueColor: "text-blue-900" },
              { label: "তারিখ", value: formatDate(s.sale_date), bg: "bg-indigo-50 border-indigo-200", labelColor: "text-indigo-600", valueColor: "text-indigo-900" },
              { label: "গ্রাহক", value: s.customer_organization_name || s.customer_name || "—", bg: "bg-slate-50 border-slate-200", labelColor: "text-slate-600", valueColor: "text-slate-900" },
              { label: "ফোন", value: s.customer_mobile || "—", bg: "bg-slate-50 border-slate-200", labelColor: "text-slate-600", valueColor: "text-slate-900" },
              { label: "মোট পরিমাণ", value: "৳ " + fmt(s.total_sale_amount || 0), bg: "bg-emerald-50 border-emerald-200", labelColor: "text-emerald-600", valueColor: "text-emerald-900" },
              { label: "মোট পণ্য (qty)", value: String(s.total_quantity || 0), bg: "bg-amber-50 border-amber-200", labelColor: "text-amber-600", valueColor: "text-amber-900" },
            ],
          });
          if (products.length) {
            addMsg({
              from: "bot",
              text: "পণ্যের বিবরণ:",
              table: {
                title: `${s.invoice_number} — পণ্য তালিকা`,
                cols: ["পণ্য", "পরিমাণ", "ইউনিট মূল্য"],
                rows: products.map((p) => [
                  p.product_package || p.product_name || "—",
                  String(p.quantity || 0),
                  "৳ " + fmt(p.product_unit_price || 0),
                ]),
                more: 0,
              },
              link: { path: "/module/sale", label: "বিক্রয় পেজ" },
            });
          }
          if (s.remarks) addMsg({ from: "bot", text: `মন্তব্য: ${s.remarks}` });
        } catch {
          addMsg({ from: "bot", text: "Invoice তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Customer lookup by name ───────────────────────────────────────────────
      case "show_customer_by_name": {
        try {
          const q = intent.query || "";
          // Search org name AND owner name in parallel, merge unique results
          const [r1, r2] = await Promise.all([
            apiFetch("/api/auth/report/customer_report", { org_name: q }),
            apiFetch("/api/auth/report/customer_report", { name: q }),
          ]);
          const seen = new Set();
          const customers = [...(r1?.report || []), ...(r2?.report || [])].filter((c) => {
            if (seen.has(c.id)) return false;
            seen.add(c.id);
            return true;
          });
          if (!customers.length) {
            addMsg({ from: "bot", text: `"${q}" নামে কোনো গ্রাহক পাওয়া যায়নি।\n\nপুরো নাম বা প্রতিষ্ঠানের নাম দিয়ে চেষ্টা করুন। যেমন: "ABC Trading customer er details"` });
            break;
          }
          if (customers.length === 1) {
            const c = customers[0];
            const due = Number(c.due_amount || 0);
            const lines = [
              `🏢 ${c.customer_organization_name || "—"}${c.owner_name ? ` (${c.owner_name})` : ""}`,
              `📞 ${c.phone || "—"}`,
              ``,
              `💰 মোট বিক্রয়:  ৳ ${fmt(c.total_payable_amount || 0)}`,
              `✅ পেমেন্ট:      ৳ ${fmt(c.total_payment_amount || 0)}`,
              due > 0 ? `⚠️ বাকি:         ৳ ${fmt(due)}` : `✅ বাকি নেই`,
              c.address ? `📍 ঠিকানা: ${c.address}` : "",
            ].filter(Boolean);
            addMsg({
              from: "bot",
              text: `গ্রাহক পাওয়া গেছে:\n\n${lines.join("\n")}`,
              link: { path: "/module/report/customer_report", label: "গ্রাহক রিপোর্ট" },
            });
          } else {
            addMsg({
              from: "bot",
              text: `"${q}" নামে ${customers.length} জন গ্রাহক পাওয়া গেছে:`,
              table: {
                title: `গ্রাহক খোঁজ: "${q}"`,
                cols: ["নাম / প্রতিষ্ঠান", "ফোন", "মোট বিক্রয়", "বাকি"],
                rows: customers.slice(0, 10).map((c) => [
                  c.customer_organization_name || c.owner_name || "—",
                  c.phone || "—",
                  "৳ " + fmt(c.total_payable_amount || 0),
                  "৳ " + fmt(c.due_amount || 0),
                ]),
                more: Math.max(0, customers.length - 10),
              },
              link: { path: "/module/report/customer_report", label: "গ্রাহক রিপোর্ট" },
            });
          }
        } catch {
          addMsg({ from: "bot", text: "গ্রাহক তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Supplier lookup by name ───────────────────────────────────────────────
      case "show_supplier_by_name": {
        try {
          const q = intent.query || "";
          // Search org name AND owner name in parallel, merge unique results
          const [r1, r2] = await Promise.all([
            apiFetch("/api/auth/report/supplier_report", { org_name: q }),
            apiFetch("/api/auth/report/supplier_report", { name: q }),
          ]);
          const seenS = new Set();
          const suppliers = [...(r1?.report || []), ...(r2?.report || [])].filter((s) => {
            if (seenS.has(s.id)) return false;
            seenS.add(s.id);
            return true;
          });
          if (!suppliers.length) {
            addMsg({ from: "bot", text: `"${q}" নামে কোনো সরবরাহকারী পাওয়া যায়নি।\n\nপুরো নাম বা প্রতিষ্ঠানের নাম দিয়ে চেষ্টা করুন।` });
            break;
          }
          if (suppliers.length === 1) {
            const s = suppliers[0];
            const paid = Number(s.total_payment_amount || 0);
            const supply = Number(s.total_payable_amount || 0);
            const due = Math.max(0, supply - paid);
            const lines = [
              `🏢 ${s.supplier_organization_name || "—"}${s.owner_name ? ` (${s.owner_name})` : ""}`,
              `📞 ${s.phone || "—"}`,
              ``,
              `💰 মোট সরবরাহ: ৳ ${fmt(supply)}`,
              `✅ পেমেন্ট:     ৳ ${fmt(paid)}`,
              due > 0 ? `⚠️ বাকি:        ৳ ${fmt(due)}` : `✅ বাকি নেই`,
              s.address ? `📍 ঠিকানা: ${s.address}` : "",
            ].filter(Boolean);
            addMsg({
              from: "bot",
              text: `সরবরাহকারী পাওয়া গেছে:\n\n${lines.join("\n")}`,
              link: { path: "/module/report/supplier_report", label: "সরবরাহকারী রিপোর্ট" },
            });
          } else {
            addMsg({
              from: "bot",
              text: `"${q}" নামে ${suppliers.length} জন সরবরাহকারী পাওয়া গেছে:`,
              table: {
                title: `সরবরাহকারী খোঁজ: "${q}"`,
                cols: ["নাম / প্রতিষ্ঠান", "ফোন", "মোট সরবরাহ", "বাকি"],
                rows: suppliers.slice(0, 10).map((s) => [
                  s.supplier_organization_name || s.owner_name || "—",
                  s.phone || "—",
                  "৳ " + fmt(s.total_payable_amount || 0),
                  "৳ " + fmt(Math.max(0, Number(s.total_payable_amount || 0) - Number(s.total_payment_amount || 0))),
                ]),
                more: Math.max(0, suppliers.length - 10),
              },
              link: { path: "/module/report/supplier_report", label: "সরবরাহকারী রিপোর্ট" },
            });
          }
        } catch {
          addMsg({ from: "bot", text: "সরবরাহকারী তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Sale by specific customer name ────────────────────────────────────
      case "show_sale_by_customer": {
        try {
          const q = intent.query || "";
          // Step 1: find the customer
          const [cr1, cr2] = await Promise.all([
            apiFetch("/api/auth/report/customer_report", { org_name: q }),
            apiFetch("/api/auth/report/customer_report", { name: q }),
          ]);
          const seenC = new Set();
          const matchedCustomers = [...(cr1?.report || []), ...(cr2?.report || [])].filter((c) => {
            if (seenC.has(c.id)) return false;
            seenC.add(c.id);
            return true;
          });
          if (!matchedCustomers.length) {
            addMsg({ from: "bot", text: `"${q}" নামে কোনো গ্রাহক পাওয়া যায়নি।` });
            break;
          }
          const cust = matchedCustomers[0];
          const custName = cust.customer_organization_name || cust.owner_name || "—";

          // Step 2: fetch their sales (returns product-level rows)
          const saleData = await apiFetch("/api/auth/report/sale_report", {
            customer_id: cust.id,
            fetchAll: "true",
          });
          const saleRows = saleData?.sales || [];
          if (!saleRows.length) {
            addMsg({ from: "bot", text: `${custName}-র কোনো বিক্রয় রেকর্ড পাওয়া যায়নি।` });
            break;
          }

          // Group product-level rows by invoice
          const invGroups = {};
          saleRows.forEach((r) => {
            const key = r.invoice_number || r.sale_id || r.id;
            if (!invGroups[key]) {
              invGroups[key] = {
                invoice: key,
                date: r.sale_date,
                total: Number(r.total_sale_amount || 0),
                products: [],
              };
            }
            if (r.product_name) {
              invGroups[key].products.push({
                name: r.product_name,
                qty: Number(r.quantity || 0),
                price: Number(r.product_total_price || 0),
                unit: Number(r.product_unit_price || 0),
              });
            }
          });

          const invList = Object.values(invGroups).sort((a, b) => new Date(b.date) - new Date(a.date));
          const totalSale = invList.reduce((s, i) => s + i.total, 0);
          const due = Number(cust.due_amount || 0);

          // Build detailed text: each invoice with its products
          const invLines = invList.slice(0, 5).map((inv, i) => {
            const dt = inv.date ? String(inv.date).slice(0, 10) : "—";
            let block = `${i + 1}. ইনভয়েস: ${inv.invoice || "—"} | ${dt} | ৳ ${fmt(inv.total)}`;
            if (inv.products.length > 0) {
              const pLines = inv.products.slice(0, 8).map(
                (p) => `   • ${p.name} — ${fmt(p.qty)} পিস, ৳ ${fmt(p.price)}`
              );
              if (inv.products.length > 8) pLines.push(`   ...আরও ${inv.products.length - 8}টি পণ্য`);
              block += "\n" + pLines.join("\n");
            }
            return block;
          });
          const more = invList.length > 5 ? `\n\n...আরও ${invList.length - 5}টি ইনভয়েস` : "";

          addMsg({
            from: "bot",
            text: `${custName}-র বিক্রয়:\nমোট ${invList.length} ইনভয়েস | ৳ ${fmt(totalSale)} | ${due > 0 ? `⚠️ বাকি ৳ ${fmt(due)}` : "✅ বাকি নেই"}\n\n${invLines.join("\n\n")}${more}`,
            link: { path: "/module/report/sale_report", label: "বিক্রয় রিপোর্ট" },
          });
        } catch {
          addMsg({ from: "bot", text: "বিক্রয় তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Fetch & show sale data inline ─────────────────────────────────────
      case "show_sale": {
        try {
          const data = await apiFetch("/api/auth/report/sale_report", {
            startDate: dateRange.start,
            endDate: dateRange.end,
            fetchAll: "true",
          });
          const rows = data?.sales || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র কোনো বিক্রয় পাওয়া যায়নি।` });
            break;
          }
          // Deduplicate by invoice and include total_quantity
          const invoiceMap = {};
          rows.forEach((r) => {
            const key = r.invoice_number || r.sale_id || r.id;
            if (!invoiceMap[key]) {
              invoiceMap[key] = {
                invoice: key,
                customer: r.customer_organization_name || r.customer_name || "—",
                date: r.sale_date,
                amount: Number(r.total_sale_amount || 0),
                qty: Number(r.total_quantity || 0),
              };
            }
          });
          const invList = Object.values(invoiceMap);
          const totalAmt = invList.reduce((s, i) => s + i.amount, 0);
          const display = invList.slice(0, 10);
          addMsg({
            from: "bot",
            text: `${dateRange.label}-র বিক্রয়: মোট ${invList.length} টি ইনভয়েস, মোট পরিমাণ ৳ ${fmt(totalAmt)}\n\nনির্দিষ্ট গ্রাহকের পণ্য-সহ বিস্তারিত বিক্রয় দেখতে: "[customer নাম] customer er sale" জিজ্ঞেস করুন।`,
            table: {
              title: `বিক্রয় — ${dateRange.label}`,
              cols: ["ইনভয়েস", "গ্রাহক", "তারিখ", "মোট পরিমাণ"],
              rows: display.map((i) => [i.invoice, i.customer, formatDate(i.date), "৳ " + fmt(i.amount)]),
              more: Math.max(0, invList.length - 10),
            },
            link: { path: "/module/report/sale_report", label: "সম্পূর্ণ বিক্রয় রিপোর্ট" },
          });
        } catch {
          addMsg({ from: "bot", text: "বিক্রয় তথ্য আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।" });
        }
        break;
      }

      // ── Customer report inline ────────────────────────────────────────────
      case "show_customer": {
        try {
          const data = await apiFetch("/api/auth/report/customer_report");
          const rows = data?.report || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: "কোনো গ্রাহক তথ্য পাওয়া যায়নি।" });
            break;
          }
          const display = rows.slice(0, 10);
          const totalCount = rows[0]?.total || rows.length;
          addMsg({
            from: "bot",
            text: `মোট ${totalCount} জন গ্রাহক। শীর্ষ ${display.length} জন:`,
            table: {
              title: "গ্রাহক রিপোর্ট",
              cols: ["নাম / প্রতিষ্ঠান", "ফোন", "মোট বিক্রয়", "পেমেন্ট", "বাকি"],
              rows: display.map((c) => [
                c.customer_organization_name || c.owner_name || "—",
                c.phone || "—",
                "৳ " + fmt(c.total_payable_amount || 0),
                "৳ " + fmt(c.total_payment_amount || 0),
                "৳ " + fmt(c.due_amount || 0),
              ]),
              more: Math.max(0, totalCount - 10),
            },
            link: { path: "/module/report/customer_report", label: "সম্পূর্ণ গ্রাহক রিপোর্ট" },
          });
        } catch {
          addMsg({ from: "bot", text: "গ্রাহক তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Supplier report inline ────────────────────────────────────────────
      case "show_supplier": {
        try {
          const data = await apiFetch("/api/auth/report/supplier_report");
          const rows = data?.report || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: "কোনো সরবরাহকারী তথ্য পাওয়া যায়নি।" });
            break;
          }
          const display = rows.slice(0, 10);
          addMsg({
            from: "bot",
            text: `সরবরাহকারী রিপোর্ট (${display.length} জন দেখানো হচ্ছে):`,
            table: {
              title: "সরবরাহকারী রিপোর্ট",
              cols: ["নাম / প্রতিষ্ঠান", "ফোন", "মোট সরবরাহ", "পেমেন্ট", "বাকি"],
              rows: display.map((s) => [
                s.supplier_organization_name || s.owner_name || "—",
                s.phone || "—",
                "৳ " + fmt(s.total_supply_amount || s.total_payable_amount || 0),
                "৳ " + fmt(s.total_payment_amount || 0),
                "৳ " + fmt(s.due_amount || 0),
              ]),
              more: Math.max(0, rows.length - 10),
            },
            link: { path: "/module/report/supplier_report", label: "সম্পূর্ণ সরবরাহকারী রিপোর্ট" },
          });
        } catch {
          addMsg({ from: "bot", text: "সরবরাহকারী তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Expenditure grouped by sector/type ────────────────────────────────
      case "show_expenditure_by_sector": {
        try {
          // Fetch multiple pages to get enough data for aggregation
          let allRows = [];
          for (let page = 1; page <= 20; page++) {
            const data = await apiFetch("/api/auth/report/expendeture_report", {
              startDate: dateRange.start,
              endDate: dateRange.end,
              page,
            });
            const rows = data?.data || [];
            allRows = [...allRows, ...rows];
            if (rows.length < 10) break; // no more pages
          }
          if (!allRows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-তে কোনো খরচের তথ্য পাওয়া যায়নি।` });
            break;
          }
          // Group by sector/type
          const byType = {};
          allRows.forEach((e) => {
            const sector = e.type === "other" ? (e.other_type || "অন্যান্য") : (e.type || "অশ্রেণীভুক্ত");
            const amt = Number(e.total_item_cost || e.total_amount || 0);
            byType[sector] = (byType[sector] || 0) + amt;
          });
          const sorted = Object.entries(byType)
            .sort(([, a], [, b]) => b - a);
          const total = sorted.reduce((s, [, v]) => s + v, 0);
          const top = sorted[0];
          addMsg({
            from: "bot",
            text: `সবচেয়ে বেশি খরচ: “${top[0]}” — ৳${fmt(top[1])}\nসর্বমোট ${Object.keys(byType).length}টি খাতে মোট ৳${fmt(total)} খরচ (${allRows.length} বিস্তারিত এন্ট্রি থেকে)`,
            table: {
              title: `খাত অনুযায়ী খরচ — ${dateRange.label}`,
              cols: ["খাত / সেক্টর", "মোট খরচ", "শতাংশ"],
              rows: sorted.map(([sector, amt]) => [
                sector,
                "৳ " + fmt(amt),
                (total > 0 ? ((amt / total) * 100).toFixed(1) : "0") + "%",
              ]),
              more: 0,
            },
            link: { path: "/module/report/expendeture_report", label: "বিস্তারিত খরচ রিপোর্ট" },
          });
        } catch {
          addMsg({ from: "bot", text: "খরচের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Withdrawal list ────────────────────────────────────────────────────
      case "show_withdrawal": {
        try {
          // Withdrawal API only filters by single-day (created_at); date ranges are not supported
          const wParams = { page: 1 };
          if (dateRange.start === dateRange.end && dateRange.start !== "2000-01-01") {
            wParams.created_at = dateRange.start;
          }
          const data = await apiFetch("/api/auth/account/withdrawal", wParams);
          const rows = data?.withdrawals || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র কোনো উত্তোলনের তথ্য পাওয়া যায়নি।` });
            break;
          }
          const total = rows[0]?.total || rows.length;
          const totalAmt = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
          addMsg({
            from: "bot",
            text: `${dateRange.label}-র উত্তোলন: মোট ${total} টি রেকর্ড, পরিমাণ ৳ ${fmt(totalAmt)}`,

            table: {
              title: "উত্তোলন তালিকা",
              cols: ["নাম", "পরিমাণ", "তারিখ", "কারণ", "অ্যাকাউন্ট"],
              rows: rows.slice(0, 10).map((r) => [
                r.name || "—",
                "৳ " + fmt(r.amount || 0),
                formatDate(r.withdrawal_date),
                r.reason || "—",
                r.account_name || r.payment_type || "—",
              ]),
              more: Math.max(0, total - rows.length),
            },
            link: { path: "/module/account/withdraw", label: "উত্তোলন পেজ" },
          });
        } catch {
          addMsg({ from: "bot", text: "উত্তোলনের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Other income inline ────────────────────────────────────────────────
      case "show_other_income": {
        try {
          const data = await apiFetch("/api/auth/report/other_income_report", {
            startDate: dateRange.start,
            endDate: dateRange.end,
          });
          const rows = data?.data || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র কোনো অন্যান্য আয় পাওয়া যায়নি।` });
            break;
          }
          const total = data?.total || rows.length;
          const totalAmt = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
          addMsg({
            from: "bot",
            text: `${dateRange.label}-র অন্যান্য আয়: মোট ${total} টি, পরিমাণ ৳ ${fmt(totalAmt)}`,
            table: {
              title: `অন্যান্য আয় — ${dateRange.label}`,
              cols: ["আয়ের উৎস", "পরিমাণ", "তারিখ", "প্রদানকারী"],
              rows: rows.slice(0, 10).map((r) => [
                r.income_source || "—",
                "৳ " + fmt(r.amount || 0),
                formatDate(r.income_date),
                r.consumer_name || "—",
              ]),
              more: Math.max(0, total - rows.length),
            },
            link: { path: "/module/account/other_income", label: "অন্যান্য আয় পেজ" },
          });
        } catch {
          addMsg({ from: "bot", text: "অন্যান্য আয়ের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Loan list inline ───────────────────────────────────────────────────
      case "show_loan": {
        try {
          const data = await apiFetch("/api/auth/account/loan/get_all_loan", { page: 1 });
          const rows = data?.data || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: "কোনো ঋণের তথ্য পাওয়া যায়নি।" });
            break;
          }
          const total = rows[0]?.total || rows.length;
          const totalAmt = rows.reduce((s, r) => s + Number(r.loan_amount || 0), 0);
          addMsg({
            from: "bot",
            text: `মোট ${total} টি ঋণ রেকর্ড, মোট পরিমাণ ৳ ${fmt(totalAmt)}`,
            table: {
              title: "ঋণের তালিকা",
              cols: ["ঋণ নং", "পরিমাণ", "ব্যাংক", "স্ট্যাটাস", "উদ্দেশ্য"],
              rows: rows.slice(0, 10).map((r) => [
                r.loan_number || "—",
                "৳ " + fmt(r.loan_amount || 0),
                r.bank_name || "—",
                r.status || "—",
                r.purpose || "—",
              ]),
              more: Math.max(0, total - rows.length),
            },
            link: { path: "/module/account/loan", label: "ঋণ পেজ" },
          });
        } catch {
          addMsg({ from: "bot", text: "ঋণের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Hatchery report inline ─────────────────────────────────────────────
      case "show_hatchery": {
        try {
          const data = await apiFetch("/api/auth/report/hatchery_report", {
            startDate: dateRange.start,
            endDate: dateRange.end,
            page: 1,
          });
          const incomeRows = data?.income || [];
          const expRows = data?.expenditure || [];
          if (!incomeRows.length && !expRows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র কোনো হ্যাচারি তথ্য পাওয়া যায়নি।` });
            break;
          }
          const totalIncome = incomeRows.reduce((s, r) => s + Number(r.total_receivable_amount || r.total_amount || 0), 0);
          const totalExp = expRows.reduce((s, r) => s + Number(r.amount || 0), 0);
          addMsg({
            from: "bot",
            text: `${dateRange.label}-র হ্যাচারি সারসংক্ষেপ:`,
            cards: [
              { label: "মোট আয়", value: "৳ " + fmt(totalIncome), bg: "bg-emerald-50 border-emerald-200", labelColor: "text-emerald-600", valueColor: "text-emerald-900" },
              { label: "মোট খরচ", value: "৳ " + fmt(totalExp), bg: "bg-red-50 border-red-200", labelColor: "text-red-600", valueColor: "text-red-900" },
            ],
          });
          if (incomeRows.length) {
            addMsg({
              from: "bot",
              text: `হ্যাচারি আয় (${incomeRows.length} টি):`,
              table: {
                title: "হ্যাচারি আয়",
                cols: ["গ্রাহক", "পরিমাণ", "তারিখ"],
                rows: incomeRows.slice(0, 10).map((r) => [
                  r.customer_organization_name || "—",
                  "৳ " + fmt(r.total_receivable_amount || r.total_amount || 0),
                  formatDate(r.income_date),
                ]),
                more: Math.max(0, (incomeRows[0]?.total || 0) - incomeRows.length),
              },
              link: { path: "/module/account/hatchery", label: "হ্যাচারি পেজ" },
            });
          }
          if (expRows.length) {
            addMsg({
              from: "bot",
              text: `হ্যাচারি খরচ (${expRows.length} টি):`,
              table: {
                title: "হ্যাচারি খরচ",
                cols: ["ধরন", "পরিমাণ", "তারিখ"],
                rows: expRows.slice(0, 10).map((r) => [
                  r.expense_type || "—",
                  "৳ " + fmt(r.amount || 0),
                  formatDate(r.expense_date),
                ]),
                more: Math.max(0, (expRows[0]?.total || 0) - expRows.length),
              },
            });
          }
        } catch {
          addMsg({ from: "bot", text: "হ্যাচারি তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Sale return inline ─────────────────────────────────────────────────
      case "show_sale_return": {
        try {
          const data = await apiFetch("/api/auth/report/sale_return_report", {
            start_date: dateRange.start,
            end_date: dateRange.end,
          });
          const rows = data?.sale_returns || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র কোনো বিক্রয় ফেরত পাওয়া যায়নি।` });
            break;
          }
          const total = rows[0]?.total || rows.length;
          const totalAmt = rows.reduce((s, r) => s + Number(r.total_return_amount || 0), 0);
          addMsg({
            from: "bot",
            text: `${dateRange.label}-র বিক্রয় ফেরত: মোট ${total} টি, পরিমাণ ৳ ${fmt(totalAmt)}`,
            table: {
              title: `বিক্রয় ফেরত — ${dateRange.label}`,
              cols: ["ইনভয়েস", "গ্রাহক", "পরিমাণ", "তারিখ", "কারণ"],
              rows: rows.slice(0, 10).map((r) => [
                r.sale_invoice_number || "—",
                r.customer_organization_name || r.owner_name || "—",
                "৳ " + fmt(r.total_return_amount || 0),
                formatDate(r.return_date || r.created_at),
                r.return_reason || "—",
              ]),
              more: Math.max(0, total - rows.length),
            },
            link: { path: "/module/report/sale_return_report", label: "বিক্রয় ফেরত রিপোর্ট" },
          });
        } catch {
          addMsg({ from: "bot", text: "বিক্রয় ফেরতের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Supply report inline ───────────────────────────────────────────────
      case "show_supply": {
        try {
          // If user said no specific date (default=today), widen to last 30 days
          const noDateMentioned = dateRange.label === "আজকে" &&
            !/আজকে?র?|today|\d+\s*(?:tarikhe?r?|তারিখ)/.test(text.toLowerCase());
          const supplyStart = noDateMentioned ? nDaysAgo(30) : dateRange.start;
          const supplyEnd = dateRange.end;
          const supplyLabel = noDateMentioned ? "গত ৩০ দিন" : dateRange.label;

          const data = await apiFetch("/api/auth/report/supply_report", {
            startDate: supplyStart,
            endDate: supplyEnd,
          });
          const rows = data?.sales || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${supplyLabel}-র কোনো সরবরাহ পাওয়া যায়নি।` });
            break;
          }
          const total = rows[0]?.total || rows.length;
          const totalAmt = rows.reduce((s, r) => s + Number(r.total_sale_amount || r.total_payable_amount || 0), 0);
          const lines = rows.slice(0, 10).map((r, i) =>
            `${i + 1}. ${r.invoice_number || r.chalan || "—"} | ${r.customer_organization_name || r.customer_name || "—"} | ৳ ${fmt(r.total_sale_amount || r.total_payable_amount || 0)} | ${formatDate(r.sale_date || r.chalan_date || r.created_at)}`
          );
          const moreText = total > rows.length ? `\n\n...আরও ${total - rows.length}টি রেকর্ড আছে` : "";
          addMsg({
            from: "bot",
            text: `${supplyLabel}-র সরবরাহ: মোট ${total} টি, মোট পরিমাণ ৳ ${fmt(totalAmt)}\n\n${lines.join("\n")}${moreText}`,
            link: { path: "/module/report/supply_report", label: "সরবরাহ রিপোর্ট" },
          });
        } catch {
          addMsg({ from: "bot", text: "সরবরাহের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Customer due / outstanding inline ────────────────────────────────────
      case "show_customer_due": {
        try {
          const data = await apiFetch("/api/auth/report/customer_report", {
            startDate: dateRange.start,
            endDate: dateRange.end,
          });
          const all = data?.report || [];
          const rows = all
            .filter((r) => Number(r.due_amount) > 0)
            .sort((a, b) => Number(b.due_amount) - Number(a.due_amount));
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-তে কোনো গ্রাহকের কাছে বাকি নেই।` });
            break;
          }
          const top = rows[0];
          const display = rows.slice(0, 10);
          const totalDue = rows.reduce((s, r) => s + Number(r.due_amount || 0), 0);
          addMsg({
            from: "bot",
            text: `সবচেয়ে বেশি বাকি: ${top.customer_organization_name || top.owner_name} — ৳${fmt(top.due_amount)}\nমোট ${rows.length} জন গ্রাহকের সম্মিলিত বাকি: ৳${fmt(totalDue)}`,
            table: {
              title: `সর্বোচ্চ বাকি অনুযায়ী গ্রাহক — ${dateRange.label}`,
              cols: ["গ্রাহক", "ফোন", "মোট বিক্রয়", "পেমেন্ট", "বাকি ৳"],
              rows: display.map((r) => [
                r.customer_organization_name || r.owner_name || "—",
                r.phone || "—",
                "৳ " + fmt(r.total_payable_amount || 0),
                "৳ " + fmt(r.total_payment_amount || 0),
                "৳ " + fmt(r.due_amount || 0),
              ]),
              more: Math.max(0, rows.length - 10),
            },
          });
        } catch {
          addMsg({ from: "bot", text: "গ্রাহক বাকি তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Customer payment received inline ──────────────────────────────────
      case "show_payment_received": {
        try {
          const data = await apiFetch("/api/auth/account/payment", {
            startDate: dateRange.start,
            endDate: dateRange.end,
            transaction_type: "receive",
            type: "customer",
            fetchAll: "true",
          });
          const rows = data?.payments || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-তে কোনো গ্রাহকের payment receive হয়নি।` });
            break;
          }
          const totalAmt = data?.receive_total || rows.reduce((s, r) => s + Number(r.payment_amount || 0), 0);
          const display = rows.slice(0, 15);
          addMsg({
            from: "bot",
            text: `${dateRange.label}-তে ${rows.length} জন গ্রাহকের কাছ থেকে মোট ৳ ${fmt(totalAmt)} receive হয়েছে:`,
            table: {
              title: `গ্রাহক Payment Receive — ${dateRange.label}`,
              cols: ["গ্রাহক", "পরিমাণ", "পদ্ধতি", "তারিখ"],
              rows: display.map((p) => [
                p.organization_name || p.owner_name || "—",
                "৳ " + fmt(p.payment_amount || 0),
                p.payment_type || "—",
                formatDate(p.payment_date),
              ]),
              more: Math.max(0, rows.length - 15),
            },
            link: { path: "/module/account/payment", label: "Payment পেজ" },
          });
        } catch {
          addMsg({ from: "bot", text: "Payment তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Expenditure report inline ─────────────────────────────────────────
      case "show_expenditure": {
        try {
          const data = await apiFetch("/api/auth/report/expendeture_report", {
            startDate: dateRange.start,
            endDate: dateRange.end,
          });
          const rows = data?.data || data?.expenditures || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র কোনো খরচ পাওয়া যায়নি।` });
            break;
          }
          const display = rows.slice(0, 10);
          const totalCost = rows.reduce((s, r) => s + Number(r.total_item_cost || r.amount || 0), 0);
          addMsg({
            from: "bot",
            text: `${dateRange.label}-র মোট খরচ: ৳ ${fmt(totalCost)} (${rows.length} টি এন্ট্রি)`,
            table: {
              title: `খরচ রিপোর্ট — ${dateRange.label}`,
              cols: ["তারিখ", "ধরন", "পরিমাণ"],
              rows: display.map((e) => [
                formatDate(e.expenditure_date),
                e.type || e.other_type || "—",
                "৳ " + fmt(e.total_item_cost || e.amount || 0),
              ]),
              more: Math.max(0, rows.length - 10),
            },
            link: { path: "/module/report/expendeture_report", label: "সম্পূর্ণ খরচ রিপোর্ট" },
          });
        } catch {
          addMsg({ from: "bot", text: "খরচ তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Verify statement — cross-check calculations ───────────────────────
      case "verify_statement": {
        try {
          const data = await apiFetch("/api/auth/report/statement", {
            startDate: dateRange.start,
            endDate: dateRange.end,
            queryOpiton: "date",
            fetchAll: "true",
          });
          const rows = data?.data || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র কোনো তথ্য নেই, মিলিয়ে দেখার কিছু নেই।` });
            break;
          }

          const issues = [];
          let totalIncome = 0, totalCost = 0, totalProfit = 0;
          let zeroDays = 0, lossDays = 0;
          let maxLossAmt = 0, maxLossDay = null;

          rows.forEach((r) => {
            const d = r.details?.[0] || {};
            const inc = Number(r.total_income || 0);
            const cost = Number(r.total_cost || 0);
            const profit = inc - cost;

            // total_income = amount_receive + other_income + hatchery_income
            const expectedInc = Number(d.amount_receive || 0) + Number(d.other_income || 0) + Number(d.hatchery_income || 0);
            // total_cost = amount_payment + other_expenditure + hatchery_expenditure + withdrawal
            const expectedCost = Number(d.amount_payment || 0) + Number(d.other_expenditure || 0) + Number(d.hatchery_expenditure || 0) + Number(d.withdrawal || 0);

            totalIncome += inc;
            totalCost += cost;
            totalProfit += profit;

            if (Number(d.sell || 0) === 0) zeroDays++;
            if (profit < 0) {
              lossDays++;
              if (Math.abs(profit) > maxLossAmt) { maxLossAmt = Math.abs(profit); maxLossDay = r.date; }
            }

            // Flag calculation mismatch (tolerance ±1 for floating point)
            if (Math.abs(inc - expectedInc) > 1) {
              issues.push({ severity: "warn", msg: `${formatDate(r.date)}: আয়ে গরমিল — রেকর্ড ৳${fmt(inc)}, গণনা ৳${fmt(expectedInc)}` });
            }
            if (Math.abs(cost - expectedCost) > 1) {
              issues.push({ severity: "warn", msg: `${formatDate(r.date)}: খরচে গরমিল — রেকর্ড ৳${fmt(cost)}, গণনা ৳${fmt(expectedCost)}` });
            }
          });

          if (issues.length === 0) {
            issues.push({ severity: "ok", msg: "সব দিনের আয় ও খরচের হিসাব সঠিক আছে। কোনো গরমিল পাওয়া যায়নি।" });
          }
          if (zeroDays > 0) {
            issues.push({ severity: "warn", msg: `${zeroDays} দিন বিক্রয় শূন্য ছিল।` });
          }
          if (lossDays > 0) {
            issues.push({ severity: "warn", msg: `${lossDays} দিন লোকসান হয়েছে। সবচেয়ে বেশি: ৳${fmt(maxLossAmt)} (${formatDate(maxLossDay)})` });
          } else {
            issues.push({ severity: "ok", msg: "সব দিনই লাভ হয়েছে।" });
          }
          issues.push({
            severity: totalProfit >= 0 ? "ok" : "error",
            msg: `সার্বিক: আয় ৳${fmt(totalIncome)}, খরচ ৳${fmt(totalCost)}, নেট ${totalProfit >= 0 ? "লাভ" : "লোকসান"} ৳${fmt(Math.abs(totalProfit))}`,
          });

          addMsg({
            from: "bot",
            text: `${dateRange.label}-র রিপোর্ট যাচাই সম্পন্ন (${rows.length} দিনের তথ্য পরীক্ষা করা হয়েছে):`,
            issues,
            issueTitle: `যাচাই ফলাফল — ${dateRange.label}`,
            link: { path: "/module/report/statement", label: "আর্থিক বিবরণী" },
          });
        } catch {
          addMsg({ from: "bot", text: "রিপোর্ট যাচাই করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।" });
        }
        break;
      }

      // ── Supply stock (current inventory levels) ─────────────────────────────
      case "show_supply_stock": {
        try {
          const q = intent.query || "";
          const params = { limit: 200 };
          if (q) params.supply_product_name = q;
          const data = await apiFetch("/api/auth/stock/supply_stock", params);
          let products = data?.products || [];
          if (!products.length) {
            addMsg({ from: "bot", text: q ? `"${q}" নামে কোনো সরবরাহ স্টক পাওয়া যায়নি।` : "কোনো সরবরাহ স্টক পাওয়া যায়নি।" });
            break;
          }
          if (intent.sortBy === "desc") products.sort((a, b) => Number(b.total_quantity) - Number(a.total_quantity));
          else if (intent.sortBy === "asc") products.sort((a, b) => Number(a.total_quantity) - Number(b.total_quantity));

          const totalQty = products.reduce((s, p) => s + Number(p.total_quantity || 0), 0);
          const totalBags = products.reduce((s, p) => s + Number(p.total_bags_count || 0), 0);
          const sortNote = intent.sortBy === "desc" ? " (বেশি থেকে কম)" : intent.sortBy === "asc" ? " (কম থেকে বেশি)" : "";
          const lines = products.slice(0, 10).map((p, i) =>
            `${i + 1}. ${p.supply_product_name} — ${fmt(p.total_quantity || 0)} kg, ${fmt(p.total_bags_count || 0)} bag`
          );
          const more = products.length > 10 ? `\n\n...আরও ${products.length - 10}টি পণ্য আছে` : "";

          // Warehouse breakdown if single product found
          let warehouseText = "";
          if (products.length === 1) {
            try {
              const wd = await apiFetch("/api/auth/stock/supply_stock", { id: products[0].id });
              const wRows = wd?.products || [];
              if (wRows.length > 1) {
                warehouseText = "\n\nগুদাম অনুযায়ী:\n" + wRows.map((w, i) =>
                  `${i + 1}. ${w.warehouse_name || "—"} — ${fmt(w.warehouse_quantity || 0)} kg, ${fmt(w.warehouse_bags || 0)} bag`
                ).join("\n");
              }
            } catch {/* ignore */}
          }

          addMsg({
            from: "bot",
            text: `সরবরাহ স্টক${sortNote}:\nমোট: ${fmt(totalQty)} kg, ${fmt(totalBags)} bag\n\n${lines.join("\n")}${more}${warehouseText}`,
            link: { path: "/module/stock/supply_stock_view", label: "সরবরাহ স্টক" },
          });
        } catch {
          addMsg({ from: "bot", text: "সরবরাহ স্টকের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Product stock (finished product inventory) ────────────────────────────
      case "show_product_stock": {
        try {
          const q = intent.query || "";
          const params = { limit: 200 };
          if (q) params.supply_product_name = q;
          const data = await apiFetch("/api/auth/stock/stock_view/product_stock_view", params);
          let products = data?.products || [];
          if (!products.length) {
            addMsg({ from: "bot", text: q ? `"${q}" নামে কোনো পণ্য স্টক পাওয়া যায়নি।` : "কোনো পণ্য স্টক পাওয়া যায়নি।" });
            break;
          }
          if (intent.sortBy === "desc") products.sort((a, b) => Number(b.remaining_quantity) - Number(a.remaining_quantity));
          else if (intent.sortBy === "asc") products.sort((a, b) => Number(a.remaining_quantity) - Number(b.remaining_quantity));

          const totalQty = products.reduce((s, p) => s + Number(p.remaining_quantity || 0), 0);
          const sortNote = intent.sortBy === "desc" ? " (বেশি থেকে কম)" : intent.sortBy === "asc" ? " (কম থেকে বেশি)" : "";
          const lines = products.slice(0, 10).map((p, i) => {
            const pkg = p.quantity_in_package ? ` (প্যাকেট: ${p.quantity_in_package})` : "";
            return `${i + 1}. ${p.product_name || "—"}${pkg} — ${fmt(p.remaining_quantity || 0)}`;
          });
          const more = products.length > 10 ? `\n\n...আরও ${products.length - 10}টি পণ্য আছে` : "";

          addMsg({
            from: "bot",
            text: `পণ্য স্টক${sortNote}:\nমোট: ${fmt(totalQty)}\n\n${lines.join("\n")}${more}`,
            link: { path: "/module/stock/product_stock_view", label: "পণ্য স্টক" },
          });
        } catch {
          addMsg({ from: "bot", text: "পণ্য স্টকের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      case "show_warehouse_stock": {
        try {
          const q = intent.query || "";
          if (intent.movement) {
            addMsg({
              from: "bot",
              text: "Warehouse-এর বিক্রয়/উৎপাদন/সরবরাহ ইতিহাস এখনো বটে সরাসরি সাপোর্ট নেই।\nবিস্তারিত দেখতে নিচের লিংক ব্যবহার করুন।",
              link: { path: "/module/stock/supply_stock_view", label: "সরবরাহ স্টক" },
            });
            break;
          }
          if (!q) {
            const wData = await apiFetch("/api/auth/administration/warehouse", { action: "warehouses", limit: 50 });
            const warehouses = wData?.data || [];
            if (!warehouses.length) { addMsg({ from: "bot", text: "কোনো warehouse তথ্য পাওয়া যায়নি।" }); break; }
            const lines = warehouses.map((w, i) =>
              `${i + 1}. ${w.warehouse_name}${w.office_name ? ` (${w.office_name})` : ""}`
            );
            addMsg({
              from: "bot",
              text: `সব warehouse তালিকা:\n\n${lines.join("\n")}\n\nনির্দিষ্ট warehouse-এর স্টক জানতে "[নাম] warehouse a ki ki ache" জিজ্ঞেস করুন।`,
              link: { path: "/module/administration/warehouse", label: "Warehouse" },
            });
          } else {
            const data = await apiFetch("/api/auth/stock/supply_stock", { warehouse_name: q, limit: 200 });
            const products = data?.products || [];
            if (!products.length) { addMsg({ from: "bot", text: `"${q}" warehouse-এ কোনো সরবরাহ স্টক পাওয়া যায়নি।` }); break; }
            const totalQty = products.reduce((s, p) => s + Number(p.total_quantity || 0), 0);
            const totalBags = products.reduce((s, p) => s + Number(p.total_bags_count || 0), 0);
            const lines = products.slice(0, 10).map((p, i) =>
              `${i + 1}. ${p.supply_product_name} — ${fmt(Number(p.total_quantity || 0))} kg, ${fmt(Number(p.total_bags_count || 0))} bag`
            );
            const more = products.length > 10 ? `\n\n...আরও ${products.length - 10}টি পণ্য আছে` : "";
            addMsg({
              from: "bot",
              text: `"${q}" warehouse-এর সরবরাহ স্টক:\nমোট: ${fmt(totalQty)} kg, ${fmt(totalBags)} bag\n\n${lines.join("\n")}${more}`,
              link: { path: "/module/stock/supply_stock_view", label: "সরবরাহ স্টক" },
            });
          }
        } catch { addMsg({ from: "bot", text: "Warehouse তথ্য আনতে সমস্যা হয়েছে।" }); }
        break;
      }

      case "show_bank_statement": {
        try {
          const q = intent.query || "";
          const balData = await apiFetch("/api/auth/account/bank_balance", q ? { account_name: q } : {});
          const banks = balData?.data || [];
          if (!banks.length) {
            addMsg({ from: "bot", text: q ? `"${q}" নামের কোনো ব্যাংক অ্যাকাউন্ট পাওয়া যায়নি।` : "কোনো ব্যাংক অ্যাকাউন্ট পাওয়া যায়নি।" });
            break;
          }

          // No specific bank + multiple banks → show list with prompt
          if (!q && banks.length > 1) {
            const totalBal = banks.reduce((s, b) => s + Number(b.remaining_balance || 0), 0);
            const lines = banks.map((b, i) =>
              `${i + 1}. ${b.account_name}${b.account_type ? ` [${b.account_type}]` : ""} — ব্যালেন্স: ৳ ${fmt(Number(b.remaining_balance || 0))}`
            );
            addMsg({
              from: "bot",
              text: `সকল ব্যাংক অ্যাকাউন্ট:\nমোট ব্যালেন্স: ৳ ${fmt(totalBal)}\n\n${lines.join("\n")}\n\nনির্দিষ্ট ব্যাংকের লেনদেন দেখতে "[ব্যাংকের নাম] bank er statement" জিজ্ঞেস করুন।`,
              link: { path: "/module/account/bank_balance", label: "ব্যাংক ব্যালেন্স" },
            });
            break;
          }

          // Single bank found (by name or only 1 in system) → fetch transactions
          const bank = banks[0];
          const noDate = dateRange.label === "আজকে" && !/আজকে?র?|today|\d/.test(text.toLowerCase());
          const txParams = { id: bank.id };
          if (!noDate) { txParams.startDate = dateRange.start; txParams.endDate = dateRange.end; }

          const txData = await apiFetch("/api/auth/account/bank_balance/get_payment", txParams);
          const txns = txData?.payments || [];
          const bal = Number(bank.remaining_balance || 0);

          if (!txns.length) {
            addMsg({
              from: "bot",
              text: `${bank.account_name}:\nবর্তমান ব্যালেন্স: ৳ ${fmt(bal)}\n\n${noDate ? "সকল সময়ে" : dateRange.label + "-তে"} কোনো লেনদেন পাওয়া যায়নি।`,
              link: { path: "/module/account/bank_balance", label: "ব্যাংক স্টেটমেন্ট" },
            });
            break;
          }

          const SRC = {
            sale: "বিক্রয়", purchase: "ক্রয়", bank_transfer: "ব্যাংক ট্রান্সফার",
            expenditure: "খরচ", withdrawal: "উত্তোলন", other_income: "অন্যান্য আয়",
            hatchery_income: "হ্যাচারি আয়", hatchery_expenditure: "হ্যাচারি খরচ",
            loan_payment: "ঋণ পরিশোধ", sale_return: "বিক্রয় ফেরত",
          };

          const totalIn = txns.filter(t => t.transaction_type === "receive").reduce((s, t) => s + Number(t.payment_amount || 0), 0);
          const totalOut = txns.filter(t => t.transaction_type === "payment").reduce((s, t) => s + Math.abs(Number(t.payment_amount || 0)), 0);
          const periodLabel = noDate ? "সর্বকাল" : dateRange.label;

          const lines = txns.slice(0, 15).map((t, i) => {
            const dir = t.transaction_type === "receive" ? "↑ জমা" : "↓ খরচ";
            const party = t.transaction_type === "receive"
              ? (t.customer_organization_name || t.supplier_organization_name || "")
              : (t.supplier_organization_name || t.customer_organization_name || "");
            const src = SRC[t.source || t.type] || (t.source || t.type || "");
            const amt = Math.abs(Number(t.payment_amount || 0));
            const dt = t.payment_date ? String(t.payment_date).slice(0, 10) : "—";
            const partyStr = party ? ` | ${party}` : "";
            return `${i + 1}. ${dir} ৳${fmt(amt)} — ${src}${partyStr} | ${dt}`;
          });
          const more = txns.length > 15 ? `\n\n...আরও ${txns.length - 15}টি লেনদেন আছে` : "";

          addMsg({
            from: "bot",
            text: `${bank.account_name} — ${periodLabel}:\nমোট জমা: ৳ ${fmt(totalIn)} | মোট খরচ: ৳ ${fmt(totalOut)}\nবর্তমান ব্যালেন্স: ৳ ${fmt(bal)}\n\n${lines.join("\n")}${more}`,
            link: { path: "/module/account/bank_balance", label: "ব্যাংক স্টেটমেন্ট" },
          });
        } catch { addMsg({ from: "bot", text: "ব্যাংক তথ্য আনতে সমস্যা হয়েছে।" }); }
        break;
      }

      case "show_payroll": {
        try {
          const l2 = text.toLowerCase();
          const yrM = l2.match(/\b(20\d{2})\b/);
          const year = yrM ? yrM[1] : "";
          const MONTH_MAP = { jan:1, january:1, feb:2, february:2, mar:3, march:3, apr:4, april:4, may:5, jun:6, june:6, jul:7, july:7, aug:8, august:8, sep:9, september:9, oct:10, october:10, nov:11, november:11, dec:12, december:12, জানুয়ারি:1, ফেব্রুয়ারি:2, মার্চ:3, এপ্রিল:4, মে:5, জুন:6, জুলাই:7, আগস্ট:8, সেপ্টেম্বর:9, অক্টোবর:10, নভেম্বর:11, ডিসেম্বর:12 };
          let month = "";
          for (const [k, v] of Object.entries(MONTH_MAP)) { if (l2.includes(k)) { month = String(v); break; } }
          const isPaidFilter = /\bpaid\b|পরিশোধিত/.test(l2) && !/unpaid|বাকি|হয়নি/.test(l2) ? "1"
            : /unpaid|বাকি|দেওয়া হয়নি|পরিশোধ হয়নি/.test(l2) ? "0" : "";
          const params = {};
          if (year) params.year = year;
          if (month) params.month = month;
          if (isPaidFilter !== "") params.is_paid = isPaidFilter;
          const data = await apiFetch("/api/auth/account/payroll", params);
          const rows = data?.data || [];
          const MNAMES = ["", "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
          if (!rows.length) {
            const label = [year, month ? MNAMES[parseInt(month, 10)] : ""].filter(Boolean).join(" ");
            addMsg({ from: "bot", text: `${label ? label + "-এ " : ""}কোনো পেরোল পাওয়া যায়নি।` });
            break;
          }
          const lines = rows.slice(0, 10).map((r, i) => {
            const mName = MNAMES[parseInt(r.payroll_month, 10)] || r.payroll_month;
            const status = r.is_paid ? "✓ পরিশোধিত" : "✗ বাকি";
            return `${i + 1}. ${mName} ${r.payroll_year} — ${r.office_name || "—"} | ${status}`;
          });
          const more = rows.length > 10 ? `\n\n...আরও ${rows.length - 10}টি` : "";
          const filterLabel = [year, month ? MNAMES[parseInt(month, 10)] : ""].filter(Boolean).join(" ");
          addMsg({
            from: "bot",
            text: `পেরোল তালিকা${filterLabel ? ` (${filterLabel})` : ""}:\n\n${lines.join("\n")}${more}`,
            link: { path: "/module/account/payroll", label: "পেরোল" },
          });
        } catch { addMsg({ from: "bot", text: "পেরোলের তথ্য আনতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Top selling products ──────────────────────────────────────────────────
      case "show_top_products": {
        try {
          const data = await apiFetch("/api/auth/report/sale_report", {
            startDate: dateRange.start,
            endDate: dateRange.end,
            filter_mode: "category",
            fetchAll: "true",
          });
          const rows = data?.sales || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র পণ্য-ভিত্তিক তথ্য পাওয়া যায়নি। নির্দিষ্ট গ্রাহকের জন্য "[customer নাম] customer er sale" জিজ্ঞেস করুন।`, link: { path: "/module/report/sale_report", label: "বিক্রয় রিপোর্ট" } });
            break;
          }
          const prodMap = {};
          rows.forEach((r) => {
            const name = r.product_name || "—";
            if (!prodMap[name]) prodMap[name] = { qty: 0, amt: 0 };
            prodMap[name].qty += Number(r.quantity || 0);
            prodMap[name].amt += Number(r.product_total_price || 0);
          });
          const prodList = Object.entries(prodMap).sort((a, b) => b[1].amt - a[1].amt).slice(0, 10);
          const grandTotal = prodList.reduce((s, [, v]) => s + v.amt, 0);
          const lines = prodList.map(([name, v], i) => {
            const pct = grandTotal > 0 ? ((v.amt / grandTotal) * 100).toFixed(1) : "0";
            return `${i + 1}. ${name} — ${fmt(v.qty)} পিস | ৳ ${fmt(v.amt)} (${pct}%)`;
          });
          addMsg({ from: "bot", text: `${dateRange.label}-র টপ পণ্য:\nমোট বিক্রয়: ৳ ${fmt(grandTotal)}\n\n${lines.join("\n")}`, link: { path: "/module/report/sale_report", label: "বিক্রয় রিপোর্ট" } });
        } catch {
          addMsg({ from: "bot", text: "পণ্য বিক্রয় তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Low stock alert ───────────────────────────────────────────────────────
      case "show_low_stock": {
        try {
          const threshold = intent.threshold || 10;
          const [prodData, supData] = await Promise.all([
            apiFetch("/api/auth/stock/stock_view/product_stock_view", { limit: 500 }),
            apiFetch("/api/auth/stock/supply_stock", { limit: 500 }),
          ]);
          const prods = (prodData?.products || []).filter((p) => { const q = Number(p.remaining_quantity || 0); return q >= 0 && q <= threshold; });
          const sups = (supData?.products || []).filter((p) => { const q = Number(p.total_quantity || 0); return q >= 0 && q <= threshold; });
          if (!prods.length && !sups.length) {
            addMsg({ from: "bot", text: `✅ ${threshold} বা তার কম stock আছে এমন কোনো পণ্য নেই।` });
            break;
          }
          let txt = `⚠️ Low Stock Alert (${threshold} বা তার কম):\n`;
          if (prods.length) {
            txt += `\nতৈরি পণ্য (${prods.length}টি):\n`;
            txt += prods.slice(0, 8).map((p, i) => `${i + 1}. ${p.product_name} — ${fmt(p.remaining_quantity)}`).join("\n");
            if (prods.length > 8) txt += `\n...আরও ${prods.length - 8}টি`;
          }
          if (sups.length) {
            txt += `\n\nসরবরাহ স্টক (${sups.length}টি):\n`;
            txt += sups.slice(0, 8).map((p, i) => `${i + 1}. ${p.supply_product_name} — ${fmt(p.total_quantity)} kg`).join("\n");
            if (sups.length > 8) txt += `\n...আরও ${sups.length - 8}টি`;
          }
          addMsg({ from: "bot", text: txt, link: { path: "/module/stock", label: "স্টক পেজ" } });
        } catch {
          addMsg({ from: "bot", text: "স্টক তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Out of stock ──────────────────────────────────────────────────────────
      case "show_out_of_stock": {
        try {
          const [prodData, supData] = await Promise.all([
            apiFetch("/api/auth/stock/stock_view/product_stock_view", { limit: 500 }),
            apiFetch("/api/auth/stock/supply_stock", { limit: 500 }),
          ]);
          const prods = (prodData?.products || []).filter((p) => Number(p.remaining_quantity || 0) <= 0);
          const sups = (supData?.products || []).filter((p) => Number(p.total_quantity || 0) <= 0);
          if (!prods.length && !sups.length) {
            addMsg({ from: "bot", text: "✅ সব পণ্যের স্টক আছে। কোনো out of stock পণ্য নেই।" });
            break;
          }
          let txt = `🚫 Out of Stock পণ্য:\n`;
          if (prods.length) { txt += `\nতৈরি পণ্য (${prods.length}টি):\n`; txt += prods.slice(0, 10).map((p, i) => `${i + 1}. ${p.product_name}`).join("\n"); }
          if (sups.length) { txt += `\n\nসরবরাহ স্টক (${sups.length}টি):\n`; txt += sups.slice(0, 10).map((p, i) => `${i + 1}. ${p.supply_product_name}`).join("\n"); }
          addMsg({ from: "bot", text: txt, link: { path: "/module/stock", label: "স্টক পেজ" } });
        } catch {
          addMsg({ from: "bot", text: "স্টক তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Dead/slow-moving stock ────────────────────────────────────────────────
      case "show_dead_stock": {
        addMsg({ from: "bot", text: "Dead stock (৬০+ দিন ধরে বিক্রি হয়নি এমন পণ্য) সরাসরি chatbot-এ দেখানোর জন্য stock movement ইতিহাস API প্রয়োজন। বর্তমানে sale report-এ পণ্য ফিল্টার করে দেখুন।", link: { path: "/module/report/sale_report", label: "বিক্রয় রিপোর্ট" } });
        break;
      }

      // ── Damage / inventory loss ────────────────────────────────────────────────
      case "show_damage_products": {
        try {
          const data = await apiFetch("/api/auth/inventory_loss", { startDate: dateRange.start, endDate: dateRange.end, page: 1 });
          const rows = data?.data || data?.losses || [];
          if (!rows.length) {
            addMsg({ from: "bot", text: `${dateRange.label}-র কোনো ক্ষতিগ্রস্ত পণ্য পাওয়া যায়নি।` });
            break;
          }
          const totalLoss = rows.reduce((s, r) => s + Number(r.total_loss_amount || r.amount || 0), 0);
          addMsg({
            from: "bot",
            text: `${dateRange.label}-র ক্ষতিগ্রস্ত পণ্য: মোট ৳ ${fmt(totalLoss)}`,
            table: {
              title: `Damage / Inventory Loss — ${dateRange.label}`,
              cols: ["পণ্য", "পরিমাণ", "ক্ষতি ৳", "তারিখ"],
              rows: rows.slice(0, 10).map((r) => [r.product_name || r.supply_product_name || "—", String(r.quantity || "—"), "৳ " + fmt(r.total_loss_amount || r.amount || 0), formatDate(r.loss_date || r.created_at)]),
              more: Math.max(0, rows.length - 10),
            },
            link: { path: "/module/inventory_loss", label: "Inventory Loss পেজ" },
          });
        } catch {
          addMsg({ from: "bot", text: "ক্ষতিগ্রস্ত পণ্যের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Top customers by purchase amount ──────────────────────────────────────
      case "show_top_customers": {
        try {
          const data = await apiFetch("/api/auth/report/customer_report", { startDate: dateRange.start, endDate: dateRange.end });
          const all = data?.report || [];
          if (!all.length) { addMsg({ from: "bot", text: "গ্রাহকের তথ্য পাওয়া যায়নি।" }); break; }
          const sorted = [...all].sort((a, b) => Number(b.total_payable_amount || 0) - Number(a.total_payable_amount || 0)).slice(0, 10);
          const lines = sorted.map((c, i) => `${i + 1}. ${c.customer_organization_name || c.owner_name || "—"} — ৳ ${fmt(c.total_payable_amount || 0)}`);
          addMsg({ from: "bot", text: `শীর্ষ গ্রাহক (মোট ক্রয় অনুযায়ী):\n\n${lines.join("\n")}`, link: { path: "/module/report/customer_report", label: "গ্রাহক রিপোর্ট" } });
        } catch {
          addMsg({ from: "bot", text: "গ্রাহক তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Customer due above threshold ───────────────────────────────────────────
      case "show_due_above": {
        try {
          const threshold = intent.threshold || 50000;
          const data = await apiFetch("/api/auth/report/customer_report");
          const filtered = (data?.report || [])
            .filter((c) => Number(c.due_amount || 0) >= threshold)
            .sort((a, b) => Number(b.due_amount || 0) - Number(a.due_amount || 0));
          if (!filtered.length) { addMsg({ from: "bot", text: `৳ ${fmt(threshold)}-এর বেশি বাকি আছে এমন কোনো গ্রাহক নেই।` }); break; }
          const totalDue = filtered.reduce((s, c) => s + Number(c.due_amount || 0), 0);
          const lines = filtered.slice(0, 10).map((c, i) => `${i + 1}. ${c.customer_organization_name || c.owner_name || "—"} — ৳ ${fmt(c.due_amount)}`);
          addMsg({ from: "bot", text: `৳ ${fmt(threshold)}-এর বেশি বাকি (${filtered.length} জন):\nমোট বাকি: ৳ ${fmt(totalDue)}\n\n${lines.join("\n")}`, link: { path: "/module/report/customer_due_report", label: "Customer Due রিপোর্ট" } });
        } catch {
          addMsg({ from: "bot", text: "গ্রাহক বাকি তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Inactive customers ─────────────────────────────────────────────────────
      case "show_inactive_customers": {
        try {
          const data = await apiFetch("/api/auth/report/customer_report");
          const inactive = (data?.report || []).filter((c) => Number(c.total_payable_amount || 0) === 0);
          if (!inactive.length) { addMsg({ from: "bot", text: "সব গ্রাহকের কেনাকাটার রেকর্ড আছে। নিষ্ক্রিয় কোনো গ্রাহক নেই।" }); break; }
          const lines = inactive.slice(0, 10).map((c, i) => `${i + 1}. ${c.customer_organization_name || c.owner_name || "—"} | 📞 ${c.phone || "—"}`);
          addMsg({ from: "bot", text: `নিষ্ক্রিয় গ্রাহক (কোনো ক্রয় নেই) — ${inactive.length} জন:\n\n${lines.join("\n")}`, link: { path: "/module/report/customer_report", label: "গ্রাহক রিপোর্ট" } });
        } catch {
          addMsg({ from: "bot", text: "গ্রাহক তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Supplier pending payment ───────────────────────────────────────────────
      case "show_supplier_pending": {
        try {
          const data = await apiFetch("/api/auth/report/supplier_report");
          const pending = (data?.report || [])
            .map((s) => ({ ...s, due: Math.max(0, Number(s.total_payable_amount || 0) - Number(s.total_payment_amount || 0)) }))
            .filter((s) => s.due > 0).sort((a, b) => b.due - a.due);
          if (!pending.length) { addMsg({ from: "bot", text: "✅ সব সরবরাহকারীর payment পরিশোধ হয়ে গেছে।" }); break; }
          const totalDue = pending.reduce((s, p) => s + p.due, 0);
          const lines = pending.slice(0, 10).map((s, i) => `${i + 1}. ${s.supplier_organization_name || s.owner_name || "—"} — ৳ ${fmt(s.due)}`);
          addMsg({ from: "bot", text: `⚠️ সরবরাহকারী বাকি (${pending.length} জন):\nমোট বাকি: ৳ ${fmt(totalDue)}\n\n${lines.join("\n")}`, link: { path: "/module/report/supplier_report", label: "সরবরাহকারী রিপোর্ট" } });
        } catch {
          addMsg({ from: "bot", text: "সরবরাহকারী তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Supplier-wise purchase summary ────────────────────────────────────────
      case "show_supplier_purchase": {
        try {
          const data = await apiFetch("/api/auth/report/supplier_report");
          const all = data?.report || [];
          if (!all.length) { addMsg({ from: "bot", text: "সরবরাহকারীর তথ্য পাওয়া যায়নি।" }); break; }
          const sorted = [...all].sort((a, b) => Number(b.total_payable_amount || 0) - Number(a.total_payable_amount || 0)).slice(0, 10);
          const lines = sorted.map((s, i) => `${i + 1}. ${s.supplier_organization_name || s.owner_name || "—"} — ৳ ${fmt(s.total_payable_amount || 0)}`);
          addMsg({ from: "bot", text: `সরবরাহকারী ভিত্তিক ক্রয় (সর্বমোট):\n\n${lines.join("\n")}`, link: { path: "/module/report/supplier_report", label: "সরবরাহকারী রিপোর্ট" } });
        } catch {
          addMsg({ from: "bot", text: "সরবরাহকারী তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Payroll pending (unpaid) ───────────────────────────────────────────────
      case "show_payroll_pending": {
        try {
          const data = await apiFetch("/api/auth/account/payroll", { is_paid: "0" });
          const rows = data?.data || [];
          const MNAMES = ["", "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
          if (!rows.length) { addMsg({ from: "bot", text: "✅ সব পেরোল পরিশোধ হয়ে গেছে। কোনো pending নেই।" }); break; }
          const lines = rows.slice(0, 10).map((r, i) => `${i + 1}. ${r.office_name || "—"} — ${MNAMES[parseInt(r.payroll_month, 10)] || r.payroll_month} ${r.payroll_year} | ✗ অপরিশোধিত`);
          const more = rows.length > 10 ? `\n...আরও ${rows.length - 10}টি` : "";
          addMsg({ from: "bot", text: `⚠️ Pending পেরোল (${rows.length}টি):\n\n${lines.join("\n")}${more}`, link: { path: "/module/account/payroll", label: "পেরোল" } });
        } catch {
          addMsg({ from: "bot", text: "পেরোলের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Office-wise payroll breakdown ──────────────────────────────────────────
      case "show_payroll_by_office": {
        try {
          const data = await apiFetch("/api/auth/account/payroll", {});
          const rows = data?.data || [];
          if (!rows.length) { addMsg({ from: "bot", text: "কোনো পেরোল তথ্য পাওয়া যায়নি।" }); break; }
          const officeMap = {};
          rows.forEach((r) => {
            const off = r.office_name || "অন্যান্য";
            if (!officeMap[off]) officeMap[off] = { total: 0, paid: 0, pending: 0 };
            officeMap[off].total++;
            if (r.is_paid) officeMap[off].paid++; else officeMap[off].pending++;
          });
          const lines = Object.entries(officeMap).map(([off, d], i) => `${i + 1}. ${off} — মোট ${d.total}টি | ✓ ${d.paid}টি পরিশোধ | ✗ ${d.pending}টি বাকি`);
          addMsg({ from: "bot", text: `অফিস ভিত্তিক পেরোল:\n\n${lines.join("\n")}`, link: { path: "/module/account/payroll", label: "পেরোল" } });
        } catch {
          addMsg({ from: "bot", text: "পেরোলের তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Payment history for specific customer ──────────────────────────────────
      case "show_payment_history_customer": {
        try {
          const q = intent.query || "";
          const [r1, r2] = await Promise.all([
            apiFetch("/api/auth/report/customer_report", { org_name: q }),
            apiFetch("/api/auth/report/customer_report", { name: q }),
          ]);
          const seen = new Set();
          const customers = [...(r1?.report || []), ...(r2?.report || [])].filter((c) => { if (seen.has(c.id)) return false; seen.add(c.id); return true; });
          if (!customers.length) { addMsg({ from: "bot", text: `"${q}" নামে কোনো গ্রাহক পাওয়া যায়নি।` }); break; }
          const cust = customers[0];
          const custName = cust.customer_organization_name || cust.owner_name || "—";
          const data = await apiFetch("/api/auth/account/payment", { type: "customer", transaction_type: "receive", fetchAll: "true" });
          const allPayments = data?.payments || [];
          const qLow = q.toLowerCase();
          const payments = allPayments.filter((p) =>
            (p.organization_name || "").toLowerCase().includes(qLow) ||
            (p.owner_name || "").toLowerCase().includes(qLow)
          );
          if (!payments.length) { addMsg({ from: "bot", text: `${custName}-এর কোনো payment history পাওয়া যায়নি।` }); break; }
          const totalPaid = payments.reduce((s, p) => s + Number(p.payment_amount || 0), 0);
          const lines = payments.slice(0, 10).map((p, i) => `${i + 1}. ৳ ${fmt(p.payment_amount)} | ${p.payment_type || "—"} | ${String(p.payment_date || "").slice(0, 10)}`);
          const more = payments.length > 10 ? `\n...আরও ${payments.length - 10}টি payment` : "";
          addMsg({ from: "bot", text: `${custName}-এর Payment History:\nমোট পরিশোধ: ৳ ${fmt(totalPaid)}\n\n${lines.join("\n")}${more}`, link: { path: "/module/account/payment", label: "Payment পেজ" } });
        } catch {
          addMsg({ from: "bot", text: "Payment history আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Business overview ─────────────────────────────────────────────────────
      case "show_business_overview": {
        try {
          const t = todayStr();
          const [saleData, bankData, custData, supData, payrollData] = await Promise.all([
            apiFetch("/api/auth/report/sale_report", { startDate: t, endDate: t, fetchAll: "true" }).catch(() => null),
            apiFetch("/api/auth/account/bank_balance").catch(() => null),
            apiFetch("/api/auth/report/customer_report").catch(() => null),
            apiFetch("/api/auth/stock/supply_stock", { limit: 200 }).catch(() => null),
            apiFetch("/api/auth/account/payroll", { is_paid: "0" }).catch(() => null),
          ]);
          const invMap = {};
          (saleData?.sales || []).forEach((r) => { const k = r.invoice_number || r.id; if (!invMap[k]) invMap[k] = Number(r.total_sale_amount || 0); });
          const todaySaleCount = Object.keys(invMap).length;
          const todaySaleAmt = Object.values(invMap).reduce((s, v) => s + v, 0);
          const totalBankBal = (bankData?.data || []).reduce((s, b) => s + Number(b.remaining_balance || 0), 0);
          const custAll = custData?.report || [];
          const dueCustomers = custAll.filter((c) => Number(c.due_amount || 0) > 0);
          const totalDue = dueCustomers.reduce((s, c) => s + Number(c.due_amount || 0), 0);
          const lowStockCount = (supData?.products || []).filter((p) => Number(p.total_quantity || 0) <= 10).length;
          const pendingPayroll = (payrollData?.data || []).length;
          const d3 = dashboardData?.data3;
          const profit = d3 && d3.length >= 4 ? Number(d3[3]) : null;
          let txt = `📊 Business Overview — আজকে:\n\n`;
          txt += `🛒 আজকের বিক্রয়: ${todaySaleCount}টি ইনভয়েস | ৳ ${fmt(todaySaleAmt)}\n`;
          txt += `🏦 মোট ব্যাংক ব্যালেন্স: ৳ ${fmt(totalBankBal)}\n`;
          txt += `👥 বাকি গ্রাহক: ${dueCustomers.length} জন | মোট বাকি: ৳ ${fmt(totalDue)}\n`;
          if (lowStockCount > 0) txt += `⚠️ Low Stock: ${lowStockCount}টি পণ্য (≤10)\n`;
          if (pendingPayroll > 0) txt += `💼 Pending Payroll: ${pendingPayroll}টি\n`;
          if (profit !== null) txt += `${profit >= 0 ? "✅" : "🔴"} Dashboard লাভ: ৳ ${fmt(Math.abs(profit))}\n`;
          const alerts = [];
          if (dueCustomers.length > 0) { const top = dueCustomers.sort((a, b) => Number(b.due_amount) - Number(a.due_amount))[0]; alerts.push(`সর্বোচ্চ বাকি: ${top.customer_organization_name || top.owner_name} — ৳ ${fmt(top.due_amount)}`); }
          if (lowStockCount > 0) alerts.push(`${lowStockCount}টি পণ্যে reorder প্রয়োজন`);
          if (pendingPayroll > 0) alerts.push(`${pendingPayroll}টি salary এখনো দেওয়া হয়নি`);
          if (profit !== null && profit < 0) alerts.push(`লোকসান চলছে: ৳ ${fmt(Math.abs(profit))}`);
          if (alerts.length) { txt += `\n🔔 সতর্কতা:\n`; alerts.forEach((a, i) => { txt += `${i + 1}. ${a}\n`; }); }
          addMsg({ from: "bot", text: txt, link: { path: "/dashboard", label: "Dashboard" } });
        } catch {
          addMsg({ from: "bot", text: "Business overview আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Smart alerts ──────────────────────────────────────────────────────────
      case "show_smart_alerts": {
        try {
          const [custData, supStockData, supplierData, payrollData] = await Promise.all([
            apiFetch("/api/auth/report/customer_report").catch(() => null),
            apiFetch("/api/auth/stock/supply_stock", { limit: 200 }).catch(() => null),
            apiFetch("/api/auth/report/supplier_report").catch(() => null),
            apiFetch("/api/auth/account/payroll", { is_paid: "0" }).catch(() => null),
          ]);
          const issues = [];
          const dueCustomers = (custData?.report || []).filter((c) => Number(c.due_amount || 0) > 0);
          if (dueCustomers.length > 0) {
            const top = [...dueCustomers].sort((a, b) => Number(b.due_amount) - Number(a.due_amount))[0];
            issues.push({ severity: "warn", msg: `${dueCustomers.length} জন গ্রাহকের বাকি। সর্বোচ্চ: ${top.customer_organization_name || top.owner_name} (৳ ${fmt(top.due_amount)})` });
          } else { issues.push({ severity: "ok", msg: "কোনো গ্রাহকের বাকি নেই।" }); }
          const lowStock = (supStockData?.products || []).filter((p) => Number(p.total_quantity || 0) <= 10);
          if (lowStock.length > 0) issues.push({ severity: "warn", msg: `${lowStock.length}টি সরবরাহ পণ্যের stock ≤10। Reorder প্রয়োজন।` });
          else issues.push({ severity: "ok", msg: "সব সরবরাহ পণ্যে পর্যাপ্ত stock।" });
          const supplierDue = (supplierData?.report || []).filter((s) => Math.max(0, Number(s.total_payable_amount || 0) - Number(s.total_payment_amount || 0)) > 0);
          if (supplierDue.length > 0) { const tot = supplierDue.reduce((s, x) => s + Math.max(0, Number(x.total_payable_amount || 0) - Number(x.total_payment_amount || 0)), 0); issues.push({ severity: "warn", msg: `${supplierDue.length} জন সরবরাহকারীর মোট ৳ ${fmt(tot)} বাকি।` }); }
          else issues.push({ severity: "ok", msg: "সব সরবরাহকারীর payment পরিশোধিত।" });
          const pendingPR = (payrollData?.data || []).length;
          if (pendingPR > 0) issues.push({ severity: "warn", msg: `${pendingPR}টি পেরোল এখনো পরিশোধিত হয়নি।` });
          else issues.push({ severity: "ok", msg: "সব পেরোল পরিশোধিত।" });
          addMsg({ from: "bot", text: "🔔 Smart Alerts — সামগ্রিক অবস্থা:", issues, link: { path: "/dashboard", label: "Dashboard" } });
        } catch {
          addMsg({ from: "bot", text: "Alert চেক করতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Sale trend (month-over-month) ─────────────────────────────────────────
      case "show_sale_trend": {
        try {
          const now = new Date();
          const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
          const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split("T")[0];
          const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split("T")[0];
          const [thisMData, lastMData] = await Promise.all([
            apiFetch("/api/auth/report/sale_report", { startDate: thisMonthStart, endDate: todayStr(), fetchAll: "true" }),
            apiFetch("/api/auth/report/sale_report", { startDate: lastMonthStart, endDate: lastMonthEnd, fetchAll: "true" }),
          ]);
          const dedup = (rows) => { const m = {}; (rows || []).forEach((r) => { const k = r.invoice_number || r.id; if (!m[k]) m[k] = Number(r.total_sale_amount || 0); }); return Object.values(m).reduce((s, v) => s + v, 0); };
          const thisAmt = dedup(thisMData?.sales);
          const lastAmt = dedup(lastMData?.sales);
          const MNAMES = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
          const thisM = MNAMES[now.getMonth()];
          const lastM = MNAMES[(now.getMonth() + 11) % 12];
          let changeText = "";
          if (lastAmt > 0) {
            const pct = ((thisAmt - lastAmt) / lastAmt * 100).toFixed(1);
            changeText = `\n\n${thisAmt >= lastAmt ? "📈 বৃদ্ধি" : "📉 হ্রাস"}: ${Math.abs(pct)}% (${lastM} এর তুলনায়)`;
          }
          addMsg({ from: "bot", text: `বিক্রয় তুলনা:\n\n📅 ${thisM} (এ মাস): ৳ ${fmt(thisAmt)}\n📅 ${lastM} (গত মাস): ৳ ${fmt(lastAmt)}${changeText}`, link: { path: "/module/report/sale_report", label: "বিক্রয় রিপোর্ট" } });
        } catch {
          addMsg({ from: "bot", text: "Sale trend বিশ্লেষণ করতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Net profit for a period ────────────────────────────────────────────────
      case "show_net_profit": {
        try {
          const data = await apiFetch("/api/auth/report/statement", { startDate: dateRange.start, endDate: dateRange.end, queryOpiton: "date", fetchAll: "true" });
          const rows = data?.data || [];
          if (!rows.length) { addMsg({ from: "bot", text: `${dateRange.label}-র কোনো আর্থিক তথ্য পাওয়া যায়নি।` }); break; }
          const totalIncome = rows.reduce((s, r) => s + Number(r.total_income || 0), 0);
          const totalCost = rows.reduce((s, r) => s + Number(r.total_cost || 0), 0);
          const netProfit = totalIncome - totalCost;
          const isLoss = netProfit < 0;
          addMsg({ from: "bot", text: `${dateRange.label}-র আর্থিক সারসংক্ষেপ:\n\n💰 মোট আয়: ৳ ${fmt(totalIncome)}\n💸 মোট খরচ: ৳ ${fmt(totalCost)}\n${isLoss ? "🔴 নেট লোকসান" : "✅ নেট লাভ"}: ৳ ${fmt(Math.abs(netProfit))}`, link: { path: "/module/report/statement", label: "আর্থিক বিবরণী" } });
        } catch {
          addMsg({ from: "bot", text: "Net profit তথ্য আনতে সমস্যা হয়েছে।" });
        }
        break;
      }

      // ── Last 7 days vs previous 7 days ────────────────────────────────────────
      case "show_week_comparison": {
        try {
          const p1Start = nDaysAgo(6); const p1End = todayStr();
          const p2Start = nDaysAgo(13); const p2End = nDaysAgo(7);
          const [p1Data, p2Data] = await Promise.all([
            apiFetch("/api/auth/report/sale_report", { startDate: p1Start, endDate: p1End, fetchAll: "true" }),
            apiFetch("/api/auth/report/sale_report", { startDate: p2Start, endDate: p2End, fetchAll: "true" }),
          ]);
          const sumSales = (rows) => {
            const m = {};
            (rows || []).forEach((r) => { const k = r.invoice_number || r.id; if (!m[k]) m[k] = Number(r.total_sale_amount || 0); });
            return { count: Object.keys(m).length, total: Object.values(m).reduce((s, v) => s + v, 0) };
          };
          const p1 = sumSales(p1Data?.sales); const p2 = sumSales(p2Data?.sales);
          const diff = p1.total - p2.total;
          const pct = p2.total > 0 ? ((diff / p2.total) * 100).toFixed(1) : null;
          let txt = `গত ৭ দিন বনাম আগের ৭ দিন:\n\n`;
          txt += `📅 গত ৭ দিন (${p1Start} → ${p1End}):\n   ${p1.count}টি ইনভয়েস | ৳ ${fmt(p1.total)}\n\n`;
          txt += `📅 আগের ৭ দিন (${p2Start} → ${p2End}):\n   ${p2.count}টি ইনভয়েস | ৳ ${fmt(p2.total)}\n`;
          if (pct !== null) txt += `\n${diff >= 0 ? "📈 বৃদ্ধি" : "📉 হ্রাস"}: ৳ ${fmt(Math.abs(diff))} (${Math.abs(pct)}%)`;
          addMsg({ from: "bot", text: txt, link: { path: "/module/report/sale_report", label: "বিক্রয় রিপোর্ট" } });
        } catch { addMsg({ from: "bot", text: "তুলনামূলক বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Monthly profit trend (last 5 months) ──────────────────────────────────
      case "show_profit_trend": {
        try {
          const MN5 = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];
          const now = new Date();
          const months = [];
          for (let i = 4; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push({ start: d.toISOString().split("T")[0], end: new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0], label: MN5[d.getMonth()] });
          }
          const results = await Promise.all(months.map((m) =>
            apiFetch("/api/auth/report/statement", { startDate: m.start, endDate: m.end, queryOpiton: "date", fetchAll: "true" }).catch(() => null)
          ));
          const lines = months.map((m, i) => {
            const rows = results[i]?.data || [];
            const income = rows.reduce((s, r) => s + Number(r.total_income || 0), 0);
            const cost = rows.reduce((s, r) => s + Number(r.total_cost || 0), 0);
            const profit = income - cost;
            return `${m.label}: ${profit >= 0 ? "✅" : "🔴"} ৳ ${fmt(Math.abs(profit))} ${profit >= 0 ? "লাভ" : "লোকসান"}`;
          });
          addMsg({ from: "bot", text: `গত ৫ মাসের লাভ/লোকসান ট্রেন্ড:\n\n${lines.join("\n")}`, link: { path: "/module/report/statement", label: "আর্থিক বিবরণী" } });
        } catch { addMsg({ from: "bot", text: "Profit trend বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Cash flow analysis (3 months) ─────────────────────────────────────────
      case "show_cash_flow": {
        try {
          const MN6 = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];
          const now = new Date();
          const months = [];
          for (let i = 2; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push({ start: d.toISOString().split("T")[0], end: i === 0 ? todayStr() : new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0], label: MN6[d.getMonth()] });
          }
          const [results, bankData] = await Promise.all([
            Promise.all(months.map((m) => apiFetch("/api/auth/report/statement", { startDate: m.start, endDate: m.end, queryOpiton: "date", fetchAll: "true" }).catch(() => null))),
            apiFetch("/api/auth/account/bank_balance").catch(() => null),
          ]);
          const bankBal = (bankData?.data || []).reduce((s, b) => s + Number(b.remaining_balance || 0), 0);
          const lines = months.map((m, i) => {
            const rows = results[i]?.data || [];
            const income = rows.reduce((s, r) => s + Number(r.total_income || 0), 0);
            const cost = rows.reduce((s, r) => s + Number(r.total_cost || 0), 0);
            const net = income - cost;
            return `${m.label}: ${net >= 0 ? "✅ +৳" : "🔴 -৳"}${fmt(Math.abs(net))} | আয়: ৳${fmt(income)} | খরচ: ৳${fmt(cost)}`;
          });
          addMsg({ from: "bot", text: `💵 Cash Flow (গত ৩ মাস):\n\n${lines.join("\n")}\n\n🏦 বর্তমান ব্যাংক ব্যালেন্স: ৳ ${fmt(bankBal)}`, link: { path: "/module/account", label: "Account" } });
        } catch { addMsg({ from: "bot", text: "Cash flow বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Expense analysis / breakdown ──────────────────────────────────────────
      case "show_expense_analysis": {
        try {
          const data = await apiFetch("/api/auth/expenditure", { startDate: nDaysAgo(30), endDate: todayStr(), fetchAll: "true" });
          const rows = data?.data || data?.expenditures || [];
          if (!rows.length) { addMsg({ from: "bot", text: "গত ৩০ দিনে কোনো ব্যয়ের তথ্য নেই।" }); break; }
          const sectorMap = {};
          rows.forEach((r) => {
            const sec = r.sector || r.category || r.expenditure_sector || r.expenditure_type || "অন্যান্য";
            if (!sectorMap[sec]) sectorMap[sec] = 0;
            sectorMap[sec] += Number(r.amount || r.total_amount || 0);
          });
          const sorted = Object.entries(sectorMap).sort((a, b) => b[1] - a[1]);
          const total = sorted.reduce((s, [, v]) => s + v, 0);
          const lines = sorted.slice(0, 8).map(([sec, amt], i) => {
            const pct = total > 0 ? ((amt / total) * 100).toFixed(1) : "0";
            return `${i + 1}. ${sec} — ৳ ${fmt(amt)} (${pct}%)`;
          });
          const top = sorted[0];
          let txt = `গত ৩০ দিনের ব্যয় বিশ্লেষণ:\nমোট ব্যয়: ৳ ${fmt(total)}\n\n${lines.join("\n")}`;
          if (top) txt += `\n\n💡 সর্বোচ্চ ব্যয়: ${top[0]} — নিয়মিত পর্যালোচনা করুন।`;
          addMsg({ from: "bot", text: txt, link: { path: "/module/expenditure", label: "ব্যয় পেজ" } });
        } catch { addMsg({ from: "bot", text: "ব্যয় বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Slow moving stock + liquidation suggestion ─────────────────────────────
      case "show_slow_moving_stock": {
        try {
          const [stockData, salesData] = await Promise.all([
            apiFetch("/api/auth/stock/supply_stock", { limit: 500 }),
            apiFetch("/api/auth/report/sale_report", { startDate: nDaysAgo(30), endDate: todayStr(), filter_mode: "category", fetchAll: "true" }).catch(() => null),
          ]);
          const stocks = stockData?.products || [];
          const recentNames = new Set((salesData?.sales || []).map((r) => (r.product_name || "").toLowerCase()));
          const slow = stocks
            .filter((p) => Number(p.total_quantity || 0) > 20 && !recentNames.has((p.supply_product_name || "").toLowerCase()))
            .sort((a, b) => Number(b.total_quantity || 0) - Number(a.total_quantity || 0))
            .slice(0, 8);
          if (!slow.length) { addMsg({ from: "bot", text: "✅ গত ৩০ দিনে সব বড় stock-এর পণ্য বিক্রি হয়েছে।" }); break; }
          const lines = slow.map((p, i) => `${i + 1}. ${p.supply_product_name} — ${fmt(p.total_quantity)} ${p.unit || "unit"}`);
          addMsg({ from: "bot", text: `⚠️ Slow Moving Stock (>20 unit, গত ৩০ দিনে বিক্রি নেই):\n\n${lines.join("\n")}\n\n💡 পরামর্শ:\n• Discount অফার করুন\n• Bundle deal তৈরি করুন\n• Supplier-এ excess return বিবেচনা করুন`, link: { path: "/module/stock", label: "স্টক পেজ" } });
        } catch { addMsg({ from: "bot", text: "Slow moving stock বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Dead stock value ───────────────────────────────────────────────────────
      case "show_dead_stock_value": {
        try {
          const [stockData, salesData] = await Promise.all([
            apiFetch("/api/auth/stock/supply_stock", { limit: 500 }),
            apiFetch("/api/auth/report/sale_report", { startDate: nDaysAgo(60), endDate: todayStr(), filter_mode: "category", fetchAll: "true" }).catch(() => null),
          ]);
          const stocks = stockData?.products || [];
          const recentNames = new Set((salesData?.sales || []).map((r) => (r.product_name || "").toLowerCase()));
          const dead = stocks.filter((p) => Number(p.total_quantity || 0) > 0 && !recentNames.has((p.supply_product_name || "").toLowerCase()));
          if (!dead.length) { addMsg({ from: "bot", text: "✅ গত ৬০ দিনে সব stock-এর পণ্য বিক্রি হয়েছে!" }); break; }
          const totalQty = dead.reduce((s, p) => s + Number(p.total_quantity || 0), 0);
          const lines = dead.slice(0, 8).map((p, i) => `${i + 1}. ${p.supply_product_name} — ${fmt(p.total_quantity)} ${p.unit || "unit"}`);
          const more = dead.length > 8 ? `\n...আরও ${dead.length - 8}টি` : "";
          addMsg({ from: "bot", text: `💀 Dead Stock (গত ৬০ দিনে বিক্রি শূন্য) — ${dead.length}টি পণ্য:\nমোট পরিমাণ: ${fmt(totalQty)} unit\n\n${lines.join("\n")}${more}\n\n💡 এই পণ্যে মূলধন আটকে আছে। Liquidation, discount বা supplier return বিবেচনা করুন।`, link: { path: "/module/stock", label: "স্টক পেজ" } });
        } catch { addMsg({ from: "bot", text: "Dead stock value বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Warehouse imbalance / comparison ─────────────────────────────────────
      case "show_warehouse_comparison": {
        try {
          const data = await apiFetch("/api/auth/stock/stock_view/warehouse_stock_view", { limit: 200 });
          const stocks = data?.warehouseStocks || data?.stocks || data?.data || [];
          if (!stocks.length) { addMsg({ from: "bot", text: "Warehouse stock তথ্য পাওয়া যায়নি।", link: { path: "/module/stock", label: "স্টক পেজ" } }); break; }
          const whMap = {};
          stocks.forEach((s) => {
            const wh = s.warehouse_name || s.warehouse || "অজানা";
            if (!whMap[wh]) whMap[wh] = { items: 0, qty: 0 };
            whMap[wh].items++; whMap[wh].qty += Number(s.remaining_quantity || s.quantity || 0);
          });
          const sorted = Object.entries(whMap).sort((a, b) => b[1].qty - a[1].qty);
          const total = sorted.reduce((s, [, v]) => s + v.qty, 0);
          const lines = sorted.map(([wh, d], i) => `${i + 1}. ${wh} — ${d.items}টি পণ্য | ${fmt(d.qty)} unit (${total > 0 ? ((d.qty / total) * 100).toFixed(1) : 0}%)`);
          let txt = `Warehouse Stock তুলনা:\n\n${lines.join("\n")}`;
          if (sorted.length > 1) {
            const ratio = sorted[0][1].qty / (sorted[sorted.length - 1][1].qty || 1);
            if (ratio > 3) txt += `\n\n⚠️ Imbalance: ${sorted[0][0]}-এ অন্যদের তুলনায় ${ratio.toFixed(1)}x বেশি stock।`;
          }
          addMsg({ from: "bot", text: txt, link: { path: "/module/stock", label: "স্টক পেজ" } });
        } catch { addMsg({ from: "bot", text: "Warehouse তথ্য আনতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Area-wise sale ────────────────────────────────────────────────────────
      case "show_sale_by_area": {
        try {
          const data = await apiFetch("/api/auth/report/customer_report");
          const all = data?.report || [];
          if (!all.length) { addMsg({ from: "bot", text: "গ্রাহকের তথ্য পাওয়া যায়নি।" }); break; }
          const areaMap = {};
          all.forEach((c) => {
            const area = c.area || c.district || c.city || c.thana || "";
            if (!area) return;
            if (!areaMap[area]) areaMap[area] = { count: 0, total: 0 };
            areaMap[area].count++; areaMap[area].total += Number(c.total_payable_amount || 0);
          });
          const sorted = Object.entries(areaMap).sort((a, b) => b[1].total - a[1].total);
          if (!sorted.length) { addMsg({ from: "bot", text: "গ্রাহকদের area তথ্য পাওয়া যায়নি। Customer profile-এ area/district যোগ করুন।" }); break; }
          const lines = sorted.slice(0, 8).map(([area, d], i) => `${i + 1}. ${area} — ${d.count} জন গ্রাহক | ৳ ${fmt(d.total)}`);
          addMsg({ from: "bot", text: `এলাকা ভিত্তিক বিক্রয়:\n\n${lines.join("\n")}`, link: { path: "/module/report/customer_report", label: "গ্রাহক রিপোর্ট" } });
        } catch { addMsg({ from: "bot", text: "এলাকা ভিত্তিক তথ্য আনতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Discount impact analysis ───────────────────────────────────────────────
      case "show_discount_analysis": {
        try {
          const data = await apiFetch("/api/auth/report/sale_report", { startDate: nDaysAgo(30), endDate: todayStr(), filter_mode: "category", fetchAll: "true" });
          const rows = (data?.sales || []).filter((r) => Number(r.product_unit_discount_price || r.discount || 0) > 0);
          if (!rows.length) { addMsg({ from: "bot", text: "গত ৩০ দিনে discount দেওয়া কোনো বিক্রয় পাওয়া যায়নি।" }); break; }
          const prodMap = {};
          rows.forEach((r) => {
            const name = r.product_name || "—";
            if (!prodMap[name]) prodMap[name] = { qty: 0, discount: 0 };
            prodMap[name].qty += Number(r.quantity || 0);
            prodMap[name].discount += Number(r.product_unit_discount_price || r.discount || 0) * Number(r.quantity || 1);
          });
          const sorted = Object.entries(prodMap).sort((a, b) => b[1].qty - a[1].qty).slice(0, 8);
          const totalDiscount = sorted.reduce((s, [, v]) => s + v.discount, 0);
          const lines = sorted.map(([name, v], i) => `${i + 1}. ${name} — ${fmt(v.qty)} পিস | ছাড়: ৳ ${fmt(v.discount)}`);
          addMsg({ from: "bot", text: `গত ৩০ দিনে Discount বিশ্লেষণ:\nমোট ছাড়: ৳ ${fmt(totalDiscount)}\n\nDiscounted পণ্য:\n${lines.join("\n")}\n\n💡 ছাড়ে বেশি বিক্রি হলেও net margin কমে — discount policy পর্যালোচনা করুন।`, link: { path: "/module/report/sale_report", label: "বিক্রয় রিপোর্ট" } });
        } catch { addMsg({ from: "bot", text: "Discount বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Product sudden drop (week-over-week) ──────────────────────────────────
      case "show_product_drop": {
        try {
          const [thisData, lastData] = await Promise.all([
            apiFetch("/api/auth/report/sale_report", { startDate: nDaysAgo(7), endDate: todayStr(), filter_mode: "category", fetchAll: "true" }).catch(() => null),
            apiFetch("/api/auth/report/sale_report", { startDate: nDaysAgo(14), endDate: nDaysAgo(8), filter_mode: "category", fetchAll: "true" }).catch(() => null),
          ]);
          const byProduct = (rows) => { const m = {}; (rows || []).forEach((r) => { const n = r.product_name || "—"; if (!m[n]) m[n] = 0; m[n] += Number(r.quantity || 0); }); return m; };
          const thisW = byProduct(thisData?.sales); const lastW = byProduct(lastData?.sales);
          const drops = [];
          Object.entries(lastW).forEach(([name, lastQty]) => {
            if (lastQty === 0) return;
            const thisQty = thisW[name] || 0;
            const pct = (lastQty - thisQty) / lastQty * 100;
            if (pct >= 50) drops.push({ name, lastQty, thisQty, pct });
          });
          drops.sort((a, b) => b.pct - a.pct);
          if (!drops.length) { addMsg({ from: "bot", text: "✅ গত ৭ দিনে কোনো পণ্যের বিক্রয় হঠাৎ উল্লেখযোগ্যভাবে কমেনি।" }); break; }
          const lines = drops.slice(0, 8).map((d, i) => `${i + 1}. ${d.name} — আগের সপ্তাহ: ${fmt(d.lastQty)} → এই সপ্তাহ: ${fmt(d.thisQty)} পিস (${d.pct.toFixed(0)}% কম)`);
          addMsg({ from: "bot", text: `⚠️ হঠাৎ বিক্রয় কমা পণ্য:\n\n${lines.join("\n")}\n\n💡 সম্ভাব্য কারণ: stock শেষ, দাম বৃদ্ধি, competitor বা seasonal demand কমা।`, link: { path: "/module/report/sale_report", label: "বিক্রয় রিপোর্ট" } });
        } catch { addMsg({ from: "bot", text: "Product drop বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Product margin (revenue-based) ────────────────────────────────────────
      case "show_product_margin": {
        try {
          const data = await apiFetch("/api/auth/report/sale_report", { startDate: nDaysAgo(30), endDate: todayStr(), filter_mode: "category", fetchAll: "true" });
          const rows = data?.sales || [];
          if (!rows.length) { addMsg({ from: "bot", text: "গত ৩০ দিনে কোনো বিক্রয় তথ্য নেই।" }); break; }
          const prodMap = {};
          rows.forEach((r) => {
            const name = r.product_name || "—";
            if (!prodMap[name]) prodMap[name] = { qty: 0, revenue: 0 };
            prodMap[name].qty += Number(r.quantity || 0);
            prodMap[name].revenue += Number(r.product_total_price || 0);
          });
          const sorted = Object.entries(prodMap).sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 10);
          const lines = sorted.map(([name, v], i) => {
            const avg = v.qty > 0 ? v.revenue / v.qty : 0;
            return `${i + 1}. ${name} — গড় ৳ ${fmt(avg)}/পিস | মোট আয়: ৳ ${fmt(v.revenue)}`;
          });
          addMsg({ from: "bot", text: `গত ৩০ দিনের পণ্য রাজস্ব (সর্বোচ্চ আয় অনুযায়ী):\n\n${lines.join("\n")}\n\n⚠️ Cost price ছাড়া actual margin দেখানো সম্ভব নয়। Product setup-এ cost price যোগ করলে সঠিক margin পাবেন।`, link: { path: "/module/product/products", label: "পণ্য পেজ" } });
        } catch { addMsg({ from: "bot", text: "Product margin তথ্য আনতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Break-even analysis ───────────────────────────────────────────────────
      case "show_break_even": {
        try {
          const [stmtData, saleData] = await Promise.all([
            apiFetch("/api/auth/report/statement", { startDate: nDaysAgo(30), endDate: todayStr(), queryOpiton: "date", fetchAll: "true" }).catch(() => null),
            apiFetch("/api/auth/report/sale_report", { startDate: nDaysAgo(30), endDate: todayStr(), fetchAll: "true" }).catch(() => null),
          ]);
          const rows = stmtData?.data || [];
          const income = rows.reduce((s, r) => s + Number(r.total_income || 0), 0);
          const cost = rows.reduce((s, r) => s + Number(r.total_cost || 0), 0);
          const invMap = {};
          (saleData?.sales || []).forEach((r) => { const k = r.invoice_number || r.id; if (!invMap[k]) invMap[k] = Number(r.total_sale_amount || 0); });
          const totalSale = Object.values(invMap).reduce((s, v) => s + v, 0);
          const net = income - cost;
          const margin = totalSale > 0 ? ((income - cost) / totalSale * 100).toFixed(1) : null;
          let txt = `📊 Break-Even বিশ্লেষণ (গত ৩০ দিন):\n\n💰 মোট আয়: ৳ ${fmt(income)}\n💸 মোট খরচ: ৳ ${fmt(cost)}\n🛒 মোট বিক্রয়: ৳ ${fmt(totalSale)}\n${net >= 0 ? "✅ লাভ" : "🔴 লোকসান"}: ৳ ${fmt(Math.abs(net))}`;
          if (margin !== null) txt += `\n\nপ্রতি ৳১০০ বিক্রয়ে নেট: ৳ ${margin}`;
          txt += `\n\n📌 Break-Even Point = Fixed Cost ÷ Contribution Margin %\nFixed cost আলাদা track করলে সঠিক BEP দেখানো যাবে।`;
          addMsg({ from: "bot", text: txt, link: { path: "/module/report/statement", label: "আর্থিক বিবরণী" } });
        } catch { addMsg({ from: "bot", text: "Break-even বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Sales funnel (informative) ────────────────────────────────────────────
      case "show_sales_funnel": {
        addMsg({ from: "bot", text: "📊 Sales Funnel-এর জন্য Quotation → Order → Invoice tracking দরকার।\n\nআপাতত দেখতে পারেন:\n• 'top customer' → সবচেয়ে active buyer\n• 'inactive customer' → কারা কিনছে না\n• '[নাম] payment history' → repeat purchase track\n• 'sale trend' → সামগ্রিক বিক্রয় প্যাটার্ন\n\nকোনটি দেখবেন?" });
        break;
      }

      // ── Unsold stock analysis ─────────────────────────────────────────────────
      case "show_unsold_stock_analysis": {
        try {
          const [stockData, salesData] = await Promise.all([
            apiFetch("/api/auth/stock/supply_stock", { limit: 500 }),
            apiFetch("/api/auth/report/sale_report", { startDate: nDaysAgo(30), endDate: todayStr(), filter_mode: "category", fetchAll: "true" }).catch(() => null),
          ]);
          const stocks = stockData?.products || [];
          const recentNames = new Set((salesData?.sales || []).map((r) => (r.product_name || "").toLowerCase()));
          const unsold = stocks.filter((p) => Number(p.total_quantity || 0) > 0 && !recentNames.has((p.supply_product_name || "").toLowerCase()));
          if (!unsold.length) { addMsg({ from: "bot", text: "✅ গত ৩০ দিনে সব stock-এর পণ্যের বিক্রয় হয়েছে।" }); break; }
          const lines = unsold.slice(0, 6).map((p, i) => `${i + 1}. ${p.supply_product_name} — ${fmt(p.total_quantity)} ${p.unit || "unit"}`);
          const more = unsold.length > 6 ? `\n...আরও ${unsold.length - 6}টি` : "";
          addMsg({ from: "bot", text: `⚠️ গত ৩০ দিনে বিক্রি নেই এমন ${unsold.length}টি পণ্য:\n\n${lines.join("\n")}${more}\n\n💡 সম্ভাব্য কারণ ও সমাধান:\n• দাম বেশি → প্রতিযোগিতামূলক মূল্য দিন\n• Customer awareness নেই → marketing বাড়ান\n• Season নয় → আপাতত hold করুন\n• Bundle অফার করুন popular পণ্যের সাথে`, link: { path: "/module/stock", label: "স্টক পেজ" } });
        } catch { addMsg({ from: "bot", text: "Stock বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      // ── Supplier delay impact ─────────────────────────────────────────────────
      case "show_supplier_delay": {
        try {
          const [supData, stockData] = await Promise.all([
            apiFetch("/api/auth/report/supplier_report"),
            apiFetch("/api/auth/stock/supply_stock", { limit: 200 }),
          ]);
          const lowStock = (stockData?.products || []).filter((p) => Number(p.total_quantity || 0) <= 10);
          const suppliers = supData?.report || [];
          let txt = `📦 Supplier Delay Impact বিশ্লেষণ:\n\n`;
          if (lowStock.length > 0) {
            txt += `⚠️ বর্তমানে ${lowStock.length}টি পণ্যে critical low stock (≤10):\n`;
            txt += lowStock.slice(0, 5).map((p, i) => `${i + 1}. ${p.supply_product_name} — ${fmt(p.total_quantity)} ${p.unit || "unit"}`).join("\n");
            txt += `\n\nSupplier দেরি করলে এই পণ্যগুলো শেষ হওয়ার ঝুঁকিতে আছে।\n`;
          } else { txt += "✅ বর্তমানে সব পণ্যে পর্যাপ্ত stock আছে।\n"; }
          const pendingDue = suppliers.filter((s) => Math.max(0, Number(s.total_payable_amount || 0) - Number(s.total_payment_amount || 0)) > 0);
          if (pendingDue.length > 0) txt += `\n⚠️ ${pendingDue.length} জন supplier-এর payment বাকি — এটি delivery delay-এর কারণ হতে পারে।`;
          addMsg({ from: "bot", text: txt, link: { path: "/module/stock", label: "স্টক পেজ" } });
        } catch { addMsg({ from: "bot", text: "Supplier delay impact বিশ্লেষণ করতে সমস্যা হয়েছে।" }); }
        break;
      }

      case "chat":
      default:
        addMsg({ from: "bot", text: getChatFallback() });
        break;
    }
    }; // end handleOne

    for (const intent of intents) {
      await handleOne(intent);
    }
  }, [addMsg, apiFetch, dashboardData, router]);

  const handleSend = useCallback(async (text) => {
    const msg = (text || inputText).trim();
    if (!msg || isProcessing) return;
    setInputText("");
    addMsg({ from: "user", text: msg });
    setIsProcessing(true);
    try {
      await processMessage(msg);
    } finally {
      setIsProcessing(false);
    }
  }, [inputText, isProcessing, addMsg, processMessage]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Floating toggle button */}
      <button
        onClick={() => setIsOpen((v) => !v)}
        title="Nexora Ai Assistance"
        className="fixed bottom-6 right-6 z-[9999] w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 text-white"
        style={{
          background: isOpen
            ? "linear-gradient(135deg,#ef4444,#dc2626)"
            : "#1f2937",
          boxShadow: isOpen
            ? "0 6px 28px rgba(239,68,68,0.55)"
            : "0 6px 28px rgba(31,41,55,0.5)",
        }}
      >
        {isOpen ? <CloseIcon /> : (
          <img src="/asset/nexora1.jpeg" alt="Nexora" className="w-10 h-10 object-contain rounded-full" />
        )}
      </button>

      {/* Chat panel */}
      {isOpen && (
        <div
          className="fixed bottom-24 right-6 z-[9998] flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white"
          style={{
            width: "420px",
            maxWidth: "calc(100vw - 2rem)",
            height: "580px",
            maxHeight: "calc(100vh - 116px)",
            boxShadow: "0 20px 60px rgba(0,0,0,0.18), 0 4px 16px rgba(17,24,39,0.12)",
          }}
        >
          {/* Header */}
          <div className="flex-shrink-0 flex items-center gap-3 px-4 py-3"
            style={{ background: "linear-gradient(135deg,#1f2937 0%,#111827 100%)" }}>
            <div className="w-9 h-9 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white flex-shrink-0 ring-2 ring-white/30">
              <BotIcon />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-white font-bold text-sm tracking-wide">Nexora Ai Assistance</div>
              <div className="text-gray-300 text-xs mt-0.5">
                {isProcessing ? "⏳ তথ্য আনছি..." : "● সক্রিয় আছি"}
              </div>
            </div>
            <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ring-2 ring-white/40 ${
              isProcessing ? "bg-yellow-400 animate-pulse" : "bg-emerald-400"
            }`} />
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-4" style={{ background: "#f8fafc" }}>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} msg={msg} />
            ))}
            {isProcessing && (
              <div className="flex justify-start mb-2">
                <div className="w-8 h-8 rounded-full flex items-center justify-center mr-2 flex-shrink-0 shadow-md text-white"
                  style={{ background: "linear-gradient(135deg,#1f2937,#374151)" }}>
                  <BotIcon />
                </div>
                <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "160ms" }} />
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "320ms" }} />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Suggestion chips — shown only at start */}
          {messages.length <= 2 && !isProcessing && (
            <div className="flex-shrink-0 px-3 py-2.5 flex flex-wrap gap-1.5 border-t border-gray-100 bg-white">
              <div className="w-full text-[10px] text-gray-400 font-medium mb-0.5">দ্রুত জিজ্ঞেস করুন:</div>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => handleSend(s)}
                  className="text-xs px-2.5 py-1 rounded-full border font-medium transition-all duration-200 bg-white text-blue-600 border-blue-200 hover:bg-blue-600 hover:text-white hover:border-blue-600"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input area */}
          <div className="flex-shrink-0 px-3 py-3 bg-white border-t border-gray-100 flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isListening ? "🎙️ বলছেন..." : "যেকোনো প্রশ্ন বা command লিখুন..."}
              rows={1}
              disabled={isProcessing}
              className="flex-1 resize-none rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm text-gray-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all max-h-24 overflow-y-auto disabled:opacity-60 bg-slate-50 focus:bg-white"
            />
            {hasSpeech && (
              <button
                onClick={toggleVoice}
                type="button"
                title={isListening ? "বলা বন্ধ করুন" : "ভয়েস ইনপুট"}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 flex-shrink-0 border ${
                  isListening ? "bg-red-50 border-red-300 animate-pulse" : "bg-gray-50 border-gray-200 hover:bg-gray-100"
                }`}
              >
                <MicIcon active={isListening} />
              </button>
            )}
            <button
              onClick={() => handleSend()}
              disabled={!inputText.trim() || isProcessing}
              className="w-10 h-10 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition-all duration-200 flex-shrink-0 shadow-md hover:shadow-lg"
              style={{ background: "linear-gradient(135deg,#1f2937,#374151)" }}
            >
              <SendIcon />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
