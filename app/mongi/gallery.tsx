"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import styles from "./mongi.module.css";

const captions = [
  ["Today’s games","Hinto","Codeweave","Nixnum","Crossword","CageCalc","My progress","Activity log"],
  ["Today’s games","Shikaku","Codeweave","Nixnum","Crossword","Anagram","My progress","My avatar"],
  ["今日游戏","五字母猜词","彩色连线","数字消除","纵横填字","算术方格","我的进度","活动记录"],
  ["今日游戏","矩形分割","彩色连线","数字消除","纵横填字","字母重组","我的进度","我的形象"]
];

export function Gallery({zh}:{zh:boolean}) {
  const [type,setType]=useState(0);
  const [index,setIndex]=useState(0);
  const dialog=useRef<HTMLDialogElement>(null);
  const names=captions[(zh?2:0)+type];
  const photo=(i:number)=>"/mongi/"+(type?"tablet":"phone")+(i+1)+".webp";
  const move=(by:number)=>setIndex(i=>(i+by+names.length)%names.length);
  return <section className={styles.gallery}>
    <div className={styles.line}>
      <h2>{zh?"游戏画面":"Inside Mongi"}</h2>
      <div className={styles.toggle}>{(zh?["手机","平板"]:["Phone","Tablet"]).map((name,i)=>
        <button key={i} aria-pressed={i===type} onClick={()=>setType(i)}>{name}</button>)}</div>
    </div>
    <div className={type?styles.tablets:styles.phones}>
      {names.map((name,i)=><button key={photo(i)} onClick={()=>{setIndex(i);dialog.current?.showModal()}}>
        <Image src={photo(i)} alt="" width={type?1500:900} height={type?1000:1600}/>
        <span>{name} <span aria-hidden>⤢</span></span>
      </button>)}
    </div>
    <dialog aria-label={zh?"游戏截图":"Game screenshots"} ref={dialog} className={styles.viewer}
      onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}
      onKeyDown={e=>{if(e.key==="ArrowLeft")move(-1); if(e.key==="ArrowRight")move(1)}}>
      <div className={styles.line}>
        <button aria-label={zh?"上一张":"Previous"} onClick={()=>move(-1)}>←</button>
        <span aria-live="polite">{names[index]} · {index+1}/8</span>
        <button aria-label={zh?"下一张":"Next"} onClick={()=>move(1)}>→</button>
        <button aria-label={zh?"关闭":"Close"} onClick={()=>dialog.current?.close()}>×</button>
      </div>
      <Image src={photo(index)} alt={names[index]} width={type?1500:900} height={type?1000:1600} loading="eager"/>
    </dialog>
  </section>
}
