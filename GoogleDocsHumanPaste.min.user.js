// ==UserScript==
// @name         Human Paste
// @namespace    http://tampermonkey.net/
// @version      0.1
// @description  try to take over the world!
// @author       You
// @match        https://docs.google.com/document/d/*/edit*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=google.com
// @grant        none
// ==/UserScript==

(function() {
    'use strict';
window.sleep=e=>new Promise(t=>setTimeout(t,e)),window.type=function(e){let t=document.querySelector(".docs-texteventtarget-iframe")?.contentDocument?.activeElement;if(!t)return;let n=document.createEvent("Event");n.initEvent("keypress",!0,!0),n.key=e,n.keyCode=e.charCodeAt(0),t.dispatchEvent(n)},window.intervalType=async function(e,t){for(let n=0;n<e.length;n++)window.type(e[n]),await window.sleep(t)},window.intervalTypeRandom=async function(e,t,n){for(let a=0;a<e.length;a++){window.type(e[a]);let c=Math.random()*(n-t)+t;await window.sleep(c)}},window.repeatEvent=async function(e,t,n=10){let a=document.querySelector(".docs-texteventtarget-iframe")?.contentDocument?.activeElement;if(a)for(let c=0;c<t;c++)a.dispatchEvent(e),await window.sleep(n)};!async function(){let e=document.evaluate('//*[@id="docs-toolbar"]',document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null),t=e.singleNodeValue;if(!t){console.error("Could not find the Google Docs toolbar.");return}let o=document.createElement("div");o.id="humanPasteButton",o.className="goog-toolbar-toggle-button goog-toolbar-button goog-inline-block",o.setAttribute("role","button"),o.setAttribute("data-tooltip","Human Paste"),o.setAttribute("aria-label","Human Paste"),o.style.userSelect="none";let n=document.createElement("div");n.className="goog-toolbar-button-outer-box goog-inline-block",n.style.userSelect="none";let l=document.createElement("div");l.className="goog-toolbar-button-inner-box goog-inline-block",l.style.userSelect="none";let a=document.createElement("div");a.className="goog-color-menu-button-indicator";let i=document.createElement("div");i.className="docs-icon goog-inline-block",i.style.cssText="user-select: none; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: bold; color: #5f6368;",i.textContent="PASTE",a.appendChild(i),l.appendChild(a),n.appendChild(l),o.appendChild(n),t.children.length>=7?t.children[6].insertAdjacentElement("afterend",o):t.appendChild(o),o.addEventListener("click",async()=>{try{let e=await navigator.clipboard.readText();e&&(console.log("Beginning human-like typing..."),window.intervalTypeRandom(e,20,100),console.log("Typing complete."))}catch(t){console.error("Clipboard access denied:",t),alert("Please focus the document and try again.")}}),o.onmouseover=()=>o.classList.add("goog-toolbar-button-hover"),o.onmouseout=()=>o.classList.remove("goog-toolbar-button-hover")}();
    // Your code here...
})();