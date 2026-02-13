// ==UserScript==
// @name         Canvas Unfinished Quiz Opener
// @version      0.1
// @description  Automatically opens unfinished quizzes in new tabs on Canvas course modules page
// @author       kobosh
// @match        *://canvas.instructure.com/courses/*
// @exclude      *://canvas.instructure.com/courses/*/quizzes/*/take
// @exclude      *://canvas.instructure.com/courses/*/assignments/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=instructure.com
// @grant        none
// ==/UserScript==

const CONFIG={autoOpenOnLoad:!1,maxTabsToOpen:1e3,openDelay:100,logActivity:!0,autoClickLessonsWhenComplete:!0};let isProcessing=!1,openedTabs=0;function log(e,t="info"){if(!CONFIG.logActivity)return;let n=new Date().toLocaleTimeString(),o=`[${n}] Canvas Quiz Opener:`;switch(t){case"error":console.error(`${o} ❌ ${e}`);break;case"warn":console.warn(`${o} ⚠️ ${e}`);break;case"success":console.log(`${o} ✅ ${e}`);break;default:console.log(`${o} ℹ️ ${e}`)}}function isModulesPage(){return window.location.pathname.includes("/courses/")&&(window.location.pathname.includes("/modules")||window.location.hash.includes("#modules")||document.querySelector(".item-group-condensed.context_module"))}function isModuleQuizzesFinished(e){let t=findUnfinishedItemsInModule(e);return 0===t.length}function areAllQuizzesFinished(){let e=document.querySelectorAll(".item-group-condensed.context_module.has_requirements.student-view");for(let t of e)if(!isModuleQuizzesFinished(t))return!1;return!0}function clickOnLessons(){if(!CONFIG.autoClickLessonsWhenComplete){log("Auto-click lessons disabled","info");return}let e=document.querySelectorAll(".item-group-condensed.context_module.has_requirements.student-view"),t=0,n=0;e.forEach((e,o)=>{let i=e.querySelector(".ig-header-title.collapse_module_link.ellipsis");if(!i){log(`No header found for module ${o+1}`,"warn");return}let l=i.querySelector(".name"),r=l?l.textContent.trim():`Module ${o+1}`;if(isModuleQuizzesFinished(e))try{i.click(),t++,log(`Closed module: ${r} (all items finished)`,"success"),addVisualFeedback(e,"opened")}catch(s){log(`Failed to close module: ${r} - ${s.message}`,"error")}else n++,log(`Skipped module: ${r} (has unfinished items)`,"info")}),t>0?log(`Auto-closed ${t} modules with finished items (skipped ${n} modules)`,"success"):log(`No modules closed (all ${n} modules have unfinished items)`,"info")}function findUnfinishedItemsInModule(e){let t=[],n=e.querySelectorAll(".module-item-status-icon i.icon-mark-as-read");return n.forEach(e=>{let n=e.closest(".context_module_item");if(!n)return;let o=n.querySelector(".ig-title.title.item_link");if(!o)return;let i=n.querySelector(".type"),l=i?i.textContent.trim():"",r=o.getAttribute("title")||o.textContent.trim(),s=o.getAttribute("href"),d=n.id,a=n.querySelector(".points_possible_display"),u=a?a.textContent.trim():"Unknown points";t.push({id:d,title:r,url:s,type:l,points:u,element:n,link:o})}),t}function findUnfinishedItems(){let e=[],t=document.querySelectorAll(".module-item-status-icon i.icon-mark-as-read");return t.forEach(t=>{let n=t.closest(".context_module_item");if(!n)return;let o=n.querySelector(".ig-title.title.item_link");if(!o)return;let i=n.querySelector(".type"),l=i?i.textContent.trim():"",r=o.getAttribute("title")||o.textContent.trim(),s=o.getAttribute("href"),d=n.id,a=n.querySelector(".points_possible_display"),u=a?a.textContent.trim():"Unknown points";e.push({id:d,title:r,url:s,type:l,points:u,element:n,link:o})}),e}function openInNewTab(e){let t=document.createElement("a");t.href=e,t.target="_blank",t.rel="noopener noreferrer",document.body.appendChild(t),t.click(),document.body.removeChild(t)}function openUnfinishedItemsInModule(e,t){if(isProcessing){log("Already processing items","warn");return}let n=findUnfinishedItemsInModule(e);if(0===n.length){log(`No unfinished items found in module: ${t}`);return}let o=n.slice(0,CONFIG.maxTabsToOpen);n.length>CONFIG.maxTabsToOpen&&log(`Found ${n.length} items in ${t}, but limiting to ${CONFIG.maxTabsToOpen} tabs`,"warn"),isProcessing=!0,openedTabs=0;let i=e.querySelector(".quiz-opener-module-button");i&&i.classList.add("processing"),log(`Opening ${o.length} unfinished items from module: ${t}...`),o.forEach((e,t)=>{setTimeout(()=>{try{let t=e.url.startsWith("http")?e.url:window.location.origin+e.url;openInNewTab(t),openedTabs++,log(`Opened: ${e.title} (${e.type}) - ${e.points}`,"success"),addVisualFeedback(e.element,"opened")}catch(n){log(`Failed to open: ${e.title} - ${n.message}`,"error"),addVisualFeedback(e.element,"error")}},1)}),setTimeout(()=>{isProcessing=!1,i&&i.classList.remove("processing"),log(`Finished opening ${openedTabs} tabs from module: ${t}`,"success");let n=e.querySelector(".icon-mini-arrow-down");n?setTimeout(()=>{try{n.click(),log(`Collapsed module: ${t}`,"success")}catch(e){let o=n.closest(".ig-header-title.collapse_module_link");o?(o.click(),log(`Collapsed module via parent click: ${t}`,"success")):log(`Failed to collapse module: ${t}`,"warn")}},CONFIG.openDelay):log(`Collapse arrow not found for module: ${t}`,"warn")},o.length*CONFIG.openDelay+500)}function addVisualFeedback(e,t){let n=`quiz-opener-${t}`;e.classList.add(n),setTimeout(()=>{e.classList.remove(n)},5e3)}function injectStyles(){let e=`
        .quiz-opener-opened {
            background-color: #e8f5e8 !important;
            border-left: 4px solid #4caf50 !important;
            transition: all 0.3s ease;
            animation: quiz-opener-flash 0.5s ease-in-out;
        }

        .quiz-opener-error {
            background-color: #ffebee !important;
            border-left: 4px solid #f44336 !important;
            transition: all 0.3s ease;
            animation: quiz-opener-flash-error 0.5s ease-in-out;
        }

        .quiz-opener-module-button {
            background-color: #0074D9;
            color: white;
            border: none;
            padding: 4px 8px;
            margin-left: 10px;
            border-radius: 3px;
            cursor: pointer;
            font-size: 11px;
            font-weight: bold;
            transition: all 0.2s ease;
            display: inline-block;
            vertical-align: middle;
            box-shadow: 0 1px 3px rgba(0,0,0,0.2);
            position: relative;
            z-index: 1000;
        }

        .quiz-opener-module-button:hover:not(:disabled) {
            background-color: #0056b3 !important;
            transform: translateY(-1px);
            box-shadow: 0 2px 5px rgba(0,0,0,0.3);
        }

        .quiz-opener-module-button:active:not(:disabled) {
            transform: translateY(0);
            box-shadow: 0 1px 3px rgba(0,0,0,0.2);
        }

        .quiz-opener-module-button:disabled {
            background-color: #6c757d !important;
            cursor: not-allowed;
            opacity: 0.7;
        }

        .quiz-opener-module-button.processing {
            background-color: #28a745 !important;
            animation: quiz-opener-pulse 1s infinite;
        }

        @keyframes quiz-opener-flash {
            0% { background-color: #e8f5e8; }
            50% { background-color: #c8e6c9; }
            100% { background-color: #e8f5e8; }
        }

        @keyframes quiz-opener-flash-error {
            0% { background-color: #ffebee; }
            50% { background-color: #ffcdd2; }
            100% { background-color: #ffebee; }
        }

        @keyframes quiz-opener-pulse {
            0% { opacity: 1; }
            50% { opacity: 0.7; }
            100% { opacity: 1; }
        }

        /* Prevent button from interfering with module collapse/expand */
        .ig-header-title.collapse_module_link {
            position: relative;
        }

        .quiz-opener-module-button {
            pointer-events: auto;
        }
    `,t=document.createElement("style");t.textContent=e,document.head.appendChild(t)}function injectModuleButtons(){let e=document.querySelectorAll(".item-group-condensed.context_module.has_requirements.student-view");if(0===e.length){log("No modules found on this page","warn");return}log(`Found ${e.length} modules, injecting buttons...`),e.forEach((e,t)=>{let n=e.querySelector(".ig-header-title.collapse_module_link.ellipsis");if(!n){log(`Could not find header title for module ${t+1}`,"warn");return}let o=n.querySelector(".name"),i=o?o.textContent.trim():`Module ${t+1}`;if(n.querySelector(".quiz-opener-module-button"))return;let l=findUnfinishedItemsInModule(e),r=document.createElement("button");r.textContent=`📝 Open ${l.length}`,r.className="quiz-opener-module-button",r.title=`Open ${l.length} unfinished items in ${i}`,r.style.cssText=`
            background-color: ${l.length>0?"#0074D9":"#6c757d"};
            color: white;
            border: none;
            padding: 4px 8px;
            margin-left: 10px;
            border-radius: 3px;
            cursor: ${l.length>0?"pointer":"not-allowed"};
            font-size: 11px;
            font-weight: bold;
            transition: background-color 0.2s ease;
            display: inline-block;
            vertical-align: middle;
        `,0===l.length&&(r.disabled=!0,r.textContent="✅ All Done"),r.addEventListener("click",t=>{if(t.preventDefault(),t.stopPropagation(),0===l.length)return;let n=r.textContent,o=r.style.backgroundColor;try{r.disabled=!0,r.textContent="⚡ Opening...",r.style.backgroundColor="#28a745",r.classList.add("processing"),openUnfinishedItemsInModule(e,i),setTimeout(()=>{r.classList.remove("processing"),findUnfinishedItemsInModule(e),updateModuleButtonDisplay(e,r)},1500)}catch(s){log(`Error in module button click handler: ${s.message}`,"error"),setTimeout(()=>{r.classList.remove("processing"),r.disabled=!1,r.textContent=n,r.style.backgroundColor=o},1e3)}}),l.length>0&&(r.addEventListener("mouseenter",()=>{r.disabled||(r.style.backgroundColor="#0056b3")}),r.addEventListener("mouseleave",()=>{r.disabled||(r.style.backgroundColor="#0074D9")})),n.appendChild(r),log(`Injected button for module: ${i} (${l.length} unfinished items)`)}),log("Module buttons injection completed")}function updateModuleButtonDisplay(e,t){let n=findUnfinishedItemsInModule(e);if(0===n.length)t.textContent="✅ All Done",t.style.backgroundColor="#6c757d",t.disabled=!0,t.title="No unfinished items in this module";else{t.textContent=`📝 Open ${n.length}`,t.style.backgroundColor="#0074D9",t.disabled=!1;let o=n.filter(e=>"quiz"===e.type).length,i=n.filter(e=>"assignment"===e.type).length,l=`Open ${n.length} unfinished items: `;o>0&&(l+=`${o} quizzes`),i>0&&(o>0&&(l+=", "),l+=`${i} assignments`),t.title=l}}function setupContentObserver(){let e=new MutationObserver(e=>{let t=!1;e.forEach(e=>{"childList"===e.type&&e.addedNodes.length>0&&(t=!0)}),t&&setTimeout(()=>{injectModuleButtons();let e=document.querySelectorAll(".quiz-opener-module-button");e.forEach(e=>{let t=e.closest(".item-group-condensed.context_module");t&&updateModuleButtonDisplay(t,e)})},500)}),t=document.querySelector(".modules")||document.body;e.observe(t,{childList:!0,subtree:!0})}function initialize(){if(!isModulesPage()){log("Not on a modules page, skipping initialization");return}log("Initializing Canvas Unfinished Quiz Opener..."),injectStyles(),injectModuleButtons(),setupContentObserver(),CONFIG.autoOpenOnLoad&&setTimeout(()=>{let e=document.querySelectorAll(".item-group-condensed.context_module.has_requirements.student-view");e.forEach((e,t)=>{let n=e.querySelector(".ig-header-title .name"),o=n?n.textContent.trim():`Module ${t+1}`,i=findUnfinishedItemsInModule(e);i.length>0&&(log(`Auto-opening unfinished items in module: ${o}...`),openUnfinishedItemsInModule(e,o))})},2e3),log("Script initialized successfully"),log(`📊 Configuration: Max tabs: ${CONFIG.maxTabsToOpen}, Delay: ${CONFIG.openDelay}ms`);let e=document.querySelectorAll(".item-group-condensed.context_module.has_requirements.student-view"),t=Array.from(e).reduce((e,t)=>e+findUnfinishedItemsInModule(t).length,0);log(`Found ${e.length} modules with ${t} total unfinished items`),setTimeout(()=>{log("Checking individual modules for finished items...","info"),setTimeout(clickOnLessons,1e3)},2e3)}function injectBreadcrumbButton(){let e=document.getElementById("breadcrumbs");if(!e){log("Breadcrumbs element not found","warn");return}if(e.querySelector(".quiz-opener-breadcrumb-button"))return;let t=document.createElement("button");t.textContent="\uD83D\uDCDD Open Unfinished Quizzes",t.className="quiz-opener-breadcrumb-button",t.style.cssText=`
        background-color: #0074D9;
        color: white;
        border: none;
        padding: 6px 12px;
        margin-left: 15px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        font-weight: bold;
        vertical-align: middle;
        box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        transition: all 0.2s ease;
    `,t.addEventListener("click",()=>{t.textContent="⚡ Running...",t.disabled=!0,t.style.backgroundColor="#28a745",initialize(),setTimeout(()=>{t.textContent="\uD83D\uDCDD Open Unfinished Quizzes",t.disabled=!1,t.style.backgroundColor="#0074D9"},2e3)}),t.addEventListener("mouseenter",()=>{t.disabled||(t.style.backgroundColor="#0056b3",t.style.transform="translateY(-1px)")}),t.addEventListener("mouseleave",()=>{t.disabled||(t.style.backgroundColor="#0074D9",t.style.transform="translateY(0)")}),e.appendChild(t),log("Breadcrumb button injected successfully")}function init(){if(!isModulesPage()){log("Not on a modules page, skipping initialization");return}injectStyles(),setTimeout(injectBreadcrumbButton,500)}"loading"===document.readyState?document.addEventListener("DOMContentLoaded",init):init();