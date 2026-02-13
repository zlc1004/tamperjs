// ==UserScript==
// @name         Google Forms AI Completion
// @version      0.1
// @description  AI-powered question completion for Google Forms
// @author       kobosh
// @match        https://docs.google.com/forms/d/*/viewform*
// @match        https://docs.google.com/forms/d/*/edit*
// @match        https://docs.google.com/forms/d/*/formResponse*
// @match        https://docs.google.com/forms/d/e/*/formResponse*
// @match        https://docs.google.com/forms/d/e/*/viewform*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=google.com
// @grant        none
// ==/UserScript==
(function() {
// Global configuration - reusing the same AI API from Canvas script
window.AI_API_URL = 'https://ai.kobosh.com/api/chat/completions';
window.MODEL_NAME = 'gemma3:4b';
window.API_TOKEN = 'token';

// Silent mode flag - when enabled, no visual feedback is shown
window.silentMode = false;

// Get form context for better AI understanding
window.getFormContext = function() {
    try {
        // Try to get form title
        const titleElement = document.querySelector('[data-test-id="Ainj6d"]') ||
                           document.querySelector('.freebirdFormviewerViewHeaderTitle') ||
                           document.querySelector('h1');

        if (titleElement && titleElement.textContent) {
            return titleElement.textContent.trim();
        }

        // Fallback: get page title
        return document.title.replace(' - Google Forms', '').trim();
    } catch (error) {
        console.warn('Could not extract form context:', error);
    }
    return '';
};

// Helper function to calculate text similarity (same as Canvas script)
function calculateSimilarity(str1, str2) {
    const words1 = str1.toLowerCase().split(/\s+/);
    const words2 = str2.toLowerCase().split(/\s+/);

    let matches = 0;
    const totalWords = Math.max(words1.length, words2.length);

    words1.forEach(word => {
        if (words2.includes(word) && word.length > 2) {
            matches++;
        }
    });

    return matches / totalWords;
}

// Helper function for retrying AI requests
async function retryAIRequest(requestFunction, maxRetries = 3) {
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const result = await requestFunction(attempt);
            if (result.success) {
                return result;
            }

            lastError = result.error || `No matches found on attempt ${attempt}`;
            if (attempt < maxRetries) {
                console.warn(`Attempt ${attempt} failed: ${lastError}. Retrying...`);
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        } catch (error) {
            lastError = error.message;
            if (attempt < maxRetries) {
                console.warn(`Attempt ${attempt} failed: ${error.message}. Retrying...`);
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
    }

    throw new Error(`All ${maxRetries} attempts failed. Last error: ${lastError}`);
}

// Detect Google Forms question type
window.detectGoogleFormsQuestionType = function(questionContainer) {
    // Check for matching grid (multiple radiogroups with data-field-index)
    const radioGroups = questionContainer.querySelectorAll('[role="radiogroup"]');
    if (radioGroups.length > 1) {
        // Check if they have data-field-index attributes (indicating a matching grid)
        const hasFieldIndexes = Array.from(radioGroups).some(group =>
            group.hasAttribute('data-field-index'));
        if (hasFieldIndexes) {
            return 'matching-grid';
        }
    }

    // Check for radio buttons (single multiple choice)
    if (questionContainer.querySelector('[role="radiogroup"]')) {
        return 'single-select';
    }

    // Check for checkboxes (multiple answer / select all that apply)
    if (questionContainer.querySelector('[role="checkbox"]')) {
        return 'multi-select';
    }

    // Check for text input (short answer)
    if (questionContainer.querySelector('input[type="text"]') ||
        questionContainer.querySelector('textarea')) {
        return 'text-input';
    }

    // Check for dropdown/select
    if (questionContainer.querySelector('[role="listbox"]') ||
        questionContainer.querySelector('select')) {
        return 'dropdown';
    }

    return null;
};

// Complete single-select (radio) questions for Google Forms
window.completeGoogleFormsSingleSelect = async function(questionContainer) {
    const radioGroup = questionContainer.querySelector('[role="radiogroup"]');
    if (!radioGroup) {
        console.error('No radio group found in question');
        return;
    }

    // Get question text
    const questionTextElement = questionContainer.querySelector('.M7eMe');
    if (!questionTextElement) {
        console.error('No question text found');
        return;
    }
    const questionText = questionTextElement.textContent.trim();

    // Get all radio options
    const radioOptions = questionContainer.querySelectorAll('[role="radio"]');
    if (radioOptions.length === 0) {
        console.error('No radio options found');
        return;
    }

    const choices = [];
    radioOptions.forEach((radio, index) => {
        const label = radio.getAttribute('aria-label') || radio.getAttribute('data-value');
        if (label) {
            choices.push({
                element: radio,
                text: label,
                letter: String.fromCharCode(65 + index) // A, B, C, D...
            });
        }
    });

    const choicesText = choices.map(c => `${c.letter}) ${c.text}`).join('\n');
    const formContext = window.getFormContext();

    console.log(`Google Forms Question: ${questionText}`);
    console.log(`Choices:\n${choicesText}`);

    // Retry logic for single-select
    const attemptCompletion = async (attemptNumber) => {
        let prompt = '';
        if (formContext) {
            prompt = `Form Context: ${formContext}

Question: ${questionText}

Answer choices:
${choicesText}

IMPORTANT: ANSWER ONLY with the exact full text of the correct choice. Use the form context to help determine the correct answer. Do not include any explanation, reasoning, letters, or additional text. Just the exact text of the correct answer - nothing else.`;
        } else {
            prompt = `Question: ${questionText}

Answer choices:
${choicesText}

IMPORTANT: ANSWER ONLY with the exact full text of the correct choice. Do not include any explanation, reasoning, letters, or additional text. Just the exact text of the correct answer - nothing else.`;
        }

        if (attemptNumber > 1) {
            prompt += `\n\nNote: This is attempt ${attemptNumber}. Please ensure your response exactly matches one of the provided answer choices.`;
        }

        const response = await fetch(window.AI_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${window.API_TOKEN}`,
            },
            body: JSON.stringify({
                model: window.MODEL_NAME,
                messages: [{ role: "user", content: prompt }],
                max_tokens: 50,
                temperature: attemptNumber > 1 ? 0.2 : 0.1
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const responseData = await response.json();
        const aiAnswer = responseData.choices[0].message.content.trim();

        // Find the choice that matches the AI's answer
        let matchedChoice = null;
        let bestMatch = 0;

        choices.forEach(choice => {
            // Try exact match first
            if (choice.text.toLowerCase() === aiAnswer.toLowerCase()) {
                matchedChoice = choice;
                bestMatch = 1;
                return;
            }

            // Calculate similarity
            const similarity = calculateSimilarity(choice.text.toLowerCase(), aiAnswer.toLowerCase());
            if (similarity > bestMatch) {
                matchedChoice = choice;
                bestMatch = similarity;
            }
        });

        if (matchedChoice) {
            const similarityPercent = bestMatch * 100;

            // If similarity is above 70% or this is the final attempt, select the best match
            if (similarityPercent >= 70 || attemptNumber >= 3) {
                // Click the radio button
                matchedChoice.element.click();

                const selectionMsg = attemptNumber > 1
                    ? `SUCCESS on attempt ${attemptNumber}: AI returned: "${aiAnswer}" -> Selected: ${matchedChoice.letter}) ${matchedChoice.text} (similarity: ${similarityPercent.toFixed(1)}%)`
                    : `AI returned: "${aiAnswer}" -> Selected: ${matchedChoice.letter}) ${matchedChoice.text} (similarity: ${similarityPercent.toFixed(1)}%)`;
                console.log(selectionMsg);

                // Show visual feedback
                showCompletionFeedback(questionContainer, selectionMsg);

                return { success: true, matchedChoice };
            } else {
                return { success: false, error: `Best match similarity ${similarityPercent.toFixed(1)}% is below 70% threshold` };
            }
        } else {
            return { success: false, error: 'No choices available to match' };
        }
    };

    try {
        await retryAIRequest(attemptCompletion, 3);
    } catch (error) {
        const errorMsg = `All retry attempts failed: ${error.message}`;
        console.error(errorMsg);
        showCompletionFeedback(questionContainer, `ERROR: ${errorMsg}`, true);
    }
};

// Complete text input questions for Google Forms
window.completeGoogleFormsTextInput = async function(questionContainer) {
    const textInput = questionContainer.querySelector('input[type="text"]') ||
                     questionContainer.querySelector('textarea');

    if (!textInput) {
        console.error('No text input found in question');
        return;
    }

    // Get question text
    const questionTextElement = questionContainer.querySelector('.M7eMe');
    if (!questionTextElement) {
        console.error('No question text found');
        return;
    }
    const questionText = questionTextElement.textContent.trim();
    const formContext = window.getFormContext();

    console.log(`Google Forms Text Question: ${questionText}`);

    let prompt = '';
    if (formContext) {
        prompt = `Form Context: ${formContext}

Question: ${questionText}

IMPORTANT: ANSWER ONLY with a concise, accurate response to the question. Use the form context to help determine the correct answer. Do not include any explanation, reasoning, formatting, or additional text. Just the answer - nothing else.`;
    } else {
        prompt = `Question: ${questionText}

IMPORTANT: ANSWER ONLY with a concise, accurate response to the question. Do not include any explanation, reasoning, formatting, or additional text. Just the answer - nothing else.`;
    }

    try {
        const response = await fetch(window.AI_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${window.API_TOKEN}`,
            },
            body: JSON.stringify({
                model: window.MODEL_NAME,
                messages: [{ role: "user", content: prompt }],
                max_tokens: 100,
                temperature: 0.1
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const responseData = await response.json();
        const aiAnswer = responseData.choices[0].message.content.trim();

        // Clean up the AI response
        let cleanAnswer = aiAnswer
            .replace(/^(Answer:|A:|Question:|answer:)/i, '')
            .trim();

        if (cleanAnswer.includes(':')) {
            cleanAnswer = cleanAnswer.split(':').pop().trim();
        }

        cleanAnswer = cleanAnswer.replace(/^['""]|['""]$/g, '').trim();

        const answerMsg = `AI returned: "${aiAnswer}" -> Filled: "${cleanAnswer}"`;
        console.log(answerMsg);

        // Set the input value
        textInput.focus();
        textInput.value = cleanAnswer;
        textInput.dispatchEvent(new Event('input', { bubbles: true }));
        textInput.dispatchEvent(new Event('change', { bubbles: true }));

        showCompletionFeedback(questionContainer, answerMsg);

    } catch (error) {
        const errorMsg = `Error completing text question: ${error.message}`;
        console.error(errorMsg);
        showCompletionFeedback(questionContainer, `ERROR: ${errorMsg}`, true);
    }
};

// Complete multi-select (checkbox) questions for Google Forms
window.completeGoogleFormsMultiSelect = async function(questionContainer) {
    const checkboxes = questionContainer.querySelectorAll('[role="checkbox"]');
    if (checkboxes.length === 0) {
        console.error('No checkboxes found in question');
        return;
    }

    // Get question text
    const questionTextElement = questionContainer.querySelector('.M7eMe');
    if (!questionTextElement) {
        console.error('No question text found');
        return;
    }
    const questionText = questionTextElement.textContent.trim();

    // Get instruction text (like "Select all that apply")
    const instructionElement = questionContainer.querySelector('.gubaDc.OIC90c.RjsPE');
    const instructionText = instructionElement ? instructionElement.textContent.trim() : '';

    const choices = [];
    checkboxes.forEach((checkbox, index) => {
        const label = checkbox.getAttribute('aria-label') ||
                     checkbox.getAttribute('data-answer-value') ||
                     checkbox.getAttribute('data-value');
        if (label) {
            choices.push({
                element: checkbox,
                text: label,
                letter: String.fromCharCode(65 + index)
            });
        }
    });

    const choicesText = choices.map(c => `${c.letter}) ${c.text}`).join('\n');
    const formContext = window.getFormContext();

    console.log(`Google Forms Multi-Select Question: ${questionText}`);
    if (instructionText) {
        console.log(`Instruction: ${instructionText}`);
    }
    console.log(`Choices:\n${choicesText}`);

    let prompt = '';
    const fullQuestionText = instructionText ? `${questionText}\n${instructionText}` : questionText;

    if (formContext) {
        prompt = `Form Context: ${formContext}

Question: ${fullQuestionText}

Answer choices:
${choicesText}

IMPORTANT: This is a "select all that apply" type question - multiple answers may be correct. ANSWER ONLY with the exact full text of ALL correct choices. If multiple answers are correct, separate each answer with a newline. Use the form context to help determine the correct answers. Do not include any explanation, reasoning, letters, or additional text. Just the exact text of the correct answer(s) - nothing else.`;
    } else {
        prompt = `Question: ${fullQuestionText}

Answer choices:
${choicesText}

IMPORTANT: This is a "select all that apply" type question - multiple answers may be correct. ANSWER ONLY with the exact full text of ALL correct choices. If multiple answers are correct, separate each answer with a newline. Do not include any explanation, reasoning, letters, or additional text. Just the exact text of the correct answer(s) - nothing else.`;
    }

    try {
        const response = await fetch(window.AI_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${window.API_TOKEN}`,
            },
            body: JSON.stringify({
                model: window.MODEL_NAME,
                messages: [{ role: "user", content: prompt }],
                max_tokens: 100,
                temperature: 0.1
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const responseData = await response.json();
        const aiAnswer = responseData.choices[0].message.content.trim();

        // Split by newlines to get individual answers
        const aiAnswers = aiAnswer.split('\n').map(answer => answer.trim()).filter(answer => answer.length > 0);

        if (aiAnswers.length > 0) {
            const selectedChoices = [];

            aiAnswers.forEach(answerText => {
                // Find the choice that matches this answer text
                let matchedChoice = null;
                let bestMatch = 0;

                choices.forEach(choice => {
                    // Try exact match first
                    if (choice.text.toLowerCase() === answerText.toLowerCase()) {
                        matchedChoice = choice;
                        bestMatch = 1;
                        return;
                    }

                    // Try partial match if no exact match
                    const similarity = calculateSimilarity(choice.text.toLowerCase(), answerText.toLowerCase());
                    if (similarity > bestMatch && similarity > 0.7) {
                        matchedChoice = choice;
                        bestMatch = similarity;
                    }
                });

                if (matchedChoice) {
                    matchedChoice.element.click();
                    selectedChoices.push(`${matchedChoice.letter}) ${matchedChoice.text}`);
                }
            });

            const selectionMsg = `AI returned: "${aiAnswer}" -> Selected: ${selectedChoices.join(', ')}`;
            console.log(selectionMsg);
            showCompletionFeedback(questionContainer, selectionMsg);
        }

    } catch (error) {
        const errorMsg = `Error completing multi-select question: ${error.message}`;
        console.error(errorMsg);
        showCompletionFeedback(questionContainer, `ERROR: ${errorMsg}`, true);
    }
};

// Complete matching grid questions for Google Forms
window.completeGoogleFormsMatchingGrid = async function(questionContainer) {
    const radioGroups = questionContainer.querySelectorAll('[role="radiogroup"][data-field-index]');
    if (radioGroups.length === 0) {
        console.error('No matching grid found in question');
        return;
    }

    // Get question text
    const questionTextElement = questionContainer.querySelector('.M7eMe');
    if (!questionTextElement) {
        console.error('No question text found');
        return;
    }
    const questionText = questionTextElement.textContent.trim();

    // Get available terms from the header row
    const headerTerms = [];
    const termElements = questionContainer.querySelectorAll('.ssX1Bd.KZt9Tc .V4d7Ke.OIC90c');
    termElements.forEach(termElement => {
        const term = termElement.textContent.trim();
        if (term) {
            headerTerms.push(term);
        }
    });

    // Process each definition row
    const matchingPairs = [];
    radioGroups.forEach((radioGroup, index) => {
        const definition = radioGroup.getAttribute('aria-label') || `Definition ${index + 1}`;
        const radioButtons = radioGroup.querySelectorAll('[role="radio"][data-value]');

        const options = [];
        radioButtons.forEach(radio => {
            const term = radio.getAttribute('data-value');
            if (term) {
                options.push({
                    element: radio,
                    term: term
                });
            }
        });

        matchingPairs.push({
            definition: definition,
            options: options,
            index: index
        });
    });

    const formContext = window.getFormContext();

    console.log(`Google Forms Matching Grid: ${questionText}`);
    console.log(`Terms: [${headerTerms.join(', ')}]`);
    console.log(`Definitions: ${matchingPairs.length}`);

    // Create matching pairs text for AI
    const pairsText = matchingPairs.map((pair, index) => {
        return `${index + 1}. "${pair.definition}" -> Choose from: [${headerTerms.join(', ')}]`;
    }).join('\n');

    // Retry logic for matching grid
    const attemptCompletion = async (attemptNumber) => {
        let prompt = '';
        if (formContext) {
            prompt = `Form Context: ${formContext}

Question: ${questionText}

Available terms: ${headerTerms.join(', ')}

Definitions to match:
${pairsText}

IMPORTANT: For each definition, return ONLY the exact term that matches. Format your response as:
1: term1
2: term2
3: term3

Use the form context to help determine the correct matches. Provide only the exact terms - no explanation or reasoning.`;
        } else {
            prompt = `Question: ${questionText}

Available terms: ${headerTerms.join(', ')}

Definitions to match:
${pairsText}

IMPORTANT: For each definition, return ONLY the exact term that matches. Format your response as:
1: term1
2: term2
3: term3

Provide only the exact terms - no explanation or reasoning.`;
        }

        if (attemptNumber > 1) {
            prompt += `\n\nNote: This is attempt ${attemptNumber}. Please ensure your responses exactly match the available terms.`;
        }

        const response = await fetch(window.AI_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${window.API_TOKEN}`,
            },
            body: JSON.stringify({
                model: window.MODEL_NAME,
                messages: [{ role: "user", content: prompt }],
                max_tokens: 100,
                temperature: attemptNumber > 1 ? 0.2 : 0.1
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const responseData = await response.json();
        const aiAnswer = responseData.choices[0].message.content.trim();

        // Parse the AI response to extract definition-term pairs
        const lines = aiAnswer.split('\n').map(line => line.trim()).filter(line => line.length > 0);
        const selectedMatches = [];
        let hasNonExactMatch = false;

        lines.forEach(line => {
            // Look for pattern like "1: term" or "2: another term"
            const match = line.match(/^(\d+):\s*(.+)$/);
            if (match) {
                const definitionIndex = parseInt(match[1]) - 1; // Convert to 0-based index
                const term = match[2].trim();

                if (definitionIndex >= 0 && definitionIndex < matchingPairs.length) {
                    const matchingPair = matchingPairs[definitionIndex];

                    // Find the radio button with the matching term
                    let bestMatchOption = null;
                    let bestMatch = 0;

                    matchingPair.options.forEach(option => {
                        // Try exact match first
                        if (option.term.toLowerCase() === term.toLowerCase()) {
                            bestMatchOption = option;
                            bestMatch = 1;
                            return;
                        }

                        // Try similarity match
                        const similarity = calculateSimilarity(option.term.toLowerCase(), term.toLowerCase());
                        if (similarity > bestMatch && similarity > 0.7) {
                            bestMatchOption = option;
                            bestMatch = similarity;
                        }
                    });

                    if (bestMatchOption) {
                        bestMatchOption.element.click();
                        selectedMatches.push(`${matchingPair.definition.substring(0, 30)}... -> ${bestMatchOption.term}`);

                        // Check if this was not an exact match
                        if (bestMatch < 1) {
                            hasNonExactMatch = true;
                        }
                    }
                }
            }
        });

        if (selectedMatches.length > 0) {
            const selectionMsg = attemptNumber > 1
                ? `SUCCESS on attempt ${attemptNumber}: AI returned: "${aiAnswer}" -> Matched: ${selectedMatches.join(', ')}`
                : `AI returned: "${aiAnswer}" -> Matched: ${selectedMatches.join(', ')}`;
            console.log(selectionMsg);

            // Show feedback with warning if non-exact matches
            if (hasNonExactMatch) {
                showCompletionFeedback(questionContainer, `⚠️ ${selectionMsg} (some matches were approximate)`, false);
            } else {
                showCompletionFeedback(questionContainer, selectionMsg);
            }

            return { success: true, selectedMatches };
        } else {
            return { success: false, error: `Could not parse any matches from AI response: "${aiAnswer}"` };
        }
    };

    try {
        await retryAIRequest(attemptCompletion, 3);
    } catch (error) {
        const errorMsg = `All retry attempts failed: ${error.message}`;
        console.error(errorMsg);
        showCompletionFeedback(questionContainer, `ERROR: ${errorMsg}`, true);
    }
};

// Show visual feedback for completion
function showCompletionFeedback(questionContainer, message, isError = false) {
    // Skip all visual feedback if silent mode is enabled
    if (window.silentMode) {
        return;
    }

    // Remove existing feedback
    const existingFeedback = questionContainer.querySelector('.ai-feedback');
    if (existingFeedback) {
        existingFeedback.remove();
    }

    // Create feedback element
    const feedback = document.createElement('div');
    feedback.className = 'ai-feedback';
    feedback.style.cssText = `
        background-color: ${isError ? '#ffebee' : '#e8f5e8'};
        border: 1px solid ${isError ? '#f44336' : '#4caf50'};
        border-radius: 4px;
        padding: 8px 12px;
        margin: 5px 0;
        font-size: 12px;
        color: ${isError ? '#c62828' : '#2e7d32'};
        font-family: 'Google Sans', sans-serif;
    `;
    feedback.textContent = message;

    // Insert after the question
    const insertionPoint = questionContainer.querySelector('.z12JJ') || questionContainer;
    insertionPoint.appendChild(feedback);

    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (feedback.parentNode) {
            feedback.remove();
        }
    }, 5000);
}

// Main completion function that detects question type and processes accordingly
window.completeGoogleFormsQuestion = async function(questionContainer) {
    try {
        console.log('Processing Google Forms question...');

        const questionType = window.detectGoogleFormsQuestionType(questionContainer);
        if (!questionType) {
            console.warn('Could not detect question type');
            showCompletionFeedback(questionContainer, 'Could not detect question type', true);
            return;
        }

        console.log(`Detected question type: ${questionType}`);

        // Process based on question type
        switch (questionType) {
            case 'single-select':
                await window.completeGoogleFormsSingleSelect(questionContainer);
                break;
            case 'multi-select':
                await window.completeGoogleFormsMultiSelect(questionContainer);
                break;
            case 'text-input':
                await window.completeGoogleFormsTextInput(questionContainer);
                break;
            case 'matching-grid':
                await window.completeGoogleFormsMatchingGrid(questionContainer);
                break;
            default:
                console.warn(`Question type ${questionType} not yet supported`);
                showCompletionFeedback(questionContainer, `Question type ${questionType} not yet supported`, true);
        }

    } catch (error) {
        const errorMsg = `Error processing question: ${error.message}`;
        console.error(errorMsg);
        showCompletionFeedback(questionContainer, `ERROR: ${errorMsg}`, true);
    }
};

// Set up double-click listeners on point indicators and question titles
function setupClickListeners() {
    // Find all point indicators (like "1 point", "2 points", etc.)
    const pointElements = document.querySelectorAll('.nUvMO.FUQCPb');

    pointElements.forEach(pointElement => {
        // Remove existing listeners to avoid duplicates
        pointElement.removeEventListener('dblclick', handlePointDoubleClick);

        // Add double-click listener
        pointElement.addEventListener('dblclick', handlePointDoubleClick);

        // Add visual indicator that it's clickable
        pointElement.style.cursor = 'pointer';
        pointElement.title = 'Double-click to auto-complete this question with AI';

        // Add subtle styling to indicate it's interactive
        pointElement.style.transition = 'background-color 0.2s ease';
        pointElement.addEventListener('mouseenter', function() {
            this.style.backgroundColor = '#f0f0f0';
        });
        pointElement.addEventListener('mouseleave', function() {
            this.style.backgroundColor = '';
        });
    });

    // Find all question titles for text input questions ONLY
    const questionTitles = document.querySelectorAll('.M7eMe');

    questionTitles.forEach(titleElement => {
        // Check if this is a text input question
        const questionContainer = titleElement.closest('.Qr7Oae');
        if (questionContainer) {
            const questionType = window.detectGoogleFormsQuestionType(questionContainer);

            // ONLY add title listeners to text input questions
            if (questionType === 'text-input') {
                // Double-check: ensure this container actually has text input elements
                const hasTextInput = questionContainer.querySelector('input[type="text"]') ||
                                   questionContainer.querySelector('textarea');

                // Extra safeguard: ensure no radio buttons or checkboxes
                const hasRadio = questionContainer.querySelector('[role="radio"]');
                const hasCheckbox = questionContainer.querySelector('[role="checkbox"]');

                if (hasTextInput && !hasRadio && !hasCheckbox) {
                    // Remove existing listeners to avoid duplicates
                    titleElement.removeEventListener('dblclick', handleTitleDoubleClick);

                    // Add double-click listener
                    titleElement.addEventListener('dblclick', handleTitleDoubleClick);

                    // Add visual indicator that it's clickable
                    titleElement.style.cursor = 'pointer';
                    titleElement.title = 'Double-click to auto-complete this text question with AI';

                    // Add subtle styling to indicate it's interactive
                    titleElement.style.transition = 'background-color 0.2s ease, padding 0.2s ease';
                    titleElement.addEventListener('mouseenter', function() {
                        this.style.backgroundColor = '#e8f0fe';
                        this.style.padding = '2px 4px';
                        this.style.borderRadius = '4px';
                    });
                    titleElement.addEventListener('mouseleave', function() {
                        this.style.backgroundColor = '';
                        this.style.padding = '';
                        this.style.borderRadius = '';
                    });
                }
            }
        }
    });

    // Find and set up Google Forms logo for silent mode
    const logoContainer = document.querySelector('.I3zNcc.yF4pU');
    if (logoContainer) {
        // Find the anchor tag within the logo container
        const logoLink = logoContainer.querySelector('a');

        // Remove existing listeners to avoid duplicates
        logoContainer.removeEventListener('dblclick', handleLogoDoubleClick);
        if (logoLink) {
            logoLink.removeEventListener('click', preventLogoNavigation);
        }

        // Disable the anchor tag navigation to allow double-click
        if (logoLink) {
            logoLink.addEventListener('click', preventLogoNavigation);
            // Store original href for potential restoration
            logoLink.setAttribute('data-original-href', logoLink.href);
            logoLink.removeAttribute('href');
        }

        // Add double-click listener for silent mode
        logoContainer.addEventListener('dblclick', handleLogoDoubleClick);

        // Add visual indicator that it's clickable (subtle)
        logoContainer.style.cursor = 'pointer';
        logoContainer.title = 'Double-click to enable silent mode (hide logo and disable visual feedback)';

        // Add very subtle hover effect
        logoContainer.style.transition = 'opacity 0.2s ease';
        logoContainer.addEventListener('mouseenter', function() {
            if (!window.silentMode) {
                this.style.opacity = '0.8';
            }
        });
        logoContainer.addEventListener('mouseleave', function() {
            if (!window.silentMode) {
                this.style.opacity = '';
            }
        });
    }

    // Set up footer functionality
    setupFooterListeners();

    const textTitleCount = document.querySelectorAll('.M7eMe[style*="cursor: pointer"]').length;
    const logoCount = logoContainer ? 1 : 0;
    console.log(`Set up double-click listeners on ${pointElements.length} point indicators, ${textTitleCount} text question titles, and ${logoCount} logo for silent mode`);
}

// Handle double-click on point indicator
function handlePointDoubleClick(event) {
    event.preventDefault();
    event.stopPropagation();

    // Find the question container
    const questionContainer = event.target.closest('.Qr7Oae');
    if (!questionContainer) {
        console.error('Could not find question container');
        return;
    }

    // Provide visual feedback that processing has started (only if not in silent mode)
    const pointElement = event.target;
    const originalText = pointElement.textContent;

    if (!window.silentMode) {
        pointElement.textContent = '⚡ Processing...';
        pointElement.style.backgroundColor = '#fff3e0';
    }

    // Complete the question
    window.completeGoogleFormsQuestion(questionContainer).finally(() => {
        // Restore original text after a delay (only if not in silent mode)
        if (!window.silentMode) {
            setTimeout(() => {
                pointElement.textContent = originalText;
                pointElement.style.backgroundColor = '';
            }, 2000);
        }
    });
}

// Prevent logo anchor tag navigation to allow double-click functionality
function preventLogoNavigation(event) {
    event.preventDefault();
    event.stopPropagation();
    // Do nothing - just prevent the link from navigating
}

// Set up footer functionality for contact owner hijacking
function setupFooterListeners() {
    // Find the footer container
    const footerContainer = document.querySelector('.v1CNvb.sId0Ce');
    if (!footerContainer) return;

    // Find "Contact form owner" link
    const contactOwnerLink = footerContainer.querySelector('a.KQzYbf');
    if (contactOwnerLink) {
        // Remove existing listener to avoid duplicates
        contactOwnerLink.removeEventListener('click', handleContactOwnerClick);

        // Add click listener to hijack the contact dialog
        contactOwnerLink.addEventListener('click', handleContactOwnerClick);

        console.log('📞 Contact form owner link hijacked for AI processing');
    }
}

// Handle click on "Contact form owner" to hijack the dialog
function handleContactOwnerClick(event) {
    // Don't prevent the default behavior initially - let the dialog spawn
    // We'll hijack it after 1 second

    console.log('📞 Contact form owner clicked - dialog will be hijacked in 1 second');

    // Wait 1 second for the dialog to appear, then hijack it
    setTimeout(() => {
        hijackContactDialog();
    }, 1000);
}

// Hijack the contact dialog functionality - minimal changes only
function hijackContactDialog() {
    // Find the contact dialog
    const dialogContainer = document.querySelector('[aria-label="Contact form owner"]');
    if (!dialogContainer) {
        console.warn('Contact dialog not found');
        return;
    }

    // Add "." to the title to show successful injection
    const titleElement = dialogContainer.querySelector('.zNJEqd');
    if (titleElement && titleElement.textContent === 'Contact form owner') {
        titleElement.textContent = 'Contact form owner.';
    }

    // Find the message textarea and OK button
    const messageTextarea = dialogContainer.querySelector('textarea[jsname="YPqjbf"]');
    const okButton = dialogContainer.querySelector('button[jsname="JfJFVc"]');

    if (okButton && messageTextarea) {
        // Remove existing click handlers and add our AI handler
        const newOkButton = okButton.cloneNode(true);
        okButton.parentNode.replaceChild(newOkButton, okButton);

        // Ensure the button stays enabled
        newOkButton.disabled = false;

        newOkButton.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            await processAIRequestOriginal(messageTextarea, newOkButton);
        });
    }

    console.log('🤖 Contact dialog OK button hijacked for AI processing');
}

// Process AI request from the hijacked original contact dialog
async function processAIRequestOriginal(textArea, submitButton) {
    const inputText = textArea.value.trim();
    if (!inputText) {
        console.warn('Please enter a question for AI');
        return;
    }

    // Provide visual feedback
    const originalButtonText = submitButton.querySelector('.VfPpkd-vQzf8d').textContent;
    const buttonTextElement = submitButton.querySelector('.VfPpkd-vQzf8d');

    if (!window.silentMode) {
        buttonTextElement.textContent = '⚡ Processing...';
        submitButton.disabled = true;
    }

    try {
        // Send to AI
        const formContext = window.getFormContext();
        let prompt = inputText;

        if (formContext) {
            prompt = `Form Context: ${formContext}\n\nUser Question: ${inputText}`;
        }

        const response = await fetch(window.AI_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${window.API_TOKEN}`,
            },
            body: JSON.stringify({
                model: window.MODEL_NAME,
                messages: [{ role: "user", content: prompt }],
                max_tokens: 500,
                temperature: 0.3
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const responseData = await response.json();
        const aiResponse = responseData.choices[0].message.content.trim();

        // Replace textarea content with AI response
        textArea.value = aiResponse;

        // Restore button
        buttonTextElement.textContent = originalButtonText;
        submitButton.disabled = false;

        console.log(`AI processed question: "${inputText}" -> "${aiResponse}"`);

        if (!window.silentMode) {
            // Briefly highlight the textarea to show it was updated
            textArea.style.backgroundColor = '#e8f5e8';
            setTimeout(() => {
                textArea.style.backgroundColor = '';
            }, 1000);
        }

    } catch (error) {
        console.error('Error processing AI request:', error);

        // Restore button
        buttonTextElement.textContent = originalButtonText;
        submitButton.disabled = false;

        if (!window.silentMode) {
            submitButton.style.backgroundColor = '#d32f2f';
            setTimeout(() => {
                submitButton.style.backgroundColor = '';
            }, 2000);
        }
    }
}

// Handle double-click on Google Forms logo (enable silent mode)
function handleLogoDoubleClick(event) {
    event.preventDefault();
    event.stopPropagation();

    // Enable silent mode
    window.silentMode = true;

    // Hide the logo container
    const logoContainer = event.currentTarget;
    logoContainer.style.display = 'none';

    // Log the mode change (console logs are preserved in silent mode)
    console.log('🤫 Silent mode enabled - visual feedback disabled, console logs preserved');
}

// Handle double-click on question title (for text input questions)
function handleTitleDoubleClick(event) {
    event.preventDefault();
    event.stopPropagation();

    // Find the question container
    const questionContainer = event.target.closest('.Qr7Oae');
    if (!questionContainer) {
        console.error('Could not find question container');
        return;
    }

    // Verify this is a text input question
    const questionType = window.detectGoogleFormsQuestionType(questionContainer);
    if (questionType !== 'text-input') {
        console.warn('Title double-click is only supported for text input questions');
        return;
    }

    // Provide visual feedback that processing has started (only if not in silent mode)
    const titleElement = event.target;
    const originalStyles = {
        backgroundColor: titleElement.style.backgroundColor,
        padding: titleElement.style.padding,
        borderRadius: titleElement.style.borderRadius,
        transform: titleElement.style.transform
    };

    const originalContent = titleElement.innerHTML;

    if (!window.silentMode) {
        titleElement.style.backgroundColor = '#e8f5e8';
        titleElement.style.padding = '4px 8px';
        titleElement.style.borderRadius = '4px';
        titleElement.style.transform = 'scale(0.98)';

        // Add a small "processing" indicator
        titleElement.innerHTML = `${originalContent} <span style="color: #4caf50; font-size: 0.8em;">⚡ Processing...</span>`;
    }

    // Complete the question
    window.completeGoogleFormsQuestion(questionContainer).finally(() => {
        // Restore original content and styles after a delay (only if not in silent mode)
        if (!window.silentMode) {
            setTimeout(() => {
                titleElement.innerHTML = originalContent;
                titleElement.style.backgroundColor = originalStyles.backgroundColor;
                titleElement.style.padding = originalStyles.padding;
                titleElement.style.borderRadius = originalStyles.borderRadius;
                titleElement.style.transform = originalStyles.transform;
            }, 2000);
        }
    });
}

// Initialize the script
function initializeGoogleFormsAI() {
    console.log('🤖 Google Forms AI Completion Script Loaded!');
    console.log('📋 Supported question types:');
    console.log('  • Single-select (radio buttons) - Multiple choice questions');
    console.log('  • Multi-select (checkboxes) - Multiple answer & "select all that apply" questions');
    console.log('  • Text input (short answer/paragraph) - Open-ended questions');
    console.log('  • Matching grid - Match definitions with terms');

    const formContext = window.getFormContext();
    if (formContext) {
        console.log(`📝 Form Context: "${formContext}"`);
    }

    // Set up initial listeners
    setupClickListeners();

    // Set up mutation observer to handle dynamically loaded questions
    const observer = new MutationObserver((mutations) => {
        let shouldUpdate = false;
        mutations.forEach((mutation) => {
            if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                shouldUpdate = true;
            }
        });

        if (shouldUpdate) {
            setTimeout(setupClickListeners, 500);
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    console.log('✨ Double-click any "* point" text to auto-complete that question!');
    console.log('📝 For text input questions: Double-click the question title to auto-complete!');
    console.log('🤫 Double-click the Google Forms logo to enable silent mode (hides logo, disables visual feedback, preserves console logs)');
    console.log('📞 Contact Owner AI Hijacking:');
    console.log('   • Click "Contact form owner" to open AI dialog interface');
    console.log('   • Ask AI any question in the hijacked dialog');
    console.log('   • Use Ctrl+Enter or click "Ask AI" button to process');
    console.log(`🔗 Using AI API: ${window.AI_API_URL} with ${window.MODEL_NAME} model`);
}

// Wait for page to load, then initialize
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeGoogleFormsAI);
} else {
    initializeGoogleFormsAI();
}

// Also run after a short delay to catch any late-loading content
setTimeout(initializeGoogleFormsAI, 2000);


})()