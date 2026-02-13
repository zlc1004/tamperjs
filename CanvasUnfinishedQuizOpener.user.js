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

// Configuration
const CONFIG = {
    autoOpenOnLoad: false,        // Set to true to automatically open on page load
    maxTabsToOpen: 1000,         // Maximum number of tabs to open at once
    openDelay: 100,              // Delay between opening tabs (ms)
    logActivity: true,           // Log activities to console
    autoClickLessonsWhenComplete: true  // Auto-click lessons when all quizzes are finished
};

// Global variables
let isProcessing = false;
let openedTabs = 0;

// Utility function for logging
function log(message, type = 'info') {
    if (!CONFIG.logActivity) return;

    const timestamp = new Date().toLocaleTimeString();
    const prefix = `[${timestamp}] Canvas Quiz Opener:`;

    switch (type) {
        case 'error':
            console.error(`${prefix} ❌ ${message}`);
            break;
        case 'warn':
            console.warn(`${prefix} ⚠️ ${message}`);
            break;
        case 'success':
            console.log(`${prefix} ✅ ${message}`);
            break;
        default:
            console.log(`${prefix} ℹ️ ${message}`);
    }
}

// Check if current page is a Canvas course modules page
function isModulesPage() {
    return window.location.pathname.includes('/courses/') &&
           (window.location.pathname.includes('/modules') ||
            window.location.hash.includes('#modules') ||
            document.querySelector('.item-group-condensed.context_module'));
}

// Check if individual module's items are finished
function isModuleQuizzesFinished(moduleElement) {
    const unfinishedItems = findUnfinishedItemsInModule(moduleElement);
    return unfinishedItems.length === 0;
}

// Check if all items are finished (for backward compatibility)
function areAllQuizzesFinished() {
    const modules = document.querySelectorAll('.item-group-condensed.context_module.has_requirements.student-view');

    for (const module of modules) {
        if (!isModuleQuizzesFinished(module)) {
            return false;
        }
    }

    return true;
}

// Find and close modules with finished quizzes individually
function clickOnLessons() {
    if (!CONFIG.autoClickLessonsWhenComplete) {
        log('Auto-click lessons disabled', 'info');
        return;
    }

    // Look for modules to check individually
    const modules = document.querySelectorAll('.item-group-condensed.context_module.has_requirements.student-view');
    let modulesClosed = 0;
    let modulesSkipped = 0;

    modules.forEach((moduleElement, index) => {
        const header = moduleElement.querySelector('.ig-header-title.collapse_module_link.ellipsis');
        if (!header) {
            log(`No header found for module ${index + 1}`, 'warn');
            return;
        }

        const moduleNameElement = header.querySelector('.name');
        const moduleName = moduleNameElement ? moduleNameElement.textContent.trim() : `Module ${index + 1}`;

        // Check if this module's items are finished
        if (isModuleQuizzesFinished(moduleElement)) {
            try {
                // Click on the module header to close it
                header.click();
                modulesClosed++;
                log(`Closed module: ${moduleName} (all items finished)`, 'success');

                // Add visual feedback to the module
                addVisualFeedback(moduleElement, 'opened');

            } catch (error) {
                log(`Failed to close module: ${moduleName} - ${error.message}`, 'error');
            }
        } else {
            modulesSkipped++;
            log(`Skipped module: ${moduleName} (has unfinished items)`, 'info');
        }
    });

    if (modulesClosed > 0) {
        log(`Auto-closed ${modulesClosed} modules with finished items (skipped ${modulesSkipped} modules)`, 'success');
    } else {
        log(`No modules closed (all ${modulesSkipped} modules have unfinished items)`, 'info');
    }
}

// Detect unfinished quizzes/assignments in a specific module
function findUnfinishedItemsInModule(moduleElement) {
    const unfinishedItems = [];

    // Look for items with the "icon-mark-as-read" indicator (unfinished) within this module
    // Catch all items with icon-mark-as-read regardless of title content
    const unfinishedElements = moduleElement.querySelectorAll('.module-item-status-icon i.icon-mark-as-read');

    unfinishedElements.forEach(icon => {
        const moduleItem = icon.closest('.context_module_item');
        if (!moduleItem) return;

        // Skip sub-headers (they don't have links)
        const itemLink = moduleItem.querySelector('.ig-title.title.item_link');
        if (!itemLink) return;

        // Get the item type
        const typeSpan = moduleItem.querySelector('.type');
        const itemType = typeSpan ? typeSpan.textContent.trim() : '';

        // Get item details
        const itemTitle = itemLink.getAttribute('title') || itemLink.textContent.trim();
        const itemUrl = itemLink.getAttribute('href');
        const itemId = moduleItem.id;

        // Get points if available
        const pointsElement = moduleItem.querySelector('.points_possible_display');
        const points = pointsElement ? pointsElement.textContent.trim() : 'Unknown points';

        unfinishedItems.push({
            id: itemId,
            title: itemTitle,
            url: itemUrl,
            type: itemType,
            points: points,
            element: moduleItem,
            link: itemLink
        });
    });

    return unfinishedItems;
}

// Detect unfinished quizzes/assignments (global function for backward compatibility)
function findUnfinishedItems() {
    const unfinishedItems = [];

    // Look for items with the "icon-mark-as-read" indicator (unfinished)
    // Catch all items with icon-mark-as-read regardless of title content
    const unfinishedElements = document.querySelectorAll('.module-item-status-icon i.icon-mark-as-read');

    unfinishedElements.forEach(icon => {
        const moduleItem = icon.closest('.context_module_item');
        if (!moduleItem) return;

        // Skip sub-headers (they don't have links)
        const itemLink = moduleItem.querySelector('.ig-title.title.item_link');
        if (!itemLink) return;

        // Get the item type
        const typeSpan = moduleItem.querySelector('.type');
        const itemType = typeSpan ? typeSpan.textContent.trim() : '';

        // Get item details
        const itemTitle = itemLink.getAttribute('title') || itemLink.textContent.trim();
        const itemUrl = itemLink.getAttribute('href');
        const itemId = moduleItem.id;

        // Get points if available
        const pointsElement = moduleItem.querySelector('.points_possible_display');
        const points = pointsElement ? pointsElement.textContent.trim() : 'Unknown points';

        unfinishedItems.push({
            id: itemId,
            title: itemTitle,
            url: itemUrl,
            type: itemType,
            points: points,
            element: moduleItem,
            link: itemLink
        });
    });

    return unfinishedItems;
}

// Function to open URL in new tab without focusing it
function openInNewTab(url) {
    // Create a temporary anchor element
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';

    // Add to DOM temporarily
    document.body.appendChild(link);

    // Programmatically click the link
    link.click();

    // Remove the temporary element
    document.body.removeChild(link);
}

// Open unfinished items in new tabs for a specific module
function openUnfinishedItemsInModule(moduleElement, moduleTitle) {
    if (isProcessing) {
        log('Already processing items', 'warn');
        return;
    }

    // Find unfinished items in this specific module
    const items = findUnfinishedItemsInModule(moduleElement);

    if (items.length === 0) {
        log(`No unfinished items found in module: ${moduleTitle}`);
        return;
    }

    const itemsToOpen = items.slice(0, CONFIG.maxTabsToOpen);
    if (items.length > CONFIG.maxTabsToOpen) {
        log(`Found ${items.length} items in ${moduleTitle}, but limiting to ${CONFIG.maxTabsToOpen} tabs`, 'warn');
    }

    isProcessing = true;
    openedTabs = 0;

    // Find the module button and add processing class
    const moduleButton = moduleElement.querySelector('.quiz-opener-module-button');
    if (moduleButton) {
        moduleButton.classList.add('processing');
    }

    log(`Opening ${itemsToOpen.length} unfinished items from module: ${moduleTitle}...`);

    // Open each item with setTimeout for async opening
    itemsToOpen.forEach((item, index) => {
        setTimeout(() => {
            try {
                // Construct full URL if relative
                const fullUrl = item.url.startsWith('http') ? item.url : window.location.origin + item.url;

                // Open in new tab using the specified function
                openInNewTab(fullUrl);
                openedTabs++;

                log(`Opened: ${item.title} (${item.type}) - ${item.points}`, 'success');

                // Add visual feedback to the item
                addVisualFeedback(item.element, 'opened');

            } catch (error) {
                log(`Failed to open: ${item.title} - ${error.message}`, 'error');
                addVisualFeedback(item.element, 'error');
            }
        }, 1);
    });

    // Schedule completion tasks after all items are opened
    setTimeout(() => {
        isProcessing = false;

        // Remove processing class
        if (moduleButton) {
            moduleButton.classList.remove('processing');
        }

        log(`Finished opening ${openedTabs} tabs from module: ${moduleTitle}`, 'success');

        // After opening all items, click the collapse arrow (icon-mini-arrow-down)
        const collapseArrow = moduleElement.querySelector('.icon-mini-arrow-down');
        if (collapseArrow) {
            setTimeout(() => {
                try {
                    collapseArrow.click();
                    log(`Collapsed module: ${moduleTitle}`, 'success');
                } catch (error) {
                    // Try clicking the parent element if direct click fails
                    const parentElement = collapseArrow.closest('.ig-header-title.collapse_module_link');
                    if (parentElement) {
                        parentElement.click();
                        log(`Collapsed module via parent click: ${moduleTitle}`, 'success');
                    } else {
                        log(`Failed to collapse module: ${moduleTitle}`, 'warn');
                    }
                }
            }, CONFIG.openDelay);
        } else {
            log(`Collapse arrow not found for module: ${moduleTitle}`, 'warn');
        }
    }, itemsToOpen.length * CONFIG.openDelay + 500);
}

// Add visual feedback to items
function addVisualFeedback(element, type) {
    const feedbackClass = `quiz-opener-${type}`;
    element.classList.add(feedbackClass);

    // Remove feedback after 5 seconds
    setTimeout(() => {
        element.classList.remove(feedbackClass);
    }, 5000);
}

// Inject CSS styles for visual feedback
function injectStyles() {
    const styles = `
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
    `;

    const styleSheet = document.createElement('style');
    styleSheet.textContent = styles;
    document.head.appendChild(styleSheet);
}

// Inject individual buttons into each module header
function injectModuleButtons() {
    // Find all module containers
    const modules = document.querySelectorAll('.item-group-condensed.context_module.has_requirements.student-view');

    if (modules.length === 0) {
        log('No modules found on this page', 'warn');
        return;
    }

    log(`Found ${modules.length} modules, injecting buttons...`);

    modules.forEach((moduleElement, index) => {
        // Find the module header title element
        const headerTitle = moduleElement.querySelector('.ig-header-title.collapse_module_link.ellipsis');
        if (!headerTitle) {
            log(`Could not find header title for module ${index + 1}`, 'warn');
            return;
        }

        // Get module name
        const moduleNameElement = headerTitle.querySelector('.name');
        const moduleName = moduleNameElement ? moduleNameElement.textContent.trim() : `Module ${index + 1}`;

        // Check if button already exists
        if (headerTitle.querySelector('.quiz-opener-module-button')) {
            return;
        }

        // Count unfinished items in this module
        const unfinishedItems = findUnfinishedItemsInModule(moduleElement);

        // Create button
        const openButton = document.createElement('button');
        openButton.textContent = `📝 Open ${unfinishedItems.length}`;
        openButton.className = 'quiz-opener-module-button';
        openButton.title = `Open ${unfinishedItems.length} unfinished items in ${moduleName}`;
        openButton.style.cssText = `
            background-color: ${unfinishedItems.length > 0 ? '#0074D9' : '#6c757d'};
            color: white;
            border: none;
            padding: 4px 8px;
            margin-left: 10px;
            border-radius: 3px;
            cursor: ${unfinishedItems.length > 0 ? 'pointer' : 'not-allowed'};
            font-size: 11px;
            font-weight: bold;
            transition: background-color 0.2s ease;
            display: inline-block;
            vertical-align: middle;
        `;

        // Disable button if no unfinished items
        if (unfinishedItems.length === 0) {
            openButton.disabled = true;
            openButton.textContent = '✅ All Done';
        }

        // Add click handler
        openButton.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            if (unfinishedItems.length === 0) return;

            const originalText = openButton.textContent;
            const originalColor = openButton.style.backgroundColor;

            try {
                openButton.disabled = true;
                openButton.textContent = '⚡ Opening...';
                openButton.style.backgroundColor = '#28a745';
                openButton.classList.add('processing');

                openUnfinishedItemsInModule(moduleElement, moduleName);

                // Update button after completion
                setTimeout(() => {
                    openButton.classList.remove('processing');
                    const newUnfinishedItems = findUnfinishedItemsInModule(moduleElement);
                    updateModuleButtonDisplay(moduleElement, openButton);
                }, 1500);

            } catch (error) {
                log(`Error in module button click handler: ${error.message}`, 'error');

                // Restore button state on error
                setTimeout(() => {
                    openButton.classList.remove('processing');
                    openButton.disabled = false;
                    openButton.textContent = originalText;
                    openButton.style.backgroundColor = originalColor;
                }, 1000);
            }
        });

        // Add hover effect
        if (unfinishedItems.length > 0) {
            openButton.addEventListener('mouseenter', () => {
                if (!openButton.disabled) {
                    openButton.style.backgroundColor = '#0056b3';
                }
            });

            openButton.addEventListener('mouseleave', () => {
                if (!openButton.disabled) {
                    openButton.style.backgroundColor = '#0074D9';
                }
            });
        }

        // Insert button into header
        headerTitle.appendChild(openButton);

        log(`Injected button for module: ${moduleName} (${unfinishedItems.length} unfinished items)`);
    });

    log('Module buttons injection completed');
}



// Update module button display
function updateModuleButtonDisplay(moduleElement, buttonElement) {
    const unfinishedItems = findUnfinishedItemsInModule(moduleElement);

    if (unfinishedItems.length === 0) {
        buttonElement.textContent = '✅ All Done';
        buttonElement.style.backgroundColor = '#6c757d';
        buttonElement.disabled = true;
        buttonElement.title = 'No unfinished items in this module';
    } else {
        buttonElement.textContent = `📝 Open ${unfinishedItems.length}`;
        buttonElement.style.backgroundColor = '#0074D9';
        buttonElement.disabled = false;

        const quizCount = unfinishedItems.filter(item => item.type === 'quiz').length;
        const assignmentCount = unfinishedItems.filter(item => item.type === 'assignment').length;

        let tooltip = `Open ${unfinishedItems.length} unfinished items: `;
        if (quizCount > 0) tooltip += `${quizCount} quizzes`;
        if (assignmentCount > 0) {
            if (quizCount > 0) tooltip += ', ';
            tooltip += `${assignmentCount} assignments`;
        }

        buttonElement.title = tooltip;
    }
}

// Auto-scan for unfinished items when content changes and update module buttons
function setupContentObserver() {
    const observer = new MutationObserver((mutations) => {
        let shouldUpdate = false;
        mutations.forEach((mutation) => {
            if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                shouldUpdate = true;
            }
        });

        if (shouldUpdate) {
            setTimeout(() => {
                // Re-inject buttons for any new modules
                injectModuleButtons();

                // Update existing module buttons
                const moduleButtons = document.querySelectorAll('.quiz-opener-module-button');
                moduleButtons.forEach(button => {
                    const moduleElement = button.closest('.item-group-condensed.context_module');
                    if (moduleElement) {
                        updateModuleButtonDisplay(moduleElement, button);
                    }
                });
            }, 500);
        }
    });

    const modulesContainer = document.querySelector('.modules') || document.body;
    observer.observe(modulesContainer, {
        childList: true,
        subtree: true
    });
}

// Initialize the script
function initialize() {
    if (!isModulesPage()) {
        log('Not on a modules page, skipping initialization');
        return;
    }

    log('Initializing Canvas Unfinished Quiz Opener...');

    // Inject styles and module buttons
    injectStyles();
    injectModuleButtons();
    setupContentObserver();

    // Auto-open if configured
    if (CONFIG.autoOpenOnLoad) {
        setTimeout(() => {
            const modules = document.querySelectorAll('.item-group-condensed.context_module.has_requirements.student-view');
            modules.forEach((moduleElement, index) => {
                const moduleNameElement = moduleElement.querySelector('.ig-header-title .name');
                const moduleName = moduleNameElement ? moduleNameElement.textContent.trim() : `Module ${index + 1}`;
                const unfinishedItems = findUnfinishedItemsInModule(moduleElement);

                if (unfinishedItems.length > 0) {
                    log(`Auto-opening unfinished items in module: ${moduleName}...`);
                    openUnfinishedItemsInModule(moduleElement, moduleName);
                }
            });
        }, 2000);
    }

    log('Script initialized successfully');
    log(`📊 Configuration: Max tabs: ${CONFIG.maxTabsToOpen}, Delay: ${CONFIG.openDelay}ms`);

    // Log module summary
    const modules = document.querySelectorAll('.item-group-condensed.context_module.has_requirements.student-view');
    const totalUnfinished = Array.from(modules).reduce((total, module) => {
        return total + findUnfinishedItemsInModule(module).length;
    }, 0);

    log(`Found ${modules.length} modules with ${totalUnfinished} total unfinished items`);

    // Check individual modules and auto-close finished ones
    setTimeout(() => {
        log('Checking individual modules for finished items...', 'info');
        setTimeout(clickOnLessons, 1000);
    }, 2000);
}

// Inject button into breadcrumbs
function injectBreadcrumbButton() {
    const breadcrumbs = document.getElementById('breadcrumbs');
    if (!breadcrumbs) {
        log('Breadcrumbs element not found', 'warn');
        return;
    }

    // Check if button already exists
    if (breadcrumbs.querySelector('.quiz-opener-breadcrumb-button')) {
        return;
    }

    // Create button
    const button = document.createElement('button');
    button.textContent = '📝 Open Unfinished Quizzes';
    button.className = 'quiz-opener-breadcrumb-button';
    button.style.cssText = `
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
    `;

    button.addEventListener('click', () => {
        button.textContent = '⚡ Running...';
        button.disabled = true;
        button.style.backgroundColor = '#28a745';

        // Run the main initialization
        initialize();

        // Reset button after delay
        setTimeout(() => {
            button.textContent = '📝 Open Unfinished Quizzes';
            button.disabled = false;
            button.style.backgroundColor = '#0074D9';
        }, 2000);
    });

    button.addEventListener('mouseenter', () => {
        if (!button.disabled) {
            button.style.backgroundColor = '#0056b3';
            button.style.transform = 'translateY(-1px)';
        }
    });

    button.addEventListener('mouseleave', () => {
        if (!button.disabled) {
            button.style.backgroundColor = '#0074D9';
            button.style.transform = 'translateY(0)';
        }
    });

    breadcrumbs.appendChild(button);
    log('Breadcrumb button injected successfully');
}

// Simple initialization
function init() {
    if (!isModulesPage()) {
        log('Not on a modules page, skipping initialization');
        return;
    }

    // Inject styles first
    injectStyles();

    // Inject breadcrumb button
    setTimeout(injectBreadcrumbButton, 500);
}

// Start when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
