#!/usr/bin/env node
/**
 * فحص ما بعد النشر — يتحقق من المسارات الحرجة على الموقع الحي.
 *
 * الاستخدام:
 *   node scripts/verify-critical.mjs                  # يفحص https://modarispro.com
 *   node scripts/verify-critical.mjs http://localhost:3102
 *   node scripts/verify-critical.mjs https://preview.vercel.app
 *
 * يعيد رمز خروج 1 عند أي فشل. لا يحتاج أي أسرار: يقرأ صفحات عامة فقط.
 */

const base = (process.argv[2] || "https://modarispro.com").replace(/\/$/, "");

const results = [];
let failed = 0;

function ok(name, detail = "") {
  results.push(`✅ ${name}${detail ? ` — ${detail}` : ""}`);
}
function bad(name, detail = "") {
  failed += 1;
  results.push(`❌ ${name}${detail ? ` — ${detail}` : ""}`);
}
function warn(name, detail = "") {
  results.push(`⚠️  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function get(path, init = {}) {
  const url = base + path;
  const res = await fetch(url, {
    redirect: "manual",
    headers: { "cache-control": "no-cache", "user-agent": "moudaris-verify/1.0" },
    ...init,
  });
  return { res, url };
}

async function main() {
  console.log(`فحص الموقع: ${base}\n`);

  /* 1) الصفحات العامة الأساسية */
  for (const p of ["/", "/tools", "/resources", "/actualites", "/products", "/login", "/about", "/contact", "/admin/login"]) {
    try {
      const { res } = await get(p);
      if (res.status === 200) ok(`GET ${p}`, "200");
      else bad(`GET ${p}`, `توقّع 200، وصل ${res.status}`);
    } catch (err) {
      bad(`GET ${p}`, `خطأ شبكة: ${String(err).slice(0, 120)}`);
    }
  }

  /* 2) بطاقات الأدوات العامة موجودة */
  try {
    const { res } = await get("/tools");
    const html = await res.text();
    const titles = [...html.matchAll(/<h3 class="text-lg font-extrabold text-text">([^<]*)<\/h3>/g)].map((m) => m[1]);
    const must = ["المذكرة اليومية — الدعم المكثف", "المذكرة اليومية الاحترافية", "مذكرة الأسبوع الكاملة"];
    const missing = must.filter((t) => !titles.includes(t));
    if (missing.length === 0) ok("بطاقات /tools الحرجة", `${titles.length} بطاقة`);
    else bad("بطاقات /tools مفقودة", missing.join(" · "));

    const privateBadges = (html.match(/🔒 خاص/g) || []).length;
    if (privateBadges >= 3) ok("شارات «🔒 خاص»", `${privateBadges}`);
    else bad("شارات «🔒 خاص»", `توقّع 3 على الأقل، وُجد ${privateBadges}`);

    /* 3) حماية الأدوات الخاصة عبر /gate */
    for (const p of ["/tools/daily-memo-explicit", "/tools/timetable-generator", "/tools/week-memo"]) {
      const { res } = await get(p);
      const loc = res.headers.get("location") || "";
      if (res.status === 307 && loc.includes("/gate")) ok(`حماية ${p}`, "307 → /gate");
      else if (res.status === 200) warn(`حماية ${p}`, "مفتوحة! تحقّق من TOOLS_PASSWORD في الإنتاج");
      else bad(`حماية ${p}`, `توقّع 307، وصل ${res.status} (${loc || "بلا توجيه"})`);
    }
  } catch (err) {
    bad("فحص /tools", String(err).slice(0, 120));
  }

  /* 4) CSS: الوضع الداكن + عزل الطباعة */
  try {
    const { res } = await get("/tools");
    const html = await res.text();
    const cssHrefs = [...html.matchAll(/href="(\/_next\/static\/css\/[^"]+\.css)"/g)].map((m) => m[1]);
    if (!cssHrefs.length) {
      warn("CSS", "لم يُعثر على ملفات CSS في HTML");
    } else {
      let all = "";
      for (const href of cssHrefs) {
        const r = await fetch(base + href, { headers: { "user-agent": "moudaris-verify/1.0" } });
        if (r.ok) all += await r.text();
      }
      if (/data-theme=["']?dark/.test(all)) ok("محرّك الوضع الداكن", "موجود في CSS");
      else bad("محرّك الوضع الداكن", "قواعد [data-theme=dark] مفقودة");

      if (/body:has\(\.planner-print-page\)/.test(all)) ok("عزل الطباعة مشروط", "body:has(.planner-print-page)");
      else bad("عزل الطباعة", "القاعدة المشروطة مفقودة — الطباعة قد تُخرج أوراقاً بيضاء");
    }
  } catch (err) {
    bad("فحص CSS", String(err).slice(0, 120));
  }

  /* 5) sitemap وrobots */
  for (const [p, needle] of [
    ["/sitemap.xml", "<urlset"],
    ["/robots.txt", "User-Agent"],
  ]) {
    try {
      const { res } = await get(p);
      const body = await res.text();
      if (res.status === 200 && body.includes(needle)) ok(`GET ${p}`, "200");
      else bad(`GET ${p}`, `الحالة ${res.status} أو المحتوى غير متوقع`);
    } catch (err) {
      bad(`GET ${p}`, String(err).slice(0, 100));
    }
  }

  console.log(results.join("\n"));
  console.log(`\nالنتيجة: ${results.filter((r) => r.startsWith("✅")).length} ناجح · ${failed} فاشل`);
  if (failed > 0) {
    console.error("\nافحص الإخفاقات أعلاه قبل اعتبار النشر سليماً.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("خطأ غير متوقع:", err);
  process.exit(1);
});
