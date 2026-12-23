import type { Metadata } from "next";
import Image from "next/image";
import { SiteHeader, SiteFooter } from "../_components/site-chrome";

const paths = { en: "/swiftrates/", zh: "/swiftrates/zh/" };
type Language = keyof typeof paths;
const copy = {
  en: {
    title: "What’s new in SwiftRates 2.0",
    intro: "Which exchange offer leaves you with more money? Compare up to three quotes, including fees, for the same amount spent.",
    example: "An offer of 668 CNY for 100 USD plus a 2 USD fee looks better than 662 CNY with no fee. For the same 100 USD spend, the second offer actually gives you 7.10 CNY more.",
    caption: "Two sample quotes side by side on a tablet",
    tips: [
      ["Convert", "Tap the currency next to the amount to change the base. Switch between favourites and the full list, or use saved rates when offline."],
      ["Trends", "Explore seven days to five years or choose your own dates. Breaks in the chart mark missing observations. Share a summary for your amount."],
      ["Travel", "Open More to save a destination, check common prices and split a bill. A 10% tip and 2% card fee bring a $100 bill to $112.20, or $28.05 each for four."],
    ],
    extra: "Home screen and alerts",
    note: "Choose a 2×2, 2×4 or 4×4 widget. Private mode shows unit rates. Alerts check rates on launch and successful refresh. They do not monitor the market in the background.",
    update: "How to update",
    install: "Search for SwiftRates in Huawei AppGallery on your HarmonyOS phone or tablet. When version 2.0.0 is available for your device, tap Update.",
    disclaimer: "The screenshots show examples. Actual rates and charges depend on your provider.",
  },
  zh: {
    title: "SwiftRates 2.0 更新说明",
    intro: "哪份换汇报价更划算？最多可同时比较三份报价，把手续费和佣金都算进去，看看花同样的钱能换到多少。",
    example: "花 100 美元换 668 元人民币，另付 2 美元手续费，和花 100 美元换 662 元人民币、免手续费相比，哪种更划算？按实际汇率折算，每支付 100 美元，第二种反而多得约 7.10 元人民币。",
    caption: "平板上的两份示例报价",
    tips: [
      ["换算", "点按金额旁的币种即可切换基准货币。在收藏和全部货币之间切换，离线时可用已保存的汇率换算。"],
      ["趋势", "查看近 7 天至 5 年的汇率变化，或自选日期。缺失数据的日期不会连线。还可以分享所选金额的换算摘要。"],
      ["旅行", "在“更多”中保存目的地、查看快捷换算表或分账。100 美元的账单加上 10% 小费和 2% 刷卡费，共计 112.20 美元，四人平分每人 28.05 美元。"],
    ],
    extra: "桌面卡片和提醒",
    note: "可选 2×2、2×4 或 4×4 卡片，隐私模式仅显示单位汇率。汇率提醒在启动应用和刷新成功时检查，不在后台持续监测。",
    update: "如何更新",
    install: "在鸿蒙手机或平板上打开华为应用市场，搜索 SwiftRates。设备可获取 2.0.0 版本后，点按“更新”。",
    disclaimer: "截图仅供演示，实际汇率和费用以服务机构为准。",
  },
};
export function releaseMetadata(lang: Language): Metadata {
  const { title, intro: description } = copy[lang];
  return { title, description, alternates: { canonical: paths[lang], languages: { en: paths.en, "zh-CN": paths.zh } },
    openGraph: { title, description, url: paths[lang], images: ["/swiftrates/" + (lang === "en" ? "en-GB" : "zh-CN") + "/tablet.jpg"] } };
}
export function Release({lang}: {lang: Language}) {
  const c = copy[lang];
  const root = "/swiftrates/" + (lang === "en" ? "en-GB" : "zh-CN") + "/";
  const other = lang === "zh" ? "en" : "zh";
  return <>
    <SiteHeader />
    <main lang={lang} className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="flex items-center gap-3">
        <Image src="/app-icons/swiftrates.png" alt="" width={48} height={48} className="rounded-xl" />
        <span className="text-sm font-semibold tracking-wide text-jade-300">SwiftRates · HarmonyOS</span>
        <a className="ml-auto text-jade-300 underline underline-offset-4" href={paths[other]} hrefLang={other}>{lang === "zh" ? "English" : "简体中文"}</a>
      </div>
      <section className="mt-8 grid items-center gap-8 rounded-3xl border border-jade-400/20 bg-ink-800 p-6 md:grid-cols-[1.3fr_1fr] md:p-10">
        <div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white md:text-5xl">{c.title}</h1>
          <p className="mt-6 text-xl leading-relaxed text-jade-100">{c.intro}</p>
          <p className="mt-5 leading-7 text-gray-200">{c.example}</p>
          <a className="mt-7 inline-block rounded-full bg-jade-300 px-5 py-3 font-semibold text-ink-900" href="#update">{c.update} ↓</a>
        </div>
        <a href={root + "tablet.jpg"}><Image src={root + "tablet.jpg"} alt={c.caption} width={1280} height={1920} priority className="mx-auto w-full max-w-xs rounded-2xl" /></a>
      </section>
      <section className="my-12 grid gap-8 sm:grid-cols-3">
        {c.tips.map(([title,text],i) => {
          const src = root + ["01-convert.jpg","02-trends.jpg","04-travel.jpg"][i];
          return <article key={title} className="flex flex-col">
            <h2 className="text-2xl font-semibold text-white">{title}</h2>
            <p className="mb-5 mt-3 flex-1 leading-7 text-gray-200">{text}</p>
            <a href={src}><Image src={src} alt={"SwiftRates · " + title} width={1080} height={1920} className="mx-auto w-full max-w-xs rounded-2xl" /></a>
          </article>;
        })}
      </section>
      <section id="update" className="scroll-mt-24 rounded-2xl border border-jade-400/20 bg-ink-900 p-7">
        <h2 className="text-xl font-semibold text-jade-300">{c.extra}</h2><p className="mt-2 leading-7">{c.note}</p>
        <h2 className="mt-6 text-xl font-semibold text-jade-300">{c.update}</h2><p className="mt-2 leading-7">{c.install}</p>
        <p className="mt-5 text-sm text-gray-300">{c.disclaimer}</p>
        <a className="mt-4 inline-block text-jade-300 underline" href={lang === "zh" ? "/privacy/swiftrates/" : "/privacy/swiftrates/#en"}>{lang === "zh" ? "SwiftRates 隐私政策" : "SwiftRates privacy policy"}</a>
      </section>
    </main>
    <SiteFooter />
  </>;
}
