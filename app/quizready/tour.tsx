"use client";

import Image from "next/image";
import { useState } from "react";
import s from "./quiz.module.css";

const entries = [
  ["Study", "Try a picture round", "Recognize a landmark, a flag or a wild animal? Reveal the answer and mark tricky cards to practice again.", "#a8fc77"],
  ["Track", "Keep the whole season", "Log a scoreboard from a photo, check the results and add team pictures. Follow league standings and revisit your personal stats.", "#ffda83"],
  ["Build", "Put your rounds together", "Start with a ready-made quiz or write your own questions. Mix music, history and picture rounds to suit your crowd.", "#7aebd5"],
  ["Host", "Keep the answers private", "Read from your host screen and open the player board to show the questions. Reveal answers when everyone is ready.", "#ffab80"],
  ["Play", "Take the quiz yourself", "Pick a solo quiz and type your answers or choose from four options. See how many you get right.", "#c9baff"],
];

export function Practice() {
  const [shown, setShown] = useState(false);
  return <div className={s.sample}>
    <div className={s.rings}/>
    <Image className={s.back} width={810} height={1440} src="/quizready/launch/track.webp" alt="Winter Quiz team recap" priority/>
    <button className={s.front} onClick={()=>setShown(!shown)} aria-label={shown ? "Hide answer" : "Reveal answer. What common name is given to this red beetle with black spots?"} aria-expanded={shown}>
      <Image width={810} height={1440} src={shown ? "/quizready/launch/reveal.webp" : "/quizready/launch/study.webp"} alt="" priority/>
      <span>{shown ? "Hide answer ↺" : "Reveal answer"}</span>
    </button>
    <span className="sr-only" aria-live="polite">{shown ? "Ladybird, also called a ladybug. Many ladybirds eat aphids." : ""}</span>
    <svg className={s.spark} viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M50 0Q54 46 100 50Q54 54 50 100Q46 54 0 50Q46 46 50 0"/></svg>
  </div>;
}

export function Tour() {
  const [current, setCurrent] = useState(1);
  const [name, heading, text, color] = entries[current];
  return <div className={s.demo}>
    <div><p className={s.label}>Inside QuizReady</p><h2>Five ways to play.</h2>
      <div className={s.picker} role="group" aria-label="Explore features">{entries.map(([label], i)=>
        <button key={label} aria-pressed={i===current} onClick={()=>setCurrent(i)}>{label}</button>)}</div>
      <div aria-live="polite"><h3>{heading}</h3><p>{text}</p></div>
    </div>
    <div style={{backgroundColor:color}} className={s.stage}>
      <Image width={810} height={1440} src={"/quizready/launch/"+name.toLowerCase()+".webp"} alt={name + " screen in QuizReady"}/>
    </div>
  </div>;
}
