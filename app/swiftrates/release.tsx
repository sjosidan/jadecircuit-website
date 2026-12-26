import type { Metadata } from "next";
import Image from "next/image";
import DeviceFrame from "../_components/device-frame";
import { SiteHeader, SiteFooter } from "../_components/site-chrome";
import { screenPath, SwiftPoster } from "./poster";

const paths = { en: "/swiftrates/", zh: "/swiftrates/zh/" };
type Language = keyof typeof paths;
const copy = {
  en: {
    title: "SwiftRates · Currency converter for HarmonyOS",
    intro: "Which exchange offer leaves you with more money? Compare up to three quotes, including fees, for the same amount spent.",
    caption: "Two sample quotes side by side on a tablet",
    tips: [
      ["Convert", "Tap the currency next to the amount to change the base. Switch between favourites and the full list, or use saved rates when offline."],
      ["Trends", "Explore seven days to five years or choose your own dates. Breaks in the chart mark missing observations. Share a summary for your amount."],
      ["Compare", "For $100, would you take ¥668 with a $2 fee or ¥662 with no fee? On an equal budget, the second offer gives you ¥7.10 more."],
      ["Travel", "Open More to save a destination, check common prices and split a bill. A 10% tip and 2% card fee bring a $100 bill to $112.20, or $28.05 each for four."],
    ],
    extra: "Home screen and alerts",
    note: "Choose a 2×2, 2×4 or 4×4 widget. Private mode shows unit rates. Alerts check rates on launch and successful refresh. They do not monitor the market in the background.",
    update: "How to update",
    install: "Search for SwiftRates in Huawei AppGallery on your HarmonyOS phone or tablet. Tap Update when a new version is available.",
    disclaimer: "The screenshots show examples. Actual rates and charges depend on your provider.",
  },
  zh: {
    title: "SwiftRates · 鸿蒙多币种换算工具",
    intro: "哪份换汇报价更划算？最多可同时比较三份报价，把手续费和佣金都算进去，看看花同样的钱能换到多少。",
    caption: "平板上的两份示例报价",
    tips: [
      ["换算", "点按金额旁的币种即可切换基准货币。在收藏和全部货币之间切换，离线时可用已保存的汇率换算。"],
      ["趋势", "查看近 7 天至 5 年的汇率变化，或自选日期。缺失数据的日期不会连线。还可以分享所选金额的换算摘要。"],
      ["比价", "100 美元换 668 元人民币，另付 2 美元手续费，还是免手续费换 662 元？按相同预算折算，第二种能多换约 7.10 元。"],
      ["旅行", "在“更多”中保存目的地、查看快捷换算表或分账。100 美元的账单加上 10% 小费和 2% 刷卡费，共计 112.20 美元，四人平分每人 28.05 美元。"],
    ],
    extra: "桌面卡片和提醒",
    note: "可选 2×2、2×4 或 4×4 卡片，隐私模式仅显示单位汇率。汇率提醒在启动应用和刷新成功时检查，不在后台持续监测。",
    update: "如何更新",
    install: "在鸿蒙手机或平板上打开华为应用市场，搜索 SwiftRates。如有新版本，点按“更新”。",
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
    <main lang={lang === "zh" ? "zh-CN" : "en"} className="circuit-bg">
      <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
        <section className="grid items-center gap-10 py-12 md:grid-cols-[1.35fr_1fr] md:py-20">
          <div>
            <div className="flex items-center gap-4">
              <Image src="/app-icons/swiftrates.png" alt="" width={72} height={72} className="rounded-2xl" />
              <span className="text-2xl font-semibold sm:text-3xl">SwiftRates</span>
              <a className="ml-auto text-sm text-jade-300" href={paths[other]} hrefLang={other}>
                {lang === "zh" ? "English" : "简体中文"}
              </a>
            </div>
            <h1 className="my-7 font-serif text-5xl leading-tight text-[#fff4da] lg:text-7xl">
              {lang === "zh" ? <>换汇前，<br />先算清楚。</> : <>Know what<br />you’ll get.</>}
            </h1>
            <p className="max-w-lg text-xl leading-relaxed">{c.intro}</p>
            <p className="mt-6 text-sm text-jade-300">
              {lang === "zh" ? "鸿蒙手机和平板 · 支持中英文" : "HarmonyOS phones and tablets · English and Chinese"}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-5">
              <a href="#gallery" className="rounded-full bg-[#ffd39d] px-6 py-3 font-semibold text-[#113d36]">
                {lang === "zh" ? "查看应用截图" : "Explore the screens"} ↓
              </a>
              <a href="#update" className="text-jade-300 underline underline-offset-4">{c.update}</a>
            </div>
          </div>
          <a href={root + "tablet.jpg"} className="mx-auto w-full max-w-[345px]">
            <DeviceFrame tablet>
              <Image src={root + "tablet.jpg"} alt={c.caption} width={1280} height={1920} priority />
            </DeviceFrame>
          </a>
        </section>
        <section id="gallery" className="mb-14 grid scroll-mt-20 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {c.tips.map(([title, text], i) => (
            <figure key={title} className="mx-auto w-full max-w-sm">
              <a className="block" href={screenPath(lang, i)}>
                <SwiftPoster index={i} lang={lang} />
              </a>
              <figcaption className="mt-5">
                <h2 className="text-xl font-semibold text-[#ffdaab]">{title}</h2>
                <p className="mt-2 leading-relaxed text-gray-200">{text}</p>
              </figcaption>
            </figure>
          ))}
        </section>
        <section id="update" className="scroll-mt-24 rounded-2xl border border-jade-400/20 bg-ink-900 p-7">
          <h2 className="text-xl font-semibold text-jade-300">{c.extra}</h2>
          <p className="mt-2 leading-7">{c.note}</p>
          <h2 className="mt-6 text-xl font-semibold text-jade-300">{c.update}</h2>
          <p className="mt-2 leading-7">{c.install}</p>
          <p className="mt-5 text-sm text-gray-300">{c.disclaimer}</p>
          <a className="mt-4 inline-block text-jade-300 underline" href={lang === "zh" ? "/privacy/swiftrates/" : "/privacy/swiftrates/#en"}>{lang === "zh" ? "SwiftRates 隐私政策" : "SwiftRates privacy policy"}</a>
        </section>
      </div>
    </main>
    <SiteFooter />
  </>;
}
