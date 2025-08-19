document.addEventListener('DOMContentLoaded', function() {
    const problemInput = document.getElementById('problemInput');
    const generateBtn = document.getElementById('generateBtn');
    const algorithmCode = document.getElementById('algorithmCode');
    const approachText = document.getElementById('approachText');
    const applicationsText = document.getElementById('applicationsText');
    const canvasContainer = document.getElementById('canvas-container');
    const autoModeBtn = document.getElementById('autoModeBtn');
    const manualModeBtn = document.getElementById('manualModeBtn');
    const autoControls = document.getElementById('autoControls');
    const manualControls = document.getElementById('manualControls');
    const playBtn = document.getElementById('playBtn');
    const pauseBtn = document.getElementById('pauseBtn');
    const audioToggle = document.getElementById('audioToggle');
    const speedSlider = document.getElementById('speedSlider');
    const speedValue = document.getElementById('speedValue');
    const resetBtn = document.getElementById('resetBtn');
    const prevStepBtn = document.getElementById('prevStepBtn');
    const nextStepBtn = document.getElementById('nextStepBtn');
    const explainStepBtn = document.getElementById('explainStepBtn');
    const resetManualBtn = document.getElementById('resetManualBtn');
    const stepIndicator = document.getElementById('stepIndicator');
    const stepProgress = document.getElementById('stepProgress') || document.createElement('div');
    const stepTitles = document.getElementById('stepTitles') || document.createElement('div');
    let animationState = {
        mode: 'auto',
        currentStep: 0,
        totalSteps: 0,
        steps: [],
        audioEnabled: true,
        timeline: null,
        stage: null,
        animationData: null,
        speechSynthesis: window.speechSynthesis || null,
        speechUtterance: null,
        highlightedNodes: [],
        visitedSteps: new Set()
    };
    if (speedSlider && speedValue) {
        speedSlider.addEventListener('input', function() {
            const speed = parseFloat(this.value);
            speedValue.textContent = speed.toFixed(1) + 'x';
            if (animationState.timeline) {
                gsap.globalTimeline.timeScale(speed);
            }
        });
    }
    if (autoModeBtn) autoModeBtn.addEventListener('click', () => switchMode('auto'));
    if (manualModeBtn) manualModeBtn.addEventListener('click', () => switchMode('manual'));

    function switchMode(mode) {
        animationState.mode = mode;
    
        if (autoModeBtn) autoModeBtn.classList.toggle('active', mode === 'auto');
        if (manualModeBtn) manualModeBtn.classList.toggle('active', mode === 'manual');
        if (autoControls) autoControls.style.display = mode === 'auto' ? 'flex' : 'none';
        if (manualControls) manualControls.style.display = mode === 'manual' ? 'flex' : 'none';
        
        resetVisualization();
        if (animationState.animationData) {
            setupAnimation(animationState.animationData);
        }
    }
    if (audioToggle) {
        audioToggle.addEventListener('click', () => {
            animationState.audioEnabled = !animationState.audioEnabled;
            audioToggle.innerHTML = animationState.audioEnabled ? 
                '<i class="fas fa-volume-up"></i> Audio' : 
                '<i class="fas fa-volume-mute"></i> Audio';
            audioToggle.classList.toggle('active', animationState.audioEnabled);
            
            if (!animationState.audioEnabled && animationState.speechSynthesis) {
                animationState.speechSynthesis.cancel();
            }
        });
    }
    if (playBtn) playBtn.addEventListener('click', playAnimation);
    if (pauseBtn) pauseBtn.addEventListener('click', pauseAnimation);

    function playAnimation() {
        if (animationState.timeline) {
            animationState.timeline.play();
            if (playBtn) playBtn.disabled = true;
            if (pauseBtn) pauseBtn.disabled = false;
            
            if (animationState.mode === 'auto' && animationState.audioEnabled) {
                setupAutoModeAudio();
            }
        }
    }

    function pauseAnimation() {
        if (animationState.timeline) {
            animationState.timeline.pause();
            if (playBtn) playBtn.disabled = false;
            if (pauseBtn) pauseBtn.disabled = true;
            
            if (animationState.speechSynthesis) {
                animationState.speechSynthesis.cancel();
            }
        }
    }
    function setupAutoModeAudio() {
        if (!animationState.animationData || !animationState.audioEnabled) return;
        
        const approachText = animationState.animationData.approachText || '';
        speakText(approachText);
    }
    if (prevStepBtn) prevStepBtn.addEventListener('click', goToPreviousStep);
    if (nextStepBtn) nextStepBtn.addEventListener('click', goToNextStep);
    if (explainStepBtn) explainStepBtn.addEventListener('click', explainCurrentStep);
    if (resetManualBtn) resetManualBtn.addEventListener('click', resetVisualization);
    if (generateBtn) {
        generateBtn.addEventListener('click', async function() {
            const problem = problemInput ? problemInput.value.trim() : '';
            if (!problem) {
                alert('Please enter a problem description');
                return;
            }
            
            generateBtn.disabled = true;
            generateBtn.textContent = 'Generating...';
            
            try {
                const vizResponse = await fetch('http://localhost:3000/problem', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ problem }),
                });
                
                if (!vizResponse.ok) throw new Error('Failed to generate visualization');
                const vizData = await vizResponse.json();
                const detailsResponse = await fetch('http://localhost:3000/getcode', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ problem, language: 'JavaScript' }),
                });
                
                if (!detailsResponse.ok) throw new Error('Failed to get algorithm details');
                const detailsData = await detailsResponse.json();
                const detailsResult = detailsData.result;
                const algorithmSection = extractSection(detailsResult, '[ALGORITHM]', '[APPROACH]');
                const approachSection = extractSection(detailsResult, '[APPROACH]', '[REAL_LIFE_APPLICATIONS]');
                const applicationsSection = extractSection(detailsResult, '[REAL_LIFE_APPLICATIONS]', null);
                
                if (algorithmCode) algorithmCode.textContent = algorithmSection;
                if (approachText) approachText.innerHTML = formatText(approachSection);
                if (applicationsText) applicationsText.innerHTML = formatText(applicationsSection);
                
                animationState.animationData = {
                    scriptContent: vizData.answer,
                    steps: parseStepsFromApproach(approachSection),
                    approachText: approachSection
                };
                
                resetVisualization();
                setupAnimation(animationState.animationData);
                
                const algorithmTab = document.querySelector('.tab-btn[data-tab="algorithm"]');
                if (algorithmTab) algorithmTab.click();
                
            } catch (error) {
                console.error('Error:', error);
                alert('Error generating visualization: ' + error.message);
            } finally {
                generateBtn.disabled = false;
                generateBtn.textContent = 'Generate Visualization';
            }
        });
    }
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            const tabId = btn.getAttribute('data-tab');
            const tabContent = document.getElementById(`${tabId}-tab`);
            if (tabContent) tabContent.classList.add('active');
        });
    });
    function setupAnimation(animationData) {
        try {
            executeVisualizationScript(animationData.scriptContent);
            if (animationData.steps && animationData.steps.length > 0) {
                animationState.steps = animationData.steps;
                animationState.totalSteps = animationData.steps.length;
                createStepNavigationUI();
                updateStepUI();
            }
            if (animationState.mode === 'auto') {
                if (playBtn) playBtn.disabled = false;
                if (pauseBtn) pauseBtn.disabled = true;
                if (resetBtn) resetBtn.disabled = false;
            } else {
                updateStepControls();
                if (resetManualBtn) resetManualBtn.disabled = false;
                showCurrentStep();
            }
            
        } catch (error) {
            console.error('Error setting up animation:', error);
            alert('Error setting up animation: ' + error.message);
        }
    }

    function executeVisualizationScript(scriptContent) {
        try {
            let cleanedScript = cleanScriptContent(scriptContent);
            const visualizationFunction = new Function(`
                const container = document.getElementById('container');
                if (!container) throw new Error('Container element not found');
                
                window.__currentKonvaStage = null;
                window.__currentAnimationTimeline = null;
                
                ${cleanedScript}
                
                window.__currentKonvaStage = stage;
                window.__currentAnimationTimeline = gsap.globalTimeline;
                window.__currentAnimationTimeline.pause();
            `);
            
            visualizationFunction();
            animationState.stage = window.__currentKonvaStage;
            animationState.timeline = window.__currentAnimationTimeline;
            setupResizeHandler();
            
        } catch (error) {
            console.error('Error executing script:', error);
            throw error;
        }
    }

    function parseStepsFromApproach(approachText) {
        const stepMatches = approachText.match(/\d+\.\s(.+?)(?=\n\d+\.|$)/gs) || [];
        return stepMatches.map((step, index) => ({
            index,
            title: step.split('\n')[0].replace(/\d+\.\s/, '').trim(),
            description: step.replace(/\d+\.\s/, '').trim(),
            show: () => {
                clearHighlights();
                animationState.visitedSteps.add(index);
                
                const stepNodes = findNodesForStep(index + 1);
                applyVisualState(stepNodes, index === animationState.currentStep, true);
                
                animationState.highlightedNodes = stepNodes;
                updateActiveStepUI();
            }
        }));
    }

    function createStepNavigationUI() {
        if (!stepTitles || !stepProgress) return;
        
        stepTitles.innerHTML = '';
        stepProgress.innerHTML = '';
        
        animationState.steps.forEach((step, index) => {
            const dot = document.createElement('div');
            dot.className = 'step-dot';
            dot.dataset.step = index;
            dot.innerHTML = `<span class="step-tooltip">Step ${index + 1}: ${step.title}</span>`;
            dot.addEventListener('click', () => {
                if (index !== animationState.currentStep) {
                    animationState.currentStep = index;
                    showCurrentStep();
                }
            });
            stepProgress.appendChild(dot);
            const stepItem = document.createElement('div');
            stepItem.className = 'step-title';
            stepItem.textContent = `Step ${index + 1}: ${step.title}`;
            stepItem.addEventListener('click', () => {
                if (index !== animationState.currentStep) {
                    animationState.currentStep = index;
                    showCurrentStep();
                }
            });
            stepTitles.appendChild(stepItem);
        });
        
        updateActiveStepUI();
    }

    function updateActiveStepUI() {
        if (!stepTitles || !stepProgress || !stepIndicator) return;
        
        document.querySelectorAll('.step-dot, .step-title').forEach((el, index) => {
            const isCurrent = index === animationState.currentStep;
            const isVisited = animationState.visitedSteps.has(index);
            
            el.classList.toggle('current', isCurrent);
            el.classList.toggle('visited', isVisited);
            el.classList.toggle('unvisited', !isVisited && !isCurrent);
        });
        
        stepIndicator.textContent = `Step ${animationState.currentStep + 1} of ${animationState.totalSteps}`;
    }

    function applyVisualState(nodes, isCurrentStep, isVisited) {
        if (!animationState.stage) return;
        
        nodes.forEach(node => {
            if (node.getAttr('originalFill') === undefined) {
                node.setAttr('originalFill', node.fill());
                node.setAttr('originalStroke', node.stroke());
                node.setAttr('originalStrokeWidth', node.strokeWidth());
            }
            
            if (isCurrentStep) {
                node.fill('rgba(255, 215, 0, 0.7)');
                node.stroke('rgba(255, 165, 0, 1)'); 
                node.strokeWidth(4);
                node.shadowColor('rgba(255, 215, 0, 0.7)');
                node.shadowBlur(10);
                node.shadowEnabled(true);
            } else if (isVisited) {
                node.fill('rgba(144, 238, 144, 0.5)');
                node.stroke('rgba(34, 139, 34, 1)'); 
                node.strokeWidth(2);
                node.shadowEnabled(false);
            } else {
                node.fill('rgba(211, 211, 211, 0.3)'); 
                node.stroke('rgba(169, 169, 169, 1)'); 
                node.strokeWidth(1);
                node.shadowEnabled(false);
            }
        });
        
        animationState.stage.draw();
    }

    function findNodesForStep(stepNumber) {
        if (!animationState.stage) return [];
        
        let nodes = animationState.stage.find(`.step-${stepNumber}`);
        if (nodes.length === 0) {
            nodes = animationState.stage.find('*');
        }
        return nodes;
    }

    function clearHighlights() {
        if (!animationState.stage || !animationState.highlightedNodes) return;
        
        animationState.highlightedNodes.forEach(node => {
            if (node.getAttr('originalFill') !== undefined) {
                node.fill(node.getAttr('originalFill'));
                node.stroke(node.getAttr('originalStroke'));
                node.strokeWidth(node.getAttr('originalStrokeWidth'));
                node.shadowEnabled(false);
            }
        });
        
        animationState.highlightedNodes = [];
        animationState.stage.draw();
    }

    function speakText(text) {
        if (!animationState.audioEnabled || !animationState.speechSynthesis) return;
        
        animationState.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = parseFloat(speedSlider ? speedSlider.value : 1) || 1;
        animationState.speechUtterance = utterance;
        animationState.speechSynthesis.speak(utterance);
    }

    function goToPreviousStep() {
        if (animationState.currentStep > 0) {
            animationState.currentStep--;
            showCurrentStep();
        }
    }

    function goToNextStep() {
        if (animationState.currentStep < animationState.totalSteps - 1) {
            animationState.currentStep++;
            showCurrentStep();
        }
    }

    function showCurrentStep() {
        const step = animationState.steps[animationState.currentStep];
        if (step) step.show();
        updateStepControls();
    }

    function explainCurrentStep() {
        const step = animationState.steps[animationState.currentStep];
        if (!step) return;
        
        const modal = document.createElement('div');
        modal.className = 'step-explanation-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <h3>Step ${animationState.currentStep + 1} Explanation</h3>
                <p>${step.description}</p>
                <button class="close-modal">Close</button>
            </div>
        `;
        const closeBtn = modal.querySelector('.close-modal');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                document.body.removeChild(modal);
            });
        }
        document.body.appendChild(modal);
    }

    function updateStepUI() {
        updateActiveStepUI();
        if (prevStepBtn) prevStepBtn.disabled = animationState.currentStep === 0;
        if (nextStepBtn) nextStepBtn.disabled = animationState.currentStep === animationState.totalSteps - 1;
    }

    function updateStepControls() {
        updateStepUI();
    }

    function resetVisualization() {
        try {
            const container = document.getElementById('container');
            if (container) container.innerHTML = '';
            
            if (gsap && gsap.globalTimeline) gsap.globalTimeline.kill();
            window.removeEventListener('resize', setupResizeHandler);
            
            if (animationState.speechSynthesis) {
                animationState.speechSynthesis.cancel();
            }
            
            animationState.currentStep = 0;
            animationState.timeline = null;
            animationState.stage = null;
            animationState.highlightedNodes = [];
            animationState.visitedSteps.clear();
            delete window.__currentKonvaStage;
            delete window.__currentAnimationTimeline;
            
            if (playBtn) playBtn.disabled = true;
            if (pauseBtn) pauseBtn.disabled = true;
            if (resetBtn) resetBtn.disabled = true;
            if (prevStepBtn) prevStepBtn.disabled = true;
            if (nextStepBtn) nextStepBtn.disabled = true;
            if (resetManualBtn) resetManualBtn.disabled = true;
            
            if (stepTitles) stepTitles.innerHTML = '';
            if (stepProgress) stepProgress.innerHTML = '';
            if (stepIndicator) stepIndicator.textContent = '';
            
        } catch (error) {
            console.error('Error resetting visualization:', error);
        }
    }

    function setupResizeHandler() {
        if (!animationState.stage) return;
        
        function handleResize() {
            if (canvasContainer && animationState.stage) {
                animationState.stage.width(canvasContainer.offsetWidth);
                animationState.stage.height(canvasContainer.offsetHeight);
                animationState.stage.draw();
            }
        }
        
        handleResize();
        window.addEventListener('resize', handleResize);
    }
    function extractSection(text, startMarker, endMarker) {
        if (!text) return 'Section not found';
        const startIndex = text.indexOf(startMarker);
        if (startIndex === -1) return 'Section not found';
        
        const sectionStart = startIndex + startMarker.length;
        const sectionEnd = endMarker ? text.indexOf(endMarker, sectionStart) : text.length;
        
        if (sectionEnd === -1) return text.substring(sectionStart).trim();
        return text.substring(sectionStart, sectionEnd).trim();
    }

    function formatText(text) {
        if (!text) return '';
        text = text.replace(/^\s*-\s(.+)/gm, '<li>$1</li>');
        text = text.replace(/(<li>.*<\/li>)+/g, '<ul>$&</ul>');
        text = text.replace(/^\s*\d+\.\s(.+)/gm, '<li>$1</li>');
        text = text.split('\n\n').map(para => {
            if (para.startsWith('<ul>') || para.startsWith('<li>')) return para;
            return `<p>${para}</p>`;
        }).join('');
        text = text.replace(/```([a-z]*)\n([\s\S]*?)\n```/g, '<pre><code>$2</code></pre>');
        return text;
    }

    function cleanScriptContent(script) {
        if (!script) return '';
        let cleaned = script.replace(/```javascript/g, '').replace(/```/g, '');
        cleaned = cleaned.replace(
            /container:\s*'container'/g, 
            "container: document.getElementById('container')"
        );
        cleaned = cleaned.replace(/console\.log\(.*?\);?/g, '');
        return cleaned;
    }
});