// ==UserScript==
// @name         Human Paste
// @namespace    http://tampermonkey.net/
// @version      0.1
// @description  Simulates keypress events in the Google Docs editor
// @author       kobosh
// @match        https://docs.google.com/document/d/*/edit*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=google.com
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    /**
     * Utility: Sleep for a specified duration
     */
    window.sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    /**
     * Utility: Simulates a single keypress event on the Google Docs editor
     */
    window.type = function (char) {
        let editor = document.querySelector(".docs-texteventtarget-iframe")?.contentDocument?.activeElement;
        if (!editor) return;

        let event = document.createEvent("Event");
        event.initEvent("keypress", true, true);
        event.key = char;
        event.keyCode = char.charCodeAt(0);
        editor.dispatchEvent(event);
    };

    /**
     * Utility: Types a string with a fixed interval between characters
     */
    window.intervalType = async function (text, delay) {
        for (let i = 0; i < text.length; i++) {
            window.type(text[i]);
            await window.sleep(delay);
        }
    };

    /**
     * Utility: Types a string with a randomized interval (more human-like)
     */
    window.intervalTypeRandom = async function (text, minDelay, maxDelay) {
        for (let i = 0; i < text.length; i++) {
            window.type(text[i]);
            let randomDelay = Math.random() * (maxDelay - minDelay) + minDelay;
            await window.sleep(randomDelay);
        }
    };

    /**
     * Utility: Repeats a specific event multiple times
     */
    window.repeatEvent = async function (event, count, delay = 10) {
        let editor = document.querySelector(".docs-texteventtarget-iframe")?.contentDocument?.activeElement;
        if (editor) {
            for (let i = 0; i < count; i++) {
                editor.dispatchEvent(event);
                await window.sleep(delay);
            }
        }
    };

    /**
     * Main UI Injection: Adds the "PASTE" button to the Google Docs Toolbar
     */
    !(async function () {
        // Find the Google Docs toolbar
        let toolbarResult = document.evaluate(
            '//*[@id="docs-toolbar"]',
            document,
            null,
            XPathResult.FIRST_ORDERED_NODE_TYPE,
            null
        );
        let toolbar = toolbarResult.singleNodeValue;

        if (!toolbar) {
            console.error("Could not find the Google Docs toolbar.");
            return;
        }

        // Create the "Human Paste" button element
        let btn = document.createElement("div");
        btn.id = "humanPasteButton";
        btn.className = "goog-toolbar-toggle-button goog-toolbar-button goog-inline-block";
        btn.setAttribute("role", "button");
        btn.setAttribute("data-tooltip", "Human Paste");
        btn.setAttribute("aria-label", "Human Paste");
        btn.style.userSelect = "none";

        // Create internal structure to match Google Docs UI style
        let outerBox = document.createElement("div");
        outerBox.className = "goog-toolbar-button-outer-box goog-inline-block";
        outerBox.style.userSelect = "none";

        let innerBox = document.createElement("div");
        innerBox.className = "goog-toolbar-button-inner-box goog-inline-block";
        innerBox.style.userSelect = "none";

        let indicator = document.createElement("div");
        indicator.className = "goog-color-menu-button-indicator";

        let icon = document.createElement("div");
        icon.className = "docs-icon goog-inline-block";
        icon.style.cssText = "user-select: none; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: bold; color: #5f6368;";
        icon.textContent = "PASTE";

        // Assemble the button
        indicator.appendChild(icon);
        innerBox.appendChild(indicator);
        outerBox.appendChild(innerBox);
        btn.appendChild(outerBox);

        // Insert into toolbar (attempt to place it near the 7th item)
        if (toolbar.children.length >= 7) {
            toolbar.children[6].insertAdjacentElement("afterend", btn);
        } else {
            toolbar.appendChild(btn);
        }

        // Handle Click: Read clipboard and start typing
        btn.addEventListener("click", async () => {
            try {
                let clipboardText = await navigator.clipboard.readText();
                if (clipboardText) {
                    console.log("Beginning human-like typing...");
                    // Random interval between 20ms and 100ms
                    window.intervalTypeRandom(clipboardText, 20, 100);
                }
            } catch (err) {
                console.error("Clipboard access denied:", err);
                alert("Please focus the document and try again.");
            }
        });

        // Hover effects
        btn.onmouseover = () => btn.classList.add("goog-toolbar-button-hover");
        btn.onmouseout = () => btn.classList.remove("goog-toolbar-button-hover");
    })();

})();