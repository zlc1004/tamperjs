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

(function () {
    'use strict';
    const onClickHandler = (e) => {
        navigator.clipboard.readText().then(
            (text) => { cmuGraphics.printToTextArea(text) },
            (err) => { cmuGraphics.printToTextArea(err) }
        )
    }
    const newElementli = document.createElement("li")
    newElementli.classList.add("navitem")
    newElementli.classList.add("navbar-mobile")
    newElementli.style.position = "relative"
    const newElementa = document.createElement("a")
    newElementa.style.fontSize = "1em"
    newElementa.innerHTML = "ClipConsole"
    newElementli.appendChild(newElementa)
    const navbar = document.querySelector("#app > nav > ul > div.left")
    navbar.appendChild(newElementli)
    newElementli.addEventListener("click", onClickHandler)
})();