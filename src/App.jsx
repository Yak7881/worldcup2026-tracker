import React, { useState, useEffect, useMemo, useRef } from "react";

/**
 * ============================================================================
 *  SUIVI COUPE DU MONDE FIFA 2026  —  « Matchday »
 * ============================================================================
 *  Projet ENSITECH / M1-DI.
 *
 *  ARCHITECTURE (séparation logique métier / affichage) :
 *    1. DONNÉES & MODÈLE   : équipes, groupes, stades, génération des matchs
 *    2. COUCHE SERVICE      : `worldCupApi` — simule une API REST (latence/erreur)
 *    3. MOTEUR TEMPS RÉEL   : `useLiveScores` — flux live (minute + buts)
 *    4. AFFICHAGE           : composants React purs (Hero, Ticker, Bracket…)
 *
 *  Pour brancher un vrai backend : remplacer le corps de `worldCupApi.getMatches`.
 * ============================================================================
 */

/* ============================ 1. DONNÉES & MODÈLE ========================== */

const TEAMS = {
  MEX:{n:"Mexique",f:"🇲🇽"}, KOR:{n:"Corée du Sud",f:"🇰🇷"}, RSA:{n:"Afrique du Sud",f:"🇿🇦"}, CZE:{n:"Tchéquie",f:"🇨🇿"},
  CAN:{n:"Canada",f:"🇨🇦"}, BIH:{n:"Bosnie-Herz.",f:"🇧🇦"}, QAT:{n:"Qatar",f:"🇶🇦"}, SUI:{n:"Suisse",f:"🇨🇭"},
  BRA:{n:"Brésil",f:"🇧🇷"}, MAR:{n:"Maroc",f:"🇲🇦"}, HAI:{n:"Haïti",f:"🇭🇹"}, SCO:{n:"Écosse",f:"🏴󠁧󠁢󠁳󠁣󠁴󠁿"},
  USA:{n:"États-Unis",f:"🇺🇸"}, AUS:{n:"Australie",f:"🇦🇺"}, PAR:{n:"Paraguay",f:"🇵🇾"}, TUR:{n:"Türkiye",f:"🇹🇷"},
  GER:{n:"Allemagne",f:"🇩🇪"}, CIV:{n:"Côte d'Ivoire",f:"🇨🇮"}, CUW:{n:"Curaçao",f:"🇨🇼"}, NOR:{n:"Norvège",f:"🇳🇴"},
  NED:{n:"Pays-Bas",f:"🇳🇱"}, JPN:{n:"Japon",f:"🇯🇵"}, SEN:{n:"Sénégal",f:"🇸🇳"}, PAN:{n:"Panama",f:"🇵🇦"},
  ARG:{n:"Argentine",f:"🇦🇷"}, CRO:{n:"Croatie",f:"🇭🇷"}, EGY:{n:"Égypte",f:"🇪🇬"}, NZL:{n:"Nouvelle-Zélande",f:"🇳🇿"},
  ESP:{n:"Espagne",f:"🇪🇸"}, URU:{n:"Uruguay",f:"🇺🇾"}, GHA:{n:"Ghana",f:"🇬🇭"}, UZB:{n:"Ouzbékistan",f:"🇺🇿"},
  FRA:{n:"France",f:"🇫🇷"}, COL:{n:"Colombie",f:"🇨🇴"}, IRN:{n:"Iran",f:"🇮🇷"}, SWE:{n:"Suède",f:"🇸🇪"},
  ENG:{n:"Angleterre",f:"🏴󠁧󠁢󠁥󠁮󠁧󠁿"}, ECU:{n:"Équateur",f:"🇪🇨"}, TUN:{n:"Tunisie",f:"🇹🇳"}, KSA:{n:"Arabie S.",f:"🇸🇦"},
  POR:{n:"Portugal",f:"🇵🇹"}, ALG:{n:"Algérie",f:"🇩🇿"}, JOR:{n:"Jordanie",f:"🇯🇴"}, CPV:{n:"Cap-Vert",f:"🇨🇻"},
  BEL:{n:"Belgique",f:"🇧🇪"}, COD:{n:"RD Congo",f:"🇨🇩"}, IRQ:{n:"Irak",f:"🇮🇶"}, AUT:{n:"Autriche",f:"🇦🇹"},
};
const CODE = Object.fromEntries(Object.keys(TEAMS).map((k)=>[k,k]));

const GROUPS = {
  A:["MEX","KOR","RSA","CZE"], B:["CAN","BIH","QAT","SUI"], C:["BRA","MAR","HAI","SCO"],
  D:["USA","AUS","PAR","TUR"], E:["GER","CIV","CUW","NOR"], F:["NED","JPN","SEN","PAN"],
  G:["ARG","CRO","EGY","NZL"], H:["ESP","URU","GHA","UZB"], I:["FRA","COL","IRN","SWE"],
  J:["ENG","ECU","TUN","KSA"], K:["POR","ALG","JOR","CPV"], L:["BEL","COD","IRQ","AUT"],
};
const STADIUMS = [
  ["Estadio Azteca","Mexico"], ["MetLife Stadium","New York/NJ"], ["SoFi Stadium","Los Angeles"],
  ["AT&T Stadium","Dallas"], ["Mercedes-Benz Stadium","Atlanta"], ["Hard Rock Stadium","Miami"],
  ["NRG Stadium","Houston"], ["Lincoln Financial Field","Philadelphie"], ["Gillette Stadium","Boston"],
  ["Lumen Field","Seattle"], ["Levi's Stadium","San Francisco"], ["Arrowhead Stadium","Kansas City"],
  ["BC Place","Vancouver"], ["BMO Field","Toronto"], ["Estadio Akron","Guadalajara"], ["Estadio BBVA","Monterrey"],
];
const PHASES = [
  { id:"groups", label:"Groupes",        short:"Groupes" },
  { id:"r32",    label:"16es de finale", short:"16es" },
  { id:"r16",    label:"8es de finale",  short:"8es" },
  { id:"qf",     label:"Quarts",         short:"Quarts" },
  { id:"sf",     label:"Demi-finales",   short:"Demies" },
  { id:"third",  label:"Petite finale",  short:"3e place" },
  { id:"final",  label:"Finale",         short:"Finale" },
];
const KO_ORDER = ["r32","r16","qf","sf","final"];

function seeded(seed){ let s=seed%2147483647; if(s<=0)s+=2147483646; return ()=> (s=(s*16807)%2147483647)/2147483647; }
const RR=[[[0,1],[2,3]],[[0,2],[3,1]],[[3,0],[1,2]]];

function buildGroupMatches(){
  const matches=[]; let si=0;
  Object.entries(GROUPS).forEach(([g,teams],gi)=>{
    RR.forEach((day,di)=>{
      day.forEach(([hi,ai])=>{
        const date=new Date(2026,5,11+gi+di*4,18,0);
        const [stadium,city]=STADIUMS[si++%STADIUMS.length];
        matches.push({ id:`G${g}-${di+1}-${hi}${ai}`, phase:"groups", group:g, matchday:di+1,
          home:teams[hi], away:teams[ai], datetime:date.toISOString(), stadium, city,
          status:"scheduled", homeScore:null, awayScore:null, minute:null });
      });
    });
  });
  return matches;
}
function seedResults(matches){
  const rnd=seeded(2026); const played=["A","B","C","D"];
  matches.forEach((m)=>{
    if(m.phase!=="groups") return;
    if(m.matchday===1 && played.includes(m.group)){
      const hs=Math.floor(rnd()*4), as=Math.floor(rnd()*3);
      const live=(m.group==="C"&&m.id.includes("BRA"))||(m.group==="D"&&m.id.includes("USA"));
      if(live){ m.status="live"; m.minute=m.group==="C"?57:34; m.homeScore=1; m.awayScore=m.group==="C"?0:1; }
      else{ m.status="finished"; m.homeScore=hs; m.awayScore=as; m.minute=90; }
    }
  });
  const open=matches.find((m)=>m.id==="GA-1-02");
  if(open){ open.status="finished"; open.homeScore=2; open.awayScore=0; open.minute=90; }
  return matches;
}
function buildKnockout(){
  const ko=[]; const G=Object.keys(GROUPS);
  const mk=(phase,n,lh,la,off,st)=>ko.push({ id:`${phase}-${n}`, phase, n, matchday:null,
    home:null, away:null, placeholderHome:lh, placeholderAway:la,
    datetime:new Date(2026,5,28+off,18,0).toISOString(),
    stadium:STADIUMS[st%STADIUMS.length][0], city:STADIUMS[st%STADIUMS.length][1],
    status:"scheduled", homeScore:null, awayScore:null, minute:null });
  for(let i=0;i<16;i++) mk("r32",i+1,`1er Gr. ${G[i%12]}`, i%2?`2e Gr. ${G[(i+3)%12]}`:`3e (rep.)`, Math.floor(i/2), i);
  for(let i=0;i<8;i++)  mk("r16",i+1,`Vainq. 16e #${i*2+1}`,`Vainq. 16e #${i*2+2}`,8+i,i);
  for(let i=0;i<4;i++)  mk("qf", i+1,`Vainq. 8e #${i*2+1}`, `Vainq. 8e #${i*2+2}`, 16+i,i+4);
  for(let i=0;i<2;i++)  mk("sf", i+1,`Vainq. Quart #${i*2+1}`,`Vainq. Quart #${i*2+2}`,21+i,i+8);
  mk("third",1,"Perdant Demi #1","Perdant Demi #2",24,10);
  mk("final",1,"Vainq. Demi #1","Vainq. Demi #2",25,1);
  return ko;
}
const ALL_MATCHES=[...seedResults(buildGroupMatches()),...buildKnockout()];

/* ========================== 2. COUCHE SERVICE (API) ======================= */
const worldCupApi = {
  getMatches({delay=700,failRate=0}={}){
    return new Promise((resolve,reject)=>{
      setTimeout(()=>{
        if(Math.random()<failRate) reject(new Error("Service indisponible (503)"));
        else resolve(JSON.parse(JSON.stringify(ALL_MATCHES)));
      },delay);
    });
  },
};

/* ========================= 3. MOTEUR TEMPS RÉEL =========================== */
function useLiveScores(initial){
  const [matches,setMatches]=useState(initial||[]);
  const [updatedAt,setUpdatedAt]=useState(null);
  const ref=useRef(null);
  useEffect(()=>{ setMatches(initial||[]); },[initial]);
  useEffect(()=>{
    if(!matches.length) return;
    ref.current=setInterval(()=>{
      setMatches((prev)=>{
        let changed=false;
        const next=prev.map((m)=>{
          if(m.status!=="live") return m;
          changed=true;
          const minute=Math.min(90,(m.minute||0)+1);
          let {homeScore,awayScore}=m;
          if(Math.random()<0.06) Math.random()<0.5?homeScore++:awayScore++;
          return {...m,minute,homeScore,awayScore,status:minute>=90?"finished":"live"};
        });
        if(changed) setUpdatedAt(new Date());
        return changed?next:prev;
      });
    },4000);
    return ()=>clearInterval(ref.current);
  },[matches.length]);
  return {matches,updatedAt};
}

/* ============================ UTILITAIRES ================================= */
function computeStandings(matches,groupId){
  const rows={}; GROUPS[groupId].forEach((t)=>{ rows[t]={team:t,P:0,W:0,D:0,L:0,GF:0,GA:0,Pts:0}; });
  matches.filter((m)=>m.phase==="groups"&&m.group===groupId&&m.status!=="scheduled").forEach((m)=>{
    const h=rows[m.home],a=rows[m.away];
    h.P++;a.P++;h.GF+=m.homeScore;h.GA+=m.awayScore;a.GF+=m.awayScore;a.GA+=m.homeScore;
    if(m.homeScore>m.awayScore){h.W++;a.L++;h.Pts+=3;}
    else if(m.homeScore<m.awayScore){a.W++;h.L++;a.Pts+=3;}
    else{h.D++;a.D++;h.Pts++;a.Pts++;}
  });
  return Object.values(rows).sort((x,y)=> y.Pts-x.Pts || (y.GF-y.GA)-(x.GF-x.GA) || y.GF-x.GF);
}
const fmtDate=(iso)=>new Date(iso).toLocaleDateString("fr-FR",{day:"2-digit",month:"short"});
const fmtTime=(iso)=>new Date(iso).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});

/* ============================ 4. AFFICHAGE =============================== */

function Status({m}){
  if(m.status==="live") return <span className="b b-live"><i className="d"/>{m.minute}′</span>;
  if(m.status==="finished") return <span className="b b-fin">FIN</span>;
  return <span className="b b-soon">{fmtTime(m.datetime)}</span>;
}

// Bandeau de scores défilant (effet plateau TV)
function Ticker({matches}){
  const items=useMemo(()=>matches
    .filter((m)=>m.status==="live"||m.status==="finished")
    .map((m)=>({...m})).slice(0,40),[matches]);
  if(!items.length) return null;
  const row=(arr,k)=>arr.map((m,i)=>(
    <span className="tk-item" key={k+i}>
      {m.status==="live"&&<i className="tk-live"/>}
      <b>{CODE[m.home]}</b><em>{m.homeScore}-{m.awayScore}</em><b>{CODE[m.away]}</b>
    </span>
  ));
  return (
    <div className="ticker"><div className="tk-track">{row(items,"a")}{row(items,"b")}</div></div>
  );
}

// Élément signature : le match vedette, en grand, façon habillage TV
function Hero({featured,onOpen}){
  if(!featured) return null;
  const m=featured, live=m.status==="live", done=m.status==="finished";
  const th=m.home?TEAMS[m.home]:null, ta=m.away?TEAMS[m.away]:null;
  return (
    <button className={`hero ${live?"hero-live":""}`} onClick={()=>onOpen(m)}>
      <div className="hero-lines"/>
      <div className="hero-tag">
        {live? <span className="ht ht-live"><i className="d"/>EN DIRECT · {m.minute}′</span>
             : done? <span className="ht ht-fin">TERMINÉ</span>
                   : <span className="ht ht-soon">À VENIR · {fmtDate(m.datetime)} {fmtTime(m.datetime)}</span>}
        <span className="ht-phase">{PHASES.find((p)=>p.id===m.phase)?.label}{m.group?` · Groupe ${m.group}`:""}</span>
      </div>
      <div className="hero-grid">
        <div className="hero-team">
          <span className="hero-flag">{th?th.f:"⚽"}</span>
          <span className="hero-code">{th?CODE[m.home]:"?"}</span>
          <span className="hero-name">{th?th.n:m.placeholderHome}</span>
        </div>
        <div className="hero-mid">
          {m.status==="scheduled"
            ? <span className="hero-vs">VS</span>
            : <span className="hero-score">{m.homeScore}<i>:</i>{m.awayScore}</span>}
          <span className="hero-stad">{m.stadium}</span>
        </div>
        <div className="hero-team">
          <span className="hero-flag">{ta?ta.f:"⚽"}</span>
          <span className="hero-code">{ta?CODE[m.away]:"?"}</span>
          <span className="hero-name">{ta?ta.n:m.placeholderAway}</span>
        </div>
      </div>
    </button>
  );
}

function Card({m,onOpen}){
  const done=m.status==="finished";
  const hw=done&&m.homeScore>m.awayScore, aw=done&&m.awayScore>m.homeScore;
  const T=(id,ph,win)=>{
    const t=id?TEAMS[id]:null;
    return (
      <div className={`row ${win?"win":""}`}>
        <span className="flag">{t?t.f:"⚽"}</span>
        <span className="name">{t?t.n:ph}</span>
        <span className="sc">{m.status==="scheduled"?"":(id===m.home?m.homeScore:m.awayScore)}</span>
      </div>
    );
  };
  return (
    <button className={`card ${m.status==="live"?"card-live":""}`} onClick={()=>onOpen(m)}>
      <div className="card-h"><span className="meta">{fmtDate(m.datetime)}</span><Status m={m}/></div>
      {T(m.home,m.placeholderHome,hw)}
      {T(m.away,m.placeholderAway,aw)}
      <div className="card-f">{m.stadium} · {m.city}{m.group?` · Gr. ${m.group}`:""}</div>
    </button>
  );
}

function Standings({matches,groupId}){
  const rows=computeStandings(matches,groupId);
  return (
    <div className="stand">
      <div className="stand-h"><span>Groupe {groupId}</span>
        <span className="cols"><b>J</b><b>G</b><b>N</b><b>P</b><b>±</b><b>Pts</b></span></div>
      {rows.map((r,i)=>(
        <div key={r.team} className={`stand-r ${i<2?"qual":i===2?"maybe":""}`}>
          <span className="pos">{i+1}</span><span className="flag">{TEAMS[r.team].f}</span>
          <span className="name">{TEAMS[r.team].n}</span>
          <span className="cols"><b>{r.P}</b><b>{r.W}</b><b>{r.D}</b><b>{r.L}</b>
            <b>{r.GF-r.GA>0?"+":""}{r.GF-r.GA}</b><b className="pts">{r.Pts}</b></span>
        </div>
      ))}
      <div className="key"><span><i className="kq"/>Qualifié</span><span><i className="km"/>3e repêchable</span></div>
    </div>
  );
}

// Tableau final (bracket) — la pièce maîtresse pour la soutenance
function Bracket({matches,onOpen}){
  const byPhase=(p)=>matches.filter((m)=>m.phase===p).sort((a,b)=>a.n-b.n);
  const finalM=byPhase("final")[0], thirdM=byPhase("third")[0];
  const mini=(m)=>{
    const th=m.home?TEAMS[m.home]:null, ta=m.away?TEAMS[m.away]:null;
    return (
      <button className="bm" key={m.id} onClick={()=>onOpen(m)}>
        <span className="bm-t"><b>{th?th.f:"⚪"}</b>{th?CODE[m.home]:m.placeholderHome}
          <em>{m.status==="scheduled"?"":m.homeScore}</em></span>
        <span className="bm-t"><b>{ta?ta.f:"⚪"}</b>{ta?CODE[m.away]:m.placeholderAway}
          <em>{m.status==="scheduled"?"":m.awayScore}</em></span>
      </button>
    );
  };
  const col=(p,title)=>(
    <div className="bcol" key={p}><div className="bcol-h">{title}</div>{byPhase(p).map(mini)}</div>
  );
  return (
    <div className="bracket-wrap">
      <div className="bracket">
        {col("r32","16es")}{col("r16","8es")}{col("qf","Quarts")}{col("sf","Demies")}
        <div className="bcol bcol-final">
          <div className="bcol-h gold">🏆 Finale</div>
          {finalM&&mini(finalM)}
          <div className="bcol-h" style={{marginTop:18}}>Petite finale</div>
          {thirdM&&mini(thirdM)}
        </div>
      </div>
    </div>
  );
}

/* ===========================================================================
 * 6. MINI-JEU — Quiz Coupe du Monde 2026
 * ===========================================================================
 *  Questions générées à partir des VRAIES données de l'application
 *  (équipes, groupes, stades) — pas de contenu codé en dur déconnecté
 *  du reste de l'app, même logique de cohérence que le tableau de bord.
 * =========================================================================== */
function seededShuffle(arr, seed) {
  const rnd = seeded(seed);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildQuiz(matches, seed) {
  const rnd = seeded(seed);
  const allCodes = Object.keys(TEAMS);
  const groupKeys = Object.keys(GROUPS);
  const questions = [];

  // Q1 : dans quel groupe joue l'équipe X ?
  {
    const code = allCodes[Math.floor(rnd() * allCodes.length)];
    const correctGroup = Object.entries(GROUPS).find(([, teams]) => teams.includes(code))[0];
    const distractors = seededShuffle(groupKeys.filter((g) => g !== correctGroup), seed + 1).slice(0, 3);
    questions.push({
      q: `Dans quel groupe joue ${TEAMS[code].n} ${TEAMS[code].f} ?`,
      options: seededShuffle([correctGroup, ...distractors], seed + 2).map((g) => `Groupe ${g}`),
      answer: `Groupe ${correctGroup}`,
    });
  }
  // Q2 : combien d'équipes participent à la Coupe du Monde 2026 ?
  questions.push({
    q: "Combien d'équipes participent à la Coupe du Monde FIFA 2026 ?",
    options: seededShuffle(["32", "48", "24", "40"], seed + 3),
    answer: "48",
  });
  // Q3 : pays organisateurs
  questions.push({
    q: "Quels pays organisent la Coupe du Monde 2026 ?",
    options: seededShuffle(["USA, Canada, Mexique", "France, Espagne, Portugal", "Qatar, Arabie Saoudite, EAU", "Brésil, Argentine, Uruguay"], seed + 4),
    answer: "USA, Canada, Mexique",
  });
  // Q4 : deux équipes du même groupe ?
  {
    const g = groupKeys[Math.floor(rnd() * groupKeys.length)];
    const [t1, t2] = GROUPS[g];
    const otherCode = seededShuffle(allCodes.filter((c) => !GROUPS[g].includes(c)), seed + 5)[0];
    const correct = TEAMS[t2].n;
    const opts = seededShuffle([TEAMS[t2].n, TEAMS[otherCode].n, TEAMS[seededShuffle(allCodes, seed + 6)[0]].n, TEAMS[seededShuffle(allCodes, seed + 7)[1]].n], seed + 8);
    questions.push({
      q: `Quelle équipe partage le groupe ${g} avec ${TEAMS[t1].n} ?`,
      options: [...new Set(opts)].slice(0, 4),
      answer: correct,
    });
  }
  // Q5 : nombre de phases / matchs de groupe
  questions.push({
    q: "Combien de matchs sont joués lors de la phase de groupes (12 groupes de 4) ?",
    options: seededShuffle(["48", "72", "64", "36"], seed + 9),
    answer: "72",
  });
  // Q6 : à partir des vrais matchs déjà "joués" dans les données
  {
    const played = matches.find((m) => m.id === "GA-1-02"); // Mexique 2-0 Afrique du Sud
    if (played) {
      questions.push({
        q: `Quel a été le score du match d'ouverture ${TEAMS[played.home].n} – ${TEAMS[played.away].n} ?`,
        options: seededShuffle(["2-0", "1-0", "1-1", "3-1"], seed + 10),
        answer: "2-0",
      });
    }
  }
  // Q7 : stade
  questions.push({
    q: "Quel stade accueille traditionnellement la finale dans cette application (MetLife Stadium) ?",
    options: seededShuffle(["New York / New Jersey", "Los Angeles", "Mexico", "Toronto"], seed + 11),
    answer: "New York / New Jersey",
  });

  return seededShuffle(questions, seed + 99).slice(0, 6);
}

function Quiz({ matches }) {
  const [seed] = useState(() => Math.floor(Math.random() * 100000));
  const quiz = useMemo(() => buildQuiz(matches, seed), [matches, seed]);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const current = quiz[step];

  function choose(opt) {
    if (picked) return;
    setPicked(opt);
    if (opt === current.answer) setScore((s) => s + 1);
    setTimeout(() => {
      if (step + 1 < quiz.length) { setStep((s) => s + 1); setPicked(null); }
      else setDone(true);
    }, 950);
  }

  function restart() {
    setStep(0); setPicked(null); setScore(0); setDone(false);
    window.location.hash = String(Math.random()); // force re-seed via key change below
  }

  if (!quiz.length) return <div className="state">Pas assez de données pour générer le quiz.</div>;

  if (done) {
    const pct = Math.round((score / quiz.length) * 100);
    const tier = pct >= 80 ? "Expert FIFA 2026 🏆" : pct >= 50 ? "Bon supporter ⚽" : "À réviser 📚";
    return (
      <div className="quiz-wrap">
        <div className="quiz-result">
          <div className="qr-ring" style={{ "--pct": pct }}>
            <span>{score}<small>/{quiz.length}</small></span>
          </div>
          <h3>{tier}</h3>
          <p>Tu as obtenu {pct}% de bonnes réponses sur ce quiz généré à partir des données réelles de l'application.</p>
          <button className="retry" onClick={restart}>Rejouer avec de nouvelles questions</button>
        </div>
      </div>
    );
  }

  return (
    <div className="quiz-wrap">
      <div className="quiz-top">
        <span className="quiz-prog">Question {step + 1} / {quiz.length}</span>
        <span className="quiz-score">Score : {score}</span>
      </div>
      <div className="quiz-bar"><div className="quiz-bar-fill" style={{ width: `${(step / quiz.length) * 100}%` }} /></div>
      <h3 className="quiz-q">{current.q}</h3>
      <div className="quiz-opts">
        {current.options.map((opt) => {
          let cls = "quiz-opt";
          if (picked) {
            if (opt === current.answer) cls += " correct";
            else if (opt === picked) cls += " wrong";
          }
          return (
            <button key={opt} className={cls} onClick={() => choose(opt)} disabled={!!picked}>
              {opt}
              {picked && opt === current.answer && <span className="qo-icon">✓</span>}
              {picked && opt === picked && opt !== current.answer && <span className="qo-icon">✕</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Detail({m,onClose}){
  const live=m.status==="live";
  const th=m.home?TEAMS[m.home]:null, ta=m.away?TEAMS[m.away]:null;
  return (
    <div className="ov" onClick={onClose}>
      <div className="dt" onClick={(e)=>e.stopPropagation()}>
        <button className="x" onClick={onClose}>✕</button>
        <div className="dt-ph">{PHASES.find((p)=>p.id===m.phase)?.label}{m.group?` · Groupe ${m.group}`:""}</div>
        <div className="dt-score">
          <div className="dt-team"><span className="dt-flag">{th?th.f:"⚽"}</span><span>{th?th.n:m.placeholderHome}</span></div>
          <div className="dt-mid">
            {m.status==="scheduled"?<span className="dt-vs">{fmtTime(m.datetime)}</span>
              :<span className="dt-num">{m.homeScore}<i>:</i>{m.awayScore}</span>}
            <Status m={m}/>
          </div>
          <div className="dt-team"><span className="dt-flag">{ta?ta.f:"⚽"}</span><span>{ta?ta.n:m.placeholderAway}</span></div>
        </div>
        <dl className="dt-info">
          <div><dt>Date</dt><dd>{new Date(m.datetime).toLocaleDateString("fr-FR",{weekday:"long",day:"2-digit",month:"long"})}</dd></div>
          <div><dt>Coup d'envoi</dt><dd>{fmtTime(m.datetime)}</dd></div>
          <div><dt>Stade</dt><dd>{m.stadium}</dd></div>
          <div><dt>Ville</dt><dd>{m.city}</dd></div>
          <div><dt>Statut</dt><dd>{live?`En cours — ${m.minute}′`:m.status==="finished"?"Terminé":"Programmé"}</dd></div>
        </dl>
        {live&&<div className="dt-live">⚡ Score mis à jour automatiquement</div>}
      </div>
    </div>
  );
}

/* ===========================================================================
 * 5. ASSISTANT IA — couche service simulée (même principe que worldCupApi)
 * ===========================================================================
 *  En production, cette fonction appellerait une vraie API IA (ex. Claude),
 *  avec les données de l'application injectées dans le prompt et la clé
 *  gérée côté serveur (jamais dans le code client). Ici, sans backend ni
 *  clé API disponibles, la couche est simulée : elle interprète la question
 *  par mots-clés et répond à partir des VRAIES données de l'application
 *  (mêmes données que celles affichées à l'écran), exactement comme
 *  `worldCupApi` simule la récupération des matchs.
 * =========================================================================== */
function buildAiContext(matches) {
  const live = matches.filter((m) => m.status === "live");
  const upcoming = matches.filter((m) => m.status === "scheduled" && m.home)
    .sort((a, b) => new Date(a.datetime) - new Date(b.datetime)).slice(0, 5);
  return { live, upcoming };
}

function aiAssistant({ question, matches }) {
  return new Promise((resolve) => {
    setTimeout(() => {
      const q = question.toLowerCase();
      const ctx = buildAiContext(matches);

      const teamMatch = Object.entries(TEAMS).find(([code, t]) =>
        q.includes(t.n.toLowerCase()) || q.includes(code.toLowerCase())
      );
      const groupMatch = q.match(/groupe\s+([a-l])/i);

      let answer;

      if (/direct|en cours|live/.test(q)) {
        answer = ctx.live.length
          ? `Actuellement en direct : ${ctx.live.map((m) => `${TEAMS[m.home].n} ${m.homeScore}-${m.awayScore} ${TEAMS[m.away].n} (${m.minute}')`).join(", ")}.`
          : "Aucun match n'est en direct pour le moment.";
      } else if (groupMatch) {
        const g = groupMatch[1].toUpperCase();
        const rows = computeStandings(matches, g);
        answer = `Classement du groupe ${g} : ` + rows.map((r, i) => `${i + 1}. ${TEAMS[r.team].n} (${r.Pts} pts)`).join(", ") + ".";
      } else if (teamMatch) {
        const [code, t] = teamMatch;
        const teamMatches = matches.filter((m) => m.home === code || m.away === code);
        const last = teamMatches.filter((m) => m.status === "finished").slice(-1)[0];
        const next = teamMatches.filter((m) => m.status === "scheduled").sort((a, b) => new Date(a.datetime) - new Date(b.datetime))[0];
        const parts = [];
        if (last) parts.push(`dernier résultat : ${TEAMS[last.home].n} ${last.homeScore}-${last.awayScore} ${TEAMS[last.away].n}`);
        if (next) parts.push(`prochain match le ${fmtDate(next.datetime)} contre ${next.home === code ? TEAMS[next.away].n : TEAMS[next.home].n}`);
        answer = `${t.f} ${t.n} — ` + (parts.length ? parts.join(" ; ") + "." : "aucune donnée de match disponible.");
      } else if (/prochain|aujourd|demain|qui joue/.test(q)) {
        answer = ctx.upcoming.length
          ? "Prochains matchs : " + ctx.upcoming.map((m) => `${TEAMS[m.home].n} - ${TEAMS[m.away].n} (${fmtDate(m.datetime)})`).join(", ") + "."
          : "Aucun match à venir trouvé dans les données actuelles.";
      } else {
        answer = "Je peux répondre sur les matchs en direct, le classement d'un groupe (ex. \"classement groupe C\"), une équipe (ex. \"Brésil\"), ou les prochains matchs.";
      }

      resolve({ answer, sources: "Données de l'application (simulé)" });
    }, 650);
  });
}

/* Composant Assistant IA : bulle flottante + panneau de chat */
function AiAssistant({ matches }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState([
    { role: "ai", text: "Bonjour ! Demandez-moi par exemple : « classement groupe C », « Brésil » ou « qui joue bientôt ? »." },
  ]);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, open]);

  async function send() {
    const question = input.trim();
    if (!question || busy) return;
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setInput(""); setBusy(true);
    try {
      const { answer } = await aiAssistant({ question, matches });
      setMsgs((m) => [...m, { role: "ai", text: answer }]);
    } catch {
      setMsgs((m) => [...m, { role: "ai", text: "Désolé, une erreur est survenue." }]);
    } finally { setBusy(false); }
  }

  return (
    <>
      <button className={`ai-fab ${open ? "open" : ""}`} onClick={() => setOpen((o) => !o)} aria-label="Assistant IA">
        {open ? "✕" : "💬"}
      </button>
      {open && (
        <div className="ai-panel">
          <div className="ai-head">
            <span className="ai-dot" />
            <div><b>Assistant FIFA 2026</b><span>Données simulées · sans clé API</span></div>
          </div>
          <div className="ai-body">
            {msgs.map((m, i) => (
              <div key={i} className={`ai-msg ${m.role}`}>{m.text}</div>
            ))}
            {busy && <div className="ai-msg ai typing">…</div>}
            <div ref={endRef} />
          </div>
          <div className="ai-input">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Poser une question…"
            />
            <button onClick={send} disabled={busy}>➤</button>
          </div>
        </div>
      )}
    </>
  );
}

/* ============================ APP PRINCIPALE ============================== */
export default function App(){
  const [raw,setRaw]=useState(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(null);
  const [phase,setPhase]=useState("groups");
  const [gf,setGf]=useState("all");
  const [view,setView]=useState("matches");   // groupes: matches | standings
  const [koView,setKoView]=useState("bracket"); // KO: bracket | list
  const [sel,setSel]=useState(null);
  const [quizOpen,setQuizOpen]=useState(false);

  useEffect(()=>{
    let alive=true; setLoading(true); setError(null);
    worldCupApi.getMatches({delay:700})
      .then((d)=>{ if(alive){ setRaw(d); setLoading(false); }})
      .catch((e)=>{ if(alive){ setError(e.message); setLoading(false); }});
    return ()=>{ alive=false; };
  },[]);

  const {matches,updatedAt}=useLiveScores(raw);
  const liveCount=useMemo(()=>matches.filter((m)=>m.status==="live").length,[matches]);

  // Match vedette : un live, sinon le prochain à jouer, sinon le dernier joué.
  const featured=useMemo(()=>{
    if(!matches.length) return null;
    const live=matches.find((m)=>m.status==="live");
    if(live) return live;
    const soon=matches.filter((m)=>m.status==="scheduled"&&m.home).sort((a,b)=>new Date(a.datetime)-new Date(b.datetime))[0];
    if(soon) return soon;
    return matches.filter((m)=>m.status==="finished").slice(-1)[0];
  },[matches]);

  const phaseMatches=useMemo(()=>{
    let l=matches.filter((m)=>m.phase===phase);
    if(phase==="groups"&&gf!=="all") l=l.filter((m)=>m.group===gf);
    return l.sort((a,b)=>new Date(a.datetime)-new Date(b.datetime));
  },[matches,phase,gf]);

  const isGroups=phase==="groups";
  const isKO=KO_ORDER.includes(phase);

  return (
    <div className="wc">
      <style>{CSS}</style>
      <div className="glow g1"/><div className="glow g2"/><div className="glow g3"/>

      <header className="hd">
        <div className="brand">
          <span className="mark"><b>26</b></span>
          <div><h1>COUPE DU MONDE</h1><p>USA · CANADA · MEXIQUE — 11 JUIN ▸ 19 JUILLET 2026</p></div>
        </div>
        <div className="hd-r">
          <span className={`pill ${liveCount?"on":""}`}><i className="d"/>{liveCount} en direct</span>
          <button className="quiz-cta" onClick={()=>setQuizOpen(true)}>🧠 Quiz</button>
          <span className="upd">{updatedAt?`MAJ ${updatedAt.toLocaleTimeString("fr-FR")}`:"Chargé"}</span>
        </div>
      </header>

      <Ticker matches={matches}/>

      {!loading&&!error&&<div className="hero-pad"><Hero featured={featured} onOpen={setSel}/></div>}

      <nav className="phases">
        {PHASES.map((p)=>(
          <button key={p.id} className={`ph ${phase===p.id?"on":""} ${p.id==="final"?"ph-final":""}`} onClick={()=>setPhase(p.id)}>
            {p.id==="final"&&"🏆 "}{p.short}
          </button>
        ))}
      </nav>

      {isGroups&&(
        <div className="sub">
          <div className="seg">
            <button className={gf==="all"?"on":""} onClick={()=>setGf("all")}>Tous</button>
            {Object.keys(GROUPS).map((g)=>(<button key={g} className={gf===g?"on":""} onClick={()=>setGf(g)}>{g}</button>))}
          </div>
          <div className="seg">
            <button className={view==="matches"?"on":""} onClick={()=>setView("matches")}>Matchs</button>
            <button className={view==="standings"?"on":""} onClick={()=>setView("standings")}>Classements</button>
          </div>
        </div>
      )}
      {isKO&&(
        <div className="sub">
          <span className="sub-title">{PHASES.find((p)=>p.id===phase)?.label}</span>
          <div className="seg">
            <button className={koView==="bracket"?"on":""} onClick={()=>setKoView("bracket")}>Tableau</button>
            <button className={koView==="list"?"on":""} onClick={()=>setKoView("list")}>Liste</button>
          </div>
        </div>
      )}

      <main className="body">
        {loading&&<div className="state"><span className="spin"/>Chargement des matchs…</div>}
        {!loading&&error&&(
          <div className="state err"><strong>Impossible de charger les données.</strong><span>{error}</span>
            <button className="retry" onClick={()=>window.location.reload()}>Réessayer</button></div>
        )}

        {!loading&&!error&&isGroups&&view==="standings"&&(
          <div className="grid-s">{(gf==="all"?Object.keys(GROUPS):[gf]).map((g)=><Standings key={g} matches={matches} groupId={g}/>)}</div>
        )}

        {!loading&&!error&&isKO&&koView==="bracket"&&<Bracket matches={matches} onOpen={setSel}/>}

        {!loading&&!error&&((isGroups&&view==="matches")||(isKO&&koView==="list")||phase==="third")&&(
          phaseMatches.length===0
            ? <div className="state"><span className="state-icon">🔍</span>Aucun match ne correspond à cette sélection pour le moment.</div>
            : <div className="grid">{phaseMatches.map((m)=><Card key={m.id} m={m} onOpen={setSel}/>)}</div>
        )}
      </main>

      {sel&&<Detail m={matches.find((x)=>x.id===sel.id)||sel} onClose={()=>setSel(null)}/>}
      {quizOpen&&(
        <div className="ov" onClick={()=>setQuizOpen(false)}>
          <div className="dt quiz-modal" onClick={(e)=>e.stopPropagation()}>
            <button className="x" onClick={()=>setQuizOpen(false)}>✕</button>
            <Quiz matches={matches}/>
          </div>
        </div>
      )}
      {!loading&&!error&&<AiAssistant matches={matches}/>}
      <footer className="ft">Données de démonstration · API simulée · temps réel par polling — Projet M1-DI ENSITECH</footer>
    </div>
  );
}

/* =============================== STYLES ================================== */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Anton&family=Archivo:wght@500;600;700;800;900&family=Inter:wght@400;500;600&family=Space+Mono:wght@700&display=swap');

.wc{ --bg0:#070A1C; --bg1:#0C1230; --surf:#121A3E; --surf2:#18204C; --line:#293266; --line2:#1E2655;
  --text:#EDF1FF; --muted:#8A95C9; --faint:#5A6499;
  --mag:#FF2E6E; --cyan:#19E3D4; --gold:#FFC24B; --live:#FF3B5C; --pitch:#1FD18B;
  position:relative; isolation:isolate; overflow:hidden; border-radius:16px;
  font-family:'Inter',system-ui,sans-serif; color:var(--text);
  background:linear-gradient(180deg,var(--bg1),var(--bg0)); }
.wc *{box-sizing:border-box;}
.wc h1{font-family:'Archivo',sans-serif;}

.glow{position:absolute;border-radius:50%;filter:blur(80px);opacity:.5;z-index:0;pointer-events:none;}
.g1{width:340px;height:340px;background:var(--mag);top:-120px;left:-80px;opacity:.28;}
.g2{width:300px;height:300px;background:var(--cyan);top:-100px;right:-60px;opacity:.22;}
.g3{width:420px;height:420px;background:#3A2AFF;bottom:-200px;left:40%;opacity:.16;}
.wc>*:not(.glow):not(.ov){position:relative;z-index:1;}

/* Header */
.hd{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;padding:18px 22px;}
.brand{display:flex;align-items:center;gap:14px;}
.mark{display:grid;place-items:center;width:54px;height:54px;border-radius:14px;
  background:linear-gradient(135deg,var(--mag),#B61EFF);box-shadow:0 8px 26px rgba(255,46,110,.45);}
.mark b{font-family:'Anton';font-size:26px;letter-spacing:1px;color:#fff;transform:skewX(-6deg);}
.hd h1{margin:0;font-size:22px;font-weight:900;letter-spacing:2px;line-height:1;}
.hd p{margin:5px 0 0;font-size:10.5px;letter-spacing:1.5px;color:var(--muted);font-weight:600;}
.hd-r{text-align:right;}
.pill{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:700;padding:7px 13px;
  border-radius:30px;background:rgba(255,255,255,.06);color:var(--muted);border:1px solid var(--line2);}
.pill.on{background:rgba(255,59,92,.16);color:#FF9BAA;border-color:rgba(255,59,92,.4);}
.pill .d{width:8px;height:8px;border-radius:50%;background:currentColor;}
.pill.on .d{animation:pulse 1.2s infinite;}
.upd{display:block;margin-top:6px;font-family:'Space Mono';font-size:11px;color:var(--faint);}
@keyframes pulse{0%,100%{opacity:1;transform:scale(1);}50%{opacity:.3;transform:scale(.8);}}

/* Ticker */
.ticker{overflow:hidden;border-top:1px solid var(--line2);border-bottom:1px solid var(--line2);
  background:rgba(0,0,0,.25);}
.tk-track{display:inline-flex;gap:0;white-space:nowrap;animation:scroll 38s linear infinite;}
.ticker:hover .tk-track{animation-play-state:paused;}
@keyframes scroll{from{transform:translateX(0);}to{transform:translateX(-50%);}}
.tk-item{display:inline-flex;align-items:center;gap:7px;padding:8px 18px;font-size:12px;
  border-right:1px solid var(--line2);font-family:'Space Mono';}
.tk-item b{color:var(--muted);font-weight:700;}
.tk-item em{color:var(--text);font-style:normal;}
.tk-live{width:6px;height:6px;border-radius:50%;background:var(--live);animation:pulse 1.2s infinite;}

/* Hero */
.hero-pad{padding:20px 22px 4px;}
.hero{position:relative;width:100%;text-align:left;cursor:pointer;overflow:hidden;
  border:1px solid var(--line);border-radius:18px;padding:22px 26px;
  background:radial-gradient(120% 140% at 0% 0%,rgba(255,46,110,.16),transparent 55%),
             radial-gradient(120% 140% at 100% 0%,rgba(25,227,212,.13),transparent 55%),
             linear-gradient(180deg,var(--surf2),var(--surf));
  transition:.18s;}
.hero:hover{transform:translateY(-3px);border-color:var(--mag);box-shadow:0 18px 50px rgba(255,46,110,.2);}
.hero-live{border-color:rgba(255,59,92,.5);}
.hero-lines{position:absolute;inset:0;opacity:.5;pointer-events:none;
  background:repeating-linear-gradient(90deg,transparent 0 78px,rgba(255,255,255,.03) 78px 80px);}
.hero-tag{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;}
.ht{display:inline-flex;align-items:center;gap:7px;font-size:11px;font-weight:800;letter-spacing:1px;
  padding:5px 12px;border-radius:8px;}
.ht-live{background:var(--live);color:#fff;} .ht-live .d{width:7px;height:7px;border-radius:50%;background:#fff;animation:pulse 1.2s infinite;}
.ht-fin{background:rgba(255,255,255,.1);color:var(--muted);}
.ht-soon{background:rgba(25,227,212,.16);color:var(--cyan);}
.ht-phase{font-size:11px;font-weight:700;letter-spacing:1px;color:var(--faint);text-transform:uppercase;}
.hero-grid{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:14px;}
.hero-team{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;}
.hero-flag{font-size:46px;line-height:1;}
.hero-code{font-family:'Anton';font-size:24px;letter-spacing:2px;}
.hero-name{font-size:12px;color:var(--muted);font-weight:600;}
.hero-mid{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:120px;}
.hero-score{font-family:'Anton';font-size:52px;line-height:.9;letter-spacing:1px;display:flex;align-items:center;gap:6px;}
.hero-score i{color:var(--mag);font-style:normal;}
.hero-vs{font-family:'Anton';font-size:34px;color:var(--faint);letter-spacing:2px;}
.hero-stad{font-size:11px;color:var(--faint);font-weight:600;text-align:center;}

/* Phases */
.phases{display:flex;gap:7px;overflow-x:auto;padding:16px 22px 12px;}
.phases::-webkit-scrollbar{height:0;}
.ph{flex:0 0 auto;border:1px solid var(--line2);background:rgba(255,255,255,.03);color:var(--muted);
  font-family:'Archivo';font-size:12.5px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;
  padding:9px 15px;border-radius:10px;cursor:pointer;transition:transform .15s,color .15s,border-color .15s,background .15s,box-shadow .15s;white-space:nowrap;}
.ph:hover{color:var(--text);border-color:var(--mag);transform:translateY(-1px);}
.ph:active{transform:translateY(0);}
.ph.on{background:var(--mag);color:#fff;border-color:var(--mag);box-shadow:0 6px 18px rgba(255,46,110,.35);}
.ph-final.on{background:linear-gradient(135deg,var(--gold),#E89A1C);box-shadow:0 6px 18px rgba(255,194,75,.4);color:#241600;}

/* Subbar */
.sub{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:0 22px 14px;}
.sub-title{font-family:'Archivo';font-weight:800;font-size:15px;letter-spacing:.5px;}
.seg{display:flex;gap:4px;flex-wrap:wrap;background:rgba(0,0,0,.25);padding:4px;border-radius:10px;border:1px solid var(--line2);}
.seg button{border:none;background:transparent;color:var(--muted);font-size:12px;font-weight:700;
  padding:6px 11px;border-radius:7px;cursor:pointer;min-width:32px;font-family:'Archivo';}
.seg button.on{background:var(--surf2);color:var(--text);box-shadow:0 2px 8px rgba(0,0,0,.3);}

/* Body / grids */
.body{padding:4px 22px 22px;min-height:240px;}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;}
.grid-s{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:14px;}
.grid .card,.grid-s .stand{animation:rise .35s cubic-bezier(.16,1,.3,1) backwards;}
.grid .card:nth-child(1),.grid-s .stand:nth-child(1){animation-delay:.02s;}
.grid .card:nth-child(2),.grid-s .stand:nth-child(2){animation-delay:.06s;}
.grid .card:nth-child(3),.grid-s .stand:nth-child(3){animation-delay:.1s;}
.grid .card:nth-child(4){animation-delay:.14s;}
.grid .card:nth-child(5){animation-delay:.18s;}
.grid .card:nth-child(6){animation-delay:.22s;}
@keyframes rise{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:translateY(0);}}

/* Card */
.card{text-align:left;border:1px solid var(--line2);border-radius:13px;padding:13px 15px;cursor:pointer;
  display:flex;flex-direction:column;gap:8px;transition:transform .22s cubic-bezier(.16,1,.3,1),border-color .22s,box-shadow .22s;
  color:inherit;font-family:inherit;background:linear-gradient(180deg,var(--surf),var(--bg1));}
.card:hover{transform:translateY(-4px) scale(1.012);border-color:var(--mag);box-shadow:0 14px 30px rgba(0,0,0,.42);}
.card:active{transform:translateY(-1px) scale(1.0);}
.card-live{border-left:3px solid var(--live);}
.card-h{display:flex;justify-content:space-between;align-items:center;}
.meta{font-size:11px;color:var(--faint);font-weight:600;font-family:'Space Mono';}
.row{display:flex;align-items:center;gap:10px;}
.row.win .name{color:#fff;font-weight:700;} .row.win .sc{color:var(--cyan);}
.flag{font-size:19px;width:24px;text-align:center;}
.name{flex:1;font-size:14.5px;font-weight:500;}
.sc{font-family:'Anton';font-size:19px;min-width:16px;text-align:right;}
.card-f{font-size:10.5px;color:var(--faint);border-top:1px solid var(--line2);padding-top:7px;}

/* Badges */
.b{font-size:10px;font-weight:800;letter-spacing:.5px;padding:3px 8px;border-radius:6px;display:inline-flex;align-items:center;gap:5px;font-family:'Space Mono';}
.b-live{background:rgba(255,59,92,.16);color:#FF7E91;} .b-live .d{width:6px;height:6px;border-radius:50%;background:var(--live);animation:pulse 1.2s infinite;}
.b-fin{background:rgba(255,255,255,.08);color:var(--muted);}
.b-soon{background:rgba(25,227,212,.14);color:var(--cyan);}

/* Standings */
.stand{border:1px solid var(--line2);border-radius:13px;overflow:hidden;background:var(--surf);}
.stand-h{display:flex;justify-content:space-between;align-items:center;padding:11px 14px;
  background:linear-gradient(90deg,var(--surf2),var(--surf));font-family:'Archivo';font-weight:800;font-size:14px;letter-spacing:1px;text-transform:uppercase;}
.cols{display:grid;grid-template-columns:repeat(6,24px);text-align:center;font-size:11px;}
.stand-h .cols b{color:var(--faint);}
.stand-r{display:flex;align-items:center;gap:9px;padding:9px 14px;border-top:1px solid var(--line2);font-size:13px;}
.stand-r .name{font-size:13px;}
.stand-r .cols b{font-weight:500;color:var(--muted);font-family:'Space Mono';}
.stand-r .pts{color:#fff;font-weight:700;}
.pos{width:18px;text-align:center;font-weight:800;color:var(--faint);font-size:12px;font-family:'Anton';}
.qual{box-shadow:inset 3px 0 0 var(--pitch);} .qual .pos{color:var(--pitch);}
.maybe{box-shadow:inset 3px 0 0 var(--gold);} .maybe .pos{color:var(--gold);}
.key{display:flex;gap:16px;padding:9px 14px;border-top:1px solid var(--line2);font-size:11px;color:var(--muted);}
.key i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:middle;}
.kq{background:var(--pitch);} .km{background:var(--gold);}

/* Bracket */
.bracket-wrap{overflow-x:auto;padding-bottom:8px;}
.bracket{display:flex;gap:18px;min-width:760px;align-items:stretch;}
.bcol{display:flex;flex-direction:column;justify-content:space-around;gap:10px;flex:1;min-width:140px;}
.bcol-h{font-family:'Archivo';font-weight:800;font-size:12px;letter-spacing:1px;text-transform:uppercase;
  color:var(--muted);text-align:center;padding-bottom:4px;}
.bcol-h.gold{color:var(--gold);}
.bcol-final{justify-content:center;gap:8px;}
.bm{display:flex;flex-direction:column;gap:5px;border:1px solid var(--line2);border-radius:10px;padding:8px 10px;
  background:var(--surf);cursor:pointer;transition:.15s;font-family:inherit;color:inherit;text-align:left;}
.bm:hover{border-color:var(--mag);transform:translateY(-2px);box-shadow:0 8px 20px rgba(0,0,0,.4);}
.bcol-final .bm{border-color:rgba(255,194,75,.4);background:linear-gradient(180deg,rgba(255,194,75,.08),var(--surf));}
.bm-t{display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:600;}
.bm-t b{font-size:14px;font-weight:400;}
.bm-t em{margin-left:auto;font-family:'Anton';font-style:normal;font-size:14px;color:var(--cyan);}

/* States */
.state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;
  padding:70px 20px;color:var(--muted);font-size:14px;text-align:center;animation:fadein .3s ease;}
.state-icon{font-size:34px;opacity:.55;margin-bottom:2px;}
@keyframes fadein{from{opacity:0;}to{opacity:1;}}
.err{color:#FF7E91;} .err span{color:var(--muted);font-size:13px;}
.spin{width:28px;height:28px;border:3px solid var(--line);border-top-color:var(--mag);border-radius:50%;animation:spin .8s linear infinite;}
@keyframes spin{to{transform:rotate(360deg);}}
.retry{margin-top:6px;border:none;background:var(--mag);color:#fff;font-weight:700;padding:9px 20px;border-radius:9px;cursor:pointer;transition:.18s;}
.retry:hover{background:#E0205F;transform:translateY(-1px);box-shadow:0 8px 18px rgba(255,46,110,.35);}

/* Detail */
.ov{position:fixed;inset:0;background:rgba(5,8,22,.7);backdrop-filter:blur(5px);display:grid;place-items:center;padding:20px;z-index:60;animation:fade .2s;}
@keyframes fade{from{opacity:0;}}
.dt{position:relative;width:100%;max-width:440px;border:1px solid var(--line);border-radius:18px;padding:26px 24px;
  background:linear-gradient(180deg,var(--surf2),var(--surf));box-shadow:0 30px 70px rgba(0,0,0,.6);}
.x{position:absolute;top:14px;right:14px;border:none;background:rgba(255,255,255,.08);width:30px;height:30px;border-radius:8px;cursor:pointer;color:var(--muted);}
.dt-ph{text-align:center;font-size:11px;font-weight:800;color:var(--mag);text-transform:uppercase;letter-spacing:1.5px;margin-bottom:18px;}
.dt-score{display:grid;grid-template-columns:1fr auto 1fr;align-items:start;gap:10px;}
.dt-team{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;font-size:13px;font-weight:700;}
.dt-flag{font-size:42px;}
.dt-mid{display:flex;flex-direction:column;align-items:center;gap:9px;padding-top:4px;}
.dt-num{font-family:'Anton';font-size:38px;display:flex;gap:5px;} .dt-num i{color:var(--mag);font-style:normal;}
.dt-vs{font-family:'Anton';font-size:24px;color:var(--muted);}
.dt-info{margin:22px 0 0;display:grid;gap:1px;background:var(--line2);border:1px solid var(--line2);border-radius:11px;overflow:hidden;}
.dt-info div{display:flex;justify-content:space-between;padding:10px 14px;background:var(--surf);}
.dt-info dt{color:var(--muted);font-size:13px;margin:0;}
.dt-info dd{margin:0;font-size:13px;font-weight:700;text-transform:capitalize;}
.dt-live{margin-top:14px;text-align:center;background:rgba(255,59,92,.14);color:#FF9BAA;font-size:12px;font-weight:700;padding:10px;border-radius:9px;}

/* Quiz CTA button (header) */
.quiz-cta{border:1px solid var(--line2);background:rgba(255,255,255,.04);color:var(--text);
  font-size:12px;font-weight:700;padding:7px 14px;border-radius:20px;cursor:pointer;transition:.15s;
  font-family:inherit;}
.quiz-cta:hover{background:var(--mag);border-color:var(--mag);transform:translateY(-1px);}

/* Quiz modal (reuses .ov / .dt overlay pattern) */
.quiz-modal{max-width:480px;padding-top:26px;}
.quiz-wrap{padding:6px 4px 4px;}
.quiz-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;}
.quiz-prog{font-size:11.5px;color:var(--faint);font-weight:700;letter-spacing:.4px;}
.quiz-score{font-size:12.5px;color:var(--cyan);font-weight:800;font-family:"Space Mono",monospace;}
.quiz-bar{height:5px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden;margin-bottom:22px;}
.quiz-bar-fill{height:100%;background:linear-gradient(90deg,var(--mag),#B61EFF);border-radius:4px;transition:width .3s ease;}
.quiz-q{font-size:18px;line-height:1.35;margin:0 0 20px;color:var(--text);font-family:"Archivo",sans-serif;}
.quiz-opts{display:flex;flex-direction:column;gap:10px;}
.quiz-opt{display:flex;justify-content:space-between;align-items:center;text-align:left;
  border:1px solid var(--line2);background:rgba(255,255,255,.03);color:var(--text);
  font-size:13.5px;font-family:inherit;padding:13px 16px;border-radius:11px;cursor:pointer;transition:.15s;}
.quiz-opt:hover:not(:disabled){border-color:var(--mag);background:rgba(255,46,110,.08);}
.quiz-opt:disabled{cursor:default;}
.quiz-opt.correct{border-color:var(--pitch);background:rgba(31,209,139,.14);color:#fff;}
.quiz-opt.wrong{border-color:var(--live);background:rgba(255,59,92,.14);color:#fff;}
.qo-icon{font-weight:800;}
.quiz-opt.correct .qo-icon{color:var(--pitch);}
.quiz-opt.wrong .qo-icon{color:var(--live);}

/* Quiz result screen */
.quiz-result{text-align:center;padding:10px 4px 4px;}
.qr-ring{--pct:0;width:128px;height:128px;border-radius:50%;margin:0 auto 18px;display:flex;
  align-items:center;justify-content:center;position:relative;
  background:conic-gradient(var(--mag) calc(var(--pct)*1%), rgba(255,255,255,.08) 0);}
.qr-ring::before{content:"";position:absolute;inset:9px;border-radius:50%;background:var(--surf);}
.qr-ring span{position:relative;font-family:"Anton",sans-serif;font-size:30px;color:var(--text);}
.qr-ring span small{font-size:14px;color:var(--faint);font-family:"Inter",sans-serif;}
.quiz-result h3{font-size:19px;margin:4px 0 10px;font-family:"Archivo",sans-serif;}
.quiz-result p{font-size:13px;color:var(--faint);line-height:1.5;margin:0 0 20px;}

/* Footer */
.ft{padding:14px 22px;border-top:1px solid var(--line2);font-size:11px;color:var(--faint);text-align:center;}

/* AI Assistant */
.ai-fab{position:fixed;right:28px;bottom:28px;width:56px;height:56px;border-radius:50%;border:none;
  background:linear-gradient(135deg,var(--mag),#B61EFF);color:#fff;font-size:22px;cursor:pointer;z-index:1000;
  box-shadow:0 10px 26px rgba(255,46,110,.4);transition:.15s;}
.ai-fab:hover{transform:translateY(-2px) scale(1.04);}
.ai-fab.open{background:var(--surf2);box-shadow:0 10px 26px rgba(0,0,0,.4);}
.ai-panel{position:fixed;right:28px;bottom:94px;width:340px;max-height:460px;display:flex;flex-direction:column;
  border:1px solid var(--line2);border-radius:16px;background:linear-gradient(180deg,var(--surf2),var(--surf));
  box-shadow:0 24px 60px rgba(0,0,0,.5);z-index:1000;overflow:hidden;animation:fade .18s;}
.ai-head{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line2);}
.ai-head b{display:block;font-size:13px;}
.ai-head span{display:block;font-size:10px;color:var(--faint);margin-top:1px;}
.ai-dot{width:9px;height:9px;border-radius:50%;background:var(--pitch);box-shadow:0 0 0 3px rgba(31,209,139,.18);flex:0 0 auto;}
.ai-body{flex:1;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:10px;max-height:300px;}
.ai-msg{font-size:12.5px;line-height:1.45;padding:9px 12px;border-radius:12px;max-width:88%;}
.ai-msg.ai{background:rgba(255,255,255,.06);color:var(--text);align-self:flex-start;border-bottom-left-radius:3px;}
.ai-msg.user{background:var(--mag);color:#fff;align-self:flex-end;border-bottom-right-radius:3px;}
.ai-msg.typing{color:var(--faint);font-style:italic;}
.ai-input{display:flex;gap:8px;padding:12px;border-top:1px solid var(--line2);}
.ai-input input{flex:1;border:1px solid var(--line2);background:rgba(0,0,0,.2);color:var(--text);
  border-radius:9px;padding:9px 12px;font-size:12.5px;font-family:inherit;outline:none;}
.ai-input input:focus{border-color:var(--mag);}
.ai-input button{border:none;background:var(--mag);color:#fff;width:36px;border-radius:9px;cursor:pointer;font-size:14px;}
.ai-input button:disabled{opacity:.5;cursor:default;}

@media (prefers-reduced-motion:reduce){ .wc *{animation:none!important;} }
`;
