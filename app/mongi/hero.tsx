import Image from "next/image";
import styles from "./mongi.module.css";

export function MongiHero({zh, home=false}:{zh:boolean; home?:boolean}) {
  const Title = home ? "h3" : "h1";
  return <section className={styles.hero}>
    <div className={styles.copy}>
      <div className={styles.label}>
        <span>✦ {zh ? "JadeCircuit 旗舰游戏" : "JadeCircuit flagship"}</span>
        {!home && <a href={zh?"/mongi/":"/mongi/zh/"}>{zh?"English":"中文"}</a>}
      </div>
      <Title>Mongi</Title>
      <p className={styles.hook}>{zh?"每天都有 18 道新谜题。":"18 fresh puzzles a day."}</p>
      <p className={styles.intro}>{zh?"猜一个词，连一条彩色小路，或用数字填满方格。每天还能免费加练三局，挑战今天已完成的游戏。":"Guess a word, connect a maze of colors or make the numbers fit. Come back for three free practice rounds in games you’ve finished today."}</p>
      <div className={styles.actions}>
        <a href={home?(zh?"/mongi/zh/":"/mongi/"):"#download"}>{home?(zh?"探索 Mongi":"Explore Mongi"):(zh?"下载 Mongi":"Get Mongi")} <span aria-hidden>↗</span></a>
        <a href={(home?(zh?"/mongi/zh/":"/mongi/"):"")+"#film"}>▶ {zh?"观看视频":"Watch film"} · 0:29</a>
      </div>
      <p className={styles.platforms}>iOS &nbsp; / &nbsp; Android &nbsp; / &nbsp; {zh?"鸿蒙":"HarmonyOS"} · <a href={(home?(zh?"/mongi/zh/":"/mongi/"):"")+"#mongi-2-0-1"}>{zh?"2.0.1 更新内容":"What’s new in 2.0.1"}</a></p>
    </div>
    <div className={styles.art} aria-hidden>
      {["words","colors","gamer"].map((name,i)=><Image key={name} src={"/mongi/"+name+".webp"} width={i===2?560:430} height={i===2?560:934} alt="" priority={!home}/>)}
      <span>✦</span><span>✦</span><span>✦</span>
    </div>
  </section>
}
