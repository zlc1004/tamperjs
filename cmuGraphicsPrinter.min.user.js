// ==UserScript==
// @name         cmuGraphics console
// @namespace    http://tampermonkey.net/
// @version      2026-02-13
// @description  try to take over the world!
// @author       You
// @match        https://academy.cs.cmu.edu/exercise/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=academy.cs.cmu.edu
// @grant        none
// ==/UserScript==

!function(){"use strict";let e=e=>{navigator.clipboard.readText().then(e=>{cmuGraphics.printToTextArea(e)},e=>{cmuGraphics.printToTextArea(e)})},t=document.createElement("li");t.classList.add("navitem"),t.classList.add("navbar-mobile"),t.style.position="relative";let i=document.createElement("a");i.style.fontSize="1em",i.innerHTML="ClipConsole",t.appendChild(i);let l=document.querySelector("#app > nav > ul > div.left");l.appendChild(t),t.addEventListener("click",e)}();