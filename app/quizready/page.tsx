import type { Metadata } from "next";
import Image from "next/image";
import { Practice, Tour } from "./tour";
import s from "./quiz.module.css";

const title = "QuizReady — Your pub quiz companion";
const description = "Practice picture rounds, build and host quizzes, and keep a season of scores, photos and team memories in Quiz Life.";
const images = ["/quizready/launch/social.jpg"];
export const metadata: Metadata = {
  title, description, alternates: { canonical: "/quizready/" },
  openGraph: { title, description, url: "/quizready/", images },
  twitter: { card: "summary_large_image", title, description, images },
  icons: { icon: "/quizready/launch/icon.png" },
};

export default function QuizReady() {
  return <main className={s.page} id="top">
    <section className={s.hero}>
      <header className={s.wrap}>
        <a href="#top" className={s.brand}><Image src="/quizready/launch/icon.png" alt="" height={44} width={44}/>QuizReady</a>
        <nav aria-label="QuizReady"><a href="#tour">Features</a><a href="#film">Film</a><a href="#help">Support</a></nav>
      </header>
      <div className={s.wrap + " " + s.lead}>
        <div className={s.intro}>
          <p className={s.label}>A pub quiz companion</p>
          <h1>Get ready for<br/><em>quiz night.</em></h1>
          <p>Practice a picture round on the way to the pub. Host the next one yourself. Keep the scores and photos long after the last question.</p>
          <div className={s.actions}><a href="#film"><span aria-hidden="true">▶</span> Watch the film · 24s</a><a href="#tour">Explore the app ↓</a></div>
          <small>Coming to HarmonyOS · Free · No account needed</small>
        </div>
        <Practice/>
      </div>
    </section>
    <section id="tour" className={s.tour}><div className={s.wrap}><Tour/></div></section>
    <section id="film" className={s.wrap + " " + s.film}>
      <div><p className={s.label}>The 24-second tour</p><h2>From the first clue to the final score.</h2>
      <p>See a picture question come to life, revisit a team win and switch from the host’s answers to the player board.</p></div>
      <video controls playsInline preload="none" poster="/quizready/launch/poster.webp" aria-label="QuizReady feature tour with music and on-screen text" width="1600" height="1200">
        <source src="/quizready/launch/quizready.mp4" type="video/mp4"/>
        <track kind="captions" src="/quizready/launch/en.vtt" srcLang="en" label="English"/>
      </video>
    </section>
    <section id="help" className={s.help}><div className={s.wrap}>
      <div><p className={s.label}>Help & feedback</p><h2>Any questions?</h2><a href="mailto:hello@jadecircuit.com">hello@jadecircuit.com ↗</a></div>
      <div>
        <details><summary>Can I play without internet?</summary><p>Yes. Start with 200 cards, including 100 picture questions. Download the optional full library while online to use more topics offline.</p></details>
        <details><summary>How do I keep my quiz nights safe?</summary><p>Quiz Life history lives on your device. Use the backup option in Settings and keep a copy somewhere safe before replacing your phone or uninstalling the app.</p></details>
        <details><summary>How can I report a problem?</summary><p>Open Settings → Help &amp; feedback → Send feedback. Describe what happened and attach up to three screenshots if useful. Include an email if you’d like a reply.</p></details>
        <details><summary>Can I play along while hosting?</summary><p>Host view shows answers. For a surprise, choose Play solo. When you host for friends, use Player view to show the questions and control which answers are visible.</p></details>
      </div>
    </div></section>
    <footer className={s.wrap}><a href="/">Jade Circuit OÜ</a><a href="/privacy/quizready/">Privacy policy</a><a href="#top">Back to top ↑</a></footer>
  </main>;
}
