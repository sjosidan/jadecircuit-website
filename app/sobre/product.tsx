import Image from "next/image";
import { SiteHeader, SiteFooter } from "../_components/site-chrome";

const intro = [
  "Choose how long you want to take a break from alcohol. Each sober day you confirm adds a detail to your landscape, from the first light on the water to a sky full of balloons.",
  "自己决定多久不喝酒。每确认一天没喝酒，画面里就会多一个细节，从水面的第一缕晨光到漫天的热气球。"
];

export function meta(zh: boolean) {
  return {
    title: zh ? "Sobre · 每一天，添一笔 | JadeCircuit" : "Sobre · One sober day at a time | JadeCircuit",
    description: intro[Number(zh)],
    alternates: { canonical: zh ? "/sobre/zh/" : "/sobre/", languages: { en: "/sobre/", "zh-CN": "/sobre/zh/" } },
    openGraph: { title: "Sobre", description: intro[Number(zh)], images: ["/sobre/cover.jpg"] }
  };
}

const features = [
  ["01-home", "A break on your terms", "Pick your own dates. Follow your progress from the home screen.", "自己定目标", "选择起止日期，在主屏幕上查看进度。"],
  ["02-calendar", "Room for real life", "Write down what happened, even on a difficult night. The next day is still yours.", "如实记录每一天", "哪怕昨晚喝了酒，也可以记下真实的经历。今天依然可以继续。"],
  ["03-stats", "What stayed in your pocket?", "Use your usual drinks and local prices to estimate savings over time.", "省下了多少？", "根据平常的饮用量和当地价格估算节省的开支。"],
  ["04-pause", "A minute to decide", "Take a breathing break or turn to the alcohol-free order you chose before going out.", "给自己一分钟", "跟着节奏呼吸，或者点一杯出门前选好的无酒精饮品。"],
  ["05-gallery", "A gallery of your own", "Collect a scene every 30 details. A drinking day can cost up to five details, but every finished picture stays yours.", "自己的风景画廊", "每集齐 30 个细节就能收藏一幅风景。饮酒当天最多扣除 5 个细节，已经完成的作品会一直保留。"],
  ["07-share", "Share a milestone", "Send a picture of your progress to a friend. Your notes, savings and health readings stay private.", "分享里程碑", "把进度卡片发给朋友。卡片不会显示笔记、节省金额或健康记录。"]
];

export function Product({ zh }: { zh: boolean }) {
  return <>
    <SiteHeader />
    <main lang={zh ? "zh-CN" : "en"} className="circuit-bg">
      <div className="mx-auto max-w-6xl px-6 pb-20">
        <section className="grid items-center gap-10 py-12 md:grid-cols-[1.35fr_1fr] md:py-20">
          <div>
            <div className="flex items-center gap-4">
              <Image src="/app-icons/sobre.png" width={72} height={72} alt="" className="rounded-2xl"/>
              <span className="text-3xl font-semibold">Sobre</span>
              <a className="ml-auto text-sm text-jade-300" href={zh ? "/sobre/" : "/sobre/zh/"}>{zh ? "English" : "中文"}</a>
            </div>
            <h1 className="my-7 font-serif text-5xl leading-tight text-[#fff4da] lg:text-7xl">
              {zh ? "每一天，添一笔。" : <>One sober day.<br/>One new detail.</>}
            </h1>
            <p className="max-w-lg text-xl leading-relaxed">{intro[Number(zh)]}</p>
            <p className="mt-7 text-sm text-jade-300">{zh ? "HarmonyOS 手机版预览 · 英文界面 · 免费 · 无广告" : "HarmonyOS phone preview · Free · No ads · No account"}</p>
            <a href="#gallery" className="mt-8 inline-block rounded-full bg-[#ffd39d] px-6 py-3 font-semibold text-[#113d36]">{zh ? "查看应用截图" : "Explore the screens"} ↓</a>
          </div>
          <figure className="mx-auto w-full max-w-[335px]">
            <video className="aspect-[9/16] w-full rounded-[2rem] shadow-2xl" controls playsInline preload="none" poster="/sobre/cover.jpg" src="/sobre/Sobre.mp4" aria-label={zh ? "Sobre 应用演示" : "Sobre app walkthrough"} />
            <figcaption className="mt-4 text-center text-sm text-gray-300">{zh ? "28 秒无声演示 · 示例数据" : "28-second silent walkthrough · Sample data"}</figcaption>
          </figure>
        </section>
        <section id="gallery" className="grid scroll-mt-20 gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([file, title, text, cn, desc]) => <figure key={file}>
            <a href={"/sobre/"+file+".jpg"}><Image src={"/sobre/"+file+".jpg"} width={1080} height={1920} className="w-full rounded-3xl" alt={zh ? cn : title}/></a>
            <figcaption className="mt-5"><h2 className="text-xl font-semibold text-[#ffdaab]">{zh ? cn : title}</h2><p className="mt-2 leading-relaxed">{zh ? desc : text}</p></figcaption>
          </figure>)}
        </section>
        <p className="mt-16 border-t border-white/20 pt-8 text-gray-300">{zh ? "日记保存在本机。换手机时，可以导出加密备份。Sobre 是个人记录工具，不提供医疗建议。" : "Your journal stays on your device. Move it to a new phone with an encrypted backup. Sobre is a personal tracker and does not provide medical advice."}</p>
        <a className="mt-4 inline-block text-jade-300" href={zh ? "/privacy/sobre/#zh" : "/privacy/sobre/"}>{zh ? "隐私说明" : "Privacy"}</a>
      </div>
    </main>
    <SiteFooter />
  </>;
}
