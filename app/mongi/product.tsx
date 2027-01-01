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
      <section className={styles.release} id="mongi-2-0-1">
        <div>
          <h2>{zh?"Mongi 2.0.1 更新内容":"What’s new in Mongi 2.0.1"}</h2>
          <a href="https://mongi.app/changelog/#mongi-2-0-1">{zh?"完整更新日志（英文）":"Full release notes"} ↗</a>
        </div>
        <div>
          {(zh?[
            ["点亮 GlowGrid","摆放灯泡，照亮所有空格，别让两盏灯互相照到。GlowGrid 取代了 NumCross，18 款游戏的棋盘也都焕然一新。"],
            ["刷新个人纪录","计分系统 2.0 为每款游戏单独记录最高分和精通等级。完成全部 18 道每日谜题，即可用一张每日冠军卡分享头像、总分和每局得分。"],
            ["解锁新主题","收集庆祝胜利的 Mongi，打扮自己的头像，升级解锁龙之王国、水晶洞窟和星辰之境等主题。"],
            ["每天免费加练三局","从今天已完成的游戏中任选一款继续练习。全程无广告，加练不影响每日得分。"]
          ]:[
            ["Light up GlowGrid","Place bulbs to light every open tile without letting two bulbs shine on each other. GlowGrid replaces NumCross, and all 18 games have redesigned boards."],
            ["Beat your best","Scoring 2.0 tracks personal bests and mastery ranks for each game. Finish all 18 Daily puzzles to share your avatar, total and every score on a Daily Champion card."],
            ["Unlock new themes","Collect victory Mongis, dress up your avatar and level up to explore Dragon Kingdom, Crystal Caverns and Celestial Realm."],
            ["Play three extra rounds","Practice games you’ve finished today. You get three free plays each day, with no ads and no change to your Daily score."]
          ]).map(([label,text])=><p key={label}><strong>{label}</strong> {text}</p>)}
        </div>
      </section>
      <section className={styles.download} id="download">
        <h2>{zh?"今天，从一道谜题开始":"Pick today’s first puzzle"}</h2>
        <p>{zh?"无需注册即可开始游戏。":"Start playing without an account."}</p>
        <div>{stores.map(([name,url])=><a href={url} key={name}>{name} ↗</a>)}</div>
        <a href="https://mongi.app">mongi.app ↗</a> · <a href="/privacy/mongi/">{zh?"隐私政策":"Privacy policy"}</a>
      </section>
    </div>
  </main><SiteFooter/></>;
}
