import { Tour } from "./tour";
import type { Metadata } from "next";
import Image from "next/image";
import { SiteHeader, SiteFooter } from "../_components/site-chrome";

const paths = { en: "/nordickeys/", sv: "/nordickeys/sv/", zh: "/nordickeys/zh/" };
type Language = keyof typeof paths;

const copy = {
  en: {
    language: "English",
    title: "NordicKeys for HarmonyOS",
    intro: "Swedish autocorrect uses context to restore å, ä and ö and catches more slips on nearby keys. Tap undo in the suggestion bar to keep your spelling.",
    labels: ["You type", "With autocorrect"],
    tips: [
      ["Your dictionary", "NordicKeys learns frequent words and phrases on this device. With full access enabled, open My dictionary to review, edit or remove learned words."],
      ["Private typing", "Turn on Private typing to pause learning, suggestions and autocorrect."],
      ["Editing gestures", "Hold the spacebar and slide to move the cursor. Swipe left on backspace to delete a word."],
      ["Keyboard options", "Adjust keyboard height and key spacing, add a number row or get English suggestions while typing in Swedish."],
    ],
  },
  sv: {
    language: "Svenska",
    title: "NordicKeys för HarmonyOS",
    intro: "Autokorrigeringen använder sammanhanget för att sätta in å, ä och ö och fångar fler felslag när du råkar trycka på tangenten bredvid. Tryck på ångra i förslagsraden för att behålla din stavning.",
    labels: ["Du skriver", "Efter autokorrigering"],
    tips: [
      ["Din ordlista", "NordicKeys lär sig vanliga ord och fraser på den här enheten. Med full åtkomst kan du öppna din ordlista för att granska, ändra eller ta bort inlärda ord."],
      ["Skriv privat", "Aktivera privat läge för att pausa inlärning, ordförslag och autokorrigering."],
      ["Redigera med gester", "Håll ned mellanslagstangenten och dra för att flytta markören. Svep åt vänster på backstegstangenten för att radera ett ord."],
      ["Anpassa tangentbordet", "Ändra höjden och avståndet mellan tangenterna, lägg till en sifferrad eller få engelska ordförslag när du skriver på svenska."],
    ],
  },
  zh: {
    language: "简体中文",
    title: "NordicKeys 鸿蒙键盘",
    intro: "瑞典语自动更正可根据上下文补全 å、ä、ö，也能更准确地纠正误触相邻按键造成的拼写错误。轻点候选栏中的撤销选项即可保留原来的拼写。",
    labels: ["输入内容", "自动更正后"],
    tips: [
      ["我的词典", "NordicKeys 在本机学习常用词和短语。在完整体验模式下，打开“我的词典”即可查看、编辑或删除已学词汇。"],
      ["隐私输入", "开启隐私输入模式，即可暂停学习、候选词提示和自动更正。"],
      ["手势编辑", "长按空格键并滑动即可移动光标。在退格键上向左滑动即可删除一个单词。"],
      ["自定义键盘", "可调节键盘高度和按键间距，添加数字行，也可在输入瑞典语时获取英语候选词。"],
    ],
  },
};

export function releaseMetadata(lang: Language): Metadata {
  const { title, intro } = copy[lang];
  return {
    title: title + " | JadeCircuit",
    description: intro,
    alternates: { canonical: paths[lang], languages: paths },
    openGraph: { title, description: intro, url: paths[lang], images: ["/app-icons/nordickeys.png"] },
  };
}

export function Release({ lang }: { lang: Language }) {
  const t = copy[lang];
  return (
    <div className="circuit-bg min-h-screen">
      <SiteHeader />
      <main lang={lang} className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 font-medium">
            <Image src="/app-icons/nordickeys.png" alt="" width={52} height={52} className="rounded-xl" />
            HarmonyOS
          </div>
          <nav className="flex gap-5 text-sm">
            {(Object.keys(paths) as Language[]).map((key) => (
              <a key={key} lang={key} hrefLang={key} href={paths[key]} aria-current={key === lang ? "page" : undefined}
                className="text-gray-200 hover:underline aria-[current=page]:text-jade-300 aria-[current=page]:underline underline-offset-4">
                {copy[key].language}
              </a>
            ))}
          </nav>
        </div>
        <Tour lang={lang}>
          <h1 className="font-serif text-5xl tracking-tight text-white sm:text-7xl">NordicKeys</h1>
          <p className="mt-5 text-xl leading-relaxed text-jade-200">
            {lang === "zh" ? "瑞典语、丹麦语、挪威语（书面语）、芬兰语、冰岛语和英语，滑动空格键即可切换。" :
              lang === "sv" ? "Svep på mellanslagstangenten för att växla mellan svenska, danska, norskt bokmål, finska, isländska och engelska." :
              "Swipe the spacebar to switch between Swedish, Danish, Norwegian Bokmål, Finnish, Icelandic and English."}
          </p>
          <p className="mt-4 leading-relaxed text-gray-200">{t.intro}</p>
        </Tour>
        <dl className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-jade-400/20 bg-jade-400/20 sm:grid-cols-2">
          {t.labels.map((label, i) => (
            <div key={label} className="bg-ink-900 p-5 sm:p-7">
              <dt className="text-sm text-gray-300">{label}</dt>
              <dd lang="sv" className="mt-2 text-xl">
                {i === 0 ? "Jag vill garna fika ocksa" : <>Jag vill <strong className="text-jade-300">gärna</strong> fika <strong className="text-jade-300">också</strong></>}
              </dd>
            </div>
          ))}
        </dl>
        <div className="my-10 grid gap-8 sm:grid-cols-2">
          {t.tips.map(([title, body]) => (
            <section key={title}>
              <h2 className="text-xl font-semibold text-white">{title}</h2>
              <p className="mt-2 leading-relaxed text-gray-200">{body}</p>
            </section>
          ))}
        </div>
        <a className="mt-4 inline-block text-jade-300 underline underline-offset-4 hover:text-white"
          href={lang === "zh" ? "/privacy/nordickeys/zh/" : "/privacy/nordickeys/"}
          hrefLang={lang === "zh" ? "zh-CN" : "en"}>
          {lang === "zh" ? "NordicKeys 隐私政策" : lang === "sv" ? "Integritetspolicy för NordicKeys (på engelska)" : "NordicKeys privacy policy"}
        </a>
      </main>
      <SiteFooter />
    </div>
  );
}
