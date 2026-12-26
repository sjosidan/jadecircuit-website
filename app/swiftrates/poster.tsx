import Image from "next/image";
import DeviceFrame from "../_components/device-frame";
import styles from "./poster.module.css";

export const screens = [
  { file: "01-convert", en: ["Convert", "One amount, many rates"], zh: ["换算", "一个金额，多种货币"] },
  { file: "02-trends", en: ["Trends", "See how rates move"], zh: ["趋势", "看清汇率变化"] },
  { file: "03-compare", en: ["Compare", "What will you get?"], zh: ["比价", "算清实际到账金额"] },
  { file: "04-travel", en: ["Travel", "Split the bill abroad"], zh: ["旅行", "出门在外，轻松分账"] },
];

type Lang = "en" | "zh";
export const screenPath = (lang: Lang, index: number) =>
  `/swiftrates/${lang === "en" ? "en-GB" : "zh-CN"}/${screens[index].file}.jpg`;

export function SwiftPoster({ index, lang }: { index: number; lang: Lang }) {
  const [label, headline] = screens[index][lang];
  return (
    <div className={styles.poster} style={{ backgroundPosition: `${index * 100 / 3}% bottom` }}>
      <Image src="/app-icons/swiftrates.png" width={64} height={64} alt="" className={styles.mark} />
      <span className={styles.label}>{label}</span>
      <span className={styles.headline}>{headline}</span>
      <DeviceFrame className={styles.phone}>
        <Image src={screenPath(lang, index)} width={1080} height={1920} alt={`SwiftRates · ${label}`} />
      </DeviceFrame>
    </div>
  );
}
