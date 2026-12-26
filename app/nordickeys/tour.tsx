"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

const names = ["01-swedish", "02-accents", "03-undo", "04-dictionary", "05-languages", "06-numbers", "07-private"];
const labels = {
  en: ["Phone", "Tablet", "28-second keyboard tour", "Swedish keys", "Autocorrect garna to gärna", "Undo a correction", "Learned vocabulary", "Swipe to change layouts", "Optional number row", "Private typing"],
  sv: ["Mobil", "Surfplatta", "Se tangentbordet på 28 sekunder", "Svenska tangenter", "Rätta garna till gärna", "Ångra en rättning", "Inlärda ord", "Svep för att byta layout", "Valfri sifferrad", "Privat läge"],
  zh: ["手机", "平板", "28 秒键盘演示", "瑞典语按键", "将 garna 自动更正为 gärna", "撤销更正", "已学词汇", "滑动切换布局", "可选数字行", "隐私输入"],
};

export function Tour({ lang, children }: { lang: keyof typeof labels; children: ReactNode }) {
  const [device, setDevice] = useState("phone");
  const root = `/nordickeys/${device}/${lang}`;
  const [phone, tablet, title, ...captions] = labels[lang];
  const width = device === "phone" ? 1080 : 1280;

  return (
    <>
      <section className="grid items-center gap-7 py-10 md:grid-cols-[1fr_40%] md:gap-12">
        <div>
          {children}
          <div className="mt-6 inline-flex rounded-full border border-jade-300/30 bg-ink-900 p-1">
            {["phone", "tablet"].map((key, i) => (
              <button key={key} type="button" aria-pressed={device === key} onClick={() => setDevice(key)}
                className="rounded-full px-5 py-2 text-sm font-medium text-gray-200 hover:underline aria-pressed:bg-jade-200 aria-pressed:text-ink-900">
                {[phone, tablet][i]}
              </button>
            ))}
          </div>
        </div>
        <figure className="flex flex-col items-center">
          <video key={root} controls playsInline preload="none" poster={root + "/cover.jpg"} aria-label={title}
            src={root + "/NordicKeys.mp4"} width={width} height={1920}
            className="h-auto max-h-[min(66vh,570px)] w-auto max-w-full rounded-3xl shadow-2xl ring-1 ring-white/20" />
          <figcaption className="mt-3 text-sm text-gray-300">{title}</figcaption>
        </figure>
      </section>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4">
        {names.map((name, i) => (
          <a key={name} href={`${root}/${name}.jpg`} className="cursor-zoom-in overflow-hidden rounded-xl ring-1 ring-white/10 hover:ring-jade-300">
            <Image src={`${root}/${name}.jpg`} width={width} height={1920} alt={captions[i]} className="w-full" />
          </a>
        ))}
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl bg-jade-400/10 px-3 text-center text-jade-200">
          <Image src="/app-icons/nordickeys.png" alt="" width={64} height={64} className="rounded-2xl" />
          <p className="text-sm leading-relaxed sm:text-base">{lang === "zh" ? "在华为应用市场搜索 NordicKeys。" : lang === "sv" ? "Sök efter NordicKeys i Huawei AppGallery." : "Search for NordicKeys in Huawei AppGallery."}</p>
        </div>
      </div>
    </>
  );
}
