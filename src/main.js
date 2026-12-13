import roadmapData from "./data/roadmap.json";
import remoteJobsData from "./data/remote-jobs.json";
import { supabase } from "./supabase.js";
import { inject } from "@vercel/analytics";

/*
 * AI Engineer Command Center
 * One shared app shell (sidebar, routing, storage) plus seven tabs.
 * Search for the section markers below, for example "/* ---------- roadmap tab" to jump to a tab.
 * Account sync (connectDb) only activates when the page runs inside Claude; elsewhere data lives in localStorage.
 */
(function(){
"use strict";
var TABS=[
 ["engineer","Engineer","M12 3 3 8l9 5 9-5-9-5ZM3 13l9 5 9-5M3 17.5l9 5 9-5"],
 ["roadmap","Roadmap","M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6ZM9 4v14M15 6v14"],
 ["projects","Projects","M4 5h16v14H4zM4 10h16M9 5v14"],
 ["remote-jobs","Remote Jobs","M3 9h18v11H3zM9 9V5h6v4M3 14h18"],
 ["daily-learning","Daily Learning","M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1V5ZM12 6v13"],
 ["daily-namaz","Daily Namaz Tracker","M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"],
 ["screen-time","Screen Time","M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2"]
];
var SEM=[
 [3,"Programming foundations","Solid code, data structures and problem solving."],
 [4,"Data science and machine learning","Data, statistics and your first models."],
 [5,"Deep learning and NLP","Neural networks, text and language."],
 [6,"LLM application engineering","Prompts, RAG and LLM-powered apps."],
 [7,"Advanced AI engineering","Agents, evaluation and production systems."],
 [8,"Professional AI engineering","Ship, scale and get hired."]
];
var $=function(s,r){return (r||document).querySelector(s)};
var KEY="aieos:v1", synced=false, dbRefs=null, lastSent={};


var Store={data:{},
 load:function(){
  var raw=null;
  try{
   raw=localStorage.getItem(KEY);
   this.data=JSON.parse(raw)||{};
   if(typeof this.data!=="object"||Array.isArray(this.data))throw 0;
  }catch(e){
   this.data={};
   if(raw){
    try{localStorage.setItem(KEY+":corrupt",raw)}catch(x){}
    toast("Saved data could not be read. A copy was kept aside.");
   }
  }
 },
 get:function(k,d){
  return this.data[k]===undefined?d:this.data[k];
 },
 set:function(k,v){
  this.data[k]=v;
  this.save();
 },
 save:function(){
  this.data._t=Date.now();
  try{
   localStorage.setItem(accountKey(),JSON.stringify(this.data));
   status("Saved on this device");
  }catch(e){
   status("Storage unavailable. Export a backup.");
   if(!Store._err){
    Store._err=1;
    toast("Could not save in this browser. Use Export to keep a copy.");
   }
  }
  scheduleCloudSave();
 }
};

function status(t){$("#status").textContent=t}
function toast(t){var e=$("#toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(function(){e.classList.remove("on")},2600)}

/* ---------- navigation ---------- */
function buildNav(){
 var n=$("#nav");
 n.innerHTML="";
 TABS.forEach(function(t){
  var b=document.createElement("button");b.type="button";b.dataset.tab=t[0];
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+t[2]+'"/></svg><span>'+t[1]+'</span>';
  b.addEventListener("click",function(){go(t[0])});
  n.appendChild(b);
  if(t[0]!=="engineer"&&t[0]!=="roadmap"&&t[0]!=="projects"&&t[0]!=="remote-jobs"&&t[0]!=="daily-learning"&&t[0]!=="screen-time"&&t[0]!=="daily-namaz"){
   var s=document.createElement("section");s.className="panel soon";s.id="p-"+t[0];s.hidden=true;
   s.innerHTML='<div class="card"><h1></h1><p>This tab is added in a later step. It will use the same sidebar, theme and saved data as the rest of the site.</p></div>';
   s.querySelector("h1").textContent=t[1];
   $("#main").appendChild(s);
  }
 });
}
function go(id){if(location.hash!=="#"+id)location.hash=id;else route()}
function route(){
 var id=location.hash.slice(1);
 if(!TABS.some(function(t){return t[0]===id}))id="engineer";
 TABS.forEach(function(t){
  var p=$("#p-"+t[0]);p.hidden=t[0]!==id;
  var b=$('[data-tab="'+t[0]+'"]');
  if(t[0]===id)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
 });
 var tl=TABS.filter(function(t){return t[0]===id})[0][1];document.title=tl+" | AI Engineer Command Center";$("#topt").textContent=tl;
 closeMenu();window.scrollTo(0,0);
}
function closeMenu(){$("#app").classList.remove("open");$("#menu").setAttribute("aria-expanded","false")}

/* ---------- journey timeline ---------- */
function renderJourney(){
 var cur=Store.get("semester",3),ol=$("#tl");ol.innerHTML="";
 SEM.forEach(function(s){
  var li=document.createElement("li");
  li.className=s[0]<cur?"done":s[0]===cur?"now":"";
  var b=document.createElement("button");b.type="button";
  b.setAttribute("aria-pressed",s[0]===cur?"true":"false");
  b.innerHTML='<span class="dot">'+s[0]+'</span><span class="card"><h3></h3><p></p></span>';
  b.querySelector("h3").textContent="Semester "+s[0]+": "+s[1];
  b.querySelector("p").textContent=s[2];
  if(s[0]===cur){var g=document.createElement("span");g.className="badge";g.textContent="You are here";b.querySelector(".card").appendChild(g)}
  b.addEventListener("click",function(){Store.set("semester",s[0]);renderJourney();toast("Now in semester "+s[0])});
  li.appendChild(b);ol.appendChild(li);
 });
 $("#jhint").textContent="Currently in semester "+cur+". Your choice is saved automatically.";
}

/* ---------- hero illustration ---------- */
function drawNet(){
 var L=[[70,[70,140,210,260]],[150,[40,105,170,235,290]],[230,[70,140,210,260]],[320,[110,200]]],ns=[],o="";
 L.forEach(function(l,i){l[1].forEach(function(y){ns.push([i,l[0],y])})});
 ns.forEach(function(a,i){ns.forEach(function(b,j){
  if(b[0]===a[0]+1)o+='<line x1="'+a[1]+'" y1="'+a[2]+'" x2="'+b[1]+'" y2="'+b[2]+'" stroke="#4f8bff" stroke-opacity=".28"/>';
 })});
 ns.forEach(function(n,i){o+='<circle class="p" cx="'+n[1]+'" cy="'+n[2]+'" r="'+(n[0]===3?11:8)+'" fill="'+(n[0]===3?"#22e0ff":"#2f6bff")+'" style="animation-delay:'+((i%7)*.45)+'s"/><circle cx="'+n[1]+'" cy="'+n[2]+'" r="'+(n[0]===3?5:3.5)+'" fill="#fff"/>'});
 $("#net").innerHTML=o;
}

/* ---------- backup and restore ---------- */
var pendingRestore=null;
async function saveFile(name,text){
 try{var d=window.claude&&await window.claude.use("downloads");if(d){await d.save({filename:name,data:text});return "saved"}}catch(e){if(e&&e.code==="declined")return "declined"}
 try{
  var b=new Blob([text],{type:/\.csv$/.test(name)?"text/csv;charset=utf-8":"application/json"}),u=URL.createObjectURL(b),a=document.createElement("a");
  a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000);return "saved";
 }catch(e){}
 try{await navigator.clipboard.writeText(text);return "clipboard"}catch(e){return "failed"}
}
async function exportData(){
 var json=JSON.stringify({app:"ai-engineer-command-center",version:1,exported:new Date().toISOString(),data:Store.data},null,2);
 var r=await saveFile("ai-engineer-backup-"+new Date().toISOString().slice(0,10)+".json",json);
 if(r==="declined")return;
 toast(r==="saved"?"Backup ready":r==="clipboard"?"Downloads are unavailable here. Backup copied to your clipboard.":"Could not export. Please try again.");
 if(r==="saved"||r==="clipboard"){Store.data.lastExport=new Date().toISOString();Store.save();renderFoot()}
}
function importData(f){
 var r=new FileReader();
 r.onload=function(){
  try{
   var o=JSON.parse(r.result);
   if(!o||o.app!=="ai-engineer-command-center"||!o.data||typeof o.data!=="object"||Array.isArray(o.data))throw 0;
   var d=o.data,n=function(k){return d[k]&&typeof d[k]==="object"?(Array.isArray(d[k])?d[k].length:Object.keys(d[k]).length):0};
   pendingRestore=d;
   $("#rs-m").textContent="This backup"+(o.exported?" (exported "+new Date(o.exported).toLocaleDateString()+")":"")+" contains "+n("done")+" completed roadmap topics, "+n("projects")+" projects, "+n("apps")+" job applications, "+n("learn")+" learning entries, "+n("screen")+" screen time records and "+n("namaz")+" prayer-tracker dates.";
   $("#rs-dlg").showModal();
  }catch(e){toast("That file is not a valid backup. Choose a file exported from this site.")}
 };
 r.onerror=function(){toast("Could not read that file.")};
 r.readAsText(f);
}
function hasUndo(){try{return !!localStorage.getItem(KEY+":before-restore")}catch(e){return false}}
function renderFoot(){
 var le=Store.data.lastExport;
 $("#lastexp").textContent=le?"Last export: "+new Date(le).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}):"No backup exported yet";
 $("#undo").hidden=!hasUndo();
}
function renderGlance(){
 var d=done(),T=0,D=0;RM.forEach(function(s){s.skills.forEach(function(k){k.topics.forEach(function(t){T++;if(d[t.id])D++})})});
 var P=projs(),ip=P.filter(function(p){return p.status==="In Progress"}).length,pr=P.filter(function(p){return p.status==="Portfolio Ready"}).length;
 var A=apps(),iv=A.filter(function(a){return a.status==="Interview"}).length,st=streaks(),sc=sStat(sIn(today(),today()));
 $("#glance").innerHTML=[["roadmap","Roadmap progress",(T?Math.round(D/T*100):0)+"%",D+" of "+T+" topics done"],["projects","Projects",P.length,ip+" in progress, "+pr+" portfolio ready"],["remote-jobs","Job applications",A.length,iv+(iv===1?" interview":" interviews")],["daily-learning","Learning streak",st[0]+(st[0]===1?" day":" days"),lents().length+" entries in total"],["screen-time","Screen time today",fmtM(sc.sum),sc.count+(sc.count===1?" record":" records")+" today"]]
  .map(function(x){return '<button type="button" class="card gl" data-go="'+x[0]+'"><span>'+x[1]+'</span><b>'+x[2]+'</b><small>'+x[3]+'</small></button>'}).join("");
}



/* ---------- supabase authentication and cloud sync ---------- */

var currentUser = null;
var cloudTimer = null;
var cloudReady = false;
var authMode = "login";
var accountLoading = false;


function accountKey() {
  return currentUser ? KEY + ":" + currentUser.id : KEY;
}

function localLoad() {
  try {
    var raw = localStorage.getItem(accountKey());
    Store.data = raw ? JSON.parse(raw) : {};
    if (!Store.data || typeof Store.data !== "object" || Array.isArray(Store.data)) {
      Store.data = {};
    }
  } catch (e) {
    Store.data = {};
  }
}

async function cloudLoad() {
  if (!currentUser) return;

  var { data, error } = await supabase
    .from("user_data")
    .select("data")
    .eq("user_id", currentUser.id)
    .eq("section", "app_state")
    .maybeSingle();

  if (error) throw error;

  if (data && data.data) {
    Store.data = data.data;
  } else {
    Store.data = {};
  }

  localStorage.setItem(accountKey(), JSON.stringify(Store.data));
}

async function cloudPush() {
  if (!currentUser || !cloudReady) return;

  Store.data._t = Date.now();

  localStorage.setItem(accountKey(), JSON.stringify(Store.data));

  var { error } = await supabase
    .from("user_data")
    .upsert({
      user_id: currentUser.id,
      section: "app_state",
      data: Store.data,
      updated_at: new Date().toISOString()
    }, {
      onConflict: "user_id"
    });

  if (error) {
    status("Saved on this device. Cloud sync failed.");
    console.error("Cloud sync error:", error.message);
    return;
  }

  status("Saved and synced to your account");
}

function scheduleCloudSave() {
  if (!currentUser || !cloudReady) return;

  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(cloudPush, 700);
}

function showAuth(message) {
  $("#app").hidden = true;
  $("#auth-screen").hidden = false;
  $("#auth-message").textContent = message || "";
}

function showDashboard() {
  $("#auth-screen").hidden = true;
  $("#app").hidden = false;
}
async function handleLogout() {
  var button = $("#logout");
  button.disabled = true;
  button.textContent = "Signing Out...";

  try {
    var { error } = await supabase.auth.signOut();
    if (error) throw error;
  } catch (error) {
    console.error("Logout error:", error.message);
    toast("Could not sign out. Please try again.");
  } finally {
    button.disabled = false;
    button.textContent = "Sign Out";
  }
}

async function handleGoogleLogin() {
  var button = $("#google-login");
  button.disabled = true;
  button.textContent = "Connecting to Google...";

  try {
    var { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) throw error;

  } catch (error) {
    console.error("Google login error:", error.message);
    toast("Google sign-in failed. Please try again.");
    button.disabled = false;
    button.textContent = "Continue with Google";
  }
}

async function handleAuth(event) {
  event.preventDefault();

  var email = $("#auth-email").value.trim();
  var password = $("#auth-password").value;
  var submit = $("#auth-submit");
  var message = $("#auth-message");

  submit.disabled = true;
  message.textContent = "Please wait...";

  try {
    if (authMode === "register") {
      var result = await supabase.auth.signUp({
        email: email,
        password: password
      });

      if (result.error) throw result.error;

      if (!result.data.session) {
        message.textContent = "Account created. Please check your email to verify your account, then sign in.";
      } else {
        message.textContent = "Account created successfully.";
      }
    } else {
      var result = await supabase.auth.signInWithPassword({
        email: email,
        password: password
      });

      if (result.error) throw result.error;
    }
  } catch (error) {
    message.textContent = error.message || "Authentication failed.";
  } finally {
    submit.disabled = false;
  }
}


async function activateAccount(user) {
  if (
    currentUser &&
    currentUser.id === user.id &&
    (cloudReady || accountLoading)
  ) return;

  currentUser = user;
  cloudReady = false;
  accountLoading = true;

  $("#auth-message").textContent = "Loading your dashboard...";

  try {
    await cloudLoad();

    localStorage.setItem(accountKey(), JSON.stringify(Store.data));

    buildNav();
    drawNet();
    refreshAll();
    route();

    showDashboard();
    cloudReady = true;
    status("Connected to your account");

  } catch (error) {
    console.error("Account loading error:", error.message);
    currentUser = null;
    showAuth("Could not load your cloud data. Please try again.");

  } finally {
    accountLoading = false;
  }
}


async function initAuth() {
  showAuth("");
  $("#logout").addEventListener("click", handleLogout);
$("#google-login").addEventListener("click", handleGoogleLogin);
  $("#auth-form").addEventListener("submit", handleAuth);

  $("#auth-switch").addEventListener("click", function () {
    authMode = authMode === "login" ? "register" : "login";

    $("#auth-title").textContent =
      authMode === "login" ? "Welcome Back" : "Create Your Account";

    $("#auth-subtitle").textContent =
      authMode === "login"
        ? "Sign in to access your personal dashboard."
        : "Create an account to save your dashboard online.";

    $("#auth-submit").textContent =
      authMode === "login" ? "Sign In" : "Create Account";

    $("#auth-switch-text").textContent =
      authMode === "login" ? "Already have an account?" : "Don't have an account?";

    $("#auth-switch").textContent =
      authMode === "login" ? "Sign In" : "Create Account";

    $("#auth-password").setAttribute(
      "autocomplete",
      authMode === "login" ? "current-password" : "new-password"
    );

    $("#auth-message").textContent = "";
  });

  $("#auth-toggle-password").addEventListener("click", function () {
    var field = $("#auth-password");
    var visible = field.type === "password";
    field.type = visible ? "text" : "password";
    this.textContent = visible ? "Hide" : "Show";
  });

  supabase.auth.onAuthStateChange(function (event, session) {
    if (event === "SIGNED_OUT") {
      currentUser = null;
      cloudReady = false;
      Store.data = {};
      $("#app").hidden = true;
      showAuth("You have signed out.");
    }

    if (event === "SIGNED_IN" && session && session.user) {
      activateAccount(session.user);
    }
  });

  var { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  if (data.session && data.session.user) {
    await activateAccount(data.session.user);
  } else {
    showAuth("");
  }
}


/* ---------- roadmap tab ---------- */
var RM=roadmapData;
var RMK={},rmS={},rmK={},rmF="all",rmQ="",rmInit=false,prevW={};
RM.forEach(function(s){s.skills.forEach(function(k){RMK[k.id]=k})});
function done(){var d=Store.data.done;if(!d||typeof d!=="object"||Array.isArray(d))d=Store.data.done={};return d}
function cnt(k){var d=done(),c=0;k.topics.forEach(function(t){if(d[t.id])c++});return c}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function chk(id,on,label,sm){return '<button type="button" class="chk'+(sm?' sm':'')+(on?' on':'')+'" role="checkbox" aria-checked="'+on+'" aria-label="'+esc(label)+'" data-chk="'+id+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>'}
function chev(attr,open,label){return '<button type="button" class="exp" '+attr+' aria-expanded="'+open+'" aria-label="'+esc(label)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>'}
function bar(id,pct){var w=prevW[id]===undefined?0:prevW[id];return '<div class="bar"><i data-id="'+id+'" data-w="'+pct+'" style="width:'+w+'%"></i></div>'}
function renderRoadmap(){
 var d=done(),q=rmQ.trim().toLowerCase(),filt=!!q||rmF!=="all",T=0,D=0,SK=0,SD=0,SC=0,list="",minis="",a=document.activeElement,fs=null;
 if(a&&a.dataset){fs=a.dataset.chk?'[data-chk="'+a.dataset.chk+'"]':a.dataset.tog?'.exp[data-tog="'+a.dataset.tog+'"]':a.dataset.ts?'.exp[data-ts="'+a.dataset.ts+'"]':null}
 if(!rmInit){rmS["s"+Store.get("semester",3)]=true;rmInit=true}
 RM.forEach(function(s){
  var st=0,sd=0,kd=0,cards="";
  s.skills.forEach(function(k){
   var c=cnt(k),n=k.topics.length;st+=n;sd+=c;if(c===n)kd++;
   var km=!q||k.name.toLowerCase().indexOf(q)>-1;
   var vis=k.topics.filter(function(t){var on=!!d[t.id];return (rmF==="all"||(rmF==="done")===on)&&(km||t.t.toLowerCase().indexOf(q)>-1)});
   if(!vis.length)return;
   var open=!!rmK[k.id]||filt,full=c===n;
   var note=k.note||('Covers '+n+' topics, from '+k.topics[0].t+' to '+k.topics[n-1].t+'.');
   cards+='<div class="sk'+(full?' full':'')+(open?' open':'')+'"><div class="skh" data-tog="'+k.id+'">'+chk(k.id,full,'Mark skill '+k.name+' as complete')+'<div class="skt"><h4>'+esc(k.name)+'</h4><p>'+esc(note)+'</p></div><span class="cnt">'+c+'/'+n+'</span>'+chev('data-tog="'+k.id+'"',open,'Show topics for '+k.name)+'</div>'+
    '<div class="skb"><ul>'+vis.map(function(t){var on=!!d[t.id];return '<li class="'+(on?'on':'')+'" data-t="'+t.id+'">'+chk(t.id,on,t.t,1)+'<span>'+esc(t.t)+'</span></li>'}).join("")+'</ul><p class="objl">Objective: complete all '+n+' topics to finish this skill.</p></div></div>';
  });
  T+=st;D+=sd;SK+=s.skills.length;SD+=kd;var pct=st?Math.round(sd/st*100):0;if(sd===st)SC++;
  minis+='<div class="mini"><span>S'+s.n+'</span>'+bar('m'+s.n,pct)+'<span>'+pct+'%</span></div>';
  if(filt&&!cards)return;
  var open=!!rmS["s"+s.n]||filt;
  list+='<article class="sem'+(open?' open':'')+'"><div class="semh" data-ts="s'+s.n+'"><div class="semn">'+s.n+'</div><div class="semt"><h3>Semester '+s.n+': '+esc(s.title)+'</h3><p>'+esc(s.summary)+'</p></div><div class="semp"><strong>'+pct+'%</strong><span>complete</span></div>'+chev('data-ts="s'+s.n+'"',open,'Toggle semester '+s.n)+'</div>'+
   '<div class="sempad">'+bar('s'+s.n,pct)+'<div class="stat"><span>Total skills <b>'+s.skills.length+'</b></span><span>Completed skills <b>'+kd+'</b></span><span>Remaining skills <b>'+(s.skills.length-kd)+'</b></span><span>Topics <b>'+sd+'/'+st+'</b></span><span>Remaining topics <b>'+(st-sd)+'</b></span></div></div>'+
   '<div class="sembody">'+(s.tagline?'<p><b>'+esc(s.tagline)+'.</b> ':'<p>')+esc(s.intro.join(' '))+'</p><h4 class="k">Learning objectives</h4><ul class="tgt">'+s.targets.map(function(t){return '<li>'+esc(t)+'</li>'}).join("")+'</ul>'+(s.milestone?'<div class="mile">'+esc(s.milestone)+'</div>':'')+'<h4 class="k">Skill categories ('+s.skills.length+')</h4><div class="sg">'+cards+'</div></div></article>';
 });
 var P=T?Math.round(D/T*100):0;
 $("#rm-ov").innerHTML='<div class="ring"><svg viewBox="0 0 120 120" width="130" height="130" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f6bff"/><stop offset="1" stop-color="#22e0ff"/></linearGradient></defs><circle class="tr" cx="60" cy="60" r="52"/><circle class="fg" data-id="ring" data-w="'+P+'" cx="60" cy="60" r="52" stroke-dasharray="326.73" stroke-dashoffset="'+(326.73*(1-(prevW.ring||0)/100))+'"/></svg><b>'+P+'%</b></div><div><h3>Overall progress</h3><p>'+D+' of '+T+' topics, '+SD+' of '+SK+' skills, '+SC+' of 6 semesters complete.</p>'+minis+'</div>';
 $("#rm-list").innerHTML=list||'<div class="card empty">Nothing matches. Clear the search or choose a different filter.</div>';
 requestAnimationFrame(function(){requestAnimationFrame(function(){
  document.querySelectorAll("#p-roadmap [data-w]").forEach(function(el){var w=+el.dataset.w;prevW[el.dataset.id]=w;if(el.tagName==="circle")el.style.strokeDashoffset=326.73*(1-w/100);else el.style.width=w+"%"});
 })});
 if(fs){var f=$(fs);if(f)f.focus({preventScroll:true})}
}
function rmToggle(id){
 var d=done();
 if(RMK[id]){var k=RMK[id],all=cnt(k)===k.topics.length;k.topics.forEach(function(t){if(all)delete d[t.id];else d[t.id]=1})}
 else if(d[id])delete d[id];else d[id]=1;
 Store.save();renderRoadmap();
}
function rmDone(){
 var d=done(),h="",n=0,sk=0;
 RM.forEach(function(s){var part="";
  s.skills.forEach(function(k){var c=cnt(k);if(!c)return;n+=c;var full=c===k.topics.length;if(full)sk++;
   part+='<h4>'+esc(k.name)+' '+(full?'<span class="mut">skill complete</span>':'<span class="mut">'+c+' of '+k.topics.length+' topics</span>')+'</h4><div class="chips">'+k.topics.filter(function(t){return d[t.id]}).map(function(t){return '<span>'+esc(t.t)+'</span>'}).join("")+'</div>'});
  if(part)h+='<h3>Semester '+s.n+': '+esc(s.title)+'</h3>'+part});
 $("#rm-dt").textContent="Completed: "+sk+" skills, "+n+" topics";
 $("#rm-db").innerHTML=h||'<p class="mut">Nothing completed yet. Tick a skill or topic and it will appear here.</p>';
 var dl=$("#rm-dlg");if(dl.showModal)dl.showModal();else dl.setAttribute("open","")
}
function refreshAll(){renderJourney();renderRoadmap();renderProjects();renderJobs();renderLearn();renderScreen();nNoteDate="";renderNamaz();renderGlance();renderFoot()}
$("#rm-list").addEventListener("click",function(e){
 var c=e.target.closest("[data-chk]");if(c){rmToggle(c.dataset.chk);return}
 var t=e.target.closest("li[data-t]");if(t){rmToggle(t.dataset.t);return}
 var g=e.target.closest("[data-tog]");if(g){rmK[g.dataset.tog]=!rmK[g.dataset.tog];renderRoadmap();return}
 var s=e.target.closest("[data-ts]");if(s){rmS[s.dataset.ts]=!rmS[s.dataset.ts];renderRoadmap()}
});
$("#rm-q").addEventListener("input",function(){rmQ=this.value;renderRoadmap()});
document.querySelectorAll("[data-f]").forEach(function(b){b.addEventListener("click",function(){rmF=b.dataset.f;document.querySelectorAll("[data-f]").forEach(function(x){x.setAttribute("aria-pressed",x===b)});renderRoadmap()})});
$("#rm-ea").addEventListener("click",function(){RM.forEach(function(s){rmS["s"+s.n]=true;s.skills.forEach(function(k){rmK[k.id]=true})});renderRoadmap()});
$("#rm-ca").addEventListener("click",function(){rmS={};rmK={};renderRoadmap()});
$("#rm-done").addEventListener("click",rmDone);
$("#rm-dx").addEventListener("click",function(){$("#rm-dlg").close()});


/* ---------- projects tab ---------- */
var pF={s:"all",t:"all",q:"",v:""},pSem=0,pEditId=null,pCur=null;
function projs(){var p=Store.data.projects;if(!Array.isArray(p))p=Store.data.projects=[];return p}
function pUid(){try{return crypto.randomUUID()}catch(e){return "p"+Date.now().toString(36)+Math.random().toString(36).slice(2,8)}}
function safeUrl(u){try{var x=new URL(u);return /^https?:$/.test(x.protocol)?x.href:""}catch(e){return ""}}
function fdate(i){if(!i)return "Not set";var d=new Date(i.length===10?i+"T00:00:00":i);return isNaN(d)?"Not set":d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})}
function scls(s){return {"Planned":"pl","In Progress":"ip","Completed":"cp"}[s]||"pr"}
function badge(s){return '<span class="stt '+scls(s)+'">'+esc(s)+'</span>'}
function techs(a,max){var x=a.slice(0,max).map(function(t){return '<span>'+esc(t)+'</span>'}).join("");if(a.length>max)x+='<span>+'+(a.length-max)+'</span>';return '<div class="tc">'+(x||'<span class="mut">None</span>')+'</div>'}
function ghLink(p){var u=safeUrl(p.gh);return u?'<a class="ln" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">Open</a>':'<span class="mut">None</span>'}
function acts(id){return '<div class="acts"><button class="btn" type="button" data-a="view" data-id="'+id+'">View</button><button class="btn" type="button" data-a="edit" data-id="'+id+'">Edit</button><button class="btn dng" type="button" data-a="del" data-id="'+id+'">Delete</button></div>'}
function renderProjects(){
 if(!pF.v)pF.v=Store.get("pjView","table");
 var all=projs(),c={Planned:0,"In Progress":0,Completed:0,"Portfolio Ready":0};
 all.forEach(function(p){if(c[p.status]!==undefined)c[p.status]++});
 $("#pj-stats").innerHTML=[["Total projects",all.length],["Completed",c.Completed],["In progress",c["In Progress"]],["Planned",c.Planned],["Portfolio ready",c["Portfolio Ready"]]].map(function(x){return '<div class="card"><b>'+x[1]+'</b><span>'+x[0]+'</span></div>'}).join("");
 document.querySelectorAll("[data-v]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.v===pF.v)});
 var q=pF.q.trim().toLowerCase();
 var list=all.filter(function(p){
  return (pF.s==="all"||String(p.sem)===pF.s)&&(pF.t==="all"||p.status===pF.t)&&(!q||p.name.toLowerCase().indexOf(q)>-1||p.tech.some(function(t){return t.toLowerCase().indexOf(q)>-1}))
 }).sort(function(a,b){return (b.added||"").localeCompare(a.added||"")});
 var h="";
 if(!all.length)h='<div class="card pempty"><h3>No projects yet</h3><p>Add your first project to start building your portfolio.</p><button class="btn pri big" type="button" data-a="new">+ Add New Project</button></div>';
 else if(!list.length)h='<div class="card pempty"><h3>No projects match</h3><p>Clear the search or change the filters.</p></div>';
 else if(pF.v==="table")h='<div class="tw"><table class="pt"><thead><tr><th>Project Name</th><th>Semester</th><th>Technologies</th><th>Status</th><th>Date Added</th><th>GitHub</th><th>Actions</th></tr></thead><tbody>'+list.map(function(p){return '<tr><td><button class="pn" type="button" data-a="view" data-id="'+p.id+'">'+esc(p.name)+'</button></td><td>Semester '+p.sem+'</td><td>'+techs(p.tech,3)+'</td><td>'+badge(p.status)+'</td><td>'+fdate(p.added)+'</td><td>'+ghLink(p)+'</td><td>'+acts(p.id)+'</td></tr>'}).join("")+'</tbody></table></div>';
 else h='<div class="pgrid">'+list.map(function(p){return '<article class="card pc"><div class="top2"><span>Semester '+p.sem+'</span>'+badge(p.status)+'</div><h3>'+esc(p.name)+'</h3><p>'+esc(p.desc||"No description yet.")+'</p>'+techs(p.tech,4)+'<div class="top2"><span>Added '+fdate(p.added)+'</span>'+ghLink(p)+'</div>'+acts(p.id)+'</article>'}).join("")+'</div>';
 $("#pj-list").innerHTML=h;
}
function pPick(n){pSem=n;document.querySelectorAll("#pf-sem button").forEach(function(b){b.setAttribute("aria-checked",+b.dataset.sem===n)})}
function pOpenForm(p){
 pEditId=p?p.id:null;$("#pf-t").textContent=p?"Edit project":"Add New Project";$("#pf-err").textContent="";
 $("#pf-name").value=p?p.name:"";$("#pf-desc").value=p?p.desc:"";$("#pf-tech").value=p?p.tech.join(", "):"";$("#pf-cat").value=p?p.cat:"";
 $("#pf-st").value=p?p.status:"Planned";$("#pf-start").value=p?p.start:"";$("#pf-end").value=p?p.end:"";$("#pf-gh").value=p?p.gh:"";$("#pf-live").value=p?p.live:"";$("#pf-notes").value=p?p.notes:"";
 pPick(p?p.sem:0);$("#pj-form").showModal();
}
function pSave(e){
 e.preventDefault();
 var v=function(i){return $("#pf-"+i).value.trim()},err="",name=v("name"),gh=v("gh"),live=v("live"),start=v("start"),end=v("end");
 if(!pSem)err="Choose a semester first.";
 else if(!name)err="Enter a project name.";
 else if(!start)err="Choose a start date.";
 else if(end&&end<start)err="The completion date cannot be before the start date.";
 else if(gh&&!safeUrl(gh))err="The GitHub URL must start with http:// or https://";
 else if(live&&!safeUrl(live))err="The live URL must start with http:// or https://";
 if(err){$("#pf-err").textContent=err;return}
 var seen={},tech=v("tech").split(",").map(function(t){return t.trim()}).filter(function(t){var k=t.toLowerCase();if(!t||seen[k])return false;seen[k]=1;return true}).slice(0,25);
 var rec={sem:pSem,name:name,desc:v("desc"),tech:tech,cat:v("cat"),start:start,end:end,status:$("#pf-st").value,gh:gh?safeUrl(gh):"",live:live?safeUrl(live):"",notes:v("notes"),updated:new Date().toISOString()};
 var all=projs();
 if(pEditId){var o=all.filter(function(p){return p.id===pEditId})[0];if(o)Object.assign(o,rec)}
 else{rec.id=pUid();rec.added=rec.updated;all.push(rec)}
 Store.save();$("#pj-form").close();renderProjects();toast(pEditId?"Project updated":"Project added");
 if(pCur&&pEditId===pCur)pShow(pCur);
}
function pFind(id){return projs().filter(function(p){return p.id===id})[0]}
function pShow(id){
 var p=pFind(id);if(!p)return;pCur=id;
 var gh=safeUrl(p.gh),lv=safeUrl(p.live),lk=function(u){return u?'<a class="ln" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(u)+'</a>':'<span class="mut">Not added</span>'};
 $("#pv-t").textContent=p.name;
 $("#pv-b").innerHTML='<dl class="dg"><div><dt>Status</dt><dd>'+badge(p.status)+'</dd></div><div><dt>Semester</dt><dd>Semester '+p.sem+'</dd></div><div><dt>Category</dt><dd>'+esc(p.cat||"Not set")+'</dd></div><div><dt>Date added</dt><dd>'+fdate(p.added)+'</dd></div><div><dt>Start date</dt><dd>'+fdate(p.start)+'</dd></div><div><dt>Completion date</dt><dd>'+fdate(p.end)+'</dd></div><div class="full"><dt>Description</dt><dd>'+(esc(p.desc)||'<span class="mut">No description</span>')+'</dd></div><div class="full"><dt>Technologies</dt><dd>'+techs(p.tech,50)+'</dd></div><div><dt>GitHub repository</dt><dd>'+lk(gh)+'</dd></div><div><dt>Live project</dt><dd>'+lk(lv)+'</dd></div><div class="full"><dt>Personal notes</dt><dd>'+(esc(p.notes)||'<span class="mut">No notes</span>')+'</dd></div><div class="full"><dt>Last updated</dt><dd>'+fdate(p.updated)+'</dd></div></dl>';
 var d=$("#pj-view");if(!d.open)d.showModal();
}
function pAsk(id){var p=pFind(id);if(!p)return;pCur=id;$("#pd-m").textContent='You are about to delete "'+p.name+'".';$("#pj-view").open&&$("#pj-view").close();$("#pj-del").showModal()}
$("#pj-add").addEventListener("click",function(){pOpenForm(null)});
$("#pj-list").addEventListener("click",function(e){
 var b=e.target.closest("[data-a]");if(!b)return;var a=b.dataset.a,id=b.dataset.id;
 if(a==="new")pOpenForm(null);else if(a==="view")pShow(id);else if(a==="edit")pOpenForm(pFind(id));else if(a==="del")pAsk(id);
});
$("#pv-edit").addEventListener("click",function(){var p=pFind(pCur);$("#pj-view").close();if(p)pOpenForm(p)});
$("#pv-del").addEventListener("click",function(){pAsk(pCur)});
$("#pd-ok").addEventListener("click",function(){
 var all=projs(),i=all.findIndex(function(p){return p.id===pCur});
 if(i>-1)all.splice(i,1);pCur=null;Store.save();$("#pj-del").close();renderProjects();toast("Project deleted");
});
document.querySelectorAll("[data-close]").forEach(function(b){b.addEventListener("click",function(){document.getElementById(b.dataset.close).close()})});
$("#pf").addEventListener("submit",pSave);
$("#pf-sem").innerHTML=[3,4,5,6,7,8].map(function(n){return '<button type="button" role="radio" aria-checked="false" data-sem="'+n+'" aria-label="Semester '+n+'">S'+n+'</button>'}).join("");
$("#pf-sem").addEventListener("click",function(e){var b=e.target.closest("[data-sem]");if(b)pPick(+b.dataset.sem)});
$("#pj-q").addEventListener("input",function(){pF.q=this.value;renderProjects()});
$("#pj-fs").addEventListener("change",function(){pF.s=this.value;renderProjects()});
$("#pj-ft").addEventListener("change",function(){pF.t=this.value;renderProjects()});
document.querySelectorAll("[data-v]").forEach(function(b){b.addEventListener("click",function(){pF.v=b.dataset.v;Store.set("pjView",pF.v);renderProjects()})});


/* ---------- remote jobs tab ---------- */
var RJD=remoteJobsData;
var AST=["Interested","Preparing","Applied","Assessment","Interview","Selected","Rejected"],ACL={Interested:"pl",Preparing:"pp",Applied:"ap",Assessment:"ip",Interview:"iv",Selected:"cp",Rejected:"rj"};
var PLAT=[["LinkedIn Jobs","https://www.linkedin.com/jobs/","A large general job board. Use its Remote work-type filter."],["Upwork","https://www.upwork.com/","A freelance marketplace for contract and project work."],["Wellfound","https://wellfound.com/jobs","A job board focused on startups."],["Remote OK","https://remoteok.com/","A job board for remote roles."],["Himalayas","https://himalayas.app/jobs","A remote jobs board with company profiles."],["We Work Remotely","https://weworkremotely.com/","A long-running remote jobs board."],["Remotive","https://remotive.com/","A remote jobs board with tech categories."],["Indeed","https://www.indeed.com/","A general job search engine."],["Rozee.pk","https://www.rozee.pk/","A job portal for Pakistan."]];
var rjSub="",rjSem=0,rjCur=null,aF={q:"",s:"all",w:"all"},aEdit=null,aDelId=null;
function jchk(){var c=Store.data.jobChk;if(!c||typeof c!=="object"||Array.isArray(c))c=Store.data.jobChk={};return c}
function apps(){var a=Store.data.apps;if(!Array.isArray(a))a=Store.data.apps=[];return a}
function jobSem(n){return RJD.sems.filter(function(s){return s.n===n})[0]}
function jobFind(id){var r=null;RJD.sems.forEach(function(s){s.jobs.forEach(function(j){if(j.id===id)r={s:s,j:j}})});return r}
function lvlTag(t){return /intern/i.test(t)?"Internship":/freelanc/i.test(t)?"Freelance or contract":/junior/i.test(t)?"Junior role":"Entry level, check each posting"}
function items(s,j){
 var o=[{id:j.id+"-a",t:"I can do this: "+j.does}];
 s.projects.forEach(function(p,i){o.push({id:"s"+s.n+"-p"+i,t:"Built project: "+p})});
 o.push({id:"s"+s.n+"-gh",t:"My projects are on GitHub with clear descriptions"},{id:"s"+s.n+"-ex",t:"I can explain my projects and technical decisions"},{id:j.id+"-rq",t:"I read this posting's requirements and I meet them"},{id:j.id+"-pk",t:"I confirmed the role accepts applicants from Pakistan"});
 return o;
}
function ready(s,j){var c=jchk(),it=items(s,j),n=0;it.forEach(function(x){if(c[x.id])n++});return [n,it.length]}
function rjSetSub(v){
 rjSub=v;Store.set("rjSub",v);
 ["road","apps","plat"].forEach(function(k){$("#rs-"+k).hidden=k!==v});
 document.querySelectorAll("[data-rs]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.rs===v)});
}
function renderJobs(){
 if(!rjSub)rjSub=Store.get("rjSub","road");
 if(!rjSem)rjSem=Store.get("rjSem",Store.get("semester",3));
 $("#rj-top").textContent=RJD.top[0]+" "+RJD.top[1];
 rjSetSub0();
 $("#rj-sems").innerHTML=RJD.sems.map(function(s){return '<button type="button" data-sem="'+s.n+'" aria-pressed="'+(s.n===rjSem)+'">After Semester '+s.n+'</button>'}).join("");
 var s=jobSem(rjSem),c=jchk(),pd=0;
 s.projects.forEach(function(p,i){if(c["s"+s.n+"-p"+i])pd++});
 var tags={};s.jobs.forEach(function(j){tags[lvlTag(j.title)]=1});
 $("#rj-sem").innerHTML='<div class="card rjh">'+(s.stage?'<span class="stage">'+esc(s.stage)+'</span>':'')+'<h2>After Semester '+s.n+': '+esc(s.name)+'</h2>'+s.intro.map(function(t){return '<p>'+esc(t)+'</p>'}).join("")+'</div>'+
  '<div class="rj2"><div class="card"><h3>Required technical skills</h3><div class="tc">'+s.skills.map(function(k){return '<span>'+esc(k)+'</span>'}).join("")+'</div></div>'+
  '<div class="card"><h3>Recommended experience level</h3><div class="tc" style="margin-bottom:10px">'+Object.keys(tags).map(function(k){return '<span>'+esc(k)+'</span>'}).join("")+'</div>'+s.notes.map(function(t){return '<p>'+esc(t)+'</p>'}).join("")+'</div>'+
  '<div class="card" style="grid-column:1/-1"><h3>Portfolio evidence required ('+pd+' of '+s.projects.length+' built)</h3><p>'+esc(s.projIntro||"Build these projects first:")+'</p><ul class="pl2">'+s.projects.map(function(p,i){var id="s"+s.n+"-p"+i,on=!!c[id];return '<li class="'+(on?'on':'')+'" data-t="'+id+'">'+chk(id,on,"Built project: "+p,1)+'<span>'+esc(p)+'</span></li>'}).join("")+'</ul></div></div>'+
  '<h2 style="margin-top:28px">Recommended job titles</h2><p class="sub">Select a role to see its details and readiness checklist.'+(s.jobs.some(function(j){return j.prio})?' Roles marked Priority are the ones your roadmap says to focus on.':'')+'</p><div class="jg">'+
  s.jobs.map(function(j){var r=ready(s,j),pc=Math.round(r[0]/r[1]*100);return '<button type="button" class="card jc" data-job="'+j.id+'"><div class="jt">'+(j.prio?'<span class="tag2 star">Priority</span>':'')+'<span class="tag2">'+esc(lvlTag(j.title))+'</span></div><h3>'+esc(j.title)+'</h3><p>'+esc(j.does)+'</p><div><div class="rd"><span>Readiness</span><span>'+r[0]+'/'+r[1]+(r[0]===r[1]?' ready to apply':'')+'</span></div>'+bar("jr"+j.id,pc)+'</div></button>'}).join("")+'</div>';
 renderAps();renderPlat();
 requestAnimationFrame(function(){requestAnimationFrame(function(){document.querySelectorAll("#rj-sem [data-w]").forEach(function(el){var w=+el.dataset.w;prevW[el.dataset.id]=w;el.style.width=w+"%"})})});
 if(rjCur&&$("#rj-job").open)showJob(rjCur,true);
}
function rjSetSub0(){rjSetSubUi(rjSub)}
function rjSetSubUi(v){["road","apps","plat"].forEach(function(k){$("#rs-"+k).hidden=k!==v});document.querySelectorAll("[data-rs]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.rs===v)})}
function showJob(id,keep){
 var f=jobFind(id);if(!f)return;var s=f.s,j=f.j,c=jchk(),it=items(s,j),r=ready(s,j);rjCur=id;
 var q=encodeURIComponent(j.title+" remote");
 var a=document.activeElement,fs=keep&&a&&a.dataset&&a.dataset.chk?'[data-chk="'+a.dataset.chk+'"]':null,sc=$("#rjj-b").scrollTop;
 $("#rjj-t").textContent=j.title;
 $("#rjj-b").innerHTML='<div class="jt">'+(j.prio?'<span class="tag2 star">Priority</span>':'')+'<span class="tag2">After Semester '+s.n+'</span><span class="tag2">'+esc(lvlTag(j.title))+'</span></div>'+
 '<div class="dsec"><h4>Semester level</h4><p>After Semester '+s.n+': '+esc(s.name)+'</p></div>'+
 '<div class="dsec"><h4>Required skills</h4><div class="tc">'+s.skills.map(function(k){return '<span>'+esc(k)+'</span>'}).join("")+'</div></div>'+
 '<div class="dsec"><h4>Responsibilities</h4><p>'+esc(j.does)+'</p></div>'+
 '<div class="dsec"><h4>Required projects</h4><ul class="b">'+s.projects.map(function(p){return '<li>'+esc(p)+'</li>'}).join("")+'</ul></div>'+
 '<div class="dsec"><h4>Suggested preparation</h4><ul class="b"><li>'+esc((s.projIntro||"Build these projects first:").replace(/:$/,""))+', then upload them to GitHub.</li>'+(j.prio?'<li>Your roadmap lists this role as a priority for this semester.</li>':'')+s.notes.map(function(t){return '<li>'+esc(t)+'</li>'}).join("")+'<li>Read each posting\'s requirements and country rules before applying.</li></ul></div>'+
 '<div class="dsec"><h4>Job readiness checklist ('+r[0]+' of '+r[1]+')</h4>'+bar("jd"+j.id,Math.round(r[0]/r[1]*100))+'<div style="margin-top:8px">'+it.map(function(x){var on=!!c[x.id];return '<div class="chk-row'+(on?' on':'')+'" data-t="'+x.id+'">'+chk(x.id,on,x.t,1)+'<span>'+esc(x.t)+'</span></div>'}).join("")+'</div>'+(r[0]===r[1]?'<p class="mile" style="margin-top:10px">Checklist complete. Remember to check Pakistan eligibility on the actual posting.</p>':'')+'</div>'+
 '<div class="dsec"><h4>Search links (not verified vacancies)</h4><p><a class="ln" target="_blank" rel="noopener noreferrer" href="https://www.linkedin.com/jobs/search/?keywords='+q+'">Search LinkedIn Jobs</a> &nbsp;|&nbsp; <a class="ln" target="_blank" rel="noopener noreferrer" href="https://www.indeed.com/jobs?q='+q+'">Search Indeed</a></p></div>';
 var d=$("#rj-job");if(!d.open)d.showModal();
 requestAnimationFrame(function(){requestAnimationFrame(function(){document.querySelectorAll("#rjj-b [data-w]").forEach(function(el){prevW[el.dataset.id]=+el.dataset.w;el.style.width=el.dataset.w+"%"})})});
 $("#rjj-b").scrollTop=sc;if(fs){var e=$(fs);if(e)e.focus({preventScroll:true})}
}
function jtoggle(id){var c=jchk();if(c[id])delete c[id];else c[id]=1;Store.save();renderJobs()}
function renderPlat(){$("#rj-plat").innerHTML=PLAT.map(function(x){return '<div class="card"><span class="tag2" style="align-self:flex-start">Job-search link</span><h3>'+esc(x[0])+'</h3><p>'+esc(x[2])+'</p><a class="btn" style="text-align:center;text-decoration:none;color:inherit" href="'+x[1]+'" target="_blank" rel="noopener noreferrer">Open '+esc(x[0])+'</a></div>'}).join("")}
function stSel(a){return '<select class="stsel stt '+ACL[a.status]+'" data-sid="'+a.id+'" aria-label="Status for '+esc(a.title)+' at '+esc(a.company)+'">'+AST.map(function(s){return '<option'+(s===a.status?' selected':'')+'>'+s+'</option>'}).join("")+'</select>'}
function renderAps(){
 var all=apps(),n=function(f){return all.filter(f).length};
 var prog={Preparing:1,Applied:1,Assessment:1,Interview:1};
 $("#aj-stats").innerHTML=[["Total applications",all.length],["In progress",n(function(a){return prog[a.status]})],["Interviews",n(function(a){return a.status==="Interview"})],["Selected",n(function(a){return a.status==="Selected"})],["Rejected",n(function(a){return a.status==="Rejected"})]].map(function(x){return '<div class="card"><b>'+x[1]+'</b><span>'+x[0]+'</span></div>'}).join("");
 var q=aF.q.trim().toLowerCase();
 var list=all.filter(function(a){return (aF.s==="all"||a.status===aF.s)&&(aF.w==="all"||a.wt===aF.w)&&(!q||[a.company,a.title,a.loc].some(function(t){return (t||"").toLowerCase().indexOf(q)>-1}))}).sort(function(a,b){return (b.date||"").localeCompare(a.date||"")||(b.added||"").localeCompare(a.added||"")});
 var h;
 if(!all.length)h='<div class="card pempty"><h3>No applications yet</h3><p>Add a role you are interested in or have applied to.</p><button class="btn pri big" type="button" data-aa="new">+ Add Job Application</button></div>';
 else if(!list.length)h='<div class="card pempty"><h3>No applications match</h3><p>Clear the search or change the filters.</p></div>';
 else h='<div class="tw"><table class="pt"><thead><tr><th>Company</th><th>Job Title</th><th>Application Date</th><th>Work Type</th><th>Status</th><th>Job Link</th><th>Actions</th></tr></thead><tbody>'+list.map(function(a){var u=safeUrl(a.url);return '<tr><td><b>'+esc(a.company)+'</b></td><td>'+esc(a.title)+'</td><td>'+(a.date?fdate(a.date):'<span class="mut">Not applied yet</span>')+'</td><td>'+esc(a.wt)+'</td><td>'+stSel(a)+'</td><td>'+(u?'<a class="ln" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">Open</a>':'<span class="mut">None</span>')+'</td><td><div class="acts"><button class="btn" type="button" data-aa="edit" data-id="'+a.id+'">Edit</button><button class="btn dng" type="button" data-aa="del" data-id="'+a.id+'">Delete</button></div></td></tr>'}).join("")+'</tbody></table></div>';
 $("#aj-list").innerHTML=h;
 $("#af-tis").innerHTML=RJD.sems.reduce(function(o,s){return o.concat(s.jobs.map(function(j){return j.title}))},[]).filter(function(t,i,a){return a.indexOf(t)===i}).map(function(t){return '<option value="'+esc(t)+'">'}).join("");
}
function aOpen(a,title){
 aEdit=a?a.id:null;$("#af-t").textContent=a?"Edit Job Application":"Add Job Application";$("#af-err").textContent="";
 $("#af-co").value=a?a.company:"";$("#af-ti").value=a?a.title:(title||"");$("#af-lo").value=a?a.loc:"";$("#af-wt").value=a?a.wt:"Remote";$("#af-url").value=a?a.url:"";$("#af-dt").value=a?a.date:"";$("#af-st").value=a?a.status:"Interested";$("#af-cp").value=a?a.comp:"";$("#af-no").value=a?a.notes:"";
 $("#aj-form").showModal();
}
function aSave(e){
 e.preventDefault();var v=function(i){return $("#af-"+i).value.trim()},err="",url=v("url"),st=v("st");
 var needDate={Applied:1,Assessment:1,Interview:1,Selected:1,Rejected:1};
 if(!v("co"))err="Enter the company name.";
 else if(!v("ti"))err="Enter the job title.";
 else if(url&&!safeUrl(url))err="The job posting URL must start with http:// or https://";
 else if(needDate[st]&&!v("dt"))err="Choose the date applied for this status.";
 if(err){$("#af-err").textContent=err;return}
 var rec={company:v("co"),title:v("ti"),loc:v("lo"),wt:v("wt"),url:url?safeUrl(url):"",date:v("dt"),status:st,comp:v("cp"),notes:v("no"),updated:new Date().toISOString()},all=apps();
 if(aEdit){var o=all.filter(function(a){return a.id===aEdit})[0];if(o)Object.assign(o,rec)}else{rec.id=pUid();rec.added=rec.updated;all.push(rec)}
 Store.save();$("#aj-form").close();renderAps();toast(aEdit?"Application updated":"Application added");
}
function aFind(id){return apps().filter(function(a){return a.id===id})[0]}
document.querySelectorAll("[data-rs]").forEach(function(b){b.addEventListener("click",function(){rjSub=b.dataset.rs;Store.set("rjSub",rjSub);rjSetSubUi(rjSub)})});
$("#rj-sems").addEventListener("click",function(e){var b=e.target.closest("[data-sem]");if(b){rjSem=+b.dataset.sem;Store.set("rjSem",rjSem);renderJobs()}});
$("#rj-sem").addEventListener("click",function(e){
 var c=e.target.closest("[data-chk]");if(c){jtoggle(c.dataset.chk);return}
 var t=e.target.closest("li[data-t]");if(t){jtoggle(t.dataset.t);return}
 var j=e.target.closest("[data-job]");if(j)showJob(j.dataset.job);
});
$("#rjj-b").addEventListener("click",function(e){var c=e.target.closest("[data-chk]");if(c){jtoggle(c.dataset.chk);return}var t=e.target.closest("[data-t]");if(t)jtoggle(t.dataset.t)});
$("#rjj-track").addEventListener("click",function(){var f=jobFind(rjCur);$("#rj-job").close();aOpen(null,f?f.j.title:"");rjSub="apps";Store.set("rjSub","apps");rjSetSubUi("apps")});
$("#aj-add").addEventListener("click",function(){aOpen(null)});
$("#aj-list").addEventListener("click",function(e){var b=e.target.closest("[data-aa]");if(!b)return;var a=b.dataset.aa;
 if(a==="new")aOpen(null);else if(a==="edit")aOpen(aFind(b.dataset.id));
 else if(a==="del"){var r=aFind(b.dataset.id);if(r){aDelId=r.id;$("#ad-m").textContent='You are about to delete your application to "'+r.company+'" for "'+r.title+'".';$("#aj-del").showModal()}}});
$("#aj-list").addEventListener("change",function(e){var s=e.target.closest("[data-sid]");if(!s)return;var a=aFind(s.dataset.sid);if(a){a.status=s.value;a.updated=new Date().toISOString();Store.save();renderAps()}});
$("#ad-ok").addEventListener("click",function(){var all=apps(),i=all.findIndex(function(a){return a.id===aDelId});if(i>-1)all.splice(i,1);aDelId=null;Store.save();$("#aj-del").close();renderAps();toast("Application deleted")});
$("#af").addEventListener("submit",aSave);
$("#aj-q").addEventListener("input",function(){aF.q=this.value;renderAps()});
$("#aj-fs").addEventListener("change",function(){aF.s=this.value;renderAps()});
$("#aj-fw").addEventListener("change",function(){aF.w=this.value;renderAps()});


/* ---------- daily learning tab ---------- */
var lF={q:"",r:"all",d:"",c:"all",s:"all"},lV="",lMon=null,lSel="",lEdit=null,lCur=null;
function lents(){var a=Store.data.learn;if(!Array.isArray(a))a=Store.data.learn=[];return a}
function ymd(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function pday(s){var a=s.split("-");return new Date(+a[0],+a[1]-1,+a[2])}
function today(){return ymd(new Date())}
function wkday(s){return pday(s).toLocaleDateString(undefined,{weekday:"long"})}
function wkStart(d){var x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x}
function addD(d,n){var x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()+n);return x}
function range(k){
 var n=new Date(),ws=wkStart(n),ms=new Date(n.getFullYear(),n.getMonth(),1);
 if(k==="today")return [today(),today()];
 if(k==="week")return [ymd(ws),ymd(addD(ws,6))];
 if(k==="lweek")return [ymd(addD(ws,-7)),ymd(addD(ws,-1))];
 if(k==="month")return [ymd(ms),ymd(new Date(n.getFullYear(),n.getMonth()+1,0))];
 if(k==="lmonth")return [ymd(new Date(n.getFullYear(),n.getMonth()-1,1)),ymd(new Date(n.getFullYear(),n.getMonth(),0))];
 return null;
}
function lsort(a,b){return b.date.localeCompare(a.date)||(b.created||"").localeCompare(a.created||"")}
function streaks(){
 var set={};lents().forEach(function(e){set[e.date]=1});
 var d=pday(today()),c=0;if(!set[ymd(d)])d=addD(d,-1);
 while(set[ymd(d)]){c++;d=addD(d,-1)}
 var days=Object.keys(set).sort(),best=0,run=0,prev=null;
 days.forEach(function(s){var t=pday(s);if(prev&&Math.round((t-prev)/864e5)===1)run++;else run=1;if(run>best)best=run;prev=t});
 return [c,best];
}
function lcard(e){
 return '<button type="button" class="card le" data-e="'+e.id+'"><div class="jt"><span class="tag2 star">'+esc(e.cat)+'</span><span class="tag2">Semester '+e.sem+'</span><span class="tag2">'+esc(e.diff)+'</span><span class="when">'+esc(wkday(e.date))+', '+fdate(e.date)+'</span></div><h3 style="margin-top:10px">'+esc(e.title)+'</h3>'+(e.tech?'<div class="tc"><span>'+esc(e.tech)+'</span></div>':'')+'<p>'+esc(e.learned)+'</p></button>';
}
function renderLearn(){
 if(!lV)lV=Store.get("lnView","tl");
 if(!lMon){var n=new Date();lMon=new Date(n.getFullYear(),n.getMonth(),1)}
 var all=lents().slice().sort(lsort),ws=range("week"),ms=range("month"),st=streaks();
 var inR=function(r){return all.filter(function(e){return e.date>=r[0]&&e.date<=r[1]}).length};
 var rc=all[0];
 $("#ln-stats").innerHTML=[["Total entries",all.length],["This week",inR(ws)],["This month",inR(ms)],["Current streak",st[0]+(st[0]===1?" day":" days"),"Best: "+st[1]]].map(function(x){return '<div class="card"><b>'+x[1]+'</b><span>'+x[0]+(x[2]?' (best '+st[1]+')':'')+'</span></div>'}).join("")+
  '<div class="card recent"><b>'+(rc?esc(rc.title):'None yet')+'</b><span>Most recent entry'+(rc?' ('+fdate(rc.date)+')':'')+'</span></div>';
 document.querySelectorAll("[data-lv]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.lv===lV)});
 $("#lv-tl").hidden=lV!=="tl";$("#lv-cal").hidden=lV!=="cal";
 $("#ln-fd").hidden=lF.r!=="date";
 var q=lF.q.trim().toLowerCase(),rg=lF.r==="date"?(lF.d?[lF.d,lF.d]:null):range(lF.r);
 var list=all.filter(function(e){
  return (!rg||(e.date>=rg[0]&&e.date<=rg[1]))&&(lF.c==="all"||e.cat===lF.c)&&(lF.s==="all"||String(e.sem)===lF.s)&&(!q||[e.title,e.learned,e.tech,e.notes,e.cat].some(function(t){return (t||"").toLowerCase().indexOf(q)>-1}))
 });
 var h="";
 if(!all.length)h='<div class="card pempty"><h3>Your journal is empty</h3><p>Record the first thing you learned today.</p><button class="btn pri big" type="button" data-la="new">+ Add What I Learned Today</button></div>';
 else if(!list.length)h='<div class="card pempty"><h3>No entries match</h3><p>Clear the search or change the filters.</p></div>';
 else{
  var cur="",g="";
  list.forEach(function(e){if(e.date!==cur){cur=e.date;h+='<div class="dgrp">'+esc(wkday(e.date))+', '+fdate(e.date)+'</div>'}h+=lcard(e)});
  h='<div class="tlv">'+h+'</div>';
 }
 $("#ln-list").innerHTML=h;
 $("#ln-count").textContent=all.length?('Showing '+list.length+' of '+all.length+' entries. Weeks start on Monday.'):"";
 renderCal(all);
}
function renderCal(all){
 var y=lMon.getFullYear(),m=lMon.getMonth(),first=new Date(y,m,1),n=new Date(y,m+1,0).getDate(),lead=(first.getDay()+6)%7,by={},td=today();
 all.forEach(function(e){(by[e.date]=by[e.date]||[]).push(e)});
 $("#cal-t").textContent=first.toLocaleDateString(undefined,{month:"long",year:"numeric"});
 var g="Mon Tue Wed Thu Fri Sat Sun".split(" ").map(function(d){return '<div class="wd">'+d+'</div>'}).join("");
 for(var i=0;i<lead;i++)g+='<div class="dy blank" aria-hidden="true"></div>';
 for(var d=1;d<=n;d++){var s=y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0"),c=(by[s]||[]).length;
  g+='<button type="button" class="dy'+(c?' has':'')+(s===td?' tdy':'')+(s===lSel?' sel':'')+'" data-d="'+s+'" aria-pressed="'+(s===lSel)+'" aria-label="'+fdate(s)+', '+c+(c===1?' entry':' entries')+'">'+d+(c?'<i>'+c+'</i>':'')+'</button>'}
 $("#cal-g").innerHTML=g;
 var h="";
 if(lSel){var es=(by[lSel]||[]).slice().sort(lsort);
  h='<div class="card" style="margin-top:16px"><div class="phead" style="align-items:center"><h3 style="margin:0;font:700 18px var(--fd)">'+esc(wkday(lSel))+', '+fdate(lSel)+'</h3><button class="btn pri" type="button" data-la="newd">+ Add entry for this date</button></div><div style="margin-top:12px">'+(es.length?es.map(lcard).join(""):'<p class="mut" style="margin:0">No entries on this date.</p>')+'</div></div>'}
 else h='<p class="hint2" style="margin-top:14px">Highlighted days have entries. Select a day to see them.</p>';
 $("#cal-d").innerHTML=h;
}
function lOpen(e,date){
 lEdit=e?e.id:null;$("#lf-t").textContent=e?"Edit Learning Entry":"Add What I Learned Today";$("#lf-err").textContent="";
 $("#lf-ti").value=e?e.title:"";$("#lf-le").value=e?e.learned:"";$("#lf-ca").value=e?e.cat:"Python";$("#lf-te").value=e?e.tech:"";
 $("#lf-se").value=e?e.sem:Store.get("semester",3);$("#lf-dt").value=e?e.date:(date||today());$("#lf-dt").max=today();
 $("#lf-df").value=e?e.diff:"Medium";$("#lf-ur").value=e?e.url:"";$("#lf-no").value=e?e.notes:"";
 $("#ln-form").showModal();
}
function lSave(ev){
 ev.preventDefault();var v=function(i){return $("#lf-"+i).value.trim()},err="",url=v("ur");
 if(!v("ti"))err="Enter a learning title.";
 else if(!v("le"))err="Describe what you learned.";
 else if(!v("dt"))err="Choose the learning date.";
 else if(v("dt")>today())err="The learning date cannot be in the future.";
 else if(url&&!safeUrl(url))err="The resource URL must start with http:// or https://";
 if(err){$("#lf-err").textContent=err;return}
 var rec={title:v("ti"),learned:v("le"),cat:$("#lf-ca").value,tech:v("te"),sem:+$("#lf-se").value,date:v("dt"),diff:$("#lf-df").value,notes:v("no"),url:url?safeUrl(url):"",updated:new Date().toISOString()},all=lents(),wasEdit=lEdit;
 if(lEdit){var o=lfind(lEdit);if(o)Object.assign(o,rec)}else{rec.id=pUid();rec.created=rec.updated;all.push(rec)}
 Store.save();$("#ln-form").close();lSel=lV==="cal"?rec.date:lSel;
 if(lV==="cal"){var d=pday(rec.date);lMon=new Date(d.getFullYear(),d.getMonth(),1)}
 renderLearn();toast(wasEdit?"Entry updated":"Entry saved");
 if(wasEdit&&lCur===wasEdit)lShow(wasEdit);
}
function lfind(id){return lents().filter(function(e){return e.id===id})[0]}
function ts(i){var d=new Date(i);return isNaN(d)?"":d.toLocaleString(undefined,{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"})}
function lShow(id){
 var e=lfind(id);if(!e)return;lCur=id;var u=safeUrl(e.url);
 $("#lv-t").textContent=e.title;
 $("#lv-b").innerHTML='<div class="jt"><span class="tag2 star">'+esc(e.cat)+'</span><span class="tag2">Semester '+e.sem+'</span><span class="tag2">'+esc(e.diff)+'</span></div><dl class="dg"><div><dt>Learning date</dt><dd>'+esc(wkday(e.date))+', '+fdate(e.date)+'</dd></div><div><dt>Related technology</dt><dd>'+(esc(e.tech)||'<span class="mut">Not set</span>')+'</dd></div><div class="full"><dt>What I learned</dt><dd>'+esc(e.learned)+'</dd></div><div class="full"><dt>Personal notes</dt><dd>'+(esc(e.notes)||'<span class="mut">No notes</span>')+'</dd></div><div class="full"><dt>Resource</dt><dd>'+(u?'<a class="ln" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(u)+'</a>':'<span class="mut">No resource added</span>')+'</dd></div><div><dt>Created</dt><dd>'+esc(ts(e.created))+'</dd></div><div><dt>Last updated</dt><dd>'+esc(ts(e.updated))+'</dd></div><div class="full"><dt>Entry ID</dt><dd class="mut">'+esc(e.id)+'</dd></div></dl>';
 var d=$("#ln-view");if(!d.open)d.showModal();
}
async function lSaveFile(name,text){
 var r=await saveFile(name,text);
 if(r==="declined")return;
 toast(r==="saved"?"Export ready":r==="clipboard"?"Downloads are unavailable here. The export was copied to your clipboard.":"Could not export. Please try again.");
}
function csvCell(v){v=String(v==null?"":v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'}
function lExport(kind){
 var all=lents().slice().sort(lsort);
 if(!all.length){toast("There are no entries to export yet.");return}
 var stamp=today();
 if(kind==="json")lSaveFile("learning-history-"+stamp+".json",JSON.stringify({app:"ai-engineer-command-center",type:"learning-history",exported:new Date().toISOString(),entries:all},null,2));
 else{
  var cols=[["id","ID"],["date","Date"],["day","Day"],["title","Title"],["cat","Category"],["tech","Technology"],["sem","Semester"],["diff","Difficulty"],["learned","What I learned"],["notes","Notes"],["url","Resource URL"],["created","Created"],["updated","Updated"]];
  var rows=[cols.map(function(c){return csvCell(c[1])}).join(",")].concat(all.map(function(e){return cols.map(function(c){return csvCell(c[0]==="day"?wkday(e.date):e[c[0]])}).join(",")}));
  lSaveFile("learning-history-"+stamp+".csv","\ufeff"+rows.join("\r\n"));
 }
}
$("#ln-add").addEventListener("click",function(){lOpen(null)});
document.querySelectorAll("[data-lv]").forEach(function(b){b.addEventListener("click",function(){lV=b.dataset.lv;Store.set("lnView",lV);renderLearn()})});
function lClick(e){
 var a=e.target.closest("[data-la]");if(a){lOpen(null,a.dataset.la==="newd"?lSel:null);return}
 var c=e.target.closest("[data-e]");if(c)lShow(c.dataset.e);
}
$("#ln-list").addEventListener("click",lClick);$("#cal-d").addEventListener("click",lClick);
$("#cal-g").addEventListener("click",function(e){var b=e.target.closest("[data-d]");if(b){lSel=lSel===b.dataset.d?"":b.dataset.d;renderLearn()}});
$("#cal-p").addEventListener("click",function(){lMon=new Date(lMon.getFullYear(),lMon.getMonth()-1,1);renderLearn()});
$("#cal-n").addEventListener("click",function(){lMon=new Date(lMon.getFullYear(),lMon.getMonth()+1,1);renderLearn()});
$("#cal-n0").addEventListener("click",function(){var n=new Date();lMon=new Date(n.getFullYear(),n.getMonth(),1);lSel=today();renderLearn()});
$("#lf").addEventListener("submit",lSave);
$("#lv-edit").addEventListener("click",function(){var e=lfind(lCur);$("#ln-view").close();if(e)lOpen(e)});
$("#lv-del").addEventListener("click",function(){var e=lfind(lCur);if(!e)return;$("#ld-m").textContent='You are about to delete "'+e.title+'" ('+fdate(e.date)+').';$("#ln-view").close();$("#ln-del").showModal()});
$("#ld-ok").addEventListener("click",function(){var all=lents(),i=all.findIndex(function(e){return e.id===lCur});if(i>-1)all.splice(i,1);lCur=null;Store.save();$("#ln-del").close();renderLearn();toast("Entry deleted")});
$("#ln-q").addEventListener("input",function(){lF.q=this.value;renderLearn()});
$("#ln-fr").addEventListener("change",function(){lF.r=this.value;renderLearn()});
$("#ln-fd").addEventListener("change",function(){lF.d=this.value;renderLearn()});
$("#ln-fc").addEventListener("change",function(){lF.c=this.value;renderLearn()});
$("#ln-fs").addEventListener("change",function(){lF.s=this.value;renderLearn()});
$("#ln-ecsv").addEventListener("click",function(){lExport("csv")});
$("#ln-ejson").addEventListener("click",function(){lExport("json")});


/* ---------- screen time tab ---------- */
var DEVS=["Laptop","Mobile","Tablet","Desktop","Other"],DCOL={Laptop:"#2f6bff",Mobile:"#22e0ff",Tablet:"#8a7bff",Desktop:"#3ddc97",Other:"#ffb84d"};
var sP={k:"",from:"",to:"",q:"",dev:"all"},sEdit=null,sDelId=null;
function srecs(){var a=Store.data.screen;if(!Array.isArray(a))a=Store.data.screen=[];return a}
function fmtM(m){m=Math.round(m);var hr=Math.floor(m/60),r=m%60;return hr?(hr+" h"+(r?" "+r+" min":"")):(r+" min")}
function sdays(a,b){var o=[],d=pday(a),e=pday(b);while(d<=e&&o.length<800){o.push(ymd(d));d=addD(d,1)}return o}
function sIn(a,b){return srecs().filter(function(r){return r.date>=a&&r.date<=b})}
function sStat(list){
 var t={},dev={},sum=0,hi=null,lo=null,top=null;
 list.forEach(function(r){t[r.date]=(t[r.date]||0)+r.mins;dev[r.device]=(dev[r.device]||0)+r.mins});
 var ds=Object.keys(t);
 ds.forEach(function(d){sum+=t[d];if(hi===null||t[d]>t[hi])hi=d;if(lo===null||t[d]<t[lo])lo=d});
 Object.keys(dev).forEach(function(k){if(top===null||dev[k]>dev[top])top=k});
 return {sum:sum,n:ds.length,avg:ds.length?sum/ds.length:0,hi:hi,lo:lo,t:t,dev:dev,top:top,count:list.length};
}
function sRange(){
 var t=pday(today()),k=sP.k;
 if(k==="today")return [today(),today()];
 if(k==="yday"){var y=ymd(addD(t,-1));return [y,y]}
 if(k==="7d")return [ymd(addD(t,-6)),today()];
 if(k==="30d")return [ymd(addD(t,-29)),today()];
 if(k==="month")return [ymd(new Date(t.getFullYear(),t.getMonth(),1)),today()];
 return sP.from&&sP.to&&sP.from<=sP.to?[sP.from,sP.to]:null;
}
function dday(s){return s?fdate(s)+" ("+wkday(s).slice(0,3)+")":"None"}
function card(v,l){return '<div class="card"><b>'+v+'</b><span>'+l+'</span></div>'}
/* charts */
var CW=520,CH=250,ML=44,MR=10,MT=12,MB=34;
function nice(mx){var hr=mx/60,s=[.25,.5,1,2,3,4,6,8,12],st=12;for(var i=0;i<s.length;i++){if(hr/s[i]<=5){st=s[i];break}}return {max:Math.max(st,Math.ceil(hr/st)*st)*60,step:st*60}}
function yl(m){return m===0?"0":m%60===0?(m/60)+"h":m<60?m+"m":(m/60).toFixed(1)+"h"}
function frame(n){var g="",ph=CH-MT-MB;for(var v=0;v<=n.max;v+=n.step){var y=MT+ph-v/n.max*ph;g+='<line x1="'+ML+'" x2="'+(CW-MR)+'" y1="'+y+'" y2="'+y+'" stroke="#78aaff" stroke-opacity=".14"/><text x="'+(ML-6)+'" y="'+(y+4)+'" text-anchor="end" fill="#8da2c8" font-size="11">'+yl(v)+'</text>'}return g}
function svg(b,label){return '<svg viewBox="0 0 '+CW+' '+CH+'" role="img" aria-label="'+esc(label)+'">'+b+'</svg>'}
function barChart(items,keys,col,label){
 var tot=items.map(function(it){return keys.reduce(function(a,k){return a+(it.segs[k]||0)},0)}),n=nice(Math.max.apply(null,tot.concat([1])));
 var pw=CW-ML-MR,ph=CH-MT-MB,bw=pw/items.length,w=Math.min(36,bw*.7),every=Math.ceil(items.length/8),o=frame(n);
 items.forEach(function(it,i){
  var x=ML+bw*i+(bw-w)/2,y0=MT+ph;
  keys.forEach(function(k){var v=it.segs[k]||0;if(!v)return;var hh=Math.max(2,v/n.max*ph);y0-=hh;o+='<rect x="'+x+'" y="'+y0+'" width="'+w+'" height="'+hh+'" rx="3" fill="'+col[k]+'"/>'});
  o+='<rect class="hit" tabindex="0" x="'+(ML+bw*i)+'" y="'+MT+'" width="'+bw+'" height="'+ph+'" data-tip="'+esc(it.tip)+'"/>';
  if(i%every===0)o+='<text x="'+(ML+bw*i+bw/2)+'" y="'+(CH-12)+'" text-anchor="middle" fill="#8da2c8" font-size="11">'+esc(it.label)+'</text>';
 });
 return svg(o,label);
}
function lineChart(items,label){
 var n=nice(Math.max.apply(null,items.map(function(i){return i.v}).concat([1]))),pw=CW-ML-MR-20,ph=CH-MT-MB,o=frame(n),pts=[];
 items.forEach(function(it,i){var x=ML+10+(items.length>1?pw*i/(items.length-1):pw/2),y=MT+ph-it.v/n.max*ph;pts.push([x,y,it])});
 var d=pts.map(function(p,i){return (i?"L":"M")+p[0]+" "+p[1]}).join(" ");
 o+='<defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22e0ff" stop-opacity=".35"/><stop offset="1" stop-color="#22e0ff" stop-opacity="0"/></linearGradient></defs>';
 if(pts.length>1)o+='<path d="'+d+' L'+pts[pts.length-1][0]+' '+(MT+ph)+' L'+pts[0][0]+' '+(MT+ph)+' Z" fill="url(#lg)"/><path d="'+d+'" fill="none" stroke="#22e0ff" stroke-width="2.5" stroke-linejoin="round"/>';
 pts.forEach(function(p){o+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="4.5" fill="#22e0ff" stroke="#050b1f" stroke-width="2"/><circle class="hit" tabindex="0" cx="'+p[0]+'" cy="'+p[1]+'" r="15" data-tip="'+esc(p[2].tip)+'"/><text x="'+p[0]+'" y="'+(CH-12)+'" text-anchor="middle" fill="#8da2c8" font-size="11">'+esc(p[2].label)+'</text>'});
 return svg(o,label);
}
function donut(st){
 var C=2*Math.PI*70,off=0,o='<circle cx="100" cy="100" r="70" fill="none" stroke="#ffffff12" stroke-width="26"/>',leg="";
 DEVS.forEach(function(k){var v=st.dev[k]||0;if(!v)return;var f=v/st.sum,len=f*C,pc=Math.round(f*100);
  o+='<circle class="hit" tabindex="0" cx="100" cy="100" r="70" fill="none" stroke="'+DCOL[k]+'" stroke-width="26" stroke-dasharray="'+Math.max(0,len-(f<1?2:0))+' '+C+'" stroke-dashoffset="'+(-off)+'" transform="rotate(-90 100 100)" data-tip="'+esc(k+"\n"+fmtM(v)+" ("+pc+"%)")+'" style="fill:none"/>';
  off+=len;leg+='<div><i style="display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:8px;background:'+DCOL[k]+'"></i>'+k+'<b>'+fmtM(v)+'</b><span class="mut">'+pc+'%</span></div>'});
 o+='<text x="100" y="97" text-anchor="middle" fill="#8da2c8" font-size="11">Total</text><text x="100" y="117" text-anchor="middle" fill="#fff" font-size="15" font-weight="700">'+esc(fmtM(st.sum))+'</text>';
 return '<div class="dn"><svg viewBox="0 0 200 200" role="img" aria-label="Device distribution">'+o+'</svg><div class="leg">'+leg+'</div></div>';
}
function renderScreen(){
 if(!sP.k){sP.k=Store.get("scPeriod","7d");sP.from=Store.get("scFrom","");sP.to=Store.get("scTo","")}
 var all=srecs(),td=today(),t=pday(td),ms=ymd(new Date(t.getFullYear(),t.getMonth(),1));
 var sToday=sStat(sIn(td,td)),sWeek=sStat(sIn(ymd(addD(t,-6)),td)),sMon=sStat(sIn(ms,td));
 $("#sc-top").innerHTML=card(sToday.count?fmtM(sToday.sum):"0 min","Today's screen time")+card(sWeek.n?fmtM(sWeek.avg):"No data","Weekly average (last 7 days)")+card(sMon.n?fmtM(sMon.avg):"No data","Monthly average (per recorded day)")+card(sMon.n?fmtM(sMon.sum):"0 min","Total this month")+card(sMon.hi?fmtM(sMon.t[sMon.hi]):"No data","Highest usage day"+(sMon.hi?" ("+dday(sMon.hi)+")":""))+card(sMon.lo?fmtM(sMon.t[sMon.lo]):"No data","Lowest usage day"+(sMon.lo?" ("+dday(sMon.lo)+")":""));
 document.querySelectorAll("[data-sp]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.sp===sP.k)});
 var cr=$("#sc-cr");cr.hidden=sP.k!=="custom";cr.style.display=sP.k==="custom"?"inline-flex":"none";
 $("#sc-from").value=sP.from;$("#sc-to").value=sP.to;$("#sc-from").max=$("#sc-to").max=td;
 var rg=sRange(),per=rg?sIn(rg[0],rg[1]):[],S=sStat(per),nd=rg?sdays(rg[0],rg[1]).length:0;
 $("#sc-pl").textContent=rg?(rg[0]===rg[1]?fdate(rg[0]):fdate(rg[0])+" to "+fdate(rg[1]))+" ("+nd+(nd===1?" day":" days")+")":(sP.from&&sP.to&&sP.from>sP.to?"The start date must not be after the end date.":"Choose a start date and an end date.");
 $("#sc-per").innerHTML=card(S.count?fmtM(S.sum):"0 min","Total usage")+card(S.n?fmtM(S.avg):"No data","Average per recorded day")+card(S.n+" of "+nd,"Days with records")+card(S.count,"Records")+card(S.hi?fmtM(S.t[S.hi]):"No data","Highest day"+(S.hi?" ("+dday(S.hi)+")":""))+card(S.lo?fmtM(S.t[S.lo]):"No data","Lowest day"+(S.lo?" ("+dday(S.lo)+")":""));
 /* charts */
 var ch="";
 if(!all.length){ch='<div class="card pempty" style="margin-top:14px"><h3>No screen time recorded yet</h3><p>Add your first record and your charts will appear here.</p><button class="btn pri big" type="button" data-sa="new">+ Add Screen Time</button></div>'}
 else{
  var ds=rg?sdays(rg[0],rg[1]):[];if(ds.length>45)ds=ds.filter(function(d){return S.t[d]});
  var by={};per.forEach(function(r){(by[r.date]=by[r.date]||{})[r.device]=(by[r.date][r.device]||0)+r.mins});
  var items=ds.map(function(d){var sg=by[d]||{},tip=dday(d)+"\nTotal "+fmtM(S.t[d]||0);DEVS.forEach(function(k){if(sg[k])tip+="\n"+k+": "+fmtM(sg[k])});return {label:pday(d).toLocaleDateString(undefined,{day:"numeric",month:"short"}),segs:sg,tip:tip}});
  var used=DEVS.filter(function(k){return S.dev[k]}),dayC=S.count&&items.length?'<div class="leg">'+used.map(function(k){return '<span><i style="background:'+DCOL[k]+'"></i>'+k+'</span>'}).join("")+'</div>'+barChart(items,DEVS,DCOL,"Daily screen time"):'<p class="mut">No records in this period.</p>';
  var wk=[],ws=wkStart(t);
  for(var i=7;i>=0;i--){var a=addD(ws,-7*i),b=addD(a,6),st=sStat(sIn(ymd(a),ymd(b)));wk.push({label:a.toLocaleDateString(undefined,{day:"numeric",month:"short"}),segs:{v:st.avg},tip:"Week of "+fdate(ymd(a))+"\nAverage "+(st.n?fmtM(st.avg)+" per recorded day":"no records")+"\nTotal "+fmtM(st.sum)+"\n"+st.n+" recorded "+(st.n===1?"day":"days")})}
  var mo=[];
  for(var j=5;j>=0;j--){var a2=new Date(t.getFullYear(),t.getMonth()-j,1),b2=new Date(t.getFullYear(),t.getMonth()-j+1,0),st2=sStat(sIn(ymd(a2),ymd(b2)));mo.push({label:a2.toLocaleDateString(undefined,{month:"short"}),v:st2.avg,tip:a2.toLocaleDateString(undefined,{month:"long",year:"numeric"})+"\nAverage "+(st2.n?fmtM(st2.avg)+" per recorded day":"no records")+"\nTotal "+fmtM(st2.sum)+"\n"+st2.n+" recorded "+(st2.n===1?"day":"days")})}
  ch='<div class="cgrid"><div class="card"><h3>Daily screen time</h3><p class="cs">Selected period, stacked by device</p>'+dayC+'</div>'+
   '<div class="card"><h3>Device distribution</h3><p class="cs">Selected period</p>'+(S.sum?donut(S):'<p class="mut">No records in this period.</p>')+'</div>'+
   '<div class="card"><h3>Weekly comparison</h3><p class="cs">Average per recorded day, last 8 weeks (Monday to Sunday)</p>'+barChart(wk,["v"],{v:"#2f6bff"},"Weekly comparison")+'</div>'+
   '<div class="card"><h3>Monthly usage trend</h3><p class="cs">Average per recorded day, last 6 months</p>'+lineChart(mo,"Monthly usage trend")+'</div></div>';
 }
 $("#sc-charts").innerHTML=ch;
 /* insights */
 var ins=[];
 if(!all.length)ins.push("Add a few records and your observations will appear here.");
 else if(!S.count)ins.push("There are no records in the selected period.");
 else{
  ins.push("Your average daily screen time is "+fmtM(S.avg)+", across "+S.n+" recorded "+(S.n===1?"day":"days")+" in this period.");
  ins.push("Your highest usage day in this period was "+dday(S.hi)+" at "+fmtM(S.t[S.hi])+".");
  ins.push((S.top)+" accounts for the most recorded time: "+fmtM(S.dev[S.top])+" ("+Math.round(S.dev[S.top]/S.sum*100)+"% of this period's total).");
 }
 if(all.length){
  var A=sStat(sIn(ymd(addD(t,-6)),td)),B=sStat(sIn(ymd(addD(t,-13)),ymd(addD(t,-7))));
  if(A.n&&B.n){var pc=(A.avg-B.avg)/B.avg*100;ins.push(Math.abs(pc)<1?"Your last 7 days are about the same as the 7 days before ("+fmtM(A.avg)+" per recorded day).":"Your last 7 days "+(pc>0?"increased":"decreased")+" by "+Math.abs(Math.round(pc))+"% compared with the 7 days before ("+fmtM(A.avg)+" vs "+fmtM(B.avg)+" per recorded day).")}
  else ins.push("There are not enough recorded days in both of the last two weeks to compare them.");
 }
 $("#sc-ins").innerHTML=ins.map(function(x){return '<li>'+esc(x)+'</li>'}).join("");
 /* table */
 var q=sP.q.trim().toLowerCase();
 var list=per.filter(function(r){return (sP.dev==="all"||r.device===sP.dev)&&(!q||[r.note,r.cat,r.device,r.date,fdate(r.date)].some(function(x){return (x||"").toLowerCase().indexOf(q)>-1}))}).sort(function(a,b){return b.date.localeCompare(a.date)||(b.created||"").localeCompare(a.created||"")});
 var hh="";
 if(!all.length)hh='<div class="card pempty"><h3>No records yet</h3><p>Your history will appear here.</p><button class="btn pri big" type="button" data-sa="new">+ Add Screen Time</button></div>';
 else if(!list.length)hh='<div class="card pempty"><h3>No records match</h3><p>Change the period, device or search.</p></div>';
 else hh='<div class="tw"><table class="pt"><thead><tr><th>Date</th><th>Day</th><th>Device</th><th>Hours</th><th>Minutes</th><th>Total Duration</th><th>Notes</th><th>Actions</th></tr></thead><tbody>'+list.map(function(r){return '<tr><td>'+fdate(r.date)+'</td><td>'+esc(wkday(r.date))+'</td><td><span class="dv"><i style="background:'+(DCOL[r.device]||"#8da2c8")+'"></i>'+esc(r.device)+'</span></td><td>'+r.hours+'</td><td>'+r.minutes+'</td><td><b>'+esc(fmtM(r.mins))+'</b></td><td class="nt">'+(r.cat?'<span class="tag2">'+esc(r.cat)+'</span> ':'')+(esc(r.note)||(r.cat?'':'<span class="mut">None</span>'))+'</td><td><div class="acts"><button class="btn" type="button" data-sa="edit" data-id="'+r.id+'">Edit</button><button class="btn dng" type="button" data-sa="del" data-id="'+r.id+'">Delete</button></div></td></tr>'}).join("")+'</tbody></table></div>';
 $("#sc-list").innerHTML=hh;
 $("#sc-cnt").textContent=all.length?("Showing "+list.length+" records in the selected period. Your table follows the period chosen above."):"";
}
function sPreview(){
 var hr=Math.floor(+$("#sf-h").value),mi=Math.floor(+$("#sf-m").value),ok=hr>=0&&mi>=0&&mi<60&&hr<=24;
 $("#sf-pv").textContent=ok?("Total: "+fmtM(hr*60+mi)+" ("+(hr*60+mi)+" minutes)"):"Enter hours from 0 to 24 and minutes from 0 to 59.";
}
function sOpen(r,date){
 sEdit=r?r.id:null;$("#sf-t").textContent=r?"Edit Screen Time":"Add Screen Time";$("#sf-err").textContent="";
 $("#sf-dt").value=r?r.date:(date||today());$("#sf-dt").max=today();$("#sf-dv").value=r?r.device:"Laptop";
 $("#sf-h").value=r?r.hours:0;$("#sf-m").value=r?r.minutes:0;$("#sf-ca").value=r?r.cat:"";$("#sf-no").value=r?r.note:"";
 sPreview();$("#sc-form").showModal();
}
function sSave(e){
 e.preventDefault();
 var hs=$("#sf-h").value.trim(),ms=$("#sf-m").value.trim(),hr=Number(hs===""?0:hs),mi=Number(ms===""?0:ms),dt=$("#sf-dt").value,err="";
 if(!dt)err="Choose the date.";
 else if(dt>today())err="The date cannot be in the future.";
 else if(!isFinite(hr)||!isFinite(mi)||hr<0||mi<0)err="Hours and minutes cannot be negative.";
 else if(hr%1||mi%1)err="Use whole numbers for hours and minutes.";
 else if(hr>24)err="Hours cannot be more than 24.";
 else if(mi>59)err="Minutes must be between 0 and 59.";
 else if(hr*60+mi<=0)err="Enter a duration greater than zero.";
 else if(hr*60+mi>1440)err="One record cannot be longer than 24 hours.";
 if(err){$("#sf-err").textContent=err;return}
 var rec={date:dt,device:$("#sf-dv").value,hours:hr,minutes:mi,mins:hr*60+mi,cat:$("#sf-ca").value.trim(),note:$("#sf-no").value.trim(),updated:new Date().toISOString()},all=srecs(),was=sEdit;
 if(sEdit){var o=sfind(sEdit);if(o)Object.assign(o,rec)}else{rec.id=pUid();rec.created=rec.updated;all.push(rec)}
 Store.save();$("#sc-form").close();renderScreen();toast(was?"Record updated":"Record added");
}
function sfind(id){return srecs().filter(function(r){return r.id===id})[0]}
document.querySelectorAll("[data-sp]").forEach(function(b){b.addEventListener("click",function(){sP.k=b.dataset.sp;Store.set("scPeriod",sP.k);renderScreen()})});
$("#sc-from").addEventListener("change",function(){sP.from=this.value;Store.set("scFrom",sP.from);renderScreen()});
$("#sc-to").addEventListener("change",function(){sP.to=this.value;Store.set("scTo",sP.to);renderScreen()});
$("#sc-add").addEventListener("click",function(){sOpen(null)});
$("#p-screen-time").addEventListener("click",function(e){
 var b=e.target.closest("[data-sa]");if(!b)return;var a=b.dataset.sa;
 if(a==="new")sOpen(null);else if(a==="edit")sOpen(sfind(b.dataset.id));
 else if(a==="del"){var r=sfind(b.dataset.id);if(r){sDelId=r.id;$("#sd-m").textContent="You are about to delete "+r.device+" "+fmtM(r.mins)+" on "+fdate(r.date)+".";$("#sc-del").showModal()}}
});
$("#sd-ok").addEventListener("click",function(){var all=srecs(),i=all.findIndex(function(r){return r.id===sDelId});if(i>-1)all.splice(i,1);sDelId=null;Store.save();$("#sc-del").close();renderScreen();toast("Record deleted")});
$("#sf").addEventListener("submit",sSave);
["sf-h","sf-m"].forEach(function(id){var el=document.getElementById(id);el.addEventListener("input",sPreview);el.addEventListener("keydown",function(e){if(["-","+","e","E",".",","].indexOf(e.key)>-1)e.preventDefault()})});
$("#sc-q").addEventListener("input",function(){sP.q=this.value;renderScreen()});
$("#sc-fd").addEventListener("change",function(){sP.dev=this.value;renderScreen()});
(function(){
 var tip=$("#sc-tip");
 function show(el,x,y){tip.textContent=el.getAttribute("data-tip");tip.classList.add("on");var w=tip.offsetWidth,hh=tip.offsetHeight;tip.style.left=Math.max(8,Math.min(innerWidth-w-8,x+14))+"px";tip.style.top=Math.max(8,Math.min(innerHeight-hh-8,y-hh-10))+"px"}
 var root=$("#sc-charts");
 root.addEventListener("pointermove",function(e){var t=e.target.closest("[data-tip]");if(t)show(t,e.clientX,e.clientY);else tip.classList.remove("on")});
 root.addEventListener("pointerleave",function(){tip.classList.remove("on")});
 root.addEventListener("click",function(e){var t=e.target.closest("[data-tip]");if(t)show(t,e.clientX,e.clientY)});
 root.addEventListener("focusin",function(e){var t=e.target.closest("[data-tip]");if(t){var r=t.getBoundingClientRect();show(t,r.left+r.width/2,r.top+8)}});
 root.addEventListener("focusout",function(){tip.classList.remove("on")});
 window.addEventListener("scroll",function(){tip.classList.remove("on")},{passive:true});
})();


/* ---------- daily namaz tab ---------- */
var PR=[{k:"fajr",en:"Fajr",ar:"فجر"},{k:"dhuhr",en:"Dhuhr",ar:"ظہر"},{k:"asr",en:"Asr",ar:"عصر"},{k:"maghrib",en:"Maghrib",ar:"مغرب"},{k:"isha",en:"Isha",ar:"عشاء"}];
var nSel="",nMon=null,nH={k:"week",pm:"",from:"",to:""},nNoteDate="",nTimer=null,nPend=null;
function nz(){var o=Store.data.namaz;if(!o||typeof o!=="object"||Array.isArray(o))o=Store.data.namaz={};return o}
function ncount(d){var r=nz()[d],c=0;if(r&&r.p)PR.forEach(function(x){if(r.p[x.k])c++});return c}
function ncleanup(d){var o=nz(),r=o[d];if(r&&!Object.keys(r.p||{}).length&&!r.note)delete o[d]}
function nToggle(date,k){
 if(date>today())return;
 nFlush();
 var o=nz(),r=o[date]||(o[date]={p:{},note:""});if(!r.p)r.p={};
 if(r.p[k])delete r.p[k];else r.p[k]=true;
 r.updated=new Date().toISOString();ncleanup(date);Store.save();renderNamaz();
}
function nFlush(){
 if(!nPend)return;var p=nPend;nPend=null;clearTimeout(nTimer);
 var o=nz(),r=o[p.d]||(o[p.d]={p:{},note:""});if(!r.p)r.p={};
 r.note=p.t.trim()?p.t:"";r.updated=new Date().toISOString();ncleanup(p.d);Store.save();
 var s=$("#nz-ns");if(s)s.textContent="Note saved automatically.";
 renderNamaz();
}
function nStats(y,m){
 var n=new Date(y,m+1,0).getDate(),td=today(),el=0,done=0,full=0,per={};PR.forEach(function(x){per[x.k]=0});
 for(var d=1;d<=n;d++){var s=y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0");if(s>td)break;el++;var r=nz()[s],c=0;PR.forEach(function(x){if(r&&r.p&&r.p[x.k]){c++;per[x.k]++}});done+=c;if(c===5)full++}
 return {el:el,done:done,rem:el*5-done,full:full,avg:el?done/(el*5)*100:0,per:per};
}
function nRange(){
 var td=today(),t=pday(td);
 if(nH.k==="today")return [td,td];
 if(nH.k==="yday"){var y=ymd(addD(t,-1));return [y,y]}
 if(nH.k==="week")return [ymd(wkStart(t)),td];
 if(nH.k==="month")return [ymd(new Date(t.getFullYear(),t.getMonth(),1)),td];
 if(nH.k==="prev"){var a=(nH.pm||"").split("-");if(a.length!==2)return null;return [ymd(new Date(+a[0],+a[1],1)),ymd(new Date(+a[0],+a[1]+1,0))]}
 if(nH.from&&nH.to&&nH.from<=nH.to)return [nH.from,nH.to>td?td:nH.to];
 return null;
}
function renderNamaz(){
 var td=today();
 if(!nSel)nSel=td;
 if(!nMon){var d0=pday(nSel);nMon=new Date(d0.getFullYear(),d0.getMonth(),1)}
 var a=document.activeElement,fs=null;
 if(a&&a.closest){var pr=a.closest("#nz-day [data-pk]"),hc=a.dataset&&a.dataset.hc,nd=a.dataset&&a.dataset.nd;
  if(pr)fs='#nz-day [data-pk="'+pr.dataset.pk+'"] button';else if(hc)fs='[data-hc="'+hc+'"]';else if(nd)fs='[data-nd="'+nd+'"]'}
 var y=nMon.getFullYear(),m=nMon.getMonth(),first=new Date(y,m,1),nd2=new Date(y,m+1,0).getDate(),lead=(first.getDay()+6)%7,o=nz();
 $("#nz-t").textContent=first.toLocaleDateString(undefined,{month:"long",year:"numeric"});
 var g="Mon Tue Wed Thu Fri Sat Sun".split(" ").map(function(d){return '<div class="wd">'+d+'</div>'}).join("");
 for(var i=0;i<lead;i++)g+='<div class="dy blank" aria-hidden="true"></div>';
 for(var d=1;d<=nd2;d++){
  var s=y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0"),c=ncount(s),r=o[s],cl="dy"+(c===5?" full":c?" part":"")+(r&&r.note?" nt":"")+(s===td?" tdy":"")+(s>td?" fut":"")+(s===nSel?" sel":"");
  g+='<button type="button" class="'+cl+'" data-nd="'+s+'" aria-pressed="'+(s===nSel)+'" aria-label="'+esc(fdate(s))+', '+c+' of 5 prayers marked'+(r&&r.note?', has a note':'')+'">'+d+(c?'<i>'+c+'/5</i>':'')+'</button>';
 }
 $("#nz-g").innerHTML=g;
 /* selected day */
 var c=ncount(nSel),fut=nSel>td,pct=c*20,hasMon=pday(nSel).getMonth()===m;
 var cards=PR.map(function(x){var on=!!(o[nSel]&&o[nSel].p&&o[nSel].p[x.k]);
  return '<div class="pr'+(on?' on':'')+(fut?' dis':'')+'" data-pk="'+x.k+'"><span class="ar" lang="ar" dir="rtl">'+x.ar+'</span><div class="pn2"><div class="en">'+x.en+'</div><div class="st">'+(on?'Completed':fut?'Not due yet':'Not marked')+'</div></div><button type="button" class="chk nzc'+(on?' on':'')+'" role="checkbox" aria-checked="'+on+'" aria-label="'+x.en+' completed"'+(fut?' disabled':'')+'><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button></div>'}).join("");
 $("#nz-day").innerHTML='<div class="nzdayh"><div><h2>'+esc(wkday(nSel))+', '+fdate(nSel)+'</h2><p>'+(nSel===td?'Today':fut?'Future date. You can view it, but it can be marked only on or after that day.':'Past date. You can correct any prayer.')+'</p></div></div>'+
  '<div class="nzprog"><div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="nzg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#10b981"/><stop offset="1" stop-color="#e6c36a"/></linearGradient></defs><circle class="tr" cx="60" cy="60" r="52"/><circle class="fg" data-id="nzring" data-w="'+pct+'" cx="60" cy="60" r="52" stroke-dasharray="326.73" stroke-dashoffset="'+(326.73*(1-(prevW.nzring||0)/100))+'"/></svg><b>'+pct+'%</b></div><div class="ns"><div><b>5</b><span>Total prayers</span></div><div><b>'+c+'</b><span>Completed</span></div><div><b>'+(5-c)+'</b><span>Remaining</span></div></div></div>'+
  '<div class="pgr">'+cards+'</div>';
 if(nNoteDate!==nSel){nNoteDate=nSel;$("#nz-note").value=(o[nSel]&&o[nSel].note)||"";$("#nz-ns").textContent=""}
 $("#nz-note").disabled=fut;$("#nz-note").placeholder=fut?"Notes can be added on or after this date.":"Write a short personal note if you wish";
 /* month stats (month shown in the calendar) */
 var S=nStats(y,m);
 $("#nz-mt").textContent="Summary for "+first.toLocaleDateString(undefined,{month:"long",year:"numeric"});
 $("#nz-ms").innerHTML=[[S.done,"Prayers completed"],[S.rem,"Remaining or unmarked"],[S.full,"Days with all five"],[S.el?(Math.round(S.avg*10)/10)+"%":"No data","Average daily completion"]].map(function(x){return '<div class="card"><b>'+x[0]+'</b><span>'+x[1]+'</span></div>'}).join("");
 $("#nz-per").innerHTML=S.el?PR.map(function(x){var v=S.per[x.k],p=Math.round(v/S.el*100);return '<div><span><span class="ar" lang="ar">'+x.ar+'</span>'+x.en+'</span>'+nbar("nzp"+x.k,p)+'<small>'+v+' of '+S.el+(S.el===1?' day':' days')+' ('+p+'%)</small></div>'}).join(""):'<p class="mut" style="margin:0">This month has not started yet, so there is nothing to count.</p>';
 /* history */
 var td2=today(),rg=nRange(),isC=nH.k==="custom";
 document.querySelectorAll("[data-nh]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.nh===nH.k)});
 var sel=$("#nz-pm");sel.style.display=nH.k==="prev"?"":"none";$("#nz-cr").style.display=isC?"inline-flex":"none";
 if(!sel.options.length){var n0=new Date(),h2="";for(var k=1;k<=24;k++){var dm=new Date(n0.getFullYear(),n0.getMonth()-k,1);h2+='<option value="'+dm.getFullYear()+'-'+dm.getMonth()+'">'+dm.toLocaleDateString(undefined,{month:"long",year:"numeric"})+'</option>'}sel.innerHTML=h2;if(!nH.pm)nH.pm=sel.options[0].value}
 sel.value=nH.pm;$("#nz-from").value=nH.from;$("#nz-to").value=nH.to;$("#nz-from").max=$("#nz-to").max=td2;
 var days=[],msg="";
 if(!rg)msg=isC?(nH.from&&nH.to&&nH.from>nH.to?"The start date must not be after the end date.":"Choose a start date and an end date."):"";
 else{var dd=pday(rg[0]),e=pday(rg[1]);while(dd<=e&&days.length<=367){days.push(ymd(dd));dd=addD(dd,1)}if(days.length>366){days=[];msg="Please choose a range of 366 days or fewer."}}
 days=days.filter(function(s){return s<=td2}).reverse();
 var tot=0;days.forEach(function(s){tot+=ncount(s)});
 $("#nz-hs").textContent=msg||(days.length?("Completed "+tot+" of "+(days.length*5)+" prayers ("+Math.round(tot/(days.length*5)*100)+"%) across "+days.length+(days.length===1?" day":" days")+". Select a circle to correct a day."):"No past dates in this period yet.");
 $("#nz-hl").innerHTML=days.length?'<div class="tw nzh"><table class="pt" style="min-width:760px"><thead><tr><th>Date</th><th>Day</th>'+PR.map(function(x){return '<th><span lang="ar" style="font-family:\'Noto Naskh Arabic\',serif;text-transform:none;font-size:14px;color:#e6c36a">'+x.ar+'</span><br>'+x.en+'</th>'}).join("")+'<th>Done</th><th>Notes</th></tr></thead><tbody>'+days.map(function(s){var r=o[s],cc=ncount(s);return '<tr><td><button type="button" class="dlk" data-gd="'+s+'">'+fdate(s)+'</button></td><td>'+esc(wkday(s))+'</td>'+PR.map(function(x){var on=!!(r&&r.p&&r.p[x.k]);return '<td>'+chk(s+"|"+x.k,on,x.en+" on "+fdate(s),1).replace('data-chk=','data-hc=')+'</td>'}).join("")+'<td><b>'+cc+'/5</b> <span class="mut">'+(cc*20)+'%</span></td><td class="nt">'+(esc(r&&r.note)||'<span class="mut">None</span>')+'</td></tr>'}).join("")+'</tbody></table></div>':'';
 requestAnimationFrame(function(){requestAnimationFrame(function(){document.querySelectorAll("#p-daily-namaz [data-w]").forEach(function(el){var w=+el.dataset.w;prevW[el.dataset.id]=w;if(el.tagName==="circle")el.style.strokeDashoffset=326.73*(1-w/100);else el.style.width=w+"%"})})});
 if(fs){var f=$(fs);if(f)f.focus({preventScroll:true})}
}
function nbar(id,pct){var w=prevW[id]===undefined?0:prevW[id];return '<div class="bar"><i data-id="'+id+'" data-w="'+pct+'" style="width:'+w+'%"></i></div>'}
function nGo(s){nFlush();nSel=s;var d=pday(s);nMon=new Date(d.getFullYear(),d.getMonth(),1);renderNamaz()}
$("#nz-g").addEventListener("click",function(e){var b=e.target.closest("[data-nd]");if(b){nFlush();nSel=b.dataset.nd;renderNamaz()}});
$("#nz-day").addEventListener("click",function(e){var c=e.target.closest("[data-pk]");if(c)nToggle(nSel,c.dataset.pk)});
$("#nz-hl").addEventListener("click",function(e){
 var c=e.target.closest("[data-hc]");if(c){var a=c.dataset.hc.split("|");nToggle(a[0],a[1]);return}
 var g=e.target.closest("[data-gd]");if(g){nGo(g.dataset.gd);$("#p-daily-namaz").scrollIntoView({behavior:"smooth"})}
});
$("#nz-mp").addEventListener("click",function(){nMon=new Date(nMon.getFullYear(),nMon.getMonth()-1,1);renderNamaz()});
$("#nz-mn").addEventListener("click",function(){nMon=new Date(nMon.getFullYear(),nMon.getMonth()+1,1);renderNamaz()});
$("#nz-yp").addEventListener("click",function(){nMon=new Date(nMon.getFullYear()-1,nMon.getMonth(),1);renderNamaz()});
$("#nz-yn").addEventListener("click",function(){nMon=new Date(nMon.getFullYear()+1,nMon.getMonth(),1);renderNamaz()});
$("#nz-t0").addEventListener("click",function(){nGo(today())});
$("#nz-note").addEventListener("input",function(){if(nSel>today())return;nPend={d:nSel,t:this.value};$("#nz-ns").textContent="Saving...";clearTimeout(nTimer);nTimer=setTimeout(nFlush,500)});
$("#nz-note").addEventListener("blur",nFlush);
window.addEventListener("pagehide",nFlush);document.addEventListener("visibilitychange",function(){if(document.hidden)nFlush()});
document.querySelectorAll("[data-nh]").forEach(function(b){b.addEventListener("click",function(){nH.k=b.dataset.nh;renderNamaz()})});
$("#nz-pm").addEventListener("change",function(){nH.pm=this.value;renderNamaz()});
$("#nz-from").addEventListener("change",function(){nH.from=this.value;renderNamaz()});
$("#nz-to").addEventListener("change",function(){nH.to=this.value;renderNamaz()});

/* ---------- boot ---------- */
// Initialize Vercel Web Analytics
inject();

// Dashboard initialization happens after successful login.
window.addEventListener("hashchange",route);
document.addEventListener("click",function(e){var g=e.target.closest("[data-go]");if(g)go(g.dataset.go)});
$("#toJourney").addEventListener("click",function(){$("#journey").scrollIntoView({behavior:"smooth"})});
$("#menu").addEventListener("click",function(){var a=$("#app");var o=a.classList.toggle("open");this.setAttribute("aria-expanded",o)});
$("#scrim").addEventListener("click",closeMenu);
document.addEventListener("keydown",function(e){if(e.key==="Escape")closeMenu()});
$("#exp").addEventListener("click",exportData);
$("#imp").addEventListener("click",function(){$("#file").click()});
$("#file").addEventListener("change",function(){if(this.files[0])importData(this.files[0]);this.value=""});
$("#rs-ok").addEventListener("click",function(){
 if(!pendingRestore)return;
 try{localStorage.setItem(KEY+":before-restore",JSON.stringify(Store.data))}catch(e){}
 Store.data=pendingRestore;pendingRestore=null;Store.save();$("#rs-dlg").close();nNoteDate="";refreshAll();toast("Backup restored. You can undo it from the sidebar.");
});
$("#undo").addEventListener("click",function(){
 try{var s=JSON.parse(localStorage.getItem(KEY+":before-restore"));if(!s||typeof s!=="object")throw 0;Store.data=s;localStorage.removeItem(KEY+":before-restore");Store.save();nNoteDate="";refreshAll();toast("Previous data restored.")}
 catch(e){toast("Nothing to undo.");renderFoot()}
});
window.addEventListener("storage",function(e){
 if(e.key!==KEY||!e.newValue)return;
 try{var d=JSON.parse(e.newValue);if(d&&typeof d==="object"){Store.data=d;nNoteDate="";refreshAll();status("Updated from another open tab")}}catch(x){}
});
document.addEventListener("click",function(e){
 var t=e.target;if(t&&t.tagName==="DIALOG"&&["pj-form","aj-form","ln-form","sc-form","rs-dlg"].indexOf(t.id)<0)t.close();
});
initAuth().catch(function(error){
  console.error("Authentication initialization failed:",error);
  showAuth("Could not connect to the authentication service. Please refresh and try again.");
});
})();
