import { SiteHeader, SiteFooter } from "../_components/site-chrome";
import { MongiHero } from "./hero";
import { Gallery } from "./gallery";
import styles from "./mongi.module.css";

export function meta(zh:boolean) {
  const title=zh?"Mongi · 每日 18 道谜题 | JadeCircuit":"Mongi · 18 daily puzzles | JadeCircuit";
  const description=zh?"在手机和平板上挑战文字、数字和色彩谜题。观看游戏视频，下载 iOS、Android 或鸿蒙版 Mongi。":"Explore Mongi’s word, number and color puzzles on phone and tablet. Watch the game in action and get Mongi for iOS, Android or HarmonyOS.";
  const canonical=zh?"/mongi/zh/":"/mongi/";
  return {title,description,alternates:{canonical,languages:{en:"/mongi/","zh-CN":"/mongi/zh/"}},openGraph:{title,description,url:canonical,images:["/mongi/cover.webp"]}};
}

const stores = [
  ["App Store","https://apps.apple.com/us/app/mongi/id6761171386"],
  ["Google Play","https://play.google.com/store/apps/details?id=com.jadecircuit.mongidroid"],
  ["AppGallery","https://appgallery.huawei.com/app/detail?id=com.jadecircuit.mongi"]
];

export function Product({zh}:{zh:boolean}) {
  return <><SiteHeader/><main className="circuit-bg" lang={zh?"zh-CN":"en"}>
    <div className={styles.wrap}>
      <MongiHero zh={zh}/>
      <section className={styles.film} id="film">
        <video src="/mongi/mongi-2.mp4" preload="none" poster="/mongi/cover.webp" controls playsInline aria-label={zh?"Mongi 游戏实录":"Mongi gameplay"} />
        <div>
          <h2>{zh?"先玩哪一局？":"Where will you start?"}</h2>
          {(zh?[
            ["文字","在 Hinto 中试猜一个五字母单词。根据每个字母的颜色调整下一次猜测。"],
            ["数字","在 Nixnum 中划掉多余的数字，让每行每列都达到目标和。"],
            ["色彩","在 Codeweave 中连接相同颜色的端点，别让路线相交。"]
          ]:[
            ["Words","Try a five-letter word in Hinto. Use the color of each letter to plan your next guess."],
            ["Numbers","In Nixnum, cross out numbers until every row and column adds up to its target."],
            ["Colors","Trace a path between each matching pair in Codeweave without crossing another line."]
          ]).map(([label,text])=><p key={label}><strong>{label}</strong> {text}</p>)}
        </div>
      </section>
      <Gallery zh={zh}/>
      <section className={styles.download} id="download">
        <h2>{zh?"今天，从一道谜题开始":"Pick today’s first puzzle"}</h2>
        <p>{zh?"无需注册即可开始游戏。":"Start playing without an account."}</p>
        <div>{stores.map(([name,url])=><a href={url} key={name}>{name} ↗</a>)}</div>
        <a href="https://mongi.app">mongi.app ↗</a> · <a href="/privacy/mongi/">{zh?"隐私政策":"Privacy policy"}</a>
      </section>
    </div>
  </main><SiteFooter/></>;
}
