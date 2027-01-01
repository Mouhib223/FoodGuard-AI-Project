'use strict';
const $ = id => document.getElementById(id);
const paths = {
 controls:'M3 6h5m4 0h9M3 18h9m4 0h5M8 4v4h4V4ZM12 16v4h4v-4Z',
 history:'M3 5v6h6M3.3 11A9 9 0 1 1 6 19M12 7v6l3 2',
 book:'M12 6Q7 3 2 5v14q6-2 10 1 4-3 10-1V5Q17 3 12 6v14',
 flask:'M9 3h6m-5 0v7L4 19a1.5 1.5 0 0 0 1.4 2h13.2a1.5 1.5 0 0 0 1.4-2l-6-9V3M7 15h10',
 down:'m6 9 6 6 6-6', undo:'M4 4v6h6m-6 0a8.5 8.5 0 1 1 2 8',
 check:'m5 12 4 4L19 6', circle:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7.5 12l3 3 6-6',
 pulse:'M2 12h5l3-9 4 18 3-9h5',right:'M4 12h16m-7-7 7 7-7 7',
 shield:'M12 2 3.8 5v6c0 5.4 3.7 9 8.2 11 4.5-2 8.2-5.6 8.2-11V5ZM8.5 11.5l2.5 2.6 5-5',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5m0-9v.5',
 target:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 12h.02',
 code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',external:'M14 4h6v6m0-6L9 15m1-11H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',x:'M6 6l12 12M18 6 6 18',
 temperature:'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 10v8m-1 0a1 1 0 1 0 2 0 1 1 0 0 0-2 0',
 humidity:'M12 2C10 5 5 10 5 14a7 7 0 0 0 14 0c0-4-5-9-7-12ZM9 14a3 3 0 0 0 3 3',
 light:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
 co2:'M5 7h9a2.5 2.5 0 1 0-2.5-2.5M2 12h17a2.5 2.5 0 1 0-2.5-2.5M5 17h9a2.5 2.5 0 1 1-2.5 2.5',
 warn:'M10.4 4a1.85 1.85 0 0 1 3.2 0l8.1 14a1.9 1.9 0 0 1-1.6 3H3.9a1.9 1.9 0 0 1-1.6-3ZM12 9v4m0 3.8v.2'
};
const icon = key => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const fruits = {Tomato:'Tomate', Banana:'Banane', Orange:'Orange', Pineapple:'Ananas'};
const art = name => '<svg class="fruitPic" viewBox="0 0 80 80" aria-hidden="true"><use href="/assets/fruits.svg#'+name+'"/></svg>';
const keys=['temperature','humidity','light','co2'];
const sensors={
 temperature:['Température','°C',21,27,0.1], humidity:['Humidité','%',71,95,1],
 light:['Luminosité','lux',4.22124279,268.4478082,0.1], co2:['CO₂','ppm',103,478,1]
};
const samples=[
 ['Conditions favorables','Tomate · 12 lux · aucun vote Bad',['Tomato',24,95,12,360]],
 ['Au seuil de l’alerte','Tomate · 13 lux · un vote Bad',['Tomato',24,95,13,360]],
 ['Alerte unanime','Banane · trois votes Bad',['Banana',24,95,13,260]],
 ['Vote partagé','Ananas · deux votes Bad',['Pineapple',24,95,11,340]],
 ['Fausse alerte du test','Tomate · étiquette réelle Good',['Tomato',23,95,14.91822,261]],
 ['Température hors plage','Orange · 4 °C · analyse refusée',['Orange',4,90,12,330]]
];
const fmt=(n,d=3)=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:d}).format(n);
const storeKey='foodguard:history:knn3:v1';
let current=null, controller=null, sequence=0, records=[], stored=true;
const validRecord=r=>r && Number.isFinite(r.time)&&Object.hasOwn(fruits,r.row?.fruit)&&
  keys.every(k=>Number.isFinite(r.row[k]))&&Number.isInteger(r.votes)&&r.votes>=0&&r.votes<=3;
try{records=JSON.parse(localStorage.getItem(storeKey)||'[]').filter(validRecord).slice(0,20)}
catch{records=[];stored=false}
function syncHistory(save=false){
 if(save){try{localStorage.setItem(storeKey,JSON.stringify(records))}catch{stored=false}}
 $('count').hidden=!records.length;$('count').textContent=records.length;
}
syncHistory();
$('fruits').innerHTML=Object.entries(fruits).map(([key,label])=>
 '<label class="fruit"><input type="radio" name="fruit" value="'+key+'">'+art(key)+label+icon('check')+'</label>').join('');
$('sensors').innerHTML=keys.map(k=>{
 const [label,unit,min,max,step]=sensors[k];
 const start = k==='light'?4.2:min, end=k==='light'?268.5:max;
 return '<div class="sensor" id="group-'+k+'"><label for="'+k+'">'+icon(k)+label+'</label>'+
 '<div class="reading"><input id="'+k+'" type="text" inputmode="decimal" autocomplete="off" aria-describedby="msg-'+k+' unit-'+k+'"><span id="unit-'+k+'">'+unit+'</span></div>'+
 '<input type="range" aria-label="Régler '+label.toLowerCase()+'" min="'+start+'" max="'+end+'" step="'+step+'" id="range-'+k+'">'+
 '<div class="ends"><span>'+fmt(min,3)+'</span><span>'+fmt(max,3)+'</span></div>'+
 '<p class="msg" id="msg-'+k+'" hidden></p></div>'
}).join('');
function drawRange(k){
 const el=$('range-'+k);
 el.style.setProperty('--val',100*(el.valueAsNumber-Number(el.min))/(Number(el.max)-Number(el.min))+'%');
}
function valueOf(k){
 const raw=$(k).value.trim().replace(',','.');
 return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?Number(raw):NaN;
}
function error(k,text){
 $('group-'+k).classList.toggle('invalid',!!text);
 $(k).setAttribute('aria-invalid',String(!!text));
 $('msg-'+k).textContent=text;$('msg-'+k).hidden=!text;
}
function message(text=''){$('formError').textContent=text;$('formError').hidden=!text}
function health(mode){
 $('health').className='health '+mode;
 $('health').textContent=mode==='online'?'API connectée':mode==='offline'?'API indisponible':'Connexion…';
}
function readForm(){
 const row={fruit:$('form').elements.fruit.value}; let invalid=false;
 for(const k of keys){
  const v=valueOf(k), [,unit,min,max]=sensors[k];
  let desc='';
  if(!Number.isFinite(v))desc='Saisissez un nombre.';
  else if(v<min||v>max)desc='Plage du modèle de '+fmt(min,9)+' à '+fmt(max,9)+' '+unit+'.';
  error(k,desc);invalid=invalid||!!desc;row[k]=v;
 }
 return invalid?null:row;
}
function state(title,desc,waiting=false){
 current=null;$('context').hidden=true;$('verdict').className='verdict waiting';
 $('decision').textContent=title;$('advice').textContent=desc;$('mainIcon').innerHTML=icon('pulse');$('status').textContent='KNN';
 $('votesArea').hidden=true;$('idle').hidden=false;$('submit').disabled=waiting;
 $('submit').querySelector('span').textContent=waiting?'Analyse en cours…':'Analyser les conditions';
}
function edited(){
 sequence++;controller?.abort();message();state('Mesures modifiées','Lancez une analyse pour actualiser le résultat.');
}
for(const k of keys){
 const slider=$('range-'+k);
 slider.addEventListener('input',()=>{
   const [, , low,high]=sensors[k];
   const v=Math.min(high,Math.max(low,slider.valueAsNumber));
   $(k).value=String(v).replace('.',',');drawRange(k);error(k,'');edited();
 });
 $(k).addEventListener('input',()=>{
   if(Number.isFinite(valueOf(k)))slider.value=valueOf(k);
   drawRange(k);error(k,'');edited();
 });
}
$('fruits').addEventListener('change',edited);
function fill(row){
 $('form').elements.fruit.value=row.fruit;
 for(const k of keys){
  $(k).value=String(row[k]).replace('.',',');$('range-'+k).value=row[k];drawRange(k);error(k,'');
 }
}
function setExample(i,remember=true){
 const [fruit,temperature,humidity,light,co2]=samples[i][2];
 fill({fruit,temperature,humidity,light,co2});run(remember);
}
function showResult(row,pred){
 current={row,pred};
 const bad=pred.decision==='Bad',n=pred.bad_votes;
 $('submit').disabled=false;$('submit').querySelector('span').textContent='Analyser les conditions';
 $('verdict').className='verdict '+(bad?'bad':'good');$('status').textContent=pred.decision;
 $('decision').textContent=bad?'Conditions défavorables':'Conditions favorables';
 $('advice').textContent=bad?'Contrôlez le lot et vérifiez les mesures.':'Aucune alerte pour ce lot de '+fruits[row.fruit].toLowerCase()+(row.fruit==='Pineapple'?'':'s')+'.';
 if(!bad&&row.fruit==='Orange')$('advice').textContent='Aucune alerte pour ce lot d’oranges.';
 if(!bad&&row.fruit==='Pineapple')$('advice').textContent='Aucune alerte pour ce lot d’ananas.';
 $('mainIcon').innerHTML=icon(bad?'warn':'shield');
 $('votesArea').hidden=false;$('idle').hidden=true;
 $('votes').innerHTML=pred.neighbours.map((nb,i)=>'<div class="vote '+nb.label.toLowerCase()+'"><small>Voisin '+(i+1)+'</small><b>'+icon(nb.label==='Bad'?'warn':'circle')+nb.label+'</b></div>').join('');
 $('voteText').textContent=n+' vote'+(n>1?'s':'')+' Bad sur 3 · '+fmt(pred.score_bad*100,1)+' %';
 $('warning').hidden=pred.seen_regime;
 $('warning').textContent='Combinaison fruit, température et humidité absente du train. Interprétez ce résultat avec prudence.';
 const fp=samples[4][2];
 const known=[row.fruit,...keys.map(k=>row[k])].every((v,i)=>v===fp[i]);
 $('context').hidden=!known;
 $('context').textContent='Cas réel du test • Cette tomate est étiquetée Good. Les trois voisins votent Bad, ce qui explique la fausse alerte. Le seuil de 0,5 donnerait la même décision.';
}
async function run(remember=true){
 const id=++sequence;controller?.abort();message();const row=readForm();
 if(!row){
  state('Analyse suspendue','Vérifiez les valeurs signalées dans le formulaire.');
  message('Mesure absente ou hors de la plage d’entraînement. Aucune prédiction effectuée.');
  document.querySelector('[aria-invalid="true"]')?.focus();return;
 }
 state('Analyse en cours','Recherche des trois voisins les plus proches…',true);
 controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),12000);
 try{
   const response=await fetch('/api/predict',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(row),signal:controller.signal});
   const pred=await response.json();
   if(id!==sequence)return;
   if(!response.ok){
    if(response.status!==422)throw Error();
    health('online');state('Saisie à vérifier','Une valeur ne correspond pas au modèle.');
    message(Object.values(pred.detail).join(' '));return;
   }
   health('online');showResult(row,pred);
   if(remember){
    records.unshift({row,votes:pred.bad_votes,time:Date.now()});records=records.slice(0,20);syncHistory(true);
    if(matchMedia('(max-width:820px)').matches)$('result').scrollIntoView({behavior:'smooth',block:'start'});
   }
 } catch(e){
   if(id!==sequence)return;
   health('offline');state('Analyse indisponible','Vérifiez le serveur local, puis réessayez.');
   message('Impossible de joindre le modèle. Relancez FoodGuard si nécessaire.');
 } finally{clearTimeout(timer)}
}
$('form').addEventListener('submit',e=>{e.preventDefault();run()});
$('reset').onclick=()=>setExample(0,false);
const menu=$('examples');
menu.innerHTML=samples.map(([title,subtitle,data],i)=>'<button data-sample="'+i+'">'+art(data[0])+'<span>'+title+'<small>'+subtitle+'</small></span></button>').join('');
function toggleMenu(show){menu.hidden=!show;$('examplesBtn').setAttribute('aria-expanded',String(show))}
$('examplesBtn').onclick=()=>toggleMenu(menu.hidden);
menu.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;toggleMenu(false);$('examplesBtn').focus();setExample(Number(b.dataset.sample))});
document.addEventListener('click',e=>{if(!e.target.closest('.examples'))toggleMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){toggleMenu(false);$('examplesBtn').focus()}});
function openPanel(title,html){
 $('panelTitle').textContent=title;$('panelContent').innerHTML=html;
 if(!$('panel').open)$('panel').showModal();
 $('panel').scrollTop=0;
}
$('close').onclick=()=>$('panel').close();
$('panel').onclick=e=>{if(e.target===$('panel')){
 const box=$('panel').getBoundingClientRect();
 if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)$('panel').close();
}};
$('sim').onclick=()=>{toggleMenu(false);window.scrollTo({top:0,behavior:'smooth'})};
const labelTag=value=>'<span class="tag '+value.toLowerCase()+'">'+value+'</span>';
$('viewDetails').onclick=()=>{
 if(!current)return;
 const {row,pred}=current;
 const cells=r=>'<td>'+fruits[r.fruit]+'</td>'+keys.map(k=>'<td>'+fmt(r[k],5)+'</td>').join('');
 openPanel('Les trois voisins du lot','<p>Le KNN compare votre saisie aux 6 481 configurations d’entraînement. Les trois lignes ci-dessous sont les plus proches après transformation.</p>'+
 '<div class="table"><table><thead><tr><th>Lot</th><th>Fruit</th><th>°C</th><th>HR %</th><th>lux</th><th>ppm</th><th>Distance</th><th>Classe</th></tr></thead><tbody>'+
 '<tr class="chosen"><td>Saisie</td>'+cells(row)+'<td>—</td><td>'+labelTag(pred.decision)+'</td></tr>'+
 pred.neighbours.map((r,i)=>'<tr><td>N° '+(i+1)+'</td>'+cells(r)+'<td>'+fmt(r.distance,5)+'</td><td>'+labelTag(r.label)+'</td></tr>').join('')+
 '</tbody></table></div><p>La distance se calcule dans l’espace des huit variables transformées. Plus elle est faible, plus les configurations se ressemblent. Chacun des trois voisins a le même poids.</p>'+
 '<p><strong>Décision au seuil de ⅓</strong> · '+pred.bad_votes+' / 3 → '+pred.decision+'. Au seuil de 0,5, la décision serait '+(pred.bad_votes>=2?'Bad':'Good')+'.</p>');
};
$('info').onclick=$('help').onclick=()=>openPanel('Comment fonctionne FoodGuard ?',
 '<div class="modelStat"><div><b>KNN</b>Modèle</div><div><b>6 481</b>Lignes du train</div><div><b>1 sur 3</b>Seuil d’alerte</div></div>'+
 '<h3>Des mesures aux votes</h3><p>Le pipeline transforme la lumière avec log(1+x), standardise les quatre mesures et encode le fruit sur quatre colonnes. Il recherche ensuite les trois lots les plus proches.</p>'+
 '<h3>Pourquoi une alerte avec un seul vote ?</h3><p>Dans le notebook, le seuil choisi sur les prédictions hors pli maximise le F2. En passant de 0,5 à ⅓, les cas Bad manqués passent de 9 à 3 et les fausses alertes de 7 à 15. Le pourcentage affiché correspond aux votes, sans calibration probabiliste.</p>'+
 '<h3>Limites du modèle</h3><p>Le test initial compte 707 Bad détectés sur 707 et une fausse alerte. Sur dix découpages réservant des combinaisons fruit–température–humidité inédites, le rappel moyen tombe à 84,28 %. Les valeurs hors de la plage globale du train sont refusées.</p>'+
 '<p>Une alerte invite à contrôler les conditions du lot. La durée de conservation et l’état réel du fruit ne sont pas mesurés par ce modèle.</p>');
$('history').onclick=()=>{
 const lines=records.map((r,i)=>'<button class="record" data-id="'+i+'">'+art(r.row.fruit)+'<span class="values">'+fruits[r.row.fruit]+' · '+new Date(r.time).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+
 '<small>'+keys.map(k=>fmt(r.row[k],6)+' '+sensors[k][1]).join(' · ')+'</small></span>'+labelTag(r.votes?'Bad':'Good')+icon('right')+'</button>').join('');
 openPanel('Historique des analyses','<p>'+(stored?'Les 20 derniers essais restent dans ce navigateur.':'Les essais restent dans cet onglet uniquement.')+' Sélectionnez une ligne pour relancer son analyse.</p>'+
 (lines?lines+'<button class="clear" id="clear">Effacer l’historique</button>':'<h3>Aucun essai enregistré</h3><p>Lancez une analyse ou chargez un exemple pour commencer.</p>'));
 document.querySelectorAll('.record').forEach(el=>el.onclick=()=>{const r=records[Number(el.dataset.id)];$('panel').close();fill(r.row);run(false)});
 if($('clear'))$('clear').onclick=()=>{records=[];syncHistory(true);$('history').click()};
};
setExample(0,false);
