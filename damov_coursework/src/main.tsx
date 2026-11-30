import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { summarize, type Trial } from './statistics'
import './style.css'

const count = 20, windowMs = 1000, key = 'impulse.sessions.v1'
type Result = ReturnType<typeof summarize> & { date: number, duration: number }
type Phase = 'ready' | 'wait' | 'go' | 'stop' | 'done'
function history(): Result[] {
  const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
  if (!Array.isArray(data)) throw Error()
  return data.filter(r => r && Number.isFinite(r.date) && Number.isFinite(r.duration)
    && (r.average === null || Number.isFinite(r.average)) && Number.isInteger(r.falsePresses) && Number.isInteger(r.misses))
}
function time(ms: number) {
  const sec = Math.floor(ms / 1000)
  return [Math.floor(sec / 60), sec % 60].map(n => String(n).padStart(2,'0')).join(':')
}
function App() {
  const [phase, setPhase] = useState<Phase>('ready')
  const [rows, setRows] = useState<Result[]>([])
  const [notice, setNotice] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [stats, setStats] = useState(() => summarize([]))
  const session = useRef({ phase:'ready' as Phase, trials:[] as Trial[], early:0, start:0, onset:0, timer:0, frame:0 })
  const s = session.current
  const active = phase !== 'ready' && phase !== 'done'
  function change(p: Phase) { s.phase = p; setPhase(p) }
  function next() {
    change('wait')
    setAttempt(s.trials.length + 1)
    s.timer = window.setTimeout(() => {
      s.frame = requestAnimationFrame(() => {
        s.onset = performance.now()
        change(Math.random() < 0.6 ? 'go' : 'stop')
        s.timer = window.setTimeout(() => finishTrial(null), windowMs)
      })
    }, 700 + Math.random() * 1300)
  }
  function finishTrial(reaction: number | null) {
    if (s.phase !== 'go' && s.phase !== 'stop') return
    clearTimeout(s.timer)
    s.trials.push({signal:s.phase, reaction})
    const summary = summarize(s.trials,s.early)
    setStats(summary)
    if (s.trials.length < count) { next(); return }
    const duration = performance.now() - s.start
    setElapsed(duration)
    change('done')
    const result = {...summary, duration, date:Date.now()}
    try {
      const saved = [result,...history()]
      localStorage.setItem(key,JSON.stringify(saved))
      setRows(saved)
    } catch { setRows(old => [result,...old]); setNotice('Не удалось сохранить результат в браузере.') }
  }
  function press() {
    if (s.phase === 'wait') { s.early++; setStats(summarize(s.trials,s.early)); return }
    if (s.phase === 'go' || s.phase === 'stop') {
      const delay = performance.now() - s.onset
      finishTrial(delay < windowMs ? delay : null)
    }
  }
  function start() {
    if (active) return
    s.start = performance.now(); s.trials = []; s.early = 0
    setStats(summarize([])); setElapsed(0); next()
  }
  useEffect(() => {
    try { setRows(history()) } catch { setNotice('История браузера недоступна.') }
    return () => { clearTimeout(s.timer); cancelAnimationFrame(s.frame) }
  }, [])
  useEffect(() => {
    if (!active) return
    function keyboard(e: KeyboardEvent) {
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) press() }
    }
    window.addEventListener('keydown',keyboard)
    const clock = window.setInterval(() => setElapsed(performance.now()-s.start),100)
    return () => { window.removeEventListener('keydown',keyboard); clearInterval(clock) }
  }, [active])
  const labels = {ready:'Готовы начать?',wait:'Ждите сигнал',go:'Нажмите!',stop:'Не нажимайте',done:'Сессия завершена'}
  return <><header><div className="bar"><strong><b className="logo">ϟ</b> Импульс</strong><span>Тренажёр реакции</span></div></header>
  <main><div className="intro"><small>КОГНИТИВНАЯ ТРЕНИРОВКА</small><h1>Тренажёр реакции</h1><p>Нажимайте на целевой сигнал и пропускайте запрещающий.</p></div>
  <div className="layout"><section className="panel arena"><div className="strip"><b>Поле тренировки</b><span className="pill">Go / No-Go</span></div>
  <div className="field"><div className={'scope '+phase}><div className="orb">{phase==='go'?'✓':phase==='stop'?'×':phase==='done'?'✓':'ϟ'}</div></div><h2 aria-live="polite">{labels[phase]}</h2>
  {active ? <button onPointerDown={press} onClick={e=>{if(e.detail===0)press()}}>Реагировать <kbd>Пробел</kbd></button> : <button onClick={start}>▶　{phase==='done'?'Начать снова':'Начать сессию'}</button>}</div>
  <div className="foot"><span>Попытка <b>{attempt} / {count}</b></span><progress max={count} value={phase==='done'?count:Math.max(0,attempt-1)}/><span>Время <b>{time(elapsed)}</b></span></div></section>
  <aside><section className="panel"><h3>Правила тренировки</h3><div className="rule"><i className="green">✓</i><div><b>Зелёный сигнал</b><p>Нажмите пробел или кнопку.</p></div></div><div className="rule"><i className="red">×</i><div><b>Красный сигнал</b><p>Дождитесь следующего сигнала.</p></div></div><p className="note">20 попыток · 1 секунда на ответ</p></section>
  <section className="panel"><h3>Статистика сессии</h3>{[['Средняя реакция',stats.average===null?'—':stats.average+' мс'],['Ложные нажатия',stats.falsePresses],['Пропуски',stats.misses]].map(([a,b])=><div className="metric" key={a}><span>{a}</span><b>{b}</b></div>)}</section></aside></div>
  <section className="panel history"><h3>История результатов</h3>{notice && <p role="status">{notice}</p>}{rows.length?<div className="scroll"><table><thead><tr>{['Дата','Время','Средняя реакция','Ложные нажатия','Пропуски'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{new Date(r.date).toLocaleString('ru-RU')}</td><td>{time(r.duration)}</td><td>{r.average===null?'—':r.average+' мс'}</td><td>{r.falsePresses}</td><td>{r.misses}</td></tr>)}</tbody></table></div>:<p>Здесь появятся результаты завершённых сессий.</p>}</section></main></>
}
createRoot(document.getElementById('root')!).render(<App/>)

